// Evaluation set for the department knowledge base recommender.
// Each case: { text, category?, expected } — expected is department_id (1-6) or null.
// Run: node scripts/eval-department-kb.js

const CASES = [
    // Roads & Highways (1)
    { text: 'আমাদের রাস্তার গর্ত বড় হয়ে গেছে, রাতে হাঁটা বিপদজনক।', category: 'roads', expected: 1 },
    { text: 'এই রাস্তাটা বৃষ্টির পর পিচ্ছিল হয়ে গেছে।', category: 'roads', expected: 1 },
    { text: 'রাস্তার পাশে ফুটপাত ভেঙে গেছে, হাঁটা যাচ্ছে না।', category: 'roads', expected: 1 },
    // Water Supply (2)
    { text: 'আমাদের এলাকায় তিন দিন ধরে পানির চাপ নেই, ট্যাপ চালালে পানি আসে না।', category: 'water', expected: 2 },
    { text: 'পানির পাইপ লাইন ফেটে গেছে, রাস্তায় পানি জমছে।', category: 'water', expected: 2 },
    // Drainage & Sanitation (3)
    { text: 'আমাদের রাস্তায় নর্দমা বন্ধ হয়ে গেছে, ময়লা জমছে।', category: 'drainage', expected: 3 },
    { text: 'বাজারের ময়লা যাচ্ছে না, দুর্গন্ধ ছড়াচ্ছে।', category: 'sanitation', expected: 3 },
    // Electricity (4)
    { text: 'রাতে বিদ্যুৎ আসে না, লোডশেডিং চলছে।', category: 'electricity', expected: 4 },
    { text: 'মিটার ভুল পড়ছে, বিল বেশি আসছে।', category: 'electricity', expected: 4 },
    // Local Government (5)
    { text: 'জন্ম সনদ পেতে অনেক দেরি হচ্ছে।', category: 'other', expected: 5 },
    { text: 'পৌরসভার বাজারে জায়গা দখল হয়ে গেছে।', category: 'other', expected: 5 },
    // EDS (6)
    { text: 'অনলাইন পোর্টাল কাজ করছে না, লগইন করা যাচ্ছে না।', category: 'other', expected: 6 },
    // Ambiguous — should stay low confidence / human review
    { text: 'একটা সমস্যা হয়েছে আমাদের এলাকায়।', category: 'other', expected: null },
];

module.exports = CASES;

// Runner — only executes when invoked directly
if (require.main === module) {
    const { recommendDepartment } = require('../src/lib/departmentRecommender');
    let correct = 0;
    let reviewed = 0;
    console.log('text'.padEnd(60), 'expected', '->', 'predicted', 'conf', 'result');
    console.log('-'.repeat(110));
    for (const c of CASES) {
        const r = recommendDepartment({ text: c.text, category: c.category });
        const predicted = r.departmentId;
        const hit = predicted === c.expected;
        const needsReview = r.confidence < 0.85;
        if (hit) correct++;
        if (needsReview) reviewed++;
        console.log(
            c.text.slice(0, 58).padEnd(60),
            String(c.expected ?? 'null').padEnd(8), '->',
            String(predicted ?? 'null').padEnd(9),
            r.confidence.toFixed(2).padEnd(5),
            hit ? 'OK' : (needsReview ? 'REVIEW' : 'MISS')
        );
    }
    console.log('-'.repeat(110));
    console.log(`Accuracy (top-1): ${correct}/${CASES.length} = ${((correct / CASES.length) * 100).toFixed(0)}%`);
    console.log(`Sent to human review: ${reviewed}/${CASES.length}`);
}
