const test = require('node:test');
const assert = require('node:assert');
const { decideRouting, PENDING_REVIEW_STATUS } = require('../src/lib/routing');
const aiConfig = require('../src/config/ai.config');

const THRESHOLD = aiConfig.AUTO_ASSIGN_MIN_CONFIDENCE; // 0.85

test('threshold config is 0.85', () => {
  assert.strictEqual(THRESHOLD, 0.85);
});

test('confidence exactly 0.85 auto-assigns', () => {
  const r = decideRouting({ confidence: 0.85, needsHumanReview: false, departmentId: 1 });
  assert.strictEqual(r.decision, 'auto_assign');
});

test('confidence 0.84 goes to pending review', () => {
  const r = decideRouting({ confidence: 0.84, needsHumanReview: false, departmentId: 1 });
  assert.strictEqual(r.decision, 'pending_review');
  assert.match(r.reason, /0\.84 < 0\.85/);
});

test('confidence 0.40 goes to pending review', () => {
  const r = decideRouting({ confidence: 0.40, needsHumanReview: false, departmentId: 1 });
  assert.strictEqual(r.decision, 'pending_review');
});

test('flagged analysis never auto-assigns even at high confidence', () => {
  const r = decideRouting({ confidence: 0.99, needsHumanReview: true, departmentId: 1 });
  assert.strictEqual(r.decision, 'pending_review');
  assert.match(r.reason, /flagged/);
});

test('high confidence without department stays pending', () => {
  const r = decideRouting({ confidence: 0.95, needsHumanReview: false, departmentId: null });
  assert.strictEqual(r.decision, 'pending_review');
  assert.match(r.reason, /no department/);
});

test('missing/invalid confidence treated as 0 -> pending', () => {
  for (const a of [{}, { confidence: null }, { confidence: 'abc' }, { confidence: -1 }]) {
    assert.strictEqual(decideRouting(a).decision, 'pending_review');
  }
});

test('PENDING_REVIEW maps to existing under_review status', () => {
  assert.strictEqual(PENDING_REVIEW_STATUS, 'under_review');
});
