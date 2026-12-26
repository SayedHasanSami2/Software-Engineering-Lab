const express = require("express");
const { authenticate } = require("../middleware/auth");
const upload = require("../middleware/upload");
const { transcribe, analyzeComplaint } = require("../controllers/ai.controller");

const router = express.Router();

router.post("/transcribe", authenticate, upload.single("audio"), transcribe);
router.post("/analyze", analyzeComplaint);

module.exports = router;
