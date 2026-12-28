// Detection tuning — thresholds for urgency scoring and duplicate matching.
// Configurable via env; swap the similarity method later by editing
// src/services/duplicate.service.js (services are isolated for that reason).

module.exports = {
    // Word-overlap (Jaccard) threshold for duplicate suggestions
    DUPLICATE_SIMILARITY_THRESHOLD: Number(process.env.DUPLICATE_SIMILARITY_THRESHOLD) || 0.4,

    // Max coordinate distance (~200 m) treated as "same location" when
    // structured coordinates exist but location_text differs/is missing
    DUPLICATE_LOCATION_TOLERANCE_DEG: 0.002,
};
