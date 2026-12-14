// Seed staff accounts (admin, officer, operator) for local development.
// Citizens self-register via the app — do NOT seed them here.
// Usage: node scripts/seed-users.js
require("dotenv").config();
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
});

const ACCOUNTS = [
    { full_name: "System Admin", phone: "01700000000", email: "admin@voicedesk.bd", password: "admin123", role_name: "Administrator" },
    { full_name: "Roads Officer", phone: "01700000002", email: "roads@voicedesk.bd", password: "officer123", role_name: "Department Officer", department: "Roads & Highways" },
    { full_name: "Water Officer", phone: "01700000004", email: "water@voicedesk.bd", password: "officer123", role_name: "Department Officer", department: "Water Supply" },
    { full_name: "Help Desk Operator", phone: "01700000003", email: "operator@voicedesk.bd", password: "operator123", role_name: "Operator" },
];

(async () => {
    for (const acc of ACCOUNTS) {
        const role = await pool.query("SELECT role_id FROM roles WHERE role_name = $1", [acc.role_name]);
        if (role.rows.length === 0) {
            console.log(`SKIP ${acc.phone}: role '${acc.role_name}' not found`);
            continue;
        }

        let departmentId = null;
        if (acc.department) {
            const dept = await pool.query("SELECT department_id FROM departments WHERE name = $1", [acc.department]);
            departmentId = dept.rows[0]?.department_id || null;
        }

        const hash = await bcrypt.hash(acc.password, 10);
        const result = await pool.query(
            `INSERT INTO users (full_name, phone, email, password_hash, role_id, department_id)
             VALUES ($1, $2, $3, $4, $5, $6)
             ON CONFLICT (phone) DO UPDATE
                SET password_hash = EXCLUDED.password_hash,
                    email = EXCLUDED.email,
                    role_id = EXCLUDED.role_id,
                    department_id = EXCLUDED.department_id,
                    is_active = TRUE
             RETURNING user_id, full_name`,
            [acc.full_name, acc.phone, acc.email, hash, role.rows[0].role_id, departmentId]
        );
        console.log(`OK ${acc.phone} (${acc.role_name}) -> user_id ${result.rows[0].user_id}`);
    }
    await pool.end();
})().catch((e) => {
    console.error("Seed failed:", e.message);
    process.exit(1);
});
