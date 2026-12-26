-- ============================================================
-- Migration 001: AI complaint understanding module
-- Reversible — see 001_ai_module.down.sql
-- ============================================================

-- 1. AI analysis per complaint (append-only; latest row = current)
CREATE TABLE IF NOT EXISTS complaint_ai_analysis (
    analysis_id        SERIAL PRIMARY KEY,
    complaint_id       INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    category_id        VARCHAR(100),
    department_id      INTEGER REFERENCES departments(department_id),
    severity           VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    urgency_score      INTEGER CHECK (urgency_score BETWEEN 0 AND 100),
    confidence         DECIMAL(5,4) CHECK (confidence >= 0 AND confidence <= 1),
    location_address   TEXT,
    needs_human_review BOOLEAN NOT NULL DEFAULT TRUE,
    reason             TEXT,
    created_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ai_analysis_complaint
    ON complaint_ai_analysis(complaint_id, created_at DESC);
-- Review queue: complaints needing human review, highest urgency first
CREATE INDEX IF NOT EXISTS idx_ai_analysis_review_queue
    ON complaint_ai_analysis(needs_human_review, urgency_score DESC);

-- 2. Human review records (category/department corrections by reviewers)
CREATE TABLE IF NOT EXISTS complaint_reviews (
    review_id          SERIAL PRIMARY KEY,
    complaint_id       INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    reviewer_id        INTEGER NOT NULL REFERENCES users(user_id),
    old_category       VARCHAR(100),
    new_category       VARCHAR(100),
    old_department_id  INTEGER REFERENCES departments(department_id),
    new_department_id  INTEGER REFERENCES departments(department_id),
    note               TEXT,
    reviewed_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reviews_complaint ON complaint_reviews(complaint_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewer  ON complaint_reviews(reviewer_id, reviewed_at DESC);

-- 3. Duplicate complaint links
DO $$ BEGIN
    CREATE TYPE duplicate_state AS ENUM ('SUGGESTED', 'CONFIRMED', 'DISMISSED');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS complaint_duplicates (
    duplicate_id     SERIAL PRIMARY KEY,
    complaint_id     INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    duplicate_of_id  INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    similarity       DECIMAL(5,4) CHECK (similarity >= 0 AND similarity <= 1),
    state            duplicate_state NOT NULL DEFAULT 'SUGGESTED',
    created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (complaint_id <> duplicate_of_id)
);

CREATE INDEX IF NOT EXISTS idx_duplicates_complaint ON complaint_duplicates(complaint_id);
CREATE INDEX IF NOT EXISTS idx_duplicates_of       ON complaint_duplicates(duplicate_of_id);
CREATE INDEX IF NOT EXISTS idx_duplicates_state    ON complaint_duplicates(state) WHERE state = 'SUGGESTED';

-- 4. Status history: align with spec — from_status, to_status, changed_at
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'complaint_status_history' AND column_name = 'status'
    ) THEN
        ALTER TABLE complaint_status_history RENAME COLUMN status TO to_status;
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'complaint_status_history' AND column_name = 'created_at'
    ) THEN
        ALTER TABLE complaint_status_history RENAME COLUMN created_at TO changed_at;
    END IF;
END $$;

ALTER TABLE complaint_status_history
    ADD COLUMN IF NOT EXISTS from_status complaint_status;
