-- ============================================================
-- VoiceDesk BD - Database Schema
-- PostgreSQL
--
-- Base schema only. Later changes live in database/migrations/
-- (NNN_name.up.sql / .down.sql). Apply everything with:
--   npm run db:setup
-- ============================================================

-- Roles: Citizen, Operator, Department Officer, Administrator
CREATE TABLE IF NOT EXISTS roles (
    role_id     SERIAL PRIMARY KEY,
    role_name   VARCHAR(50) NOT NULL UNIQUE,
    description TEXT
);

-- Government departments / offices that receive complaints
CREATE TABLE IF NOT EXISTS departments (
    department_id   SERIAL PRIMARY KEY,
    name            VARCHAR(150) NOT NULL UNIQUE,
    description     TEXT,
    contact_info    VARCHAR(255),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- All system users (citizens, operators, officers, admins)
CREATE TABLE IF NOT EXISTS users (
    user_id         SERIAL PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    phone           VARCHAR(20) UNIQUE,
    email           VARCHAR(150) UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    role_id         INTEGER NOT NULL REFERENCES roles(role_id),
    department_id   INTEGER REFERENCES departments(department_id),
    address         TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    deleted_at      TIMESTAMP,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Complaint lifecycle statuses (from proposal slide 7)
DO $$ BEGIN
    CREATE TYPE complaint_status AS ENUM (
        'submitted',
        'ai_analysis',
        'under_review',
        'assigned',
        'received',
        'in_progress',
        'resolved',
        'confirmed',
        'reopened',
        'rejected',
        'duplicate'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

-- Core complaints table
CREATE TABLE IF NOT EXISTS complaints (
    complaint_id        SERIAL PRIMARY KEY,
    reference_code      VARCHAR(20) UNIQUE,          -- e.g. VD-2026-0001
    citizen_id          INTEGER NOT NULL REFERENCES users(user_id),
    operator_id         INTEGER REFERENCES users(user_id),  -- if filed by operator on behalf
    department_id       INTEGER REFERENCES departments(department_id),
    assigned_officer_id INTEGER REFERENCES users(user_id),
    category            VARCHAR(100),                -- roads, water, drainage, etc.
    description         TEXT NOT NULL,
    transcript          TEXT,                        -- speech-to-text output
    location_text       VARCHAR(255),
    latitude            DECIMAL(10, 7),
    longitude           DECIMAL(10, 7),
    severity            VARCHAR(20) DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
    status              complaint_status DEFAULT 'submitted',
    ai_confidence       DECIMAL(5, 4),               -- 0.0000 - 1.0000
    ai_suggested_department_id INTEGER REFERENCES departments(department_id),
    requires_review     BOOLEAN DEFAULT FALSE,       -- human-in-the-loop flag
    audio_file_path     VARCHAR(500),
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Every status change is logged (accountability / tracking)
CREATE TABLE IF NOT EXISTS complaint_status_history (
    history_id      SERIAL PRIMARY KEY,
    complaint_id    INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    from_status     complaint_status,
    to_status       complaint_status NOT NULL,
    changed_by      INTEGER REFERENCES users(user_id),
    note            TEXT,
    changed_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Resolution evidence uploaded by officers (photos, documents)
CREATE TABLE IF NOT EXISTS complaint_evidence (
    evidence_id     SERIAL PRIMARY KEY,
    complaint_id    INTEGER NOT NULL REFERENCES complaints(complaint_id) ON DELETE CASCADE,
    file_path       VARCHAR(500) NOT NULL,
    file_type       VARCHAR(50),
    caption         TEXT,
    uploaded_by     INTEGER REFERENCES users(user_id),
    uploaded_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- RAG knowledge base: department routing rules
CREATE TABLE IF NOT EXISTS routing_rules (
    rule_id         SERIAL PRIMARY KEY,
    department_id   INTEGER NOT NULL REFERENCES departments(department_id),
    category        VARCHAR(100),
    keywords        TEXT,                            -- comma-separated keywords (Bengali + English)
    priority        INTEGER DEFAULT 0,               -- higher = checked first
    description     TEXT,
    is_active       BOOLEAN DEFAULT TRUE,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Audit log for security and traceability
CREATE TABLE IF NOT EXISTS audit_logs (
    log_id          SERIAL PRIMARY KEY,
    user_id         INTEGER REFERENCES users(user_id),
    action          VARCHAR(100) NOT NULL,           -- e.g. LOGIN, COMPLAINT_SUBMIT, STATUS_UPDATE
    entity_type     VARCHAR(50),                     -- e.g. complaint, user
    entity_id       INTEGER,
    details         JSONB,
    ip_address      VARCHAR(45),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Complaint reference numbers (VD-YYYY-NNNN) — sequence-backed, see migrations
CREATE SEQUENCE IF NOT EXISTS complaint_ref_seq;

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_complaints_citizen   ON complaints(citizen_id);
CREATE INDEX IF NOT EXISTS idx_complaints_department ON complaints(department_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status    ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_location  ON complaints(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_history_complaint    ON complaint_status_history(complaint_id);

-- ============================================================
-- Seed data: the four roles from the proposal
-- ============================================================
INSERT INTO roles (role_name, description) VALUES
    ('Citizen',          'General public - submits and tracks complaints'),
    ('Operator',         'Staff who file complaints on behalf of citizens'),
    ('Department Officer','Receives, updates and resolves complaints for a department'),
    ('Administrator',    'Manages users, departments, routing rules and monitoring')
ON CONFLICT (role_name) DO NOTHING;

-- Sample departments (customize as needed)
INSERT INTO departments (name, description, contact_info) VALUES
    ('Roads & Highways',    'Road construction, repair and maintenance', ' Hotline: 16231'),
    ('Water Supply',        'Drinking water and WASA-related issues',    ' Hotline: 16163'),
    ('Drainage & Sanitation','Blocked drains, waste and sanitation',     ' Hotline: 16164'),
    ('Electricity',         'Power outages and electrical faults',       ' Hotline: 121'),
    ('Local Government',    'Municipal and union-level civic issues',    ' - ')
ON CONFLICT DO NOTHING;
