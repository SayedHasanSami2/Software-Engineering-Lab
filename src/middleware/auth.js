const jwt = require("jsonwebtoken");
const db = require("../config/db");
const userStatusCache = require("../lib/userStatusCache");

// No default — server.js refuses to boot without JWT_SECRET.
const JWT_SECRET = process.env.JWT_SECRET;

// Verifies the JWT, then confirms the account still exists and is active.
// Without the DB check a disabled/deleted user's token would keep working
// until it expires (up to 12h).
const authenticate = async (req, res, next) => {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;

    if (!token) {
        return res.status(401).json({ success: false, message: "No token provided" });
    }

    let payload;
    try {
        payload = jwt.verify(token, JWT_SECRET);
    } catch {
        return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }

    // Fresh DB claims (cached ≤60s; admin disable/delete invalidates eagerly).
    // JWT claims are overridden so role/department changes apply immediately
    // instead of waiting out the token's 12h lifetime.
    let claims = userStatusCache.get(payload.user_id);
    if (!claims) {
        try {
            const result = await db.query(
                `SELECT u.is_active, u.deleted_at, u.department_id, r.role_name
                 FROM users u JOIN roles r ON r.role_id = u.role_id
                 WHERE u.user_id = $1`,
                [payload.user_id]
            );
            const u = result.rows[0];
            claims = {
                active: Boolean(u && u.is_active && !u.deleted_at),
                role_name: u ? u.role_name : null,
                department_id: u ? u.department_id : null,
            };
            userStatusCache.set(payload.user_id, claims);
        } catch (error) {
            console.error("Auth check failed:", error);
            return res.status(500).json({ success: false, message: "Authentication check failed" });
        }
    }

    if (!claims.active) {
        return res.status(401).json({ success: false, message: "Account is disabled or no longer exists" });
    }

    req.user = { ...payload, role_name: claims.role_name, department_id: claims.department_id };
    next();
};

// Usage: router.post("/x", authenticate, authorize("Administrator"), handler)
const authorize = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user.role_name)) {
        return res.status(403).json({ success: false, message: "Forbidden: insufficient role" });
    }
    next();
};

module.exports = { authenticate, authorize, JWT_SECRET };
