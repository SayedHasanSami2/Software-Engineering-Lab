const db = require("../config/db");
const { decideRouting, PENDING_REVIEW_STATUS } = require("../lib/routing");
const { computeUrgency } = require("../services/urgency.service");

// GET /api/reviews — pending review queue.
// Pending = intake statuses only: submitted | ai_analysis | under_review.
// (Reviewed/rejected/duplicate complaints must not reappear just because
// their latest AI analysis still carries needs_human_review.)
// Sorted by urgency_score DESC (highest first), paginated, filterable by category/department.
const listPendingReviews = async (req, res) => {
    try {
        const conditions = ["c.status IN ('submitted','ai_analysis','under_review')"];
        const params = [];

        if (req.query.category) {
            params.push(req.query.category);
            conditions.push(`c.category = $${params.length}`);
        }
        if (req.query.department_id != null && req.query.department_id !== "") {
            const deptId = Number.parseInt(req.query.department_id, 10);
            if (!Number.isInteger(deptId) || deptId <= 0) {
                return res.status(400).json({ success: false, message: "department_id must be a positive integer" });
            }
            params.push(deptId);
            conditions.push(`c.department_id = $${params.length}`);
        }

        const where = `WHERE ${conditions.join(" AND ")}`;
        const from = `FROM complaints c
             LEFT JOIN departments d ON d.department_id = c.department_id
             LEFT JOIN users u ON u.user_id = c.citizen_id
             LEFT JOIN LATERAL (
                 SELECT * FROM complaint_ai_analysis aa
                 WHERE aa.complaint_id = c.complaint_id
                 ORDER BY aa.created_at DESC LIMIT 1
             ) a ON TRUE
             ${where}`;

        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
        const offset = (page - 1) * limit;

        const countResult = await db.query(`SELECT COUNT(*)::int AS total ${from}`, params);
        const total = countResult.rows[0].total;

        const result = await db.query(
            `SELECT c.complaint_id, c.reference_code, c.category, c.description, c.transcript,
                    c.location_text, c.severity, c.status, c.created_at,
                    d.name AS department_name, u.full_name AS citizen_name,
                    a.analysis_id, a.confidence, a.urgency_score, a.needs_human_review,
                    a.reason, a.department_id AS ai_department_id
             ${from}
             ORDER BY a.urgency_score DESC NULLS LAST, c.created_at DESC
             LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
            [...params, limit, offset]
        );

        // Effective urgency: AI score when present, else severity+keyword fallback
        const rows = result.rows.map((r) => ({
            ...r,
            urgency_score: r.urgency_score ?? computeUrgency({
                severity: r.severity,
                text: [r.description, r.transcript].filter(Boolean).join(" "),
            }),
        }));

        res.json({
            success: true,
            data: rows,
            pagination: {
                page,
                pageSize: limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        });
    } catch (error) {
        console.error("List reviews failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch review queue" });
    }
};

// routeComplaint — apply routing decision for a complaint's latest AI analysis.
// Auto-assign uses the same update pattern as PATCH /complaints/:id/assign.
// Returns { decision, applied } — applied=false means it stays pending review.
const routeComplaint = async (complaintId, analysis = {}) => {
    const { decision, reason } = decideRouting(analysis);

    if (decision !== "auto_assign") {
        // Ensure the complaint sits in the review queue
        await db.query(
            `UPDATE complaints SET status = $1, updated_at = CURRENT_TIMESTAMP
             WHERE complaint_id = $2 AND status IN ('submitted','ai_analysis','under_review')`,
            [PENDING_REVIEW_STATUS, complaintId]
        );
        return { decision, reason, applied: false };
    }

    const existing = await db.query(
        "SELECT status FROM complaints WHERE complaint_id = $1",
        [complaintId]
    );
    if (existing.rows.length === 0) return { decision, reason, applied: false, error: "not_found" };
    const fromStatus = existing.rows[0].status;

    const result = await db.query(
        `UPDATE complaints
         SET department_id = $1,
             status = CASE WHEN status IN ('submitted','ai_analysis','under_review') THEN 'assigned' ELSE status END,
             updated_at = CURRENT_TIMESTAMP
         WHERE complaint_id = $2
         RETURNING *`,
        [analysis.departmentId, complaintId]
    );
    if (result.rows.length === 0) return { decision, reason, applied: false, error: "not_found" };

    await db.query(
        `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
         VALUES ($1, $2, $3, NULL, $4)`,
        [complaintId, fromStatus, result.rows[0].status, `AI auto-assigned: ${reason}`]
    );
    await db.query(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
         VALUES (NULL, 'AI_AUTO_ASSIGN', 'complaint', $1, $2)`,
        [complaintId, JSON.stringify({ department_id: analysis.departmentId, confidence: analysis.confidence })]
    );

    return { decision, reason, applied: true };
};

module.exports = { listPendingReviews, routeComplaint };
