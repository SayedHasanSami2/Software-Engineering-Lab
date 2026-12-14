const express = require("express");
const db = require("../config/db");

const router = express.Router();

// Public live map — returns ONLY non-personal fields
const MAP_FIELDS = `reference_code, category, status, location_text, latitude, longitude`;

router.get("/map", async (req, res) => {
    try {
        const result = await db.query(
            `SELECT ${MAP_FIELDS} FROM complaints
             WHERE (latitude IS NOT NULL AND longitude IS NOT NULL) OR location_text IS NOT NULL
             ORDER BY created_at DESC LIMIT 500`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("Public map failed:", error);
        res.status(500).json({ success: false, message: "Failed to load map data" });
    }
});

// Public tracking by reference code — same limited fields, no personal data
router.get("/track/:code", async (req, res) => {
    try {
        const result = await db.query(
            `SELECT ${MAP_FIELDS} FROM complaints WHERE reference_code = $1`,
            [req.params.code.trim().toUpperCase()]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "No complaint found with that number" });
        }
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Public track failed:", error);
        res.status(500).json({ success: false, message: "Failed to track complaint" });
    }
});

module.exports = router;
