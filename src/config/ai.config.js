// AI analysis configuration — routing thresholds for the complaint pipeline.
//
// Contract: analysis results carry { confidence, needsHumanReview, ... }
// Routing rule:
//   confidence >= AUTO_ASSIGN_MIN_CONFIDENCE  -> auto-assign department
//   confidence <  AUTO_ASSIGN_MIN_CONFIDENCE  -> human review queue

module.exports = {
    // Minimum confidence required for automatic department assignment
    AUTO_ASSIGN_MIN_CONFIDENCE: 0.85,
};
