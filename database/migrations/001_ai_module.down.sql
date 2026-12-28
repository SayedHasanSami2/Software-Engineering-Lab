-- ============================================================
-- Migration 001 DOWN: revert AI complaint understanding module
-- Fully reversible.
-- ============================================================

-- 4. Status history: restore original column names, drop from_status
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'complaint_status_history' AND column_name = 'to_status'
    ) THEN
        ALTER TABLE complaint_status_history RENAME COLUMN to_status TO status;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'complaint_status_history' AND column_name = 'changed_at'
    ) THEN
        ALTER TABLE complaint_status_history RENAME COLUMN changed_at TO created_at;
    END IF;
END $$;

ALTER TABLE complaint_status_history DROP COLUMN IF EXISTS from_status;

-- 3. Duplicates
DROP TABLE IF EXISTS complaint_duplicates;
DROP TYPE IF EXISTS duplicate_state;

-- 2. Reviews
DROP TABLE IF EXISTS complaint_reviews;

-- 1. AI analysis
DROP TABLE IF EXISTS complaint_ai_analysis;
