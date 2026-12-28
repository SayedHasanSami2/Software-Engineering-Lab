const test = require("node:test");
const assert = require("node:assert");
const { normalizeStatus, canTransition } = require("../src/lib/workflow");

// ---- normalizeStatus: spec names + db names ----
test("normalizeStatus maps spec workflow names", () => {
    assert.equal(normalizeStatus("PENDING_REVIEW"), "under_review");
    assert.equal(normalizeStatus("ASSIGNED"), "assigned");
    assert.equal(normalizeStatus("IN_PROGRESS"), "in_progress");
    assert.equal(normalizeStatus("RESOLVED"), "resolved");
    assert.equal(normalizeStatus("REJECTED"), "rejected");
    assert.equal(normalizeStatus("DUPLICATE"), "duplicate");
});

test("normalizeStatus accepts db names case-insensitively", () => {
    assert.equal(normalizeStatus("assigned"), "assigned");
    assert.equal(normalizeStatus("Under_Review"), "under_review");
    assert.equal(normalizeStatus("in-progress"), "in_progress");
});

test("normalizeStatus rejects unknown values", () => {
    assert.equal(normalizeStatus("bogus"), null);
    assert.equal(normalizeStatus(""), null);
    assert.equal(normalizeStatus(null), null);
});

// ---- staff transitions ----
test("PENDING_REVIEW -> ASSIGNED / REJECTED / DUPLICATE allowed", () => {
    for (const to of ["assigned", "rejected", "duplicate"]) {
        assert.equal(canTransition("under_review", to).ok, true, `under_review -> ${to}`);
    }
});

test("PENDING_REVIEW cannot skip to IN_PROGRESS/RESOLVED", () => {
    assert.equal(canTransition("under_review", "in_progress").ok, false);
    assert.equal(canTransition("under_review", "resolved").ok, false);
});

test("ASSIGNED -> IN_PROGRESS / REJECTED only", () => {
    assert.equal(canTransition("assigned", "in_progress").ok, true);
    assert.equal(canTransition("assigned", "rejected").ok, true);
    assert.equal(canTransition("assigned", "resolved").ok, false);
    assert.equal(canTransition("assigned", "under_review").ok, false);
});

test("IN_PROGRESS -> RESOLVED / REJECTED only", () => {
    assert.equal(canTransition("in_progress", "resolved").ok, true);
    assert.equal(canTransition("in_progress", "rejected").ok, true);
    assert.equal(canTransition("in_progress", "assigned").ok, false);
});

test("RESOLVED -> IN_PROGRESS (reopen work) allowed for staff", () => {
    assert.equal(canTransition("resolved", "in_progress").ok, true);
    assert.equal(canTransition("resolved", "assigned").ok, false);
});

test("REOPENED -> IN_PROGRESS allowed for staff", () => {
    assert.equal(canTransition("reopened", "in_progress").ok, true);
    assert.equal(canTransition("reopened", "assigned").ok, false);
    assert.equal(canTransition("reopened", "resolved").ok, false);
});

test("terminal states have no staff transitions", () => {
    for (const from of ["rejected", "duplicate", "confirmed", "submitted", "ai_analysis", "received"]) {
        assert.equal(canTransition(from, "in_progress").ok, false, from);
        assert.equal(canTransition(from, "assigned").ok, false, from);
    }
});

// ---- citizen transitions ----
test("citizen: resolved -> confirmed | reopened, confirmed -> reopened", () => {
    assert.equal(canTransition("resolved", "confirmed", { citizen: true }).ok, true);
    assert.equal(canTransition("resolved", "reopened", { citizen: true }).ok, true);
    assert.equal(canTransition("confirmed", "reopened", { citizen: true }).ok, true);
});

test("citizen cannot use staff transitions", () => {
    assert.equal(canTransition("under_review", "assigned", { citizen: true }).ok, false);
    assert.equal(canTransition("in_progress", "resolved", { citizen: true }).ok, false);
});

test("staff cannot confirm or reopen (citizen-only)", () => {
    assert.equal(canTransition("resolved", "confirmed").ok, false);
    assert.equal(canTransition("confirmed", "reopened").ok, false);
});
