// End-to-end workflow test — hits the live API + DB.
// Run: node scripts/e2e-workflow-test.js   (backend must be running on :5000)
// Covers: auto routing, manual review, wrong-role access, invalid transitions,
// concurrent reviewers, duplicate confirm/dismiss, AI failure -> human review.

const { Pool } = require("pg");
require("dotenv").config();
const { analyzeAndRoute } = require("../src/services/aiPipeline.service");

const BASE = process.env.API_BASE || "http://localhost:5000";
const pool = new Pool({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME, user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

const results = [];
const record = (name, pass, expected, actual) => {
    results.push({ name, pass, expected, actual });
    console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      expected: ${expected}\n      actual:   ${actual}`);
};

const api = async (method, path, token, body) => {
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
    });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, body: json };
};

const login = async (identifier, password) =>
    (await api("POST", "/api/auth/login", null, { identifier, password })).body.token;

const createComplaint = async (token, fields) => {
    const r = await api("POST", "/api/complaints", token, fields);
    if (!r.body?.success) throw new Error(`create failed: ${JSON.stringify(r.body)}`);
    return r.body.data;
};

const getComplaint = async (token, id) =>
    (await api("GET", `/api/complaints/${id}`, token)).body.data;

let CIT, OPT, ADM, OFF;

const RUN = Date.now().toString(36);
const mkText = (tag) => `E2E ${tag}(render) gait test-${RUN}`;

async function main() {
    CIT = await login("01700000099", "seed123");
    OPT = await login("01700000003", "operator123");
    ADM = await login("01700000000", "admin123");
    OFF = await login("01700000002", "officer123"); // roads officer
    // ---------- 1. Automatic routing (auto_assign path, injected high-confidence analyzer)
    {
        const c = await createComplaint(CIT, {
            description: mkText("auto"), category: "roads",
            location_text: `E2ELoc-${RUN}`, severity: "high",
        });
        const res = await analyzeAndRoute(c.complaint_id, {
            analyzer: async () => ({
                categoryId: "roads", departmentId: 1, severity: "high",
                urgencyScore: 80, locationAddress: c.location_text,
                confidence: 0.95, needsHumanReview: false, reason: "e2e injected",
            }),
        });
        const after = await getComplaint(ADM, c.complaint_id);
        const ok = res.routing?.decision === "auto_assign" && after.status === "assigned" && after.department_id === 1;
        record("1a. Auto routing assigns department (confidence>=0.85)", ok,
            "decision=auto_assign, status=assigned, department_id=1",
            `decision=${res.routing?.decision}, status=${after.status}, dept=${after.department_id}`);

        // 1b. Real KB analyzer -> human review (confidence ceiling < 0.85)
        const c2 = await createComplaint(CIT, {
            description: "রাস্তার গর্ত মেরামত দরকার বৃষ্টিতে পানি জমছে", category: "roads",
            location_text: `E2ELoc2-${RUN}`, severity: "medium",
        });
        const res2 = await analyzeAndRoute(c2.complaint_id);
        const after2 = await getComplaint(ADM, c2.complaint_id);
        const ok2 = res2.routing?.decision === "pending_review" && after2.status === "under_review";
        record("1b. KB analysis -> pending review (confidence<0.85)", ok2,
            "decision=pending_review, status=under_review",
            `decision=${res2.routing?.decision}, status=${after2.status}, conf=${res2.analysis?.confidence?.toFixed(2)}`);
    }

    // ---------- 2. Manual review: correct + assign
    {
        const c = await createComplaint(CIT, {
            description: mkText("review"), category: "other",
            location_text: `E2ELoc3-${RUN}`, severity: "low",
        });
        await analyzeAndRoute(c.complaint_id); // -> under_review
        const r = await api("PATCH", `/api/complaints/${c.complaint_id}/review`, OPT,
            { category: "water", department_id: 2, note: "e2e manual fix" });
        const after = await getComplaint(ADM, c.complaint_id);
        const reviewRow = await pool.query(
            "SELECT * FROM complaint_reviews WHERE complaint_id=$1 ORDER BY review_id DESC LIMIT 1", [c.complaint_id]);
        const ok = r.status === 200 && after.status === "assigned" && after.department_id === 2
            && after.category === "water" && reviewRow.rows.length === 1
            && reviewRow.rows[0].old_category === "other" && reviewRow.rows[0].new_category === "water";
        record("2. Manual review corrects category+dept, assigns, saves record", ok,
            "200, status=assigned, dept=2, cat=water, review row saved",
            `http=${r.status}, status=${after.status}, dept=${after.department_id}, cat=${after.category}, reviews=${reviewRow.rows.length}`);
    }

    // ---------- 3. Wrong-role access
    {
        const c = await createComplaint(CIT, { description: mkText("roles"), category: "roads", severity: "low" });
        const checks = [
            ["citizen GET /api/reviews", (await api("GET", "/api/reviews", CIT)).status, 403],
            ["officer GET /api/reviews", (await api("GET", "/api/reviews", OFF)).status, 403],
            ["citizen PATCH /review", (await api("PATCH", `/api/complaints/${c.complaint_id}/review`, CIT, { department_id: 1 })).status, 403],
            ["citizen PATCH status", (await api("PATCH", `/api/complaints/${c.complaint_id}/status`, CIT, { status: "assigned" })).status, [400, 403]],
            ["citizen POST /ai/process", (await api("POST", `/api/ai/process/${c.complaint_id}`, CIT)).status, 403],
            ["citizen PATCH duplicate", (await api("PATCH", `/api/complaints/${c.complaint_id}/duplicates/1`, CIT, { state: "CONFIRMED" })).status, [400, 403, 404]],
        ];
        for (const [name, actual, expected] of checks) {
            const exp = Array.isArray(expected) ? expected.join("|") : expected;
            const pass = Array.isArray(expected) ? expected.includes(actual) : actual === expected;
            record(`3. ${name}`, pass, `status=${exp}`, `status=${actual}`);
        }
    }

    // ---------- 4. Invalid status transitions
    {
        const c = await createComplaint(CIT, { description: mkText("trans"), category: "roads", severity: "low" });
        await analyzeAndRoute(c.complaint_id, { analyzer: async () => ({ confidence: 0.95, needsHumanReview: false, departmentId: 1 }) }); // -> assigned
        const r1 = await api("PATCH", `/api/complaints/${c.complaint_id}/status`, ADM, { status: "resolved" });
        const r2 = await api("PATCH", `/api/complaints/${c.complaint_id}/status`, ADM, { status: "bogus" });
        const after = await getComplaint(ADM, c.complaint_id);
        record("4a. assigned->resolved rejected", r1.status === 400 && after.status === "assigned",
            "400, status stays assigned", `http=${r1.status}, status=${after.status}, msg=${r1.body?.message}`);
        record("4b. invalid status name rejected", r2.status === 400, "400", `http=${r2.status}`);

        const c2 = await createComplaint(CIT, { description: mkText("trans2"), category: "roads", severity: "low" });
        await analyzeAndRoute(c2.complaint_id); // -> under_review
        const r3 = await api("PATCH", `/api/complaints/${c2.complaint_id}/status`, ADM, { status: "in_progress" });
        record("4c. under_review->in_progress rejected (must assign first)", r3.status === 400,
            "400", `http=${r3.status}, msg=${r3.body?.message}`);
    }

    // ---------- 5. Two reviewers at once
    {
        const c = await createComplaint(CIT, { description: mkText("race"), category: "roads", severity: "low" });
        await analyzeAndRoute(c.complaint_id); // under_review
        // Only Administrator can PATCH /status here (operator has no status rights,
        // officer needs dept ownership) — fire two valid admin transitions at once.
        const [r1, r2] = await Promise.all([
            api("PATCH", `/api/complaints/${c.complaint_id}/status`, ADM, { status: "rejected" }),
            api("PATCH", `/api/complaints/${c.complaint_id}/status`, ADM, { status: "duplicate" }),
        ]);
        const codes = [r1.status, r2.status].sort();
        const after = await getComplaint(ADM, c.complaint_id);
        const ok = codes[0] === 200 && codes[1] >= 400 && ["rejected", "duplicate"].includes(after.status);
        record("5. Concurrent reviewers: second fails, no overwrite", ok,
            "one 200 + one 4xx, final status = winner's choice",
            `codes=${codes}, final=${after.status}`);
    }

    // ---------- 6. Duplicate confirm & dismiss
    {
        const text = `প-ai test-${RUN} গ্যাস লাইন থেকে গ্যাস লিক হচ্ছে রান্নাঘরে তীব্র গন্ধ`; // unique-ish but similar pair below
        const a = await createComplaint(CIT, { description: text, category: "roads", location_text: `DupLoc-${RUN}`, severity: "high" });
        const b = await createComplaint(CIT, { description: text.replace("প-ai", "পাইপ"), category: "roads", location_text: `DupLoc-${RUN}`, severity: "high" });
        // b should have auto-suggested a
        const dupsB = (await api("GET", `/api/complaints/${b.complaint_id}/duplicates`, OPT)).body.data;
        const link = dupsB.find((d) => d.state === "SUGGESTED");
        record("6a. Duplicate auto-suggested on submit", !!link, "SUGGESTED link exists", `links=${dupsB.length}, state=${link?.state}, sim=${link?.similarity}`);

        if (link) {
            const conf = await api("PATCH", `/api/complaints/${b.complaint_id}/duplicates/${link.duplicate_id}`, OPT, { state: "CONFIRMED" });
            record("6b. Reviewer confirms duplicate", conf.status === 200 && conf.body?.data?.state === "CONFIRMED",
                "200 + state=CONFIRMED", `http=${conf.status}, state=${conf.body?.data?.state}`);
        }
        // dismiss path on a second pair
        const c1 = await createComplaint(CIT, { description: `dismiss test ${RUN} রাস্তার গর্ত vodro`, category: "roads", location_text: `DisLoc-${RUN}`, severity: "low" });
        const c2 = await createComplaint(CIT, { description: `dismiss test ${RUN} রাস্তার গর্ত vhalo`, category: "roads", location_text: `DisLoc-${RUN}`, severity: "low" });
        const dups = (await api("GET", `/api/complaints/${c2.complaint_id}/duplicates`, OPT)).body.data;
        const l2 = dups.find((d) => d.state === "SUGGESTED");
        if (l2) {
            const dis = await api("PATCH", `/api/complaints/${c2.complaint_id}/duplicates/${l2.duplicate_id}`, ADM, { state: "DISMISSED" });
            record("6c. Reviewer dismisses duplicate", dis.status === 200 && dis.body?.data?.state === "DISMISSED",
                "200 + state=DISMISSED", `http=${dis.status}, state=${dis.body?.data?.state}`);
        } else {
            record("6c. Reviewer dismisses duplicate", false, "SUGGESTED link exists", "no suggestion generated");
        }
    }

    // ---------- 7. AI service failure -> human review
    {
        const c = await createComplaint(CIT, { description: mkText("aifail"), category: "roads", severity: "medium" });
        const res = await analyzeAndRoute(c.complaint_id, {
            analyzer: async () => { throw new Error("simulated AI outage"); },
        });
        const after = await getComplaint(ADM, c.complaint_id);
        const ok = res.aiFailed === true && after.status === "under_review"
            && res.persisted?.needs_human_review === true;
        record("7. AI failure -> complaint goes to human review", ok,
            "aiFailed=true, status=under_review, needs_human_review=true",
            `aiFailed=${res.aiFailed}, status=${after.status}, needsReview=${res.persisted?.needs_human_review}`);
    }

    // ---------- summary
    const pass = results.filter((r) => r.pass).length;
    console.log(`\n===== ${pass}/${results.length} passed =====`);
    await pool.end();
    process.exit(results.every((r) => r.pass) ? 0 : 1);
}

main().catch(async (e) => { console.error("E2E crashed:", e); await pool.end(); process.exit(2); });
