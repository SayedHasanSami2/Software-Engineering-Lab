const db = require("../config/db");
const { normalizeStatus, canTransition } = require("../lib/workflow");
const { suggestDuplicates } = require("../services/duplicate.service");
const { analyzeAndRoute } = require("../services/aiPipeline.service");
const { computeUrgency } = require("../services/urgency.service");

const STATUSES = [
    "submitted", "ai_analysis", "under_review", "assigned",
    "received", "in_progress", "resolved", "confirmed", "reopened",
    "rejected", "duplicate",
];

const generateReference = async () => {
    const year = new Date().getFullYear();
    // Sequence-backed — safe under concurrent submissions (COUNT(*)+1 could collide)
    const seq = await db.query("SELECT nextval('complaint_ref_seq') AS n");
    return `VD-${year}-${String(seq.rows[0].n).padStart(4, "0")}`;
};

// POST /api/complaints — citizen or operator submits a complaint
const createComplaint = async (req, res) => {
    try {
        const { description, category, location_text, latitude, longitude, transcript, audio_file_path, citizen_id, severity } = req.body;

        if (!description || description.trim().length < 5) {
            return res.status(400).json({ success: false, message: "Description is required (min 5 characters)" });
        }

        // Operators can file on behalf of a citizen; citizens always file as themselves
        const targetCitizenId = req.user.role_name === "Operator" && citizen_id
            ? citizen_id
            : req.user.user_id;

        const reference_code = await generateReference();

        const result = await db.query(
            `INSERT INTO complaints
                (reference_code, citizen_id, operator_id, category, description, transcript,
                 location_text, latitude, longitude, audio_file_path, severity, status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'submitted')
             RETURNING *`,
            [
                reference_code, targetCitizenId,
                req.user.role_name === "Operator" ? req.user.user_id : null,
                category || null, description.trim(), transcript || null,
                location_text || null, latitude || null, longitude || null,
                audio_file_path || null,
                ["low", "medium", "high", "critical"].includes(severity) ? severity : "medium",
            ]
        );

        const complaint = result.rows[0];

        await db.query(
            `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
             VALUES ($1, NULL, 'submitted', $2, 'Complaint submitted')`,
            [complaint.complaint_id, req.user.user_id]
        );

        await db.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id)
             VALUES ($1, 'COMPLAINT_SUBMIT', 'complaint', $2)`,
            [req.user.user_id, complaint.complaint_id]
        );

        // Photos attached at submission are stored as evidence
        if (req.files && req.files.length > 0) {
            for (const file of req.files) {
                await db.query(
                    `INSERT INTO complaint_evidence (complaint_id, file_path, file_type, uploaded_by)
                     VALUES ($1, $2, $3, $4)`,
                    [complaint.complaint_id, `/uploads/${file.filename}`, file.mimetype, req.user.user_id]
                );
            }
        }

        // Suggest possible duplicates (non-fatal — never block submission)
        try {
            await suggestDuplicates(complaint);
        } catch (dupErr) {
            console.error("Duplicate suggestion failed:", dupErr);
        }

        // Run AI analysis + routing (non-fatal — failure lands in human review)
        try {
            await analyzeAndRoute(complaint.complaint_id);
        } catch (aiErr) {
            console.error("Auto AI pipeline failed:", aiErr);
        }

        // Return the post-routing row — AI analysis may have changed
        // status (submitted -> under_review/assigned) and department_id
        const fresh = await db.query(
            "SELECT * FROM complaints WHERE complaint_id = $1",
            [complaint.complaint_id]
        );

        res.status(201).json({ success: true, data: fresh.rows[0] || complaint });
    } catch (error) {
        console.error("Create complaint failed:", error);
        res.status(500).json({ success: false, message: "Failed to submit complaint" });
    }
};

// GET /api/complaints — citizens see own; officers see their department's; admin sees all
const listComplaints = async (req, res) => {
    try {
        let where = "";
        const params = [];

        if (req.user.role_name === "Citizen") {
            params.push(req.user.user_id);
            where = `WHERE c.citizen_id = $${params.length}`;
        } else if (req.user.role_name === "Department Officer") {
            params.push(req.user.department_id);
            where = `WHERE c.department_id = $${params.length}`;
        }

        const result = await db.query(
            `SELECT c.*, d.name AS department_name, u.full_name AS citizen_name,
                    a.urgency_score AS ai_urgency_score
             FROM complaints c
             LEFT JOIN departments d ON d.department_id = c.department_id
             LEFT JOIN users u ON u.user_id = c.citizen_id
             LEFT JOIN LATERAL (
                 SELECT urgency_score FROM complaint_ai_analysis aa
                 WHERE aa.complaint_id = c.complaint_id
                 ORDER BY aa.created_at DESC LIMIT 1
             ) a ON TRUE
             ${where}
             ORDER BY c.created_at DESC
             LIMIT 200`,
            params
        );

        // Effective urgency per row: AI score when present, else severity+keyword fallback
        const rows = result.rows.map((r) => ({
            ...r,
            urgency_score: computeUrgency({
                urgencyScore: r.ai_urgency_score,
                severity: r.severity,
                text: [r.description, r.transcript, r.location_text].filter(Boolean).join(" "),
            }),
        }));

        res.json({ success: true, data: rows });
    } catch (error) {
        console.error("List complaints failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch complaints" });
    }
};

// GET /api/complaints/:id — owner, assigned department, operator or admin
const getComplaint = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT c.*, d.name AS department_name, u.full_name AS citizen_name,
                    cu.full_name AS officer_name
             FROM complaints c
             LEFT JOIN departments d ON d.department_id = c.department_id
             LEFT JOIN users u ON u.user_id = c.citizen_id
             LEFT JOIN users cu ON cu.user_id = c.assigned_officer_id
             WHERE c.complaint_id = $1`,
            [req.params.id]
        );

        const complaint = result.rows[0];
        if (!complaint) {
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }

        const isOwner = complaint.citizen_id === req.user.user_id;
        const isDept = req.user.role_name === "Department Officer" && complaint.department_id === req.user.department_id;
        const isStaff = ["Operator", "Administrator"].includes(req.user.role_name);

        if (!isOwner && !isDept && !isStaff) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }

        const history = await db.query(
            `SELECT h.*, u.full_name AS changed_by_name
             FROM complaint_status_history h
             LEFT JOIN users u ON u.user_id = h.changed_by
             WHERE h.complaint_id = $1 ORDER BY h.changed_at`,
            [req.params.id]
        );

        const evidence = await db.query(
            `SELECT e.*, u.full_name AS uploaded_by_name
             FROM complaint_evidence e
             LEFT JOIN users u ON u.user_id = e.uploaded_by
             WHERE e.complaint_id = $1 ORDER BY e.uploaded_at`,
            [req.params.id]
        );

        // Latest AI analysis (complaint_ai_analysis is append-only)
        const aiAnalysis = await db.query(
            `SELECT * FROM complaint_ai_analysis
             WHERE complaint_id = $1 ORDER BY created_at DESC LIMIT 1`,
            [req.params.id]
        );

        // Linked duplicates (both directions resolved to reference codes)
        const duplicates = await db.query(
            `SELECT d.duplicate_id, d.similarity, d.state, d.created_at,
                    CASE WHEN d.complaint_id = $1 THEN d.duplicate_of_id ELSE d.complaint_id END AS other_id,
                    oc.reference_code AS other_reference_code
             FROM complaint_duplicates d
             JOIN complaints oc ON oc.complaint_id =
                 CASE WHEN d.complaint_id = $1 THEN d.duplicate_of_id ELSE d.complaint_id END
             WHERE d.complaint_id = $1 OR d.duplicate_of_id = $1`,
            [req.params.id]
        );

        res.json({
            success: true,
            data: {
                ...complaint,
                history: history.rows,
                evidence: evidence.rows,
                ai_analysis: aiAnalysis.rows[0] || null,
                duplicates: duplicates.rows,
            },
        });
    } catch (error) {
        console.error("Get complaint failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch complaint" });
    }
};

// PATCH /api/complaints/:id/status — workflow transitions only.
// Staff (officer own-dept / admin): under_review->assigned|rejected|duplicate,
//   assigned->in_progress|rejected, in_progress->resolved|rejected, resolved->in_progress.
// Citizen (own complaint): resolved->confirmed, confirmed->reopened.
// Status update + history + audit run in one transaction; the UPDATE is
// guarded by the expected current status so a concurrent change fails with 409.
const updateStatus = async (req, res) => {
    const client = await db.pool.connect();
    try {
        const { note } = req.body;
        const toStatus = normalizeStatus(req.body.status);

        if (!toStatus) {
            return res.status(400).json({ success: false, message: `Invalid status. Allowed: ${STATUSES.join(", ")}` });
        }

        const existing = await client.query("SELECT * FROM complaints WHERE complaint_id = $1", [req.params.id]);
        const complaint = existing.rows[0];
        if (!complaint) {
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }

        const isCitizen = req.user.role_name === "Citizen";
        const citizenActions = isCitizen && complaint.citizen_id === req.user.user_id;
        const isOfficer = req.user.role_name === "Department Officer" && complaint.department_id === req.user.department_id;
        const isAdmin = req.user.role_name === "Administrator";
        // Operators may only reject or mark duplicate while a complaint awaits review
        const isOperatorReview =
            req.user.role_name === "Operator" &&
            complaint.status === "under_review" &&
            ["rejected", "duplicate"].includes(toStatus);

        if (!citizenActions && !isOfficer && !isAdmin && !isOperatorReview) {
            return res.status(403).json({ success: false, message: "You cannot change this complaint's status" });
        }

        const transition = canTransition(complaint.status, toStatus, { citizen: isCitizen });
        if (!transition.ok) {
            return res.status(400).json({ success: false, message: transition.reason });
        }

        // Assigning requires a department on the complaint
        if (toStatus === "assigned" && !complaint.department_id) {
            return res.status(400).json({ success: false, message: "Complaint has no department assigned yet" });
        }

        await client.query("BEGIN");

        // Optimistic concurrency: only succeeds if status is still what we read
        const updated = await client.query(
            `UPDATE complaints SET status = $1, updated_at = CURRENT_TIMESTAMP
             WHERE complaint_id = $2 AND status = $3
             RETURNING complaint_id`,
            [toStatus, req.params.id, complaint.status]
        );
        if (updated.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({ success: false, message: "Complaint was modified by another request — refresh and retry" });
        }

        await client.query(
            `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
             VALUES ($1, $2, $3, $4, $5)`,
            [req.params.id, complaint.status, toStatus, req.user.user_id, note || null]
        );

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'STATUS_UPDATE', 'complaint', $2, $3)`,
            [req.user.user_id, req.params.id, JSON.stringify({ from: complaint.status, to: toStatus })]
        );

        await client.query("COMMIT");
        res.json({ success: true, message: `Status updated to ${toStatus}`, data: { from: complaint.status, to: toStatus } });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Update status failed:", error);
        res.status(500).json({ success: false, message: "Failed to update status" });
    } finally {
        client.release();
    }
};

// PATCH /api/complaints/:id/review — reviewer corrects category/department, then assigns.
// Allowed from pre-assignment statuses (submitted/ai_analysis/under_review).
// Writes complaint_reviews + status history + audit in one transaction (row locked).
const reviewComplaint = async (req, res) => {
    const client = await db.pool.connect();
    try {
        if (!["Operator", "Administrator"].includes(req.user.role_name)) {
            return res.status(403).json({ success: false, message: "Only reviewers (Operator/Administrator) can review complaints" });
        }

        const { category, department_id, officer_id, note } = req.body || {};
        const hasCorrection = category !== undefined || department_id !== undefined || officer_id !== undefined;
        if (!hasCorrection && !note) {
            return res.status(400).json({ success: false, message: "Provide category, department_id, officer_id or note" });
        }

        await client.query("BEGIN");
        const existing = await client.query(
            "SELECT * FROM complaints WHERE complaint_id = $1 FOR UPDATE",
            [req.params.id]
        );
        const complaint = existing.rows[0];
        if (!complaint) {
            await client.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }

        if (!["submitted", "ai_analysis", "under_review"].includes(complaint.status)) {
            await client.query("ROLLBACK");
            return res.status(400).json({ success: false, message: `Cannot review a complaint in '${complaint.status}' status` });
        }

        const newDepartmentId = department_id !== undefined ? department_id : complaint.department_id;
        if (department_id !== undefined) {
            const dept = await client.query("SELECT department_id FROM departments WHERE department_id = $1 AND is_active = TRUE", [department_id]);
            if (dept.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Invalid or inactive department_id" });
            }
        }
        if (!newDepartmentId) {
            await client.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "department_id is required to assign the complaint" });
        }

        const newCategory = category !== undefined ? (category === null ? null : String(category).trim() || null) : complaint.category;

        const updated = await client.query(
            `UPDATE complaints
             SET category = $1,
                 department_id = $2,
                 assigned_officer_id = COALESCE($3, assigned_officer_id),
                 status = 'assigned',
                 requires_review = FALSE,
                 updated_at = CURRENT_TIMESTAMP
             WHERE complaint_id = $4
             RETURNING *`,
            [newCategory, newDepartmentId, officer_id || null, req.params.id]
        );

        await client.query(
            `INSERT INTO complaint_reviews
                (complaint_id, reviewer_id, old_category, new_category, old_department_id, new_department_id, note)
             VALUES ($1,$2,$3,$4,$5,$6,$7)`,
            [req.params.id, req.user.user_id, complaint.category, newCategory,
             complaint.department_id, newDepartmentId, note || null]
        );

        await client.query(
            `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
             VALUES ($1, $2, 'assigned', $3, $4)`,
            [req.params.id, complaint.status, req.user.user_id, note ? `Review: ${note}` : "Manual review assignment"]
        );

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'COMPLAINT_REVIEW', 'complaint', $2, $3)`,
            [req.user.user_id, req.params.id, JSON.stringify({
                from_status: complaint.status, to_status: "assigned",
                old_category: complaint.category, new_category: newCategory,
                old_department_id: complaint.department_id, new_department_id: newDepartmentId,
            })]
        );

        await client.query("COMMIT");
        res.json({ success: true, data: updated.rows[0] });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Review complaint failed:", error);
        res.status(500).json({ success: false, message: "Failed to review complaint" });
    } finally {
        client.release();
    }
};

// PATCH /api/complaints/:id/assign — admin/officer assigns department + officer.
// Officers may only touch complaints in their own department and may only
// assign them to their own department. Writes status history (when the
// status actually changes) and an audit log entry in one transaction.
const assignComplaint = async (req, res) => {
    const client = await db.pool.connect();
    try {
        const { department_id, officer_id } = req.body;

        if (!["Administrator", "Department Officer", "Operator"].includes(req.user.role_name)) {
            return res.status(403).json({ success: false, message: "Forbidden" });
        }
        if (!department_id) {
            return res.status(400).json({ success: false, message: "department_id is required" });
        }

        await client.query("BEGIN");

        const existing = await client.query(
            "SELECT * FROM complaints WHERE complaint_id = $1 FOR UPDATE",
            [req.params.id]
        );
        const complaint = existing.rows[0];
        if (!complaint) {
            await client.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }

        const isAdmin = req.user.role_name === "Administrator";
        // Admins may reassign any non-terminal complaint; terminal states
        // (resolved/confirmed/rejected/duplicate) are final.
        const TERMINAL = ["resolved", "confirmed", "rejected", "duplicate"];
        if (isAdmin && TERMINAL.includes(complaint.status)) {
            await client.query("ROLLBACK");
            return res.status(400).json({ success: false, message: `Cannot reassign a complaint in '${complaint.status}' status` });
        }

        if (req.user.role_name === "Department Officer") {
            if (complaint.department_id !== req.user.department_id) {
                await client.query("ROLLBACK");
                return res.status(403).json({ success: false, message: "You can only assign complaints in your own department" });
            }
            if (Number(department_id) !== req.user.department_id) {
                await client.query("ROLLBACK");
                return res.status(403).json({ success: false, message: "You can only assign complaints to your own department" });
            }
        }

        const dept = await client.query("SELECT department_id FROM departments WHERE department_id = $1 AND is_active = TRUE", [department_id]);
        if (dept.rows.length === 0) {
            await client.query("ROLLBACK");
            return res.status(400).json({ success: false, message: "Invalid or inactive department_id" });
        }

        if (officer_id) {
            const officer = await client.query("SELECT user_id, department_id FROM users WHERE user_id = $1", [officer_id]);
            if (officer.rows.length === 0) {
                await client.query("ROLLBACK");
                return res.status(400).json({ success: false, message: "Invalid officer_id" });
            }
            if (req.user.role_name === "Department Officer" && officer.rows[0].department_id !== req.user.department_id) {
                await client.query("ROLLBACK");
                return res.status(403).json({ success: false, message: "Officer belongs to a different department" });
            }
        }

        const wasPreAssignment = ["submitted", "ai_analysis", "under_review"].includes(complaint.status);
        const deptChanged = Number(department_id) !== complaint.department_id;
        // Admin moving a complaint to another department resets it to
        // 'assigned' and clears the officer — the new dept starts fresh.
        const newStatus = wasPreAssignment || (isAdmin && deptChanged) ? "assigned" : complaint.status;
        const clearOfficer = isAdmin && deptChanged;

        const result = await client.query(
            `UPDATE complaints
             SET department_id = $1,
                 assigned_officer_id = CASE WHEN $4 THEN NULL ELSE COALESCE($2, assigned_officer_id) END,
                 status = $5,
                 updated_at = CURRENT_TIMESTAMP
             WHERE complaint_id = $3
             RETURNING *`,
            [department_id, officer_id || null, req.params.id, clearOfficer, newStatus]
        );

        if (newStatus !== complaint.status) {
            await client.query(
                `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
                 VALUES ($1, $2, $3, $4, $5)`,
                [req.params.id, complaint.status, newStatus, req.user.user_id,
                 deptChanged ? "Department reassigned" : "Department assigned"]
            );
        }

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'COMPLAINT_ASSIGN', 'complaint', $2, $3)`,
            [req.user.user_id, req.params.id, JSON.stringify({
                from_status: complaint.status,
                department_id: Number(department_id),
                officer_id: officer_id || null,
                reassigned: deptChanged,
            })]
        );

        // Warn when the target department has nobody to work the complaint
        const officers = await client.query(
            `SELECT COUNT(*)::int AS c FROM users u
             JOIN roles r ON r.role_id = u.role_id
             WHERE u.department_id = $1
               AND r.role_name = 'Department Officer'
               AND u.is_active = TRUE AND u.deleted_at IS NULL`,
            [department_id]
        );
        const warning = officers.rows[0].c === 0
            ? "This department has no active officers — the complaint cannot be worked until one is assigned."
            : null;

        await client.query("COMMIT");
        res.json({ success: true, data: result.rows[0], ...(warning ? { warning } : {}) });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Assign complaint failed:", error);
        res.status(500).json({ success: false, message: "Failed to assign complaint" });
    } finally {
        client.release();
    }
};

// POST /api/complaints/:id/evidence — ONLY the owning citizen uploads evidence.
// Officers/operators/admins can view evidence via GET /:id but get 403 here.
const uploadEvidence = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded (field name: file)" });
        }

        const complaint = await db.query(
            "SELECT complaint_id, citizen_id FROM complaints WHERE complaint_id = $1",
            [req.params.id]
        );
        if (complaint.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }
        const isOwnerCitizen =
            req.user.role_name === "Citizen" && complaint.rows[0].citizen_id === req.user.user_id;
        if (!isOwnerCitizen) {
            return res.status(403).json({ success: false, message: "Only the citizen who filed this complaint can upload evidence" });
        }

        const result = await db.query(
            `INSERT INTO complaint_evidence (complaint_id, file_path, file_type, caption, uploaded_by)
             VALUES ($1, $2, $3, $4, $5) RETURNING *`,
            [req.params.id, `/uploads/${req.file.filename}`, req.file.mimetype, req.body.caption || null, req.user.user_id]
        );

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Upload evidence failed:", error);
        res.status(500).json({ success: false, message: "Failed to upload evidence" });
    }
};

module.exports = { createComplaint, listComplaints, getComplaint, updateStatus, reviewComplaint, assignComplaint, uploadEvidence };
