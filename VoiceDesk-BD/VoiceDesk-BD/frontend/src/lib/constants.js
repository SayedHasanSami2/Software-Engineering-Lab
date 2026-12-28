export const STATUSES = [
  'submitted', 'ai_analysis', 'under_review', 'assigned',
  'received', 'in_progress', 'resolved', 'confirmed', 'reopened',
  'rejected', 'duplicate',
]

export const STATUS_LABELS = {
  submitted: 'Submitted',
  ai_analysis: 'AI analysis',
  under_review: 'Under review',
  assigned: 'Assigned',
  received: 'Received',
  in_progress: 'In progress',
  resolved: 'Resolved',
  confirmed: 'Confirmed',
  reopened: 'Reopened',
  rejected: 'Rejected',
  duplicate: 'Duplicate',
}

// 7-step progress bar position per status (matches design)
export const STATUS_STEP = {
  submitted: 1, ai_analysis: 2, under_review: 2, assigned: 3,
  reopened: 3, received: 4, in_progress: 5, resolved: 6, confirmed: 7,
}

export const CATEGORY_COLORS = {
  roads: '#dc2626',
  water: '#2563eb',
  drainage: '#d97706',
  electricity: '#7c3aed',
  sanitation: '#0f766e',
  other: '#64748b',
}

export const CATEGORY_LABELS = {
  roads: 'Roads', water: 'Water', drainage: 'Drainage',
  electricity: 'Electricity', sanitation: 'Sanitation', other: 'Other',
}

export const isResolved = (status) => ['resolved', 'confirmed'].includes(status)

// Terminal/closed statuses — rejected and duplicate complaints are not "open"
export const isTerminal = (status) => ['resolved', 'confirmed', 'rejected', 'duplicate'].includes(status)

export const urgencyBadgeClass = (score) => {
  if (score == null) return 'bg-line/40 text-muted'
  if (score >= 70) return 'bg-danger/10 text-danger'
  if (score >= 40) return 'bg-warning/10 text-warning'
  return 'bg-success/10 text-success'
}

export const statusBadgeClass = (status) => {
  if (isResolved(status)) return 'bg-success/10 text-success'
  if (status === 'reopened' || status === 'rejected' || status === 'duplicate') return 'bg-danger/10 text-danger'
  if (status === 'ai_analysis') return 'bg-ai/10 text-ai'
  if (status === 'under_review') return 'bg-warning/10 text-warning'
  return 'bg-primary/10 text-primary'
}
