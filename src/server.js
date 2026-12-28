
require("dotenv").config();

if (!process.env.JWT_SECRET) {
    console.error("JWT_SECRET environment variable is required — refusing to start");
    process.exit(1);
}

const fs = require("fs");
const path = require("path");
const app = require("./app");
const { pool } = require("./config/db");

const PORT = process.env.PORT || 5000;
const UPLOAD_DIR = path.join(__dirname, "..", "uploads");
const MIGRATIONS_DIR = path.join(__dirname, "..", "database", "migrations");

// Refuse to serve traffic when database/migrations has files that
// schema_migrations does not record — otherwise every authenticated
// request fails with missing-column errors.
const checkPendingMigrations = async () => {
    const files = fs.readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith(".up.sql"))
        .sort();
    if (files.length === 0) return;

    const tracker = await pool.query("SELECT to_regclass('schema_migrations') AS t");
    const applied = tracker.rows[0].t
        ? new Set((await pool.query("SELECT filename FROM schema_migrations")).rows.map((r) => r.filename))
        : new Set();

    const pending = files.filter((f) => !applied.has(f));
    if (pending.length > 0) {
        console.error(`Pending database migrations: ${pending.join(", ")}`);
        console.error("Run `npm run db:setup` before starting the server.");
        process.exit(1);
    }
};

const startServer = async () => {
    try {
        // Uploads directory must exist before multer writes to it
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });

        // Verify database connection before starting server
        await pool.query("SELECT 1");

        await checkPendingMigrations();

        console.log("PostgreSQL database connected!");

        app.listen(PORT, () => {
            console.log(
                `VoiceDesk API running at http://localhost:${PORT}`
            );
        });

    } catch (error) {
        console.error("Failed to start server:", error.message);
        process.exit(1);
    }
};

startServer();

// Graceful shutdown
const shutdown = async () => {
    console.log("Shutting down server...");
    await pool.end();
    process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
