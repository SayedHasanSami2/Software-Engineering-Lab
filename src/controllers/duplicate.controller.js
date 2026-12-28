const db = require("../config/db");
const { suggestDuplicates } = require("../services/duplicate.service");

const STAFF_ROLES = ["Operator", "Administrator", "Department Officer"];

const canViewComplaint = async (req, complaint) => {
    if (complaint.citizen_id === req.user.user_id) return true;
    if (req.user.role_name === "Department Officer" && complaint.department_id === req.user.department_id) return true;
    return STAFF_ROLES.includes(req.user.role_name);
};

const loadComplaint = async (id) => {
    const r = await db.query("SELECT * FROM complaints WHERE complaint_id = $1", [id]);
    return r.rows[0] || null;
};

// GET /api/complaints/:id/duplicates — duplicate links with the other complaint's info
const listDuplicates = async (req, res) => {
    try {
        const complaint = await loadComplaint(req.params.id);
        if (!complaint) return res.status(404).json({ success: false, message: "Complaint not found" });
        if (!(await canViewComplaint(req, complaint))) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }

        const result = await db.query(
            `SELECT d.duplicate_id, d.similarity, d.state, d.created_at,
                    CASE WHEN d.complaint_id = $1 THEN d.duplicate_of_id ELSE d.complaint_id END AS other_id,
                    oc.reference_code AS other_reference_code, oc.category AS other_category,
                    oc.description AS other_description, oc.status AS other_status,
                    oc.location_text AS other_location_text
             FROM complaint_duplicates d
             JOIN complaints oc ON oc.complaint_id =
                 CASE WHEN d.complaint_id = $1 THEN d.duplicate_of_id ELSE d.complaint_id END
             WHERE d.complaint_id = $1 OR d.duplicate_of_id = $1
             ORDER BY d.state = 'SUGGESTED' DESC, d.similarity DESC`,
            [req.params.id]
        );

        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("List duplicates failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch duplicates" });
    }
};

// PATCH /api/complaints/:id/duplicates/:linkId — reviewer confirms or dismisses a suggestion
const updateDuplicateState = async (req, res) => {
    try {
        if (!["Operator", "Administrator"].includes(req.user.role_name)) {
            return res.status(403).json({ success: false, message: "Only reviewers (Operator/Administrator) can resolve duplicate suggestions" });
        }

        const state = String(req.body?.state || "").toUpperCase();
        if (!["CONFIRMED", "DISMISSED"].includes(state)) {
            return res.status(400).json({ success: false, message: "state must be CONFIRMED or DISMISSED" });
        }

        const result = await db.query(
            `UPDATE complaint_duplicates SET state = $1
             WHERE duplicate_id = $2 AND (complaint_id = $3 OR duplicate_of_id = $3)
             RETURNING *`,
            [state, req.params.linkId, req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Duplicate link not found for this complaint" });
        }

        await db.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'DUPLICATE_REVIEW', 'complaint_duplicate', $2, $3)`,
            [req.user.user_id, result.rows[0].duplicate_id,
             JSON.stringify({ complaint_id: Number(req.params.id), state })]
        );

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Update duplicate state failed:", error);
        res.status(500).json({ success: false, message: "Failed to update duplicate state" });
    }
};

// POST /api/complaints/:id/duplicates/scan — run detection on demand (Operator/Admin)
const scanDuplicates = async (req, res) => {
    try {
        if (!["Operator", "Administrator"].includes(req.user.role_name)) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }
        const complaint = await loadComplaint(req.params.id);
        if (!complaint) return res.status(404).json({ success: false, message: "Complaint not found" });

        const suggestions = await suggestDuplicates(complaint);
        res.json({ success: true, data: suggestions, count: suggestions.length });
    } catch (error) {
        console.error("Scan duplicates failed:", error);
        res.status(500).json({ success: false, message: "Failed to scan for duplicates" });
    }
};

module.exports = { listDuplicates, updateDuplicateState, scanDuplicates };
