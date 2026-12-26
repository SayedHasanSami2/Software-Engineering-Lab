const express = require("express");
const { authenticate } = require("../middleware/auth");
const {
    createComplaint,
    listComplaints,
    getComplaint,
    updateStatus,
    reviewComplaint,
    assignComplaint,
    uploadEvidence,
} = require("../controllers/complaint.controller");
const upload = require("../middleware/upload");
const {
    listDuplicates,
    updateDuplicateState,
    scanDuplicates,
} = require("../controllers/duplicate.controller");

const router = express.Router();

router.use(authenticate);

router.post("/", upload.array("images", 5), createComplaint);
router.get("/", listComplaints);
router.get("/:id", getComplaint);
router.patch("/:id/status", updateStatus);
router.patch("/:id/review", reviewComplaint);
router.get("/:id/duplicates", listDuplicates);
router.patch("/:id/duplicates/:linkId", updateDuplicateState);
router.post("/:id/duplicates/scan", scanDuplicates);
router.patch("/:id/assign", assignComplaint);
router.post("/:id/evidence", upload.single("file"), uploadEvidence);

module.exports = router;
