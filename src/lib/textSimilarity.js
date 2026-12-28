// Word-overlap similarity for duplicate detection.
// Tokens = Unicode letters/numbers (works for Bengali + English).
// Method is isolated here so it can be swapped (e.g. embeddings) later.

const tokenize = (text = "") =>
    new Set(
        String(text)
            .toLowerCase()
            .match(/[\p{L}\p{M}\p{N}]+/gu) || []
    );

// Jaccard index: |A ∩ B| / |A ∪ B|
const wordSimilarity = (textA, textB) => {
    const a = tokenize(textA);
    const b = tokenize(textB);
    if (a.size === 0 || b.size === 0) return 0;
    let intersection = 0;
    for (const token of a) if (b.has(token)) intersection += 1;
    return intersection / (a.size + b.size - intersection);
};

module.exports = { tokenize, wordSimilarity };
