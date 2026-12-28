// Urgency scoring (0-100).
//
// Priority:
//   1. If the AI module supplied urgencyScore, use it (clamped 0-100).
//   2. Otherwise derive from severity + keyword signals:
//        LOW=20, MEDIUM=45, HIGH=70 (+ CRITICAL=90 — see note)
//        +25 if hazard keywords (gas/fire/accident/live wire), bn+en
//        +10 if vulnerable-location keywords (school/hospital/child), bn+en
//        capped at 100.
//
// NOTE: spec listed only LOW/MEDIUM/HIGH; 'critical' severity exists in the
// complaints CHECK constraint, so it maps to 90 — flag for review.
// Keyword lists are assumptions — edit freely.

const SEVERITY_BASE = {
    low: 20,
    medium: 45,
    high: 70,
    critical: 90,
};

const HAZARD_KEYWORDS = [
    "gas", "গ্যাস", "gas leak", "গ্যাস লিক", "lid",
    "fire", "আগুন", "অগ্নিকাণ্ড", "অগ্নি", "পোড়া", "দগ্ধ",
    "accident", "দুর্ঘটনা", "দুর্ঘটনাগ্রস্ত",
    "live wire", "লাইভ ওয়্যার", "উন্মুক্ত বৈদ্যুতিক", "বিদ্যুৎ লাইন",
];

const VULNERABLE_KEYWORDS = [
    "school", "বিদ্যালয়", "স্কুল", "college", "কলেজ",
    "hospital", "হাসপাতাল", "clinic", "ক্লিনিক",
    "child", "শিশু", "বাচ্চা", "children",
];

const hasAny = (text, keywords) => {
    if (!text) return false;
    const lower = text.toLowerCase();
    return keywords.some((kw) => lower.includes(kw.toLowerCase()));
};

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

// input: { urgencyScore?, severity?, text? } — text = description + transcript
const computeUrgency = ({ urgencyScore, severity, text } = {}) => {
    // Only a real AI score overrides the heuristic — null/undefined/"" must not
    // be coerced to 0 (Number(null) === 0 is finite!)
    if (urgencyScore !== null && urgencyScore !== undefined && urgencyScore !== "") {
        const aiScore = Number(urgencyScore);
        if (Number.isFinite(aiScore)) return clamp(aiScore);
    }

    let score = SEVERITY_BASE[String(severity || "").toLowerCase()] ?? SEVERITY_BASE.medium;
    if (hasAny(text, HAZARD_KEYWORDS)) score += 25;
    if (hasAny(text, VULNERABLE_KEYWORDS)) score += 10;
    return clamp(score);
};

module.exports = { computeUrgency, SEVERITY_BASE, HAZARD_KEYWORDS, VULNERABLE_KEYWORDS };
