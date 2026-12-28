// Assign a complaint to a department by reference code — repairs rows stuck
// with a department_id but a pre-assignment status (submitted/ai_analysis/
// under_review), which officers can see but cannot act on.
//
// Usage: npm run complaint:assign -- <reference_code> <department name>
// Example: npm run complaint:assign -- VD-2026-0064 "Water Supply"
require("dotenv").config();
const { pool } = require("../src/config/db");

const PRE_ASSIGNMENT = ["submitted", "ai_analysis", "under_review"];
const TERMINAL = ["resolved", "confirmed", "rejected", "duplicate"];

const findDepartment = async (name) => {
    const exact = await pool.query(
        "SELECT department_id, name FROM departments WHERE is_active = TRUE AND LOWER(name) = LOWER($1)",
        [name]
    );
    if (exact.rows.length === 1) return exact.rows[0];
    if (exact.rows.length > 1) {
        throw new Error(`Ambiguous department name '${name}'`);
    }
    const partial = await pool.query(
        "SELECT department_id, name FROM departments WHERE is_active = TRUE AND name ILIKE $1 ORDER BY name",
        [`%${name}%`]
    );
    if (partial.rows.length === 1) return partial.rows[0];
    if (partial.rows.length > 1) {
        const names = partial.rows.map((d) => d.name).join(", ");
        throw new Error(`Ambiguous department '${name}' — matches: ${names}`);
    }
    throw new Error(`No active department matching '${name}'`);
};

(async () => {
    const [referenceCode, ...nameParts] = process.argv.slice(2);
    const deptName = nameParts.join(" ");
    if (!referenceCode || !deptName) {
        console.error("Usage: npm run complaint:assign -- <reference_code> <department name>");
        process.exit(1);
    }

    const client = await pool.connect();
    try {
        const dept = await findDepartment(deptName);

        await client.query("BEGIN");
        const existing = await client.query(
            "SELECT * FROM complaints WHERE reference_code = $1 FOR UPDATE",
            [referenceCode]
        );
        const complaint = existing.rows[0];
        if (!complaint) {
            await client.query("ROLLBACK");
            throw new Error(`Complaint '${referenceCode}' not found`);
        }
        if (TERMINAL.includes(complaint.status)) {
            await client.query("ROLLBACK");
            throw new Error(`Complaint '${referenceCode}' is '${complaint.status}' — terminal complaints cannot be reassigned`);
        }

        const deptChanged = Number(dept.department_id) !== complaint.department_id;
        // Pre-assignment statuses and cross-department moves both reset to
        // 'assigned' with no officer — same rule as PATCH /complaints/:id/assign.
        const newStatus =
            PRE_ASSIGNMENT.includes(complaint.status) || deptChanged ? "assigned" : complaint.status;
        const clearOfficer = newStatus === "assigned" && deptChanged;

        const updated = await client.query(
            `UPDATE complaints
             SET department_id = $1,
                 status = $2,
                 assigned_officer_id = CASE WHEN $3 THEN NULL ELSE assigned_officer_id END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE complaint_id = $4
             RETURNING *`,
            [dept.department_id, newStatus, clearOfficer, complaint.complaint_id]
        );

        if (newStatus !== complaint.status) {
            await client.query(
                `INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
                 VALUES ($1, $2, $3, NULL, $4)`,
                [complaint.complaint_id, complaint.status, newStatus,
                 `Assigned to ${dept.name} via complaint:assign script`]
            );
        }

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES (NULL, 'MANUAL_ASSIGN', 'complaint', $1, $2)`,
            [complaint.complaint_id, JSON.stringify({
                reference_code: referenceCode,
                from_status: complaint.status,
                to_status: newStatus,
                old_department_id: complaint.department_id,
                new_department_id: dept.department_id,
                department_name: dept.name,
            })]
        );

        await client.query("COMMIT");
        const row = updated.rows[0];
        console.log(JSON.stringify({
            complaint_id: row.complaint_id,
            reference_code: row.reference_code,
            status: row.status,
            department_id: row.department_id,
            department: dept.name,
        }, null, 2));
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Failed:", error.message);
        process.exitCode = 1;
    } finally {
        client.release();
        await pool.end();
    }
})();
