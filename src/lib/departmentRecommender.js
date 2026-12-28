const DEPARTMENT_KNOWLEDGE_BASE = require("../data/departmentKnowledgeBase");

// Tokenize text into lowercase word tokens. Works for Bangla (Unicode letters) too.
const tokenize = (text = "") =>
    (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []);

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Keyword hit: ASCII keywords need word boundaries, Bangla keywords use substring match
// (Bangla compounds are often written without spaces).
const keywordHit = (textLower, keyword) => {
    if (/^[a-z0-9 ]+$/i.test(keyword)) {
        return new RegExp(`(^|[^a-z])${escapeRegExp(keyword.toLowerCase())}([^a-z]|$)`).test(textLower);
    }
    return textLower.includes(keyword);
};

// Jaccard token overlap between two texts (0..1)
const tokenSimilarity = (aTokens, bTokens) => {
    if (!aTokens.length || !bTokens.length) return 0;
    const bSet = new Set(bTokens);
    const intersection = aTokens.filter((t) => bSet.has(t)).length;
    const union = new Set([...aTokens, ...bTokens]).size;
    return intersection / union;
};

// Score weights — kept explicit so confidence stays explainable.
const W_KEYWORD = 1.5;   // per distinct keyword hit
const W_EXAMPLE = 3.0;   // best example-complaint similarity
const W_CATEGORY = 1.5;  // input category matches department's typical categories
const CONFIDENCE_MIDPOINT = 3.0; // raw score at which confidence = 0.5
// Below this raw score the match is noise (e.g. one shared common token) — return no department
const MIN_RAW_SCORE = 1.0;

// confidence = raw / (raw + MIDPOINT), capped at 0.99.
// Examples: 1 keyword hit -> ~0.17, keyword+example match -> ~0.55,
// strong multi-signal match -> 0.8-0.95. Below AUTO_ASSIGN_MIN_CONFIDENCE -> human review.
const toConfidence = (raw) => Math.min(0.99, raw / (raw + CONFIDENCE_MIDPOINT));

// Recommend a department for a complaint text.
// input: { text, category?, allowedDepartmentIds?, knowledgeBase? } —
// text should include description + transcript. knowledgeBase defaults to
// the static file; callers should pass getRoutingKnowledgeBase() output so
// admin-managed departments/rules take effect. allowedDepartmentIds
// (Set/array of ids, or null) restricts candidates — used to exclude
// soft-deleted departments.
// Returns { departmentId, departmentName, confidence, reason, scores } or nulls when no match.
const recommendDepartment = ({ text = "", category = null, allowedDepartmentIds = null, knowledgeBase = DEPARTMENT_KNOWLEDGE_BASE } = {}) => {
    const textLower = text.toLowerCase();
    const tokens = tokenize(text);
    const allowed = allowedDepartmentIds == null
        ? null
        : new Set(allowedDepartmentIds);
    const candidates = allowed
        ? knowledgeBase.filter((d) => allowed.has(d.department_id))
        : knowledgeBase;

    let best = null;

    for (const dept of candidates) {
        const hits = dept.keywords.filter((kw) => keywordHit(textLower, kw));
        const keywordScore = hits.length * W_KEYWORD;

        const exampleScore = Math.max(
            0,
            ...dept.examples.map((ex) => tokenSimilarity(tokens, tokenize(ex)))
        ) * W_EXAMPLE;

        // 'other' is a non-informative catch-all — it must not bias the recommendation
        const categoryBonus =
            category && category !== 'other' && dept.categories.includes(category) ? W_CATEGORY : 0;

        const raw = keywordScore + exampleScore + categoryBonus;
        if (!best || raw > best.raw) {
            best = { dept, raw, hits, exampleScore, categoryBonus };
        }
    }

    if (!best || best.raw < MIN_RAW_SCORE) {
        return {
            departmentId: null,
            departmentName: null,
            confidence: 0,
            reason: "No matching knowledge base entries",
            scores: [],
        };
    }

    const confidence = toConfidence(best.raw);
    const signals = [];
    if (best.hits.length) signals.push(`keywords: ${best.hits.slice(0, 5).join(", ")}`);
    if (best.exampleScore > 0) signals.push("similar to example complaint");
    if (best.categoryBonus) signals.push(`category '${category}'`);

    return {
        departmentId: best.dept.department_id,
        departmentName: best.dept.name,
        confidence: Number(confidence.toFixed(4)),
        reason: signals.join("; ") || "weak match",
        scores: candidates.map((d) => ({
            departmentId: d.department_id,
            name: d.name,
            confidence: Number(toConfidence(
                d.keywords.filter((kw) => keywordHit(textLower, kw)).length * W_KEYWORD +
                Math.max(0, ...d.examples.map((ex) => tokenSimilarity(tokens, tokenize(ex)))) * W_EXAMPLE +
                (category && category !== 'other' && d.categories.includes(category) ? W_CATEGORY : 0)
            ).toFixed(4)),
        })).sort((a, b) => b.confidence - a.confidence),
    };
};

module.exports = { recommendDepartment, toConfidence };
