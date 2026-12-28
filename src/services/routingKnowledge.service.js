// Builds the department knowledge base from the DATABASE at request time:
// active departments + their active routing_rules, merged with the static
// data file (examples + baseline keywords) for built-in departments.
// This is what makes admin-added departments and Routing-rules edits
// actually affect AI routing — and guarantees department_id always exists,
// so persistence can never hit a foreign-key error.
const db = require("../config/db");
const STATIC_KB = require("../data/departmentKnowledgeBase");

const staticById = new Map(STATIC_KB.map((d) => [d.department_id, d]));

const splitKeywords = (text) =>
    String(text || "").split(",").map((s) => s.trim()).filter(Boolean);

// Returns candidate entries in the same shape recommendDepartment expects:
// { department_id, name, keywords[], categories[], examples[] }
const getRoutingKnowledgeBase = async () => {
    const result = await db.query(
        `SELECT d.department_id, d.name,
                r.category AS rule_category, r.keywords AS rule_keywords
         FROM departments d
         LEFT JOIN routing_rules r
           ON r.department_id = d.department_id AND r.is_active = TRUE
         WHERE d.is_active = TRUE
         ORDER BY d.department_id, r.priority DESC`
    );

    const byId = new Map();
    for (const row of result.rows) {
        let entry = byId.get(row.department_id);
        if (!entry) {
            const staticKb = staticById.get(row.department_id) || {};
            entry = {
                department_id: row.department_id,
                name: row.name, // DB name is authoritative (admin may rename)
                keywords: new Set(staticKb.keywords || []),
                categories: new Set(staticKb.categories || []),
                examples: staticKb.examples || [],
            };
            byId.set(row.department_id, entry);
        }
        for (const kw of splitKeywords(row.rule_keywords)) entry.keywords.add(kw);
        if (row.rule_category) entry.categories.add(row.rule_category);
    }

    return [...byId.values()].map((e) => ({
        department_id: e.department_id,
        name: e.name,
        keywords: [...e.keywords],
        categories: [...e.categories],
        examples: e.examples,
    }));
};

module.exports = { getRoutingKnowledgeBase };
