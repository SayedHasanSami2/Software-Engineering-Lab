const jwt = require("jsonwebtoken");
const db = require("../config/db");

const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";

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

    try {
        const result = await db.query(
            "SELECT is_active, deleted_at FROM users WHERE user_id = $1",
            [payload.user_id]
        );
        const user = result.rows[0];
        if (!user || !user.is_active || user.deleted_at) {
            return res.status(401).json({ success: false, message: "Account is disabled or no longer exists" });
        }
    } catch (error) {
        console.error("Auth check failed:", error);
        return res.status(500).json({ success: false, message: "Authentication check failed" });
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
