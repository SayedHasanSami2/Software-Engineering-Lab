const db = require("../config/db");
const userStatusCache = require("../lib/userStatusCache");

// GET /api/admin/stats — counts for admin overview cards
const getStats = async (req, res) => {
    try {
        const [complaints, users, departments, pending, resolved] = await Promise.all([
            db.query("SELECT COUNT(*)::int AS c FROM complaints"),
            db.query("SELECT COUNT(*)::int AS c FROM users"),
            db.query("SELECT COUNT(*)::int AS c FROM departments"),
            db.query("SELECT COUNT(*)::int AS c FROM complaints WHERE status NOT IN ('resolved','confirmed','rejected','duplicate')"),
            db.query("SELECT COUNT(*)::int AS c FROM complaints WHERE status IN ('resolved','confirmed')"),
        ]);
        res.json({
            success: true,
            data: {
                complaints: complaints.rows[0].c,
                users: users.rows[0].c,
                departments: departments.rows[0].c,
                open: pending.rows[0].c,
                resolved: resolved.rows[0].c,
            },
        });
    } catch (error) {
        console.error("Stats failed:", error);
        res.status(500).json({ success: false, message: "Failed to load stats" });
    }
};

// GET /api/admin/users
const listUsers = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT u.user_id, u.full_name, u.phone, u.email, u.is_active, u.created_at,
                    r.role_name, d.name AS department_name, u.department_id
             FROM users u
             JOIN roles r ON r.role_id = u.role_id
             LEFT JOIN departments d ON d.department_id = u.department_id
             WHERE u.deleted_at IS NULL
             ORDER BY u.created_at DESC`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("List users failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch users" });
    }
};

// POST /api/admin/users — create staff/citizen accounts with any role
const createUser = async (req, res) => {
    try {
        const { full_name, phone, email, password, role_name, department_id, address } = req.body;

        if (!full_name || !phone || !password || !role_name) {
            return res.status(400).json({ success: false, message: "full_name, phone, password and role_name are required" });
        }

        const role = await db.query("SELECT role_id FROM roles WHERE role_name = $1", [role_name]);
        if (role.rows.length === 0) {
            return res.status(400).json({ success: false, message: "Invalid role_name" });
        }
        if (role_name === "Department Officer" && !department_id) {
            return res.status(400).json({ success: false, message: "department_id is required for Department Officer" });
        }

        const bcrypt = require("bcryptjs");
        const hash = await bcrypt.hash(password, 10);

        const result = await db.query(
            `INSERT INTO users (full_name, phone, email, password_hash, role_id, department_id, address)
             VALUES ($1,$2,$3,$4,$5,$6,$7)
             RETURNING user_id, full_name, phone, email, is_active, created_at`,
            [full_name, phone, email || null, hash, role.rows[0].role_id, department_id || null, address || null]
        );

        await db.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'USER_CREATE', 'user', $2, $3)`,
            [req.user.user_id, result.rows[0].user_id, JSON.stringify({ role_name })]
        );

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ success: false, message: "Phone or email already registered" });
        }
        console.error("Create user failed:", error);
        res.status(500).json({ success: false, message: "Failed to create user" });
    }
};

// PATCH /api/admin/users/:id — activate / deactivate
const toggleUser = async (req, res) => {
    try {
        const { is_active } = req.body;
        if (typeof is_active !== "boolean") {
            return res.status(400).json({ success: false, message: "is_active (boolean) is required" });
        }
        const result = await db.query(
            "UPDATE users SET is_active = $1 WHERE user_id = $2 RETURNING user_id, full_name, is_active",
            [is_active, req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "User not found" });
        }
        userStatusCache.invalidate(req.params.id);
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Toggle user failed:", error);
        res.status(500).json({ success: false, message: "Failed to update user" });
    }
};

// GET /api/admin/departments — list with complaint counts
const listDepartmentsAdmin = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT d.*,
                    (SELECT COUNT(*)::int FROM complaints c WHERE c.department_id = d.department_id) AS complaint_count,
                    (SELECT COUNT(*)::int FROM users u WHERE u.department_id = d.department_id) AS officer_count
             FROM departments d ORDER BY d.name`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("List departments failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch departments" });
    }
};

// POST /api/admin/departments
const createDepartment = async (req, res) => {
    try {
        const { name, description, contact_info } = req.body;
        if (!name) {
            return res.status(400).json({ success: false, message: "name is required" });
        }
        const result = await db.query(
            `INSERT INTO departments (name, description, contact_info) VALUES ($1,$2,$3) RETURNING *`,
            [name, description || null, contact_info || null]
        );
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ success: false, message: "Department name already exists" });
        }
        console.error("Create department failed:", error);
        res.status(500).json({ success: false, message: "Failed to create department" });
    }
};

// PATCH /api/admin/departments/:id — edit fields and/or reactivate (is_active)
const updateDepartment = async (req, res) => {
    try {
        const { name, description, contact_info, is_active } = req.body;
        if (is_active !== undefined && typeof is_active !== "boolean") {
            return res.status(400).json({ success: false, message: "is_active must be a boolean" });
        }
        const result = await db.query(
            `UPDATE departments SET name = COALESCE($1, name),
                    description = COALESCE($2, description),
                    contact_info = COALESCE($3, contact_info),
                    is_active = COALESCE($4, is_active)
             WHERE department_id = $5 RETURNING *`,
            [name || null, description || null, contact_info || null, is_active ?? null, req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Department not found" });
        }
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Update department failed:", error);
        res.status(500).json({ success: false, message: "Failed to update department" });
    }
};

// DELETE /api/admin/departments/:id — soft delete (is_active = FALSE).
// Blocked while the department has open complaints or active officers;
// the response says exactly why.
const deleteDepartment = async (req, res) => {
    const client = await db.pool.connect();
    try {
        await client.query("BEGIN");

        const dept = await client.query(
            "SELECT * FROM departments WHERE department_id = $1 FOR UPDATE",
            [req.params.id]
        );
        const department = dept.rows[0];
        if (!department) {
            await client.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "Department not found" });
        }
        if (!department.is_active) {
            await client.query("ROLLBACK");
            return res.status(409).json({ success: false, message: "Department is already inactive" });
        }

        const [open, officers] = await Promise.all([
            client.query(
                `SELECT COUNT(*)::int AS c FROM complaints
                 WHERE department_id = $1
                   AND status NOT IN ('resolved','confirmed','rejected','duplicate')`,
                [req.params.id]
            ),
            client.query(
                `SELECT COUNT(*)::int AS c FROM users u
                 JOIN roles r ON r.role_id = u.role_id
                 WHERE u.department_id = $1
                   AND r.role_name = 'Department Officer'
                   AND u.is_active = TRUE`,
                [req.params.id]
            ),
        ]);

        const reasons = [];
        if (open.rows[0].c > 0) reasons.push(`${open.rows[0].c} open complaint(s)`);
        if (officers.rows[0].c > 0) reasons.push(`${officers.rows[0].c} active officer(s)`);
        if (reasons.length > 0) {
            await client.query("ROLLBACK");
            return res.status(409).json({
                success: false,
                message: `Cannot deactivate department: it still has ${reasons.join(" and ")}. Resolve or reassign them first.`,
            });
        }

        const updated = await client.query(
            "UPDATE departments SET is_active = FALSE WHERE department_id = $1 RETURNING *",
            [req.params.id]
        );

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'DEPARTMENT_DEACTIVATE', 'department', $2, $3)`,
            [req.user.user_id, req.params.id, JSON.stringify({ name: department.name })]
        );

        await client.query("COMMIT");
        res.json({ success: true, message: "Department deactivated", data: updated.rows[0] });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Delete department failed:", error);
        res.status(500).json({ success: false, message: "Failed to delete department" });
    } finally {
        client.release();
    }
};

// DELETE /api/admin/users/:id — soft delete. Sets deleted_at + is_active=FALSE
// and clears phone/email so they can be registered again. Complaint history
// keeps referencing the user. Blocked for self-delete and the last Administrator.
const deleteUser = async (req, res) => {
    const client = await db.pool.connect();
    try {
        if (Number(req.params.id) === req.user.user_id) {
            return res.status(400).json({ success: false, message: "You cannot delete your own account" });
        }

        await client.query("BEGIN");

        const existing = await client.query(
            `SELECT u.user_id, u.full_name, r.role_name
             FROM users u JOIN roles r ON r.role_id = u.role_id
             WHERE u.user_id = $1 AND u.deleted_at IS NULL
             FOR UPDATE OF u`,
            [req.params.id]
        );
        const target = existing.rows[0];
        if (!target) {
            await client.query("ROLLBACK");
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (target.role_name === "Administrator") {
            const admins = await client.query(
                `SELECT COUNT(*)::int AS c FROM users u
                 JOIN roles r ON r.role_id = u.role_id
                 WHERE r.role_name = 'Administrator' AND u.is_active = TRUE AND u.deleted_at IS NULL`
            );
            if (admins.rows[0].c <= 1) {
                await client.query("ROLLBACK");
                return res.status(409).json({ success: false, message: "Cannot delete the last active Administrator" });
            }
        }

        await client.query(
            `UPDATE users
             SET is_active = FALSE, deleted_at = CURRENT_TIMESTAMP,
                 phone = NULL, email = NULL
             WHERE user_id = $1`,
            [req.params.id]
        );

        await client.query(
            `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
             VALUES ($1, 'USER_DELETE', 'user', $2, $3)`,
            [req.user.user_id, req.params.id, JSON.stringify({ full_name: target.full_name, role_name: target.role_name })]
        );

        await client.query("COMMIT");
        userStatusCache.invalidate(req.params.id);
        res.json({ success: true, message: "User deleted" });
    } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        console.error("Delete user failed:", error);
        res.status(500).json({ success: false, message: "Failed to delete user" });
    } finally {
        client.release();
    }
};

// GET /api/admin/routing-rules
const listRules = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT r.*, d.name AS department_name
             FROM routing_rules r
             JOIN departments d ON d.department_id = r.department_id
             ORDER BY r.priority DESC, r.rule_id`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("List rules failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch routing rules" });
    }
};

// POST /api/admin/routing-rules
const createRule = async (req, res) => {
    try {
        const { department_id, category, keywords, priority, description } = req.body;
        if (!department_id || !keywords) {
            return res.status(400).json({ success: false, message: "department_id and keywords are required" });
        }
        const result = await db.query(
            `INSERT INTO routing_rules (department_id, category, keywords, priority, description)
             VALUES ($1,$2,$3,$4,$5) RETURNING *`,
            [department_id, category || null, keywords, priority || 0, description || null]
        );
        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Create rule failed:", error);
        res.status(500).json({ success: false, message: "Failed to create routing rule" });
    }
};

// PATCH /api/admin/routing-rules/:id
const updateRule = async (req, res) => {
    try {
        const { department_id, category, keywords, priority, description, is_active } = req.body;
        const result = await db.query(
            `UPDATE routing_rules SET
                department_id = COALESCE($1, department_id),
                category = COALESCE($2, category),
                keywords = COALESCE($3, keywords),
                priority = COALESCE($4, priority),
                description = COALESCE($5, description),
                is_active = COALESCE($6, is_active)
             WHERE rule_id = $7 RETURNING *`,
            [department_id || null, category || null, keywords || null, priority ?? null, description || null, is_active ?? null, req.params.id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Rule not found" });
        }
        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Update rule failed:", error);
        res.status(500).json({ success: false, message: "Failed to update routing rule" });
    }
};

// DELETE /api/admin/routing-rules/:id
const deleteRule = async (req, res) => {
    try {
        const result = await db.query("DELETE FROM routing_rules WHERE rule_id = $1 RETURNING rule_id", [req.params.id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Rule not found" });
        }
        res.json({ success: true, message: "Rule deleted" });
    } catch (error) {
        console.error("Delete rule failed:", error);
        res.status(500).json({ success: false, message: "Failed to delete routing rule" });
    }
};

// GET /api/admin/audit-logs
const listAuditLogs = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT a.*, u.full_name AS user_name
             FROM audit_logs a
             LEFT JOIN users u ON u.user_id = a.user_id
             ORDER BY a.created_at DESC
             LIMIT 300`
        );
        res.json({ success: true, data: result.rows });
    } catch (error) {
        console.error("List audit logs failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch audit logs" });
    }
};

module.exports = {
    getStats, listUsers, createUser, toggleUser, deleteUser,
    listDepartmentsAdmin, createDepartment, updateDepartment, deleteDepartment,
    listRules, createRule, updateRule, deleteRule,
    listAuditLogs,
};
