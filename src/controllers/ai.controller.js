const fs = require("fs");
const db = require("../config/db");
const aiConfig = require("../config/ai.config");
const { recommendDepartment } = require("../lib/departmentRecommender");
const { analyzeAndRoute, listActiveDepartmentIds } = require("../services/aiPipeline.service");
const { getRoutingKnowledgeBase } = require("../services/routingKnowledge.service");
const { computeUrgency } = require("../services/urgency.service");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const PROMPT = `You are a Bengali (Bangla) speech transcriber for a civic complaint app in Bangladesh.

Rules:
- The audio may be in ANY regional Bengali dialect (Sylheti, Chittagonian, Rajshahi, Noakhailla, Barisal, etc.) or standard Bangla.
- Transcribe into STANDARD written Bangla (বাংলা) — normalize dialect words into proper Bangla.
- Also extract complaint fields from what was said.
- Respond ONLY with a JSON object, no markdown, no explanation:
{"transcript": "standard Bangla transcript", "category": "roads|water|drainage|electricity|sanitation|other", "location_text": "short area or landmark, or null", "severity": "low|medium|high|critical"}`;

const transcribe = async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: "No audio file uploaded (field name: audio)" });
    }
    if (!GEMINI_API_KEY) {
        fs.unlink(req.file.path, () => {});
        return res.status(503).json({ success: false, message: "Voice service is not configured (GEMINI_API_KEY missing)" });
    }

    try {
        const audioBase64 = fs.readFileSync(req.file.path).toString("base64");
        fs.unlink(req.file.path, () => {});

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{
                        parts: [
                            { text: PROMPT },
                            { inline_data: { mime_type: req.file.mimetype, data: audioBase64 } },
                        ],
                    }],
                    generationConfig: { response_mime_type: "application/json" },
                }),
            }
        );

        if (!response.ok) {
            const errText = await response.text();
            console.error("Gemini API error:", response.status, errText.slice(0, 500));
            // Auth/config problems (bad key, billing, model) are permanent —
            // report 503 so clients stop retrying; transient errors stay 502.
            if ([400, 401, 403, 404].includes(response.status)) {
                return res.status(503).json({ success: false, message: "Voice service is not configured correctly" });
            }
            return res.status(502).json({ success: false, message: "Voice service error, please try again" });
        }

        const json = await response.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
            return res.status(502).json({ success: false, message: "Voice service returned empty result" });
        }

        let data;
        try {
            data = JSON.parse(text);
        } catch {
            return res.status(502).json({ success: false, message: "Could not parse voice result" });
        }

        res.json({
            success: true,
            data: {
                transcript: data.transcript || "",
                category: ["roads", "water", "drainage", "electricity", "sanitation", "other"].includes(data.category)
                    ? data.category : "other",
                location_text: data.location_text || null,
                severity: ["low", "medium", "high", "critical"].includes(data.severity)
                    ? data.severity : "medium",
            },
        });
    } catch (error) {
        console.error("Transcribe failed:", error);
        res.status(500).json({ success: false, message: "Transcription failed" });
    }
};

// POST /api/ai/analyze — stateless AI suggestion (department KB engine).
// For the persisted analyze+route pipeline use POST /api/ai/process/:complaint_id.
//
// Request body (either form):
//   { "complaint_id": 123 }                                   — loads the complaint from DB
//   { "description": "...", "transcript": "...",              — raw fields, no DB read
//     "location_text": "...", "category": "roads", "severity": "high" }
//
// Response contract (see docs/API.md):
//   data: { categoryId, departmentId, severity, urgencyScore, locationAddress,
//           confidence, needsHumanReview, reason, routing }
//   routing = "auto_assign" when confidence >= AUTO_ASSIGN_MIN_CONFIDENCE,
//             otherwise "human_review".
const analyzeComplaint = async (req, res) => {
    try {
        let source = req.body || {};

        if (source.complaint_id) {
            const result = await db.query(
                `SELECT complaint_id, citizen_id, category, description, transcript,
                        location_text, severity, department_id
                 FROM complaints WHERE complaint_id = $1`,
                [source.complaint_id]
            );
            if (result.rows.length === 0) {
                return res.status(404).json({ success: false, message: "Complaint not found" });
            }
            // Same visibility rules as GET /complaints/:id — a complaint_id
            // must not let any logged-in user read someone else's complaint.
            const complaint = result.rows[0];
            const isOwner = complaint.citizen_id === req.user.user_id;
            const isDept = req.user.role_name === "Department Officer" && complaint.department_id === req.user.department_id;
            const isStaff = ["Operator", "Administrator"].includes(req.user.role_name);
            if (!isOwner && !isDept && !isStaff) {
                return res.status(403).json({ success: false, message: "Forbidden" });
            }
            source = complaint;
        }

        // Department recommendation — real retrieval over the editable knowledge base.
        // severity/locationAddress remain passthrough echoes until the LLM module lands;
        // urgencyScore is computed by the urgency service (severity + keyword signals).
        const text = [source.description, source.transcript, source.location_text]
            .filter(Boolean).join(" ");
        const [knowledgeBase, allowedDepartmentIds] = await Promise.all([
            getRoutingKnowledgeBase(),
            listActiveDepartmentIds(),
        ]);
        const recommendation = recommendDepartment({
            text,
            category: source.category || null,
            allowedDepartmentIds,
            knowledgeBase,
        });

        const confidence = recommendation.confidence;
        const needsHumanReview = confidence < aiConfig.AUTO_ASSIGN_MIN_CONFIDENCE;

        res.json({
            success: true,
            mock: false,
            engine: "knowledge-base",
            data: {
                categoryId: source.category || "other",
                departmentId: recommendation.departmentId ?? source.department_id ?? null,
                departmentName: recommendation.departmentName || null,
                severity: source.severity || "medium",
                urgencyScore: computeUrgency({ severity: source.severity, text }),
                locationAddress: source.location_text || null,
                confidence,
                needsHumanReview,
                reason: recommendation.reason,
                routing: needsHumanReview ? "human_review" : "auto_assign",
                scores: recommendation.scores,
            },
        });
    } catch (error) {
        console.error("Analyze complaint failed:", error);
        res.status(500).json({ success: false, message: "Analysis failed" });
    }
};

// POST /api/ai/process/:complaint_id — run analysis + routing for a stored complaint.
// Persists complaint_ai_analysis and applies the routing decision
// (auto-assign or human review). Reviewer roles only.
const processComplaintAnalysis = async (req, res) => {
    try {
        const result = await analyzeAndRoute(Number(req.params.complaint_id));
        if (result.error === "not_found") {
            return res.status(404).json({ success: false, message: "Complaint not found" });
        }
        res.json({
            success: true,
            aiFailed: result.aiFailed,
            data: {
                analysis: result.analysis,
                analysis_id: result.persisted.analysis_id,
                routing: result.routing,
            },
        });
    } catch (error) {
        console.error("Process complaint analysis failed:", error);
        res.status(500).json({ success: false, message: "Analysis pipeline failed" });
    }
};

module.exports = { transcribe, analyzeComplaint, processComplaintAnalysis };
