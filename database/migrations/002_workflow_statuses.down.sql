-- ============================================================
-- Rollback for 002_workflow_statuses.up.sql
-- PostgreSQL cannot DROP VALUE from an enum, so the type is
-- recreated without 'rejected'/'duplicate' and all columns
-- that use complaint_status are re-pointed.
-- Requires: no rows may still use 'rejected' or 'duplicate'.
-- ============================================================

BEGIN;

-- Safety: fail loudly if the values are still in use
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM complaints WHERE status IN ('rejected','duplicate'))
       OR EXISTS (SELECT 1 FROM complaint_status_history
                  WHERE from_status IN ('rejected','duplicate')
                     OR to_status   IN ('rejected','duplicate')) THEN
        RAISE EXCEPTION 'Cannot remove enum values: complaints still use rejected/duplicate';
    END IF;
END $$;

ALTER TYPE complaint_status RENAME TO complaint_status_old;

CREATE TYPE complaint_status AS ENUM (
    'submitted',
    'ai_analysis',
    'under_review',
    'assigned',
    'received',
    'in_progress',
    'resolved',
    'confirmed',
    'reopened'
);

ALTER TABLE complaints
    ALTER COLUMN status TYPE complaint_status
    USING status::text::complaint_status;

ALTER TABLE complaint_status_history
    ALTER COLUMN from_status TYPE complaint_status
    USING from_status::text::complaint_status,
    ALTER COLUMN to_status TYPE complaint_status
    USING to_status::text::complaint_status;

DROP TYPE complaint_status_old;

COMMIT;
