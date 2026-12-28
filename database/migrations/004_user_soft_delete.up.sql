-- Soft-delete marker for users. Deletion also sets is_active = FALSE and
-- clears phone/email so they can be registered again; complaint history
-- keeps referencing the user row.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMP;
