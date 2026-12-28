// Seed AI-module demo data: Bengali complaints covering
//  - high-confidence analysis (auto-assign path)
//  - low-confidence analysis (human review path)
//  - a duplicate pair linked in complaint_duplicates
//  - a gas leak case (critical severity)
// Idempotent: skips complaints whose reference_code already exists.
// Usage: node scripts/seed-ai-data.js
require("dotenv").config();
const bcrypt = require("bcryptjs");
const { pool } = require("../src/config/db");

const CITIZEN = { full_name: "AI Seed Citizen", phone: "01700000099", password: "seed123" };

const COMPLAINTS = [
    {
        reference_code: "VD-SEED-001",
        description: "আমাদের রাস্তার গর্ত বড় হয়ে গেছে, রাতে হাঁটা বিপদজনক।",
        category: "roads",
        location_text: "Mirpur, Dhaka",
        severity: "high",
        analysis: {
            category_id: "roads", department_id: 1, severity: "high",
            urgency_score: 70, confidence: 0.92, location_address: "Mirpur, Dhaka",
            needs_human_review: false,
            reason: "Matched keywords: রাস্তা, গর্ত; similar to roads example complaint",
        },
    },
    {
        reference_code: "VD-SEED-002",
        description: "একটা সমস্যা হয়েছে আমাদের এলাকায়, দয়া করে দেখে করবেন কি করা যায়।",
        category: "other",
        location_text: "Uttara, Dhaka",
        severity: "medium",
        analysis: {
            category_id: "other", department_id: null, severity: "medium",
            urgency_score: 20, confidence: 0.28, location_address: "Uttara, Dhaka",
            needs_human_review: true,
            reason: "No matching knowledge base entries — vague description",
        },
    },
    {
        reference_code: "VD-SEED-003",
        description: "আমাদের রাস্তায় নর্দমা বন্ধ হয়ে গেছে, ময়লা জমছে।",
        category: "drainage",
        location_text: "Farmgate, Dhaka",
        severity: "medium",
        analysis: {
            category_id: "drainage", department_id: 3, severity: "medium",
            urgency_score: 55, confidence: 0.81, location_address: "Farmgate, Dhaka",
            needs_human_review: true,
            reason: "Matched keywords: নর্দমা, ময়লা; confidence below auto-assign threshold",
        },
    },
    {
        reference_code: "VD-SEED-004",
        description: "আমাদের গলিতে নর্দমা বন্ধ হয়ে গেছে, ময়লা জমছে।",
        category: "drainage",
        location_text: "Farmgate, Dhaka",
        severity: "medium",
        analysis: {
            category_id: "drainage", department_id: 3, severity: "medium",
            urgency_score: 55, confidence: 0.80, location_address: "Farmgate, Dhaka",
            needs_human_review: true,
            reason: "Matched keywords: নর্দমা, ময়লা; possible duplicate of VD-SEED-003",
        },
        duplicate_of: "VD-SEED-003",
        similarity: 0.91,
    },
    {
        reference_code: "VD-SEED-005",
        description: "রান্নাঘরের গ্যাস লাইন থেকে গ্যাস লিক হচ্ছে, তীব্র গন্ধ আসছে।",
        category: "other",
        location_text: "Dhanmondi, Dhaka",
        severity: "critical",
        analysis: {
            category_id: "other", department_id: null, severity: "critical",
            urgency_score: 95, confidence: 0.55, location_address: "Dhanmondi, Dhaka",
            needs_human_review: true,
            reason: "Gas leak — no dedicated department in knowledge base; critical severity",
        },
    },
];

(async () => {
    try {
        // Citizen account for seeded complaints
        const role = await pool.query("SELECT role_id FROM roles WHERE role_name = 'Citizen'");
        const hash = await bcrypt.hash(CITIZEN.password, 10);
        const citizen = await pool.query(
            `INSERT INTO users (full_name, phone, password_hash, role_id)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (phone) DO UPDATE SET password_hash = EXCLUDED.password_hash
             RETURNING user_id`,
            [CITIZEN.full_name, CITIZEN.phone, hash, role.rows[0].role_id]
        );
        const citizenId = citizen.rows[0].user_id;
        console.log(`Citizen ready: user_id ${citizenId}`);

        const ids = {};
        for (const c of COMPLAINTS) {
            const existing = await pool.query(
                "SELECT complaint_id FROM complaints WHERE reference_code = $1",
                [c.reference_code]
            );
            if (existing.rows.length > 0) {
                ids[c.reference_code] = existing.rows[0].complaint_id;
                console.log(`SKIP ${c.reference_code} (exists)`);
                continue;
            }
            const ins = await pool.query(
                `INSERT INTO complaints
                    (reference_code, citizen_id, category, description, location_text, severity, status)
                 VALUES ($1, $2, $3, $4, $5, $6, 'under_review')
                 RETURNING complaint_id`,
                [c.reference_code, citizenId, c.category, c.description, c.location_text, c.severity]
            );
            const id = ins.rows[0].complaint_id;
            ids[c.reference_code] = id;

            await pool.query(
                `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
                 VALUES ($1, NULL, 'submitted', $2, 'Complaint submitted')`,
                [id, citizenId]
            );
            await pool.query(
                `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
                 VALUES ($1, 'submitted', 'under_review', $2, 'AI analysis flagged for review')`,
                [id, citizenId]
            );

            const a = c.analysis;
            await pool.query(
                `INSERT INTO complaint_ai_analysis
                    (complaint_id, category_id, department_id, severity, urgency_score,
                     confidence, location_address, needs_human_review, reason)
                 VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
                [id, a.category_id, a.department_id, a.severity, a.urgency_score,
                 a.confidence, a.location_address, a.needs_human_review, a.reason]
            );
            console.log(`OK ${c.reference_code} -> complaint_id ${id}`);
        }

        // Duplicate link (idempotent)
        if (ids["VD-SEED-004"] && ids["VD-SEED-003"]) {
            const dup = COMPLAINTS.find((c) => c.reference_code === "VD-SEED-004");
            await pool.query(
                `INSERT INTO complaint_duplicates (complaint_id, duplicate_of_id, similarity, state)
                 SELECT $1, $2, $3, 'SUGGESTED'
                 WHERE NOT EXISTS (
                     SELECT 1 FROM complaint_duplicates
                     WHERE complaint_id = $1 AND duplicate_of_id = $2
                 )`,
                [ids["VD-SEED-004"], ids["VD-SEED-003"], dup.similarity]
            );
            console.log("Duplicate link VD-SEED-004 -> VD-SEED-003 ensured");
        }

        console.log("Seed complete.");
    } catch (e) {
        console.error("Seed failed:", e.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
})();
