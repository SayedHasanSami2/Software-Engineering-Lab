-- ============================================================
-- Migration 002: workflow statuses REJECTED and DUPLICATE
-- Reversible — see 002_workflow_statuses.down.sql
-- Adds two terminal statuses used by the review workflow:
--   PENDING_REVIEW -> ASSIGNED | REJECTED | DUPLICATE
-- ============================================================

ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'rejected';
ALTER TYPE complaint_status ADD VALUE IF NOT EXISTS 'duplicate';
