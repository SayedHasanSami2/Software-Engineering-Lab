import { useState, useRef } from 'react'
import api from '../api'
import { STATUS_LABELS, STATUS_STEP, statusBadgeClass, isResolved } from '../lib/constants'

const OFFICER_ACTIONS = ['received', 'in_progress', 'resolved']
const STAFF_ROLES = ['Administrator', 'Department Officer', 'Operator']

function StepBar({ status }) {
  const step = STATUS_STEP[status] || 0
  return (
    <div className="flex gap-1 mt-2.5">
      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
        <i key={n} className={`flex-1 h-1.5 rounded ${n <= step ? 'bg-primary' : 'bg-line'}`} />
      ))}
    </div>
  )
}

export default function ComplaintCard({ c, user, departments, onRefresh }) {
  const [open, setOpen] = useState(false)
  const [detail, setDetail] = useState(null)
  const [note, setNote] = useState('')
  const [assignDept, setAssignDept] = useState('')
  const [caption, setCaption] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  const toggle = async () => {
    if (open) {
      setOpen(false)
      return
    }
    setError('')
    try {
      const res = await api.get(`/complaints/${c.complaint_id}`)
      setDetail(res.data.data)
      setAssignDept(res.data.data.department_id || '')
      setOpen(true)
    } catch {
      setError('Failed to load complaint')
    }
  }

  const act = async (fn) => {
    setError('')
    try {
      await fn()
      const res = await api.get(`/complaints/${c.complaint_id}`)
      setDetail(res.data.data)
      onRefresh?.()
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed')
    }
  }

  const setStatus = (status) =>
    act(() => api.patch(`/complaints/${c.complaint_id}/status`, { status, note }))

  const assign = () =>
    act(() => api.patch(`/complaints/${c.complaint_id}/assign`, { department_id: Number(assignDept) }))

  const uploadEvidence = async () => {
    const file = fileRef.current?.files?.[0]
    if (!file) {
      setError('Choose a file first')
      return
    }
    setUploading(true)
    setError('')
    try {
      const formData = new FormData()
      formData.append('file', file)
      if (caption) formData.append('caption', caption)
      await api.post(`/complaints/${c.complaint_id}/evidence`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      fileRef.current.value = ''
      setCaption('')
      const res = await api.get(`/complaints/${c.complaint_id}`)
      setDetail(res.data.data)
      onRefresh?.()
    } catch (err) {
      setError(err.response?.data?.message || 'Upload failed')
    } finally {
      setUploading(false)
    }
  }

  const d = detail || c
  const canAssign = !d.department_id && ['Administrator', 'Operator'].includes(user.role_name)
  const canOfficerAct =
    (user.role_name === 'Department Officer' && d.department_id === user.department_id &&
      !isResolved(d.status)) ||
    (user.role_name === 'Administrator' && !isResolved(d.status))
  const canCitizenConfirm =
    user.role_name === 'Citizen' && d.citizen_id === user.user_id && d.status === 'resolved'
  const canUploadEvidence = STAFF_ROLES.includes(user.role_name)
  const input = 'border border-line rounded-lg px-3 py-2 text-sm w-full bg-surface'

  return (
    <div className="bg-surface border border-line rounded-xl p-5">
      <div className="flex justify-between items-start gap-3">
        <div>
          <p className="font-bold">{c.reference_code}</p>
          <p className="text-sm mt-1">{c.description}</p>
          <p className="text-xs text-muted mt-1.5">
            {c.location_text || 'Location not given'} · {c.department_name || 'Unassigned'} ·{' '}
            {(c.category || 'other').replace('_', ' ')}
            {c.severity ? ` · ${c.severity} severity` : ''}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${statusBadgeClass(c.status)}`}>
          {STATUS_LABELS[c.status] || c.status}
        </span>
      </div>
      <StepBar status={c.status} />
      <div className="mt-3">
        <button onClick={toggle} className="text-primary font-bold text-sm hover:underline">
          {open ? 'Hide details' : 'View details'}
        </button>
      </div>
      {error && <p className="text-danger text-sm mt-2">{error}</p>}

      {open && detail && (
        <div className="mt-4 pt-4 border-t border-line space-y-4">
          <p className="text-xs text-muted">
            Citizen: {detail.citizen_name || '—'} · Filed {new Date(detail.created_at).toLocaleString()}
            {detail.transcript && detail.transcript.trim() !== (detail.description || '').trim() && (
              <><br />Voice transcript: {detail.transcript}</>
            )}
          </p>

          {detail.history?.length > 0 && (
            <div>
              <h4 className="font-bold text-sm mb-1">History</h4>
              <ol className="text-sm space-y-1">
                {detail.history.map((h) => (
                  <li key={h.history_id} className="text-muted">
                    <b className="text-ink">{STATUS_LABELS[h.status] || h.status}</b> by{' '}
                    {h.changed_by_name || 'system'}, {new Date(h.created_at).toLocaleString()}
                    {h.note ? ` — ${h.note}` : ''}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {detail.evidence?.length > 0 && (
            <div>
              <h4 className="font-bold text-sm mb-1">Evidence</h4>
              <ul className="text-sm space-y-1">
                {detail.evidence.map((ev) => (
                  <li key={ev.evidence_id}>
                    <a href={ev.file_path} target="_blank" rel="noreferrer" className="text-primary font-semibold hover:underline">
                      {ev.caption || ev.file_path.split('/').pop()}
                    </a>
                    <span className="text-muted text-xs"> — {ev.uploaded_by_name || ''}, {new Date(ev.uploaded_at).toLocaleDateString()}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {canAssign && (
            <div className="flex gap-2">
              <select className={input} value={assignDept} onChange={(e) => setAssignDept(e.target.value)}>
                <option value="">Select department...</option>
                {departments.map((dep) => (
                  <option key={dep.department_id} value={dep.department_id}>{dep.name}</option>
                ))}
              </select>
              <button onClick={assign} disabled={!assignDept} className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold disabled:opacity-50 whitespace-nowrap">
                Assign
              </button>
            </div>
          )}

          {canOfficerAct && (
            <div className="space-y-2">
              <input className={input} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex gap-2 flex-wrap">
                {OFFICER_ACTIONS.filter((s) => s !== d.status).map((s) => (
                  <button key={s} onClick={() => setStatus(s)} className="bg-deep text-white px-3 py-2 rounded-lg text-sm font-semibold hover:bg-primary">
                    Mark {STATUS_LABELS[s].toLowerCase()}
                  </button>
                ))}
              </div>
            </div>
          )}

          {canUploadEvidence && (
            <div className="space-y-2">
              <input className={input} placeholder="Evidence caption" value={caption} onChange={(e) => setCaption(e.target.value)} />
              <div className="flex gap-2">
                <input ref={fileRef} type="file" accept="image/*,video/*,.pdf" className="text-sm flex-1" />
                <button onClick={uploadEvidence} disabled={uploading} className="bg-deep text-white px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 whitespace-nowrap">
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </div>
          )}

          {canCitizenConfirm && (
            <div className="flex gap-2">
              <button onClick={() => setStatus('confirmed')} className="bg-success text-white px-4 py-2 rounded-lg text-sm font-bold">
                Confirm fixed
              </button>
              <button onClick={() => setStatus('reopened')} className="bg-danger text-white px-4 py-2 rounded-lg text-sm font-bold">
                Reopen
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
