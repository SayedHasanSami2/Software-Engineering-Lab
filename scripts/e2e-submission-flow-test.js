// E2E: citizen voice-complaint flow (transcript path), operator on-behalf,
// AI failure -> human review. Run: node scripts/e2e-submission-flow-test.js
// NOTE: voice STT itself needs GEMINI_API_KEY — covered separately (see report).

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
    results.push({ name, pass });
    console.log(`${pass ? "PASS" : "FAIL"}  ${name}\n      expected: ${expected}\n      actual:   ${actual}`);
};

const api = async (method, path, token, body) => {
    const res = await fetch(`${BASE}${path}`, {
        method,
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body ? JSON.stringify(body) : undefined,
    });
    let json = null;
    try { json = await res.json(); } catch {}
    return { status: res.status, body: json };
};

const login = async (id, pw) => (await api("POST", "/api/auth/login", null, { identifier: id, password: pw })).body.token;

let CIT, OPT, ADM, OFF_ROADS, OFF_WATER;
const RUN = Date.now().toString(36);

async function main() {
    CIT = await login("01700000099", "seed123");
    OPT = await login("01700000003", "operator123");
    ADM = await login("01700000000", "admin123");
    OFF_ROADS = await login("01700000002", "officer123");
    OFF_WATER = await login("01700000004", "officer123");

    const depts = (await api("GET", "/api/departments")).body.data;
    const roadsDept = depts.find((d) => /road/i.test(d.name))?.department_id;
    const waterDept = depts.find((d) => /water/i.test(d.name))?.department_id;

    // ---------- A. Citizen submits (post-transcript-edit) -> auto AI pipeline ----------
    const submitted = await api("POST", "/api/complaints", CIT, {
        // stands in for the citizen-edited transcript of a Bengali voice complaint
        description: `E2E-${RUN} চট্টগ্রাম রাস্তায় গ্যাস লিক হচ্ছে, রান্নাঘরে তীব্র গন্ধ আসছে`,
        transcript: `raw voice transcript E2E-${RUN}: চট্টগ্রাম রাস্তায় গ্যাস লিক`,
        category: "roads",
        location_text: `CTG-${RUN}`,
        severity: "high",
    });
    const cid = submitted.body?.data?.complaint_id;
    record("A1. Citizen complaint submitted", submitted.status === 201 && !!cid, "201 + id", `http=${submitted.status}, id=${cid}`);

    // auto pipeline should have run during submit — poll briefly for status
    let detail;
    for (let i = 0; i < 10; i++) {
        detail = (await api("GET", `/api/complaints/${cid}`, CIT)).body.data;
        if (detail.status !== "submitted") break;
        await new Promise((r) => setTimeout(r, 300));
    }
    const ai = detail.ai_analysis;
    const aiFieldsOk = ai && ai.category_id && ai.severity && ai.urgency_score != null
        && ai.confidence != null && ai.needs_human_review != null && ai.location_address != null;
    record("A2. Auto AI analysis persisted on submit", !!ai && aiFieldsOk,
        "ai_analysis row with category/severity/urgency/confidence/location/needs_review",
        ai ? `cat=${ai.category_id} sev=${ai.severity} urg=${ai.urgency_score} conf=${ai.confidence} review=${ai.needs_human_review}` : "no ai_analysis");

    const expectStatus = ai?.confidence >= 0.85 && !ai?.needs_human_review ? "assigned" : "under_review";
    record("A3. Routed by confidence threshold", detail.status === expectStatus,
        `status=${expectStatus} (conf=${ai?.confidence})`, `status=${detail.status}`);

    // ---------- B. /api/ai/analyze returns real urgency (no mock) ----------
    const ana = await api("POST", "/api/ai/analyze", null, { description: "gas leak near school", category: "roads", severity: "high" });
    const urg = ana.body?.data?.urgencyScore;
    record("B1. analyze returns computed urgencyScore", typeof urg === "number" && urg !== 0.4,
        "number != 0.4 (was MOCK_URGENCY_SCORE)", `urgencyScore=${urg}`);

    // ---------- C. Manual review -> assign -> work -> resolve ----------
    if (detail.status === "under_review") {
        const rev = await api("PATCH", `/api/complaints/${cid}/review`, OPT,
            { department_id: roadsDept, note: "e2e: verified gas leak -> roads" });
        record("C1. Reviewer assigns to roads dept", rev.status === 200, "200", `http=${rev.status}`);
    }
    // drive to resolved via valid transitions
    const s1 = await api("PATCH", `/api/complaints/${cid}/status`, OFF_ROADS, { status: "in_progress" });
    const s2 = await api("PATCH", `/api/complaints/${cid}/status`, OFF_ROADS, { status: "resolved" });
    const s3 = await api("PATCH", `/api/complaints/${cid}/status`, CIT, { status: "confirmed" });
    const final = (await api("GET", `/api/complaints/${cid}`, CIT)).body.data;
    record("C2. under_review->assigned->in_progress->resolved->confirmed",
        s1.status === 200 && s2.status === 200 && s3.status === 200 && final.status === "confirmed",
        "all 200, final=confirmed",
        `http=${s1.status},${s2.status},${s3.status} final=${final.status}`);

    // ---------- D. Operator submits on behalf of citizen ----------
    const obo = await api("POST", "/api/complaints", OPT, {
        description: `E2E-${RUN} hydrant vandalism at school gate`,
        category: "water", citizen_id: 15, severity: "medium",
    });
    const ocid = obo.body?.data?.complaint_id;
    const od = (await api("GET", `/api/complaints/${ocid}`, OPT)).body.data;
    record("D1. Operator on-behalf records both ids", obo.status === 201 && od.operator_id != null && od.citizen_id === 15,
        "201, operator_id+citizen_id=15", `http=${obo.status}, op=${od.operator_id}, cit=${od.citizen_id}`);
    record("D2. On-behalf complaint auto-processed", !!od.ai_analysis, "ai_analysis exists", od.ai_analysis ? `conf=${od.ai_analysis.confidence} status=${od.status}` : "none");

    // ---------- E. AI failure -> human review ----------
    const failC = await api("POST", "/api/complaints", CIT, {
        description: `E2E-${RUN} drainage blocked`, category: "drainage", severity: "low",
    });
    const fcid = failC.body?.data?.complaint_id;
    const fres = await analyzeAndRoute(fcid, { analyzer: async () => { throw new Error("LLM timeout"); } });
    const fd = (await api("GET", `/api/complaints/${fcid}`, CIT)).body.data;
    record("E1. AI failure -> human review",
        fres.aiFailed === true && fd.status === "under_review" && fres.persisted?.needs_human_review === true,
        "aiFailed, under_review, needs_human_review=true",
        `aiFailed=${fres.aiFailed} status=${fd.status} review=${fres.persisted?.needs_human_review}`);

    // ---------- F. Voice transcribe endpoint contract (key missing -> 503 expected) ----------
    const tr = await api("POST", "/api/ai/transcribe", CIT, {});
    record("F1. /ai/transcribe without audio -> 400", tr.status === 400, "400", `http=${tr.status}`);

    const pass = results.filter((r) => r.pass).length;
    console.log(`\n===== ${pass}/${results.length} passed =====`);
    await pool.end();
    process.exit(results.every((r) => r.pass) ? 0 : 1);
}

main().catch(async (e) => { console.error("E2E crashed:", e); await pool.end(); process.exit(2); });
