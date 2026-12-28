const test = require('node:test');
const assert = require('node:assert');
const { recommendDepartment, toConfidence } = require('../src/lib/departmentRecommender');
const CASES = require('../scripts/eval-department-kb.js');

test('recommends correct department for clear keyword matches', () => {
  const roads = recommendDepartment({ text: 'রাস্তার গর্ত বড় হয়ে গেছে', category: 'roads' });
  assert.strictEqual(roads.departmentId, 1);
  assert.ok(roads.confidence > 0);
  assert.ok(roads.reason.length > 0);

  const water = recommendDepartment({ text: 'পানির পাইপ ফেটে গেছে', category: 'water' });
  assert.strictEqual(water.departmentId, 2);

  const elec = recommendDepartment({ text: 'লোডশেডিং চলছে, বিদ্যুৎ নেই', category: 'electricity' });
  assert.strictEqual(elec.departmentId, 4);
});

test('returns null department for unrelated text', () => {
  const r = recommendDepartment({ text: 'আজ আবহাওয়া ভালো', category: 'other' });
  assert.strictEqual(r.departmentId, null);
  assert.strictEqual(r.confidence, 0);
});

test('confidence is always between 0 and 1', () => {
  for (const c of CASES) {
    const r = recommendDepartment({ text: c.text, category: c.category });
    assert.ok(r.confidence >= 0 && r.confidence <= 1, `confidence ${r.confidence} out of range`);
  }
});

test('scores array covers all departments sorted desc', () => {
  const r = recommendDepartment({ text: 'রাস্তার গর্ত', category: 'roads' });
  assert.strictEqual(r.scores.length, 6);
  for (let i = 1; i < r.scores.length; i++) {
    assert.ok(r.scores[i - 1].confidence >= r.scores[i].confidence);
  }
});

test('knowledgeBase override routes to DB-provided departments only', () => {
  // Simulates getRoutingKnowledgeBase() output: a custom admin-added dept
  // plus a subset of built-ins — ids outside the list must never appear.
  const knowledgeBase = [
    { department_id: 99, name: 'Custom Dept', keywords: ['customkw'], categories: [], examples: [] },
    { department_id: 2, name: 'Water Supply', keywords: ['পানি'], categories: ['water'], examples: [] },
  ];
  const hit = recommendDepartment({ text: 'customkw problem', category: 'other', knowledgeBase });
  assert.strictEqual(hit.departmentId, 99);

  const onlyActive = recommendDepartment({
    text: 'রাস্তার গর্ত', category: 'roads',
    knowledgeBase, allowedDepartmentIds: [99],
  });
  // roads (id 1) is filtered out — no candidate matches, so no department
  assert.strictEqual(onlyActive.departmentId, null);
});

test('toConfidence maps raw score monotonically', () => {
  assert.ok(toConfidence(10) > toConfidence(3));
  assert.ok(toConfidence(3) > toConfidence(0.5));
  assert.ok(toConfidence(100) <= 0.99);
});

test('eval set: majority of clear cases hit expected department', () => {
  const clearCases = CASES.filter((c) => c.expected !== null);
  const hits = clearCases.filter(
    (c) => recommendDepartment({ text: c.text, category: c.category }).departmentId === c.expected
  ).length;
  // Knowledge base is keyword-based — expect at least 70% on this small set
  assert.ok(hits / clearCases.length >= 0.7, `only ${hits}/${clearCases.length} correct`);
});
