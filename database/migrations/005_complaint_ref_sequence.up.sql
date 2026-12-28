-- Complaint reference numbers come from a sequence, not COUNT(*)+1,
-- so concurrent submissions can never collide. Seeded above the current
-- row count so existing VD-YYYY-NNNN codes stay unique.
CREATE SEQUENCE IF NOT EXISTS complaint_ref_seq;
SELECT setval('complaint_ref_seq', GREATEST((SELECT COUNT(*) FROM complaints), 1));
