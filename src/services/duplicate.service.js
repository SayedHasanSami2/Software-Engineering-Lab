// Duplicate detection service.
// Compares a complaint against OPEN complaints with the same category and
// location, scores word similarity, and only SUGGESTS links
// (complaint_duplicates.state = 'SUGGESTED'). A reviewer confirms or dismisses.
//
// Isolated here so the matching method can be replaced later.

const db = require("../config/db");
const { wordSimilarity } = require("../lib/textSimilarity");
const {
    DUPLICATE_SIMILARITY_THRESHOLD,
    DUPLICATE_LOCATION_TOLERANCE_DEG,
} = require("../config/detection.config");

// Terminal states are excluded — duplicates of closed cases are noise
const CLOSED_STATUSES = ["resolved", "confirmed", "rejected", "duplicate"];

const complaintText = (c) => [c.description, c.transcript].filter(Boolean).join(" ");

const normalizeLocationText = (s) =>
    String(s || "").toLowerCase().replace(/\s+/g, " ").trim();

// Same location = same normalized location_text, or both have coordinates
// within tolerance (~200 m). Missing location on either side -> no match.
const isSameLocation = (a, b, toleranceDeg) => {
    const locA = normalizeLocationText(a.location_text);
    const locB = normalizeLocationText(b.location_text);
    if (locA && locB) return locA === locB;
    if (a.latitude != null && a.longitude != null &&
        b.latitude != null && b.longitude != null) {
        return (
            Math.abs(Number(a.latitude) - Number(b.latitude)) <= toleranceDeg &&
            Math.abs(Number(a.longitude) - Number(b.longitude)) <= toleranceDeg
        );
    }
    return false;
};

// Pure scoring step (no DB) — exported for tests
const scoreCandidates = (complaint, candidates, threshold = DUPLICATE_SIMILARITY_THRESHOLD) => {
    const text = complaintText(complaint);
    return candidates
        .filter((c) => c.complaint_id !== complaint.complaint_id)
        .filter((c) => isSameLocation(complaint, c, DUPLICATE_LOCATION_TOLERANCE_DEG))
        .map((c) => ({
            candidate: c,
            similarity: wordSimilarity(text, complaintText(c)),
        }))
        .filter((m) => m.similarity >= threshold)
        .sort((x, y) => y.similarity - x.similarity);
};

// Find + record SUGGESTED duplicate links for a complaint.
// Returns the newly inserted suggestions (does not touch existing links).
const suggestDuplicates = async (complaint, threshold = DUPLICATE_SIMILARITY_THRESHOLD) => {
    if (!complaint || !complaint.category) return [];

    const candidates = await db.query(
        `SELECT complaint_id, reference_code, category, description, transcript,
                location_text, latitude, longitude, status
         FROM complaints
         WHERE complaint_id <> $1
           AND status <> ALL($2::complaint_status[])
           AND lower(trim(category)) = lower(trim($3))`,
        [complaint.complaint_id, CLOSED_STATUSES, complaint.category]
    );

    const matches = scoreCandidates(complaint, candidates.rows, threshold);
    const suggestions = [];

    for (const { candidate, similarity } of matches) {
        // Skip if a link already exists in either direction (any state)
        const existing = await db.query(
            `SELECT duplicate_id FROM complaint_duplicates
             WHERE (complaint_id = $1 AND duplicate_of_id = $2)
                OR (complaint_id = $2 AND duplicate_of_id = $1)
             LIMIT 1`,
            [complaint.complaint_id, candidate.complaint_id]
        );
        if (existing.rows.length > 0) continue;

        const inserted = await db.query(
            `INSERT INTO complaint_duplicates (complaint_id, duplicate_of_id, similarity, state)
             VALUES ($1, $2, $3, 'SUGGESTED') RETURNING *`,
            [complaint.complaint_id, candidate.complaint_id, similarity.toFixed(4)]
        );
        suggestions.push({ ...inserted.rows[0], other: candidate });
    }

    return suggestions;
};

module.exports = { suggestDuplicates, scoreCandidates, isSameLocation, complaintText };
