const test = require("node:test");
const assert = require("node:assert");
const { tokenize, wordSimilarity } = require("../src/lib/textSimilarity");
const { scoreCandidates, isSameLocation } = require("../src/services/duplicate.service");

// ---- tokenize ----
test("tokenize splits Bengali + English words, lowercases", () => {
    const tokens = tokenize("গ্যাস লিক Gas LEAK!  Piscine-road");
    assert.ok(tokens.has("গ্যাস"));
    assert.ok(tokens.has("lick") === false);
    assert.ok(tokens.has("লিক"));
    assert.ok(tokens.has("gas"));
    assert.ok(tokens.has("leak"));
    assert.ok(tokens.has("piscine"));
    assert.ok(tokens.has("road"));
});

// ---- wordSimilarity ----
test("identical texts score 1, disjoint score 0", () => {
    assert.equal(wordSimilarity("গ্যাস লিক রাস্তায়", "গ্যাস লিক রাস্তায়"), 1);
    assert.equal(wordSimilarity("aaa bbb", "xxx yyy"), 0);
});

test("partial overlap gives Jaccard score", () => {
    // {gas,leak,road} vs {gas,leak,street}: 2/4 = 0.5
    assert.equal(wordSimilarity("gas leak road", "gas leak street"), 0.5);
});

test("empty text scores 0", () => {
    assert.equal(wordSimilarity("", "gas leak"), 0);
    assert.equal(wordSimilarity(null, "gas leak"), 0);
});

// ---- isSameLocation ----
test("same normalized location_text matches", () => {
    assert.equal(isSameLocation(
        { location_text: "Dhanmondi,  Dhaka" },
        { location_text: "dhanmondi, dhaka" }, 0.002
    ), true);
});

test("different location_text does not match", () => {
    assert.equal(isSameLocation(
        { location_text: "Dhanmondi" },
        { location_text: "Mirpur" }, 0.002
    ), false);
});

test("coordinates within tolerance match when text missing", () => {
    assert.equal(isSameLocation(
        { location_text: null, latitude: 23.7461, longitude: 90.3742 },
        { location_text: null, latitude: 23.7465, longitude: 90.3745 }, 0.002
    ), true);
    assert.equal(isSameLocation(
        { location_text: null, latitude: 23.7, longitude: 90.3 },
        { location_text: null, latitude: 23.8, longitude: 90.4 }, 0.002
    ), false);
});

// ---- scoreCandidates (pure, no DB) ----
test("suggests only same-category handled upstream; scores by similarity + location", () => {
    const complaint = {
        complaint_id: 1,
        description: "gas leak in the kitchen pipe",
        transcript: null,
        location_text: "Dhanmondi",
        latitude: null, longitude: null,
    };
    const candidates = [
        { complaint_id: 2, description: "gas leak in kitchen pipe again", transcript: null, location_text: "dhanmondi", status: "under_review" },
        { complaint_id: 3, description: "completely unrelated street dog", transcript: null, location_text: "dhanmondi", status: "under_review" },
        { complaint_id: 4, description: "gas leak in kitchen pipe", transcript: null, location_text: "Mirpur", status: "under_review" },
        { complaint_id: 1, description: "gas leak in kitchen pipe", transcript: null, location_text: "Dhanmondi", status: "under_review" }, // self
    ];
    const matches = scoreCandidates(complaint, candidates, 0.4);
    assert.equal(matches.length, 1);
    assert.equal(matches[0].candidate.complaint_id, 2);
    assert.ok(matches[0].similarity >= 0.4);
});
