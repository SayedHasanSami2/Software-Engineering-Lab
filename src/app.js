
const express = require("express");
const cors = require("cors");

const testRoutes = require("./routes/test.route");
const authRoutes = require("./routes/auth.route");
const complaintRoutes = require("./routes/complaint.route");
const departmentRoutes = require("./routes/department.route");
const adminRoutes = require("./routes/admin.route");
const publicRoutes = require("./routes/public.route");
const aiRoutes = require("./routes/ai.route");
const reviewRoutes = require("./routes/review.route");
const { errorHandler } = require("./middleware/error");

const path = require("path");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

// API routes
app.use("/api/test", testRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/reviews", reviewRoutes);

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Welcome to VoiceDesk BD API",
        status: "Running",
    });
});

// Health check
app.get("/api/health", async (req, res) => {
    try {
        await require("./config/db").query("SELECT 1");
        res.json({ success: true, status: "ok", database: "connected" });
    } catch {
        res.status(503).json({ success: false, status: "degraded", database: "unreachable" });
    }
});

// Not found
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "Route not found",
    });
});

app.use(errorHandler);

module.exports = app;
