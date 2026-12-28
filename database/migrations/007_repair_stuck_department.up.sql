-- Repair complaints stuck with a department_id but a pre-assignment status
-- (submitted / ai_analysis / under_review). Such rows are visible to the
-- department's officers but cannot be acted on, because the workflow only
-- allows transitions out of 'assigned' onward.
--
-- Rows are excluded when the LATEST AI analysis flagged the complaint for
-- human review AND suggested this same department — the review queue may
-- legitimately hold those while a reviewer decides.
--
-- Matching rows are listed via RAISE NOTICE before being updated.

DO $$
DECLARE
    r RECORD;
    repaired INTEGER := 0;
BEGIN
    FOR r IN
        SELECT c.complaint_id, c.reference_code, c.status, c.department_id, d.name AS dept_name
        FROM complaints c
        JOIN departments d ON d.department_id = c.department_id
        WHERE c.department_id IS NOT NULL
          AND c.status IN ('submitted', 'ai_analysis', 'under_review')
          AND NOT EXISTS (
              SELECT 1
              FROM complaint_ai_analysis a
              WHERE a.complaint_id = c.complaint_id
                AND a.needs_human_review = TRUE
                AND a.department_id = c.department_id
                AND a.created_at = (
                    SELECT MAX(created_at)
                    FROM complaint_ai_analysis
                    WHERE complaint_id = c.complaint_id
                )
          )
        ORDER BY c.complaint_id
    LOOP
        RAISE NOTICE 'stuck complaint % (%): status=% dept=% (%)',
            r.reference_code, r.complaint_id, r.status, r.dept_name, r.department_id;

        INSERT INTO complaint_status_history (complaint_id, from_status, to_status, changed_by, note)
        VALUES (r.complaint_id, r.status, 'assigned', NULL,
                'Migration 007: repaired stuck pre-assignment status with department set');

        INSERT INTO audit_logs (user_id, action, entity_type, entity_id, details)
        VALUES (NULL, 'MIGRATION_REPAIR', 'complaint', r.complaint_id,
                json_build_object('reference_code', r.reference_code,
                                  'from_status', r.status,
                                  'to_status', 'assigned',
                                  'department_id', r.department_id));

        UPDATE complaints
        SET status = 'assigned', updated_at = CURRENT_TIMESTAMP
        WHERE complaint_id = r.complaint_id;

        repaired := repaired + 1;
    END LOOP;

    RAISE NOTICE 'migration 007: repaired % stuck complaint(s)', repaired;
END $$;
