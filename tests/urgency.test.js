const test = require("node:test");
const assert = require("node:assert");
const { computeUrgency } = require("../src/services/urgency.service");

// ---- AI score passthrough ----
test("uses AI urgencyScore when present", () => {
    assert.equal(computeUrgency({ urgencyScore: 87, severity: "low" }), 87);
    assert.equal(computeUrgency({ urgencyScore: "42", severity: "high" }), 42);
});

test("null/undefined/empty urgencyScore falls back to heuristic (not 0)", () => {
    // Regression: Number(null) === 0 is finite — must not be treated as AI score
    assert.equal(computeUrgency({ urgencyScore: null, severity: "high", text: "road" }), 70);
    assert.equal(computeUrgency({ urgencyScore: undefined, severity: "low", text: "road" }), 20);
    assert.equal(computeUrgency({ urgencyScore: "", severity: "medium", text: "road" }), 45);
});

test("clamps AI score to 0-100", () => {
    assert.equal(computeUrgency({ urgencyScore: 140 }), 100);
    assert.equal(computeUrgency({ urgencyScore: -5 }), 0);
});

// ---- severity base scores ----
test("severity base scores without keywords", () => {
    assert.equal(computeUrgency({ severity: "low", text: "road is broken" }), 20);
    assert.equal(computeUrgency({ severity: "medium", text: "road is broken" }), 45);
    assert.equal(computeUrgency({ severity: "high", text: "road is broken" }), 70);
    assert.equal(computeUrgency({ severity: "critical", text: "road is broken" }), 90);
});

test("defaults to medium when severity missing/unknown", () => {
    assert.equal(computeUrgency({ text: "something" }), 45);
    assert.equal(computeUrgency({ severity: "weird", text: "something" }), 45);
});

// ---- hazard bonus (+25) ----
test("hazard keywords add 25 (English + Bengali)", () => {
    assert.equal(computeUrgency({ severity: "low", text: "gas leak in kitchen" }), 45);
    assert.equal(computeUrgency({ severity: "low", text: "রান্নাঘরে গ্যাস লিক হচ্ছে" }), 45);
    assert.equal(computeUrgency({ severity: "medium", text: "fire in the market" }), 70);
    assert.equal(computeUrgency({ severity: "medium", text: "আগুন লেগেছে".replace("","") }), 70);
    assert.equal(computeUrgency({ severity: "low", text: "/live wire exposed/" }), 45);
    assert.equal(computeUrgency({ severity: "low", text: "দুর্ঘটনা হয়েছে রাস্তায়" }), 45);
});

// ---- vulnerable bonus (+10) ----
test("vulnerable-location keywords add 10", () => {
    assert.equal(computeUrgency({ severity: "low", text: "school boundary wall broken" }), 30);
    assert.equal(computeUrgency({ severity: "low", text: "হাসপাতালের সামনে গর্ত" }), 30);
    assert.equal(computeUrgency({ severity: "low", text: "a child fell into open drain" }), 30);
    assert.equal(computeUrgency({ severity: "low", text: "শিশু কুয়ায় পড়ে গেছে" }), 30);
});

// ---- stacking + cap ----
test("bonuses stack and cap at 100", () => {
    // critical 90 + hazard 25 + vulnerable 10 = 125 -> 100
    assert.equal(computeUrgency({ severity: "critical", text: "gas leak near school" }), 100);
    // medium 45 + hazard 25 + vulnerable 10 = 80
    assert.equal(computeUrgency({ severity: "medium", text: "fire at hospital" }), 80);
});
