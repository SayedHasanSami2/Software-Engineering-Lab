import { useState, useEffect, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import api from '../api'
import AppShell from '../components/AppShell'
import AIResultCard from '../components/AIResultCard'
import { ComplaintPinMap } from '../components/LocationMaps'
import { CATEGORY_LABELS, STATUS_LABELS, statusBadgeClass } from '../lib/constants'
import { nextStatuses, ACTION_LABELS, ACTION_STYLES } from '../lib/workflow'

const REVIEWER_ROLES = ['Operator', 'Administrator']
const PRE_ASSIGNMENT_STATUSES = ['submitted', 'ai_analysis', 'under_review']
const TERMINAL_STATUSES = ['resolved', 'confirmed', 'rejected', 'duplicate']

export default function ReviewDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('vd_user') || '{}')

  const [complaint, setComplaint] = useState(null)
  const [duplicates, setDuplicates] = useState([])
  const [departments, setDepartments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState('')

  const [category, setCategory] = useState('')
  const [departmentId, setDepartmentId] = useState('')
  const [reassignDept, setReassignDept] = useState('')
  const [note, setNote] = useState('')
  const [notice, setNotice] = useState('')

  const isReviewer = REVIEWER_ROLES.includes(user.role_name)
  const isOperator = user.role_name === 'Operator'
  const isCitizen = user.role_name === 'Citizen'

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [cRes, dRes] = await Promise.all([
        api.get(`/complaints/${id}`),
        api.get(`/complaints/${id}/duplicates`).catch(() => ({ data: { data: [] } })),
      ])
      const c = cRes.data.data
      setComplaint(c)
      setDuplicates(dRes.data.data || [])
      setCategory(c.category || '')
      setDepartmentId(c.department_id || '')
      setReassignDept(c.department_id || '')
      setNotice('')
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load complaint')
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
  }, [load])

  const run = async (key, fn, after) => {
    setBusy(key)
    setActionError('')
    try {
      await fn()
      await after?.()
    } catch (err) {
      setActionError(err.response?.data?.message || 'Action failed')
    } finally {
      setBusy('')
    }
  }

  const submitReview = () =>
    run('review', () =>
      api.patch(`/complaints/${id}/review`, {
        category: category || null,
        department_id: departmentId ? Number(departmentId) : undefined,
        note: note || undefined,
      }), load)

  const setStatus = (status) =>
    run(`status-${status}`, () => api.patch(`/complaints/${id}/status`, { status, note: note || undefined }), load)

  // Admin reassign: moving departments resets status to 'assigned' and
  // clears the officer (backend); a warning comes back if the target
  // department has no active officers.
  const reassign = () =>
    run('reassign', async () => {
      const res = await api.patch(`/complaints/${id}/assign`, { department_id: Number(reassignDept) })
      if (res.data?.warning) setNotice(res.data.warning)
    }, load)

  const setDuplicateState = (linkId, state) =>
    run(`dup-${linkId}`, () => api.patch(`/complaints/${id}/duplicates/${linkId}`, { state }), load)

  const input = 'border border-line rounded-lg px-3 py-2 text-sm w-full bg-surface'
  const btn = 'px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50 whitespace-nowrap'

  if (loading) {
    return (
      <AppShell user={user} tab={-1} title="Review detail" onTab={(i) => navigate(`/dashboard?tab=${i}`)}>
        <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted text-sm">Loading complaint…</div>
      </AppShell>
    )
  }

  if (error || !complaint) {
    return (
      <AppShell user={user} tab={-1} title="Review detail" onTab={(i) => navigate(`/dashboard?tab=${i}`)}>
        <div className="bg-surface border border-line rounded-xl p-6 text-center">
          <p className="text-danger text-sm mb-3">{error || 'Complaint not found'}</p>
          <Link to="/reviews" className="text-primary font-bold text-sm hover:underline">← Back to review queue</Link>
        </div>
      </AppShell>
    )
  }

  const ai = complaint.ai_analysis
  const aiForCard = ai && {
    data: {
      categoryId: ai.category_id,
      departmentId: ai.department_id,
      departmentName: departments.find((d) => d.department_id === ai.department_id)?.name,
      severity: ai.severity,
      confidence: ai.confidence != null ? Number(ai.confidence) : null,
      needsHumanReview: ai.needs_human_review,
      reason: ai.reason,
      urgencyScore: ai.urgency_score,
    },
  }
  const suggested = duplicates.filter((d) => d.state === 'SUGGESTED')
  const resolved = duplicates.filter((d) => d.state !== 'SUGGESTED')
  // Operators may only reject/mark duplicate from under_review (backend 403s
  // everything else). 'assigned' is excluded everywhere — it needs a department,
  // which the "Save review & assign" form handles.
  const transitions = isOperator
    ? (complaint.status === 'under_review' ? ['rejected', 'duplicate'] : [])
    : nextStatuses(complaint.status, { citizen: isCitizen }).filter((s) => s !== 'assigned')
  const deptName = (deptId) => departments.find((d) => d.department_id === deptId)?.name || `Dept #${deptId}`

  return (
    <AppShell user={user} tab={-1} title={`Review · ${complaint.reference_code || `#${complaint.complaint_id}`}`} onTab={(i) => navigate(`/dashboard?tab=${i}`)}>
      <Link to="/reviews" className="text-primary font-bold text-sm hover:underline">← Back to review queue</Link>

      {/* Header */}
      <div className="flex flex-wrap justify-between items-start gap-3 mt-3 mb-5">
        <div>
          <h3 className="text-xl font-extrabold">{complaint.reference_code || `Complaint #${complaint.complaint_id}`}</h3>
          <p className="text-sm text-muted">
            {complaint.citizen_name || 'Citizen'} · {complaint.location_text || 'No location'} ·{' '}
            {complaint.severity} severity · filed {new Date(complaint.created_at).toLocaleString()}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(complaint.status)}`}>
          {STATUS_LABELS[complaint.status] || complaint.status}
        </span>
      </div>

      {actionError && <p className="text-danger text-sm mb-3">{actionError}</p>}
      {notice && <p className="text-warning text-sm mb-3">{notice}</p>}

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Original Bengali text */}
        <section className="bg-surface border border-line rounded-xl p-5">
          <h4 className="font-bold mb-2">What the citizen said</h4>
          <p className="text-base leading-relaxed whitespace-pre-wrap">{complaint.description}</p>
          {complaint.transcript && complaint.transcript.trim() !== (complaint.description || '').trim() && (
            <div className="mt-4 pt-4 border-t border-line">
              <h5 className="text-xs font-bold text-muted mb-1">Voice transcript</h5>
              <p className="text-sm text-muted whitespace-pre-wrap">{complaint.transcript}</p>
            </div>
          )}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mt-4 pt-4 border-t border-line">
            <dt className="text-muted">Category</dt>
            <dd className="font-semibold">{CATEGORY_LABELS[complaint.category] || complaint.category || '—'}</dd>
            <dt className="text-muted">Department</dt>
            <dd className="font-semibold">{complaint.department_name || 'Unassigned'}</dd>
            <dt className="text-muted">Assigned officer</dt>
            <dd className="font-semibold">{complaint.officer_name || '—'}</dd>
          </dl>
          {(complaint.latitude != null && complaint.longitude != null) && (
            <div className="mt-4">
              <ComplaintPinMap latitude={complaint.latitude} longitude={complaint.longitude} />
            </div>
          )}
        </section>

        {/* AI result */}
        <section>
          {aiForCard ? (
            <AIResultCard analysis={aiForCard} />
          ) : (
            <div className="bg-surface border border-line rounded-xl p-5 text-sm text-muted">
              No AI analysis recorded for this complaint yet.
            </div>
          )}
        </section>
      </div>

      {/* Correction + assign (reviewers only, pre-assignment statuses only) */}
      {isReviewer && PRE_ASSIGNMENT_STATUSES.includes(complaint.status) && (
        <section className="bg-surface border border-line rounded-xl p-5 mt-5">
          <h4 className="font-bold mb-3">Correct &amp; assign</h4>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="block text-xs text-muted font-semibold mb-1">Category</span>
              <select className={input} value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Unchanged</option>
                {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="text-sm">
              <span className="block text-xs text-muted font-semibold mb-1">Department</span>
              <select className={input} value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                <option value="">Unchanged</option>
                {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
              </select>
            </label>
          </div>
          <input className={`${input} mt-3`} placeholder="Review note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button
            onClick={submitReview}
            disabled={busy === 'review'}
            className={`${btn} bg-primary text-white mt-3`}
          >
            {busy === 'review' ? 'Saving…' : 'Save review & assign'}
          </button>
          <p className="text-xs text-muted mt-2">Saves a review record with old/new values, then assigns the complaint.</p>
        </section>
      )}

      {/* Reassign department — admin only, non-terminal complaints that
          already left the review queue (assigned and beyond) */}
      {user.role_name === 'Administrator' &&
        !PRE_ASSIGNMENT_STATUSES.includes(complaint.status) &&
        !TERMINAL_STATUSES.includes(complaint.status) && (
        <section className="bg-surface border border-line rounded-xl p-5 mt-5">
          <h4 className="font-bold mb-3">Reassign department</h4>
          <div className="flex flex-wrap gap-3 items-end">
            <label className="text-sm flex-1 min-w-[200px]">
              <span className="block text-xs text-muted font-semibold mb-1">Department</span>
              <select className={input} value={reassignDept} onChange={(e) => setReassignDept(e.target.value)}>
                <option value="">Select department…</option>
                {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
              </select>
            </label>
            <button
              onClick={reassign}
              disabled={busy === 'reassign' || !reassignDept || Number(reassignDept) === complaint.department_id}
              className={`${btn} bg-primary text-white disabled:opacity-50`}
            >
              {busy === 'reassign' ? 'Moving…' : 'Move complaint'}
            </button>
          </div>
          <p className="text-xs text-muted mt-2">
            Moving to another department resets the status to Assigned and clears the assigned officer.
          </p>
        </section>
      )}

      {/* Duplicate warnings */}
      {duplicates.length > 0 && (
        <section className="mt-5">
          <h4 className="font-bold mb-2">Possible duplicates</h4>
          <div className="grid gap-3">
            {suggested.map((d) => (
              <div key={d.duplicate_id} className="bg-warning/5 border border-warning/30 rounded-xl p-4">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <p className="font-bold text-sm">
                      {d.other_reference_code || `#${d.other_id}`} · similarity {Math.round(Number(d.similarity) * 100)}%
                    </p>
                    <p className="text-sm text-muted mt-0.5 line-clamp-2">{d.other_description}</p>
                    <p className="text-xs text-muted mt-1">
                      {d.other_location_text || 'No location'} · {STATUS_LABELS[d.other_status] || d.other_status}
                    </p>
                  </div>
                  {isReviewer && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDuplicateState(d.duplicate_id, 'CONFIRMED')}
                        disabled={busy === `dup-${d.duplicate_id}`}
                        className={`${btn} bg-danger text-white`}
                      >
                        Confirm duplicate
                      </button>
                      <button
                        onClick={() => setDuplicateState(d.duplicate_id, 'DISMISSED')}
                        disabled={busy === `dup-${d.duplicate_id}`}
                        className={`${btn} bg-surface border border-line text-ink`}
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {resolved.map((d) => (
              <div key={d.duplicate_id} className="bg-surface border border-line rounded-xl p-4 opacity-70">
                <p className="font-bold text-sm">
                  {d.other_reference_code || `#${d.other_id}`} · {d.state.toLowerCase()} · similarity {Math.round(Number(d.similarity) * 100)}%
                </p>
                <p className="text-sm text-muted mt-0.5 line-clamp-2">{d.other_description}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Status actions — only valid transitions */}
      {transitions.length > 0 && (
        <section className="bg-surface border border-line rounded-xl p-5 mt-5">
          <h4 className="font-bold mb-3">Update status</h4>
          <div className="flex flex-wrap gap-2">
            {transitions.map((s) => (
              <button
                key={s}
                onClick={() => setStatus(s)}
                disabled={busy === `status-${s}`}
                className={`${btn} text-white ${ACTION_STYLES[s] || 'bg-deep'}`}
              >
                {busy === `status-${s}` ? '…' : ACTION_LABELS[s] || STATUS_LABELS[s]}
              </button>
            ))}
          </div>
          {isCitizen && <p className="text-xs text-muted mt-2">Only you can confirm or reopen your own complaint.</p>}
        </section>
      )}

      {/* History */}
      <section className="bg-surface border border-line rounded-xl p-5 mt-5">
        <h4 className="font-bold mb-2">History</h4>
        {complaint.history?.length ? (
          <ol className="text-sm space-y-1.5">
            {complaint.history.map((h) => (
              <li key={h.history_id} className="text-muted">
                <b className="text-ink">{STATUS_LABELS[h.from_status] || h.from_status || '—'}</b>
                {' → '}
                <b className="text-ink">{STATUS_LABELS[h.to_status] || h.to_status}</b>
                {' '}by {h.changed_by_name || 'system'}, {new Date(h.changed_at).toLocaleString()}
                {h.note ? ` — ${h.note}` : ''}
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted">No history recorded.</p>
        )}
      </section>
    </AppShell>
  )
}
