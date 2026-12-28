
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

const startServer = async () => {
    try {
        // Uploads directory must exist before multer writes to it
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });

        // Verify database connection before starting server
        await pool.query("SELECT 1");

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
