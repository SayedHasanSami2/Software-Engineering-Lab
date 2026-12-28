import { useState, useRef, useEffect } from 'react'
import api from '../api'
import { ComplaintPinMap } from './LocationMaps'
import { STATUS_LABELS, STATUS_STEP, statusBadgeClass, isTerminal } from '../lib/constants'
import { nextStatuses, ACTION_LABELS, ACTION_STYLES } from '../lib/workflow'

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
  const [notice, setNotice] = useState('')
  const [uploading, setUploading] = useState(false)
  const fileRef = useRef(null)

  // While expanded, refetch details whenever the list row reports a newer
  // updated_at — keeps an open card fresh during polling/tab switches.
  useEffect(() => {
    if (!open || !detail) return
    api.get(`/complaints/${c.complaint_id}`)
      .then((res) => setDetail(res.data.data))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.updated_at, open])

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
    setNotice('')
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
    act(async () => {
      const res = await api.patch(`/complaints/${c.complaint_id}/assign`, { department_id: Number(assignDept) })
      if (res.data?.warning) setNotice(res.data.warning)
    })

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
  const terminal = isTerminal(d.status)
  // Admins may (re)assign any non-terminal complaint; Operators only while unassigned
  const canAssign =
    (user.role_name === 'Administrator' && !terminal) ||
    (user.role_name === 'Operator' && !d.department_id && !terminal)
  const canOfficerAct =
    (user.role_name === 'Department Officer' && d.department_id === user.department_id &&
      !terminal) ||
    (user.role_name === 'Administrator' && !terminal)
  // 'assigned' is excluded — it needs a department, handled by the assign UI above
  const officerActions = canOfficerAct ? nextStatuses(d.status).filter((s) => s !== 'assigned') : []
  const citizenActions =
    user.role_name === 'Citizen' && d.citizen_id === user.user_id
      ? nextStatuses(d.status, { citizen: true })
      : []
  // Only the citizen who owns the complaint may upload evidence;
  // staff roles can view it but get 403 on upload.
  const canUploadEvidence = user.role_name === 'Citizen' && d.citizen_id === user.user_id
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
      {notice && <p className="text-warning text-sm mt-2">{notice}</p>}

      {open && detail && (
        <div className="mt-4 pt-4 border-t border-line space-y-4">
          <p className="text-xs text-muted">
            Citizen: {detail.citizen_name || '—'} · Filed {new Date(detail.created_at).toLocaleString()}
            {detail.transcript && detail.transcript.trim() !== (detail.description || '').trim() && (
              <><br />Voice transcript: {detail.transcript}</>
            )}
          </p>

          {(d.latitude != null && d.longitude != null) && (
            <ComplaintPinMap latitude={d.latitude} longitude={d.longitude} />
          )}

          {detail.history?.length > 0 && (
            <div>
              <h4 className="font-bold text-sm mb-1">History</h4>
              <ol className="text-sm space-y-1">
                {detail.history.map((h) => (
                  <li key={h.history_id} className="text-muted">
                    <b className="text-ink">{STATUS_LABELS[h.to_status || h.status] || h.to_status || h.status}</b> by{' '}
                    {h.changed_by_name || 'system'}, {new Date(h.changed_at || h.created_at).toLocaleString()}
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
                {d.department_id ? 'Reassign' : 'Assign'}
              </button>
            </div>
          )}

          {officerActions.length > 0 && (
            <div className="space-y-2">
              <input className={input} placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
              <div className="flex gap-2 flex-wrap">
                {officerActions.map((s) => (
                  <button key={s} onClick={() => setStatus(s)} className={`${ACTION_STYLES[s] || 'bg-deep'} text-white px-3 py-2 rounded-lg text-sm font-semibold`}>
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

          {citizenActions.length > 0 && (
            <div className="flex gap-2">
              {citizenActions.map((s) => (
                <button key={s} onClick={() => setStatus(s)} className={`${ACTION_STYLES[s] || 'bg-deep'} text-white px-4 py-2 rounded-lg text-sm font-bold`}>
                  {ACTION_LABELS[s] || STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
