// db:setup — apply database/schema.sql then pending migrations in order.
// Safe to re-run: schema.sql is idempotent (IF NOT EXISTS) and applied
// migrations are tracked in schema_migrations.
//
// Rule going forward: NEW schema changes go in database/migrations/NNN_*.up.sql
// (+ matching .down.sql), never by editing schema.sql alone.

const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: false } : false,
});

const ROOT = path.join(__dirname, "..");
const SCHEMA_FILE = path.join(ROOT, "database", "schema.sql");
const MIGRATIONS_DIR = path.join(ROOT, "database", "migrations");

const runSqlFile = async (file) => {
    // node-pg simple query protocol accepts multi-statement scripts
    await pool.query(fs.readFileSync(file, "utf8"));
};

(async () => {
    try {
        // 1. Base schema (idempotent)
        console.log("Applying database/schema.sql ...");
        await runSqlFile(SCHEMA_FILE);

        // 2. Migrations tracker
        await pool.query(
            `CREATE TABLE IF NOT EXISTS schema_migrations (
                filename    VARCHAR(255) PRIMARY KEY,
                applied_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`
        );

        // 3. Pending migrations, filename order
        const files = fs.readdirSync(MIGRATIONS_DIR)
            .filter((f) => f.endsWith(".up.sql"))
            .sort();

        for (const file of files) {
            const done = await pool.query(
                "SELECT 1 FROM schema_migrations WHERE filename = $1", [file]
            );
            if (done.rows.length > 0) {
                console.log(`skip    ${file} (already applied)`);
                continue;
            }
            console.log(`apply   ${file} ...`);
            await runSqlFile(path.join(MIGRATIONS_DIR, file));
            await pool.query("INSERT INTO schema_migrations (filename) VALUES ($1)", [file]);
            console.log(`ok      ${file}`);
        }

        console.log("db:setup complete");
    } catch (err) {
        console.error("db:setup failed:", err.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
})();
