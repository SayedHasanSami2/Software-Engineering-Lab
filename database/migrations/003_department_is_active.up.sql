-- Soft-delete flag for departments. Complaints, history and users keep
-- referencing the row; inactive departments are hidden from dropdowns
-- and AI routing.
ALTER TABLE departments
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
