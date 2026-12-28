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

    // Cached per user for up to 60s; admin disable/delete invalidates eagerly.
    let active = userStatusCache.get(payload.user_id);
    if (active === undefined) {
        try {
            const result = await db.query(
                "SELECT is_active, deleted_at FROM users WHERE user_id = $1",
                [payload.user_id]
            );
            const user = result.rows[0];
            active = Boolean(user && user.is_active && !user.deleted_at);
            userStatusCache.set(payload.user_id, active);
        } catch (error) {
            console.error("Auth check failed:", error);
            return res.status(500).json({ success: false, message: "Authentication check failed" });
        }
    }

    if (!active) {
        return res.status(401).json({ success: false, message: "Account is disabled or no longer exists" });
    }

    req.user = payload;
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
