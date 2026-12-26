const aiConfig = require("../config/ai.config");

// Agreed AI analysis format (mock until the AI module lands):
//   { categoryId, departmentId, severity, urgencyScore, locationAddress,
//     confidence (0-1), needsHumanReview, reason, ... }
//
// Routing rule (threshold lives in src/config/ai.config.js):
//   confidence >= AUTO_ASSIGN_MIN_CONFIDENCE AND not flagged AND department suggested
//     -> auto_assign (existing assignment logic applies the department)
//   otherwise -> pending_review (PENDING_REVIEW maps to status 'under_review')

const PENDING_REVIEW_STATUS = "under_review";

const decideRouting = (analysis = {}, threshold = aiConfig.AUTO_ASSIGN_MIN_CONFIDENCE) => {
    const confidence = Number(analysis.confidence ?? 0);
    const flagged = analysis.needsHumanReview === true;
    const hasDepartment = analysis.departmentId != null;

    if (confidence >= threshold && !flagged && hasDepartment) {
        return {
            decision: "auto_assign",
            reason: `confidence ${confidence} >= ${threshold}, not flagged, department suggested`,
        };
    }
    const reason = flagged
        ? "flagged for human review"
        : confidence < threshold
            ? `confidence ${confidence} < ${threshold}`
            : "no department suggested";
    return { decision: "pending_review", reason };
};

module.exports = { decideRouting, PENDING_REVIEW_STATUS };
