// Mirrors backend src/lib/workflow.js — keep in sync.
// Spec names map to DB statuses; buttons send the DB status string.

export const STAFF_TRANSITIONS = {
  under_review: ['assigned', 'rejected', 'duplicate'],
  assigned: ['in_progress', 'rejected'],
  in_progress: ['resolved', 'rejected'],
  resolved: ['in_progress'],
  reopened: ['in_progress'],
}

export const CITIZEN_TRANSITIONS = {
  resolved: ['confirmed', 'reopened'],
  confirmed: ['reopened'],
}

export const ACTION_LABELS = {
  assigned: 'Assign',
  rejected: 'Reject',
  duplicate: 'Mark duplicate',
  in_progress: 'Start work',
  resolved: 'Resolve',
  confirmed: 'Confirm fixed',
  reopened: 'Reopen',
}

export const ACTION_STYLES = {
  assigned: 'bg-primary',
  rejected: 'bg-danger',
  duplicate: 'bg-warning',
  in_progress: 'bg-deep',
  resolved: 'bg-success',
  confirmed: 'bg-success',
  reopened: 'bg-danger',
}

export function nextStatuses(status, { citizen = false } = {}) {
  const table = citizen ? CITIZEN_TRANSITIONS : STAFF_TRANSITIONS
  return table[status] || []
}
