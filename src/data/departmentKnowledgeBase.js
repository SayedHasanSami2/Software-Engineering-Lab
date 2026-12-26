// Department knowledge base — editable data file.
// Each entry: responsibilities, keywords (Bangla + English), example complaints (Bangla),
// and typical complaint categories used for scoring.
//
// ASSUMPTIONS TO VERIFY:
// - department_id values match the departments table (verified 2026-12-26: ids 1-6 exist).
// - 'EDS' (id 6) has unknown responsibilities — placeholder entry, please confirm.
// - Example complaints are illustrative, not real data.
// - Category mapping is approximate (e.g. sanitation -> Drainage & Sanitation).

const DEPARTMENT_KNOWLEDGE_BASE = [
    {
        department_id: 1,
        name: 'Roads & Highways',
        responsibilities:
            'Road construction, repair and maintenance, potholes, street resurfacing, footpaths, road signage, traffic signals, highway issues.',
        keywords: [
            'road', 'roads', 'street', 'highway', 'pothole', 'potholes',
            'footpath', 'sidewalk', 'traffic signal', 'streetlight',
            'রাস্তা', 'রাস্তার', 'গর্ত', 'আসফাল্ট', 'ফুটপাত', 'ট্রাফিক সিগন্যাল',
            'স্ট্রিটলাইট', 'হাইওয়ে',
        ],
        categories: ['roads'],
        examples: [
            'আমাদের রাস্তার গর্ত বড় হয়ে গেছে, রাতে হাঁটা বিপদজনক।',
            'এই রাস্তাটা বৃষ্টির পর পিচ্ছিল হয়ে গেছে।',
        ],
    },
    {
        department_id: 2,
        name: 'Water Supply',
        responsibilities:
            'Drinking water supply, WASA connections, water pipeline bursts, low water pressure, water quality, tube well problems.',
        keywords: [
            'water', 'water supply', 'pipeline', 'tap', 'wasa', 'drinking water',
            'পানি', 'পানির', 'পাইপ', 'পাইপলাইন', 'ট্যাপ', 'ওয়াসা', 'নল', 'নলের',
        ],
        categories: ['water'],
        examples: [
            'আমাদের এলাকায় তিন দিন ধরে পানির চাপ নেই, ট্যাপ চালালে পানি আসে না।',
            'পানির পাইপ লাইন ফেটে গেছে, রাস্তায় পানি জমছে।',
        ],
    },
    {
        department_id: 3,
        name: 'Drainage & Sanitation',
        responsibilities:
            'Blocked drains, sewage overflow, garbage collection, waste management, dirty markets, public toilets, sanitation.',
        keywords: [
            'drain', 'drains', 'drainage', 'sewage', 'garbage', 'waste',
            'ড্রেন', 'ড্রেনেজ', 'নর্দমা', 'ময়লা', 'আবর্জনা', 'আবর্জনার',
            'নোংরা', 'বর্জ্য', 'ময়লার',
        ],
        categories: ['drainage', 'sanitation'],
        examples: [
            'আমাদের রাস্তায় নর্দমা বন্ধ হয়ে গেছে, ময়লা জমছে।',
            'বাজারের ময়লা যাচ্ছে না, দুর্গন্ধ ছড়াচ্ছে।',
        ],
    },
    {
        department_id: 4,
        name: 'Electricity',
        responsibilities:
            'Power outages, electrical faults, transformer problems, meter issues, illegal connections, street light electricity.',
        keywords: [
            'electricity', 'power', 'electric', 'transformer', 'meter', 'voltage',
            'বিদ্যুৎ', 'বিদ্যুতের', 'মিটার', 'ট্রান্সফরমার', 'লোডশেডিং', 'পাওয়ার',
        ],
        categories: ['electricity'],
        examples: [
            'রাতে বিদ্যুৎ আসে না, লোডশেডিং চলছে।',
            'মিটার ভুল পড়ছে, বিল বেশি আসছে।',
        ],
    },
    {
        department_id: 5,
        name: 'Local Government',
        responsibilities:
            'Municipal services, union-level civic issues, certificates, local tax, market regulation, community facilities.',
        keywords: [
            'municipal', 'union', 'local', 'certificate', 'tax', 'market', 'ward',
            'পৌর', 'পৌরসভা', 'ইউনিয়ন', 'সার্টিফিকেট', 'ট্যাক্স', 'বাজার', 'ওয়ার্ড',
        ],
        categories: ['other'],
        examples: [
            'জন্ম সনদ পেতে অনেক দেরি হচ্ছে।',
            'পৌরসভার বাজারে জায়গা দখল হয়ে গেছে।',
        ],
    },
    {
        department_id: 6,
        name: 'EDS',
        responsibilities:
            'ASSUMPTION — exact mandate unknown. Appears to be an ICT/digital services department; please confirm.',
        keywords: [
            'online', 'website', 'app', 'digital', 'internet', 'email', 'portal',
            'অনলাইন', 'ওয়েবসাইট', 'অ্যাপ', 'ডিজিটাল', 'ইন্টারনেট', 'পোর্টাল',
        ],
        categories: ['other'],
        examples: [
            'অনলাইন পোর্টাল কাজ করছে না, লগইন করা যাচ্ছে না।',
        ],
    },
];

module.exports = DEPARTMENT_KNOWLEDGE_BASE;
