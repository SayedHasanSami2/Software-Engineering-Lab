// Displays the AI analysis result for a complaint (POST /api/ai/analyze contract).
// Shows: category, severity, suggested department, confidence, review flag, reason.
export default function AIResultCard({ analysis }) {
  if (!analysis?.data) return null
  const d = analysis.data
  const pct = d.confidence != null ? Math.round(d.confidence * 100) : null

  return (
    <div className="bg-ai/5 border border-ai/20 rounded-lg p-4 text-sm">
      <div className="flex items-center justify-between mb-2">
        <h4 className="font-bold">AI suggestion{analysis.engine ? ` · ${analysis.engine}` : ''}</h4>
        {d.needsHumanReview ? (
          <span className="rounded-full bg-warning/10 text-warning px-2.5 py-0.5 text-xs font-bold">
            Human review
          </span>
        ) : (
          <span className="rounded-full bg-success/10 text-success px-2.5 py-0.5 text-xs font-bold">
            Auto-assign
          </span>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted">
        <dt>Category</dt>
        <dd className="font-semibold text-ink">{d.categoryId || '—'}</dd>
        <dt>Severity</dt>
        <dd className="font-semibold text-ink capitalize">{d.severity || '—'}</dd>
        <dt>Department</dt>
        <dd className="font-semibold text-ink">{d.departmentName || d.departmentId || 'Unassigned'}</dd>
        <dt>Confidence</dt>
        <dd className="font-semibold text-ink">{pct != null ? `${pct}%` : '—'}</dd>
      </dl>
      {d.reason && <p className="text-xs text-muted mt-2">{d.reason}</p>}
      <p className="text-xs text-muted mt-1">Suggestion only — you can still edit before submitting.</p>
    </div>
  )
}
