const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const { listPendingReviews } = require("../controllers/review.controller");

const router = express.Router();

// Review queue is restricted to reviewers (Administrator) and Operators.
// Department Officers use the role-scoped complaint endpoints instead.
router.use(authenticate, authorize("Administrator", "Operator"));

router.get("/", listPendingReviews);

module.exports = router;
