const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../config/db");
const { JWT_SECRET } = require("../middleware/auth");

const register = async (req, res) => {
    try {
        const { full_name, phone, email, password, address } = req.body;

        if (!full_name || !password || (!phone && !email)) {
            return res.status(400).json({ success: false, message: "full_name, password and email or phone are required" });
        }

        const citizenRole = await db.query("SELECT role_id FROM roles WHERE role_name = 'Citizen'");
        if (citizenRole.rows.length === 0) {
            return res.status(500).json({ success: false, message: "Citizen role not seeded" });
        }

        const hash = await bcrypt.hash(password, 10);

        const result = await db.query(
            `INSERT INTO users (full_name, phone, email, password_hash, role_id, address)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING user_id, full_name, phone, email, role_id, address, created_at`,
            [full_name, phone, email || null, hash, citizenRole.rows[0].role_id, address || null]
        );

        res.status(201).json({ success: true, data: result.rows[0] });
    } catch (error) {
        if (error.code === "23505") {
            return res.status(409).json({ success: false, message: "Phone or email already registered" });
        }
        console.error("Register failed:", error);
        res.status(500).json({ success: false, message: "Registration failed" });
    }
};

const login = async (req, res) => {
    try {
        const { identifier, password } = req.body;
        if (!identifier || !password) {
            return res.status(400).json({ success: false, message: "email/phone and password are required" });
        }

        const result = await db.query(
            `SELECT u.user_id, u.full_name, u.phone, u.email, u.password_hash, u.is_active,
                    u.role_id, r.role_name, u.department_id, d.name AS department_name
             FROM users u
             JOIN roles r ON r.role_id = u.role_id
             LEFT JOIN departments d ON d.department_id = u.department_id
             WHERE u.email = $1 OR u.phone = $1`,
            [identifier.trim()]
        );

        const user = result.rows[0];
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ success: false, message: "Invalid phone or password" });
        }
        if (!user.is_active) {
            return res.status(403).json({ success: false, message: "Account is disabled" });
        }

        const token = jwt.sign(
            {
                user_id: user.user_id,
                role_name: user.role_name,
                department_id: user.department_id,
            },
            JWT_SECRET,
            { expiresIn: "12h" }
        );

        res.json({
            success: true,
            token,
            user: {
                user_id: user.user_id,
                full_name: user.full_name,
                phone: user.phone,
                email: user.email,
                role_name: user.role_name,
                department_id: user.department_id,
                department_name: user.department_name,
            },
        });
    } catch (error) {
        console.error("Login failed:", error);
        res.status(500).json({ success: false, message: "Login failed" });
    }
};

// GET /api/auth/me — current user profile (requires authenticate)
const getMe = async (req, res) => {
    try {
        const result = await db.query(
            `SELECT u.user_id, u.full_name, u.phone, u.email, u.address, u.is_active,
                    u.role_id, r.role_name, u.department_id, d.name AS department_name
             FROM users u
             JOIN roles r ON r.role_id = u.role_id
             LEFT JOIN departments d ON d.department_id = u.department_id
             WHERE u.user_id = $1`,
            [req.user.user_id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        console.error("Get me failed:", error);
        res.status(500).json({ success: false, message: "Failed to fetch profile" });
    }
};

module.exports = { register, login, getMe };
