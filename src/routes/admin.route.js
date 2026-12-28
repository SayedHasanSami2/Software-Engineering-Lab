const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const {
    getStats, listUsers, createUser, toggleUser, deleteUser,
    listDepartmentsAdmin, createDepartment, updateDepartment, deleteDepartment,
    listRules, createRule, updateRule, deleteRule,
    listAuditLogs,
} = require("../controllers/admin.controller");

const router = express.Router();

router.use(authenticate, authorize("Administrator"));

router.get("/stats", getStats);

router.get("/users", listUsers);
router.post("/users", createUser);
router.patch("/users/:id", toggleUser);
router.delete("/users/:id", deleteUser);

router.get("/departments", listDepartmentsAdmin);
router.post("/departments", createDepartment);
router.patch("/departments/:id", updateDepartment);
router.delete("/departments/:id", deleteDepartment);

router.get("/routing-rules", listRules);
router.post("/routing-rules", createRule);
router.patch("/routing-rules/:id", updateRule);
router.delete("/routing-rules/:id", deleteRule);

router.get("/audit-logs", listAuditLogs);

module.exports = router;
