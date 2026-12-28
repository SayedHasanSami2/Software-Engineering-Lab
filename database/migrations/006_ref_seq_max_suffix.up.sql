-- Fix complaint_ref_seq floor: seed from the highest existing numeric
-- suffix, not COUNT(*). COUNT(*) breaks when reference codes have gaps
-- (e.g. only VD-2026-0002 and VD-2026-0003 exist but other rows inflate
-- the count, or vice versa) — the generated code can collide with an
-- existing reference_code and fail with a unique-constraint 500.
--
-- setval(..., is_called => false) makes the NEXT nextval return max+1.
-- The suffix is the trailing digit run, so VD-SEED-005 counts as 5.
CREATE SEQUENCE IF NOT EXISTS complaint_ref_seq;
SELECT setval(
    'complaint_ref_seq',
    COALESCE((
        SELECT MAX(CAST(substring(reference_code from '[0-9]+$') AS INTEGER))
        FROM complaints
    ), 0) + 1,
    false
);
