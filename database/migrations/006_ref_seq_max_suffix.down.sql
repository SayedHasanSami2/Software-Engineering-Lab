-- No-op: the sequence floor is data, not schema — there is nothing to
-- structurally revert. Re-running 005's COUNT(*) seed would reintroduce
-- the collision bug, so the down migration intentionally does nothing.
SELECT 1;
