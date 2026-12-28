const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { transcribe, analyzeComplaint, processComplaintAnalysis } = require("../controllers/ai.controller");

const router = express.Router();

router.post("/transcribe", authenticate, upload.single("audio"), transcribe);
router.post("/analyze", authenticate, analyzeComplaint);
router.post("/process/:complaint_id", authenticate, authorize("Operator", "Administrator"), processComplaintAnalysis);

module.exports = router;
