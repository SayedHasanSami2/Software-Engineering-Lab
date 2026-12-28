const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.get("/", async (req, res) => {
    try {
        // Dropdowns only ever see active departments (soft-deleted ones are hidden)
        const result = await db.query("SELECT * FROM departments WHERE is_active = TRUE ORDER BY name");
        res.json({ success: true, data: result.rows });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to fetch departments" });
    }
});

module.exports = router;
