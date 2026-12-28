// Interactive admin account creator.
// Usage: node scripts/create-admin.js
require("dotenv").config();
const readline = require("readline");
const bcrypt = require("bcryptjs");
const { pool } = require("../src/config/db");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

(async () => {
    try {
        const fullName = (await ask("Admin full name: ")).trim();
        const identifier = (await ask("Email or phone: ")).trim();
        const password = await ask("Password (min 8 chars): ");
        const isEmail = identifier.includes("@");

        if (!fullName || !identifier || password.length < 8) {
            throw new Error("Invalid input — name, identifier and a password of 8+ characters are required.");
        }

        const role = await pool.query("SELECT role_id FROM roles WHERE role_name = 'Administrator'");
        if (role.rows.length === 0) {
            throw new Error("Administrator role not found — run the schema seed first.");
        }

        const existing = await pool.query(
            isEmail
                ? "SELECT user_id FROM users WHERE email = $1"
                : "SELECT user_id FROM users WHERE phone = $1",
            [identifier]
        );
        if (existing.rows.length > 0) {
            throw new Error("This email/phone is already registered.");
        }

        const hash = await bcrypt.hash(password, 10);
        const result = await pool.query(
            `INSERT INTO users (full_name, phone, email, password_hash, role_id)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING user_id, full_name`,
            [
                fullName,
                isEmail ? null : identifier,
                isEmail ? identifier : null,
                hash,
                role.rows[0].role_id,
            ]
        );

        console.log(`Admin created: ${result.rows[0].full_name} (user_id ${result.rows[0].user_id})`);
    } catch (error) {
        console.error("Failed:", error.message);
        process.exitCode = 1;
    } finally {
        rl.close();
        await pool.end();
    }
})();
