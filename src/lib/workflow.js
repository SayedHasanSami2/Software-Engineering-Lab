// Complaint workflow state machine.
//
// Spec names -> DB enum values (complaint_status):
//   PENDING_REVIEW -> under_review
//   ASSIGNED       -> assigned
//   IN_PROGRESS    -> in_progress
//   RESOLVED       -> resolved
//   REJECTED       -> rejected   (new enum value, migration 002)
//   DUPLICATE      -> duplicate  (new enum value, migration 002)
//
// Staff transitions (Officer own-dept, Admin; Operator limited to review reject/duplicate):
//   under_review -> assigned | rejected | duplicate
//   assigned     -> in_progress | rejected
//   in_progress  -> resolved | rejected
//   resolved     -> in_progress
//   reopened     -> in_progress
//
// Citizen transitions (own complaint only):
//   resolved  -> confirmed | reopened
//   confirmed -> reopened
//
// Not reachable via transitions (by design):
//   submitted, ai_analysis (intake), received (unused legacy)

const DB_STATUSES = [
    "submitted", "ai_analysis", "under_review", "assigned",
    "received", "in_progress", "resolved", "confirmed", "reopened",
    "rejected", "duplicate",
];

const STATUS_ALIASES = {
    PENDING_REVIEW: "under_review",
    ASSIGNED: "assigned",
    IN_PROGRESS: "in_progress",
    RESOLVED: "resolved",
    REJECTED: "rejected",
    DUPLICATE: "duplicate",
};

// Normalize user input ("ASSIGNED", "assigned", "Pending_Review") -> db status or null
const normalizeStatus = (input) => {
    if (input == null) return null;
    const raw = String(input).trim();
    const alias = STATUS_ALIASES[raw.toUpperCase().replace(/[\s-]+/g, "_")];
    if (alias) return alias;
    const lower = raw.toLowerCase();
    return DB_STATUSES.includes(lower) ? lower : null;
};

const STAFF_TRANSITIONS = {
    under_review: ["assigned", "rejected", "duplicate"],
    assigned: ["in_progress", "rejected"],
    in_progress: ["resolved", "rejected"],
    resolved: ["in_progress"],
    reopened: ["in_progress"],
};

const CITIZEN_TRANSITIONS = {
    resolved: ["confirmed", "reopened"],
    confirmed: ["reopened"],
};

// Returns { ok: true } or { ok: false, reason }
const canTransition = (fromStatus, toStatus, { citizen = false } = {}) => {
    const table = citizen ? CITIZEN_TRANSITIONS : STAFF_TRANSITIONS;
    const allowed = table[fromStatus] || [];
    if (allowed.includes(toStatus)) return { ok: true };
    return {
        ok: false,
        reason: allowed.length
            ? `Cannot move from '${fromStatus}' to '${toStatus}'. Allowed: ${allowed.join(", ")}`
            : `Complaint in '${fromStatus}' cannot be moved to '${toStatus}'`,
    };
};

module.exports = { normalizeStatus, canTransition, DB_STATUSES, STAFF_TRANSITIONS, CITIZEN_TRANSITIONS };
