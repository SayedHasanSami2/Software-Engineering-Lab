// AI analysis pipeline: run the analyzer, persist complaint_ai_analysis,
// then apply the routing decision (auto-assign vs human review).
//
// The analyzer is injectable so the real AI module (teammate-owned) can be
// swapped in later, and so tests can simulate failures.
// On ANY analyzer failure the complaint is routed to human review —
// a failed analysis must never silently auto-assign.

const db = require("../config/db");
const aiConfig = require("../config/ai.config");
const { recommendDepartment } = require("../lib/departmentRecommender");
const { computeUrgency } = require("./urgency.service");
const { getRoutingKnowledgeBase } = require("./routingKnowledge.service");
const { routeComplaint } = require("../controllers/review.controller");

const complaintText = (c) =>
    [c.description, c.transcript, c.location_text].filter(Boolean).join(" ");

// Active department ids — soft-deleted departments are excluded from routing.
const listActiveDepartmentIds = async () => {
    const r = await db.query("SELECT department_id FROM departments WHERE is_active = TRUE");
    return r.rows.map((row) => row.department_id);
};

// Default analyzer: department knowledge-base retrieval.
// Returns the agreed AI contract shape (see docs/API.md).
const knowledgeBaseAnalyzer = async (complaint) => {
    const [knowledgeBase, allowedDepartmentIds] = await Promise.all([
        getRoutingKnowledgeBase(),
        listActiveDepartmentIds(),
    ]);
    const rec = recommendDepartment({
        text: complaintText(complaint),
        category: complaint.category || null,
        allowedDepartmentIds,
        knowledgeBase,
    });
    const confidence = rec.confidence;
    const needsHumanReview = confidence < aiConfig.AUTO_ASSIGN_MIN_CONFIDENCE;
    return {
        categoryId: complaint.category || "other",
        departmentId: rec.departmentId ?? null,
        severity: complaint.severity || "medium",
        urgencyScore: computeUrgency({
            urgencyScore: null,
            severity: complaint.severity,
            text: complaintText(complaint),
        }),
        locationAddress: complaint.location_text || null,
        confidence,
        needsHumanReview,
        reason: rec.reason,
    };
};

const fallbackAnalysis = (complaint, error) => ({
    categoryId: complaint.category || "other",
    departmentId: null,
    severity: complaint.severity || "medium",
    urgencyScore: computeUrgency({ severity: complaint.severity, text: complaintText(complaint) }),
    locationAddress: complaint.location_text || null,
    confidence: 0,
    needsHumanReview: true,
    reason: `AI analysis failed (${error.message || "unknown error"}) — sent to human review`,
});

const persistAnalysis = async (complaintId, a) => {
    const r = await db.query(
        `INSERT INTO complaint_ai_analysis
            (complaint_id, category_id, department_id, severity, urgency_score,
             confidence, location_address, needs_human_review, reason)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [
            complaintId, a.categoryId || null, a.departmentId ?? null,
            a.severity || null, a.urgencyScore ?? null,
            a.confidence ?? null, a.locationAddress || null,
            a.needsHumanReview !== false, a.reason || null,
        ]
    );
    return r.rows[0];
};

// analyzeAndRoute(complaintId, { analyzer })
// Returns { analysis, persisted, routing, aiFailed } or { error: "not_found" }
const analyzeAndRoute = async (complaintId, { analyzer = knowledgeBaseAnalyzer } = {}) => {
    const existing = await db.query("SELECT * FROM complaints WHERE complaint_id = $1", [complaintId]);
    const complaint = existing.rows[0];
    if (!complaint) return { error: "not_found" };

    let analysis;
    let aiFailed = false;
    try {
        analysis = await analyzer(complaint);
    } catch (err) {
        aiFailed = true;
        console.error(`AI analysis failed for complaint ${complaintId}:`, err);
        analysis = fallbackAnalysis(complaint, err);
    }

    const persisted = await persistAnalysis(complaintId, analysis);

    // Routing consumes the agreed contract subset
    const routing = await routeComplaint(complaintId, {
        confidence: analysis.confidence,
        needsHumanReview: analysis.needsHumanReview,
        departmentId: analysis.departmentId,
    });

    return { analysis, persisted, routing, aiFailed };
};

module.exports = { analyzeAndRoute, knowledgeBaseAnalyzer, fallbackAnalysis, listActiveDepartmentIds };
