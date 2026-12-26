// AI analysis configuration — routing thresholds for the complaint pipeline.
//
// Contract: POST /api/ai/analyze returns { confidence, needsHumanReview, ... }
// Routing rule:
//   confidence >= AUTO_ASSIGN_MIN_CONFIDENCE  -> auto-assign department
//   confidence <  AUTO_ASSIGN_MIN_CONFIDENCE  -> human review queue
//
// These values are placeholders until the real AI module lands.

module.exports = {
    // Minimum confidence required for automatic department assignment
    AUTO_ASSIGN_MIN_CONFIDENCE: 0.85,

    // Fixed confidence used by the mock skeleton (below threshold -> human review)
    MOCK_CONFIDENCE: 0.62,

    // Deterministic mock urgency score (0.0 - 1.0)
    MOCK_URGENCY_SCORE: 0.4,
};
