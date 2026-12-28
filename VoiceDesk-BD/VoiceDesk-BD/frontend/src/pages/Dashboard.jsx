import { useState, useEffect, useCallback, useMemo } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import api from '../api'
import AppShell from '../components/AppShell'
import ComplaintComposer from '../components/ComplaintComposer'
import ComplaintCard from '../components/ComplaintCard'
import ComplaintMap from '../components/ComplaintMap'
import UsersTab from '../components/admin/UsersTab'
import DepartmentsTab from '../components/admin/DepartmentsTab'
import RulesTab from '../components/admin/RulesTab'
import AuditTab from '../components/admin/AuditTab'
import { STATUS_STEP, STATUS_LABELS, CATEGORY_LABELS, isResolved, isTerminal, statusBadgeClass, urgencyBadgeClass } from '../lib/constants'

function getUser() {
  return JSON.parse(localStorage.getItem('vd_user') || '{}')
}

function CardList({ items, user, departments, onRefresh, emptyText = 'No complaints here.' }) {
  if (items.length === 0) {
    return <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted">{emptyText}</div>
  }
  return (
    <div className="grid gap-4">
      {items.map((c) => (
        <ComplaintCard key={c.complaint_id} c={c} user={user} departments={departments} onRefresh={onRefresh} />
      ))}
    </div>
  )
}

function StatsCards({ items }) {
  const stats = useMemo(() => {
    const open = items.filter((c) => !isTerminal(c.status)).length
    const resolvedCount = items.filter((c) => isResolved(c.status)).length
    const critical = items.filter((c) => c.severity === 'critical').length
    return [
      ['Total', items.length],
      ['Open', open],
      ['Resolved', resolvedCount],
      ['Critical', critical],
    ]
  }, [items])
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
      {stats.map(([label, value]) => (
        <div key={label} className="bg-surface border border-line rounded-xl p-4">
          <p className="text-xs text-muted">{label}</p>
          <p className="text-3xl font-extrabold text-primary">{value}</p>
        </div>
      ))}
    </div>
  )
}

// Compact complaint row linking to the detail page (/reviews/:id works for admins too)
function ComplaintRow({ c }) {
  return (
    <div className="flex items-center justify-between gap-3 px-4 py-3">
      <div className="min-w-0">
        <p className="font-bold text-sm">
          {c.reference_code}
          <span className="font-normal text-muted"> · {c.department_name || 'Unassigned'}</span>
        </p>
        <p className="text-sm text-muted truncate">{c.description}</p>
        <p className="text-xs text-muted mt-0.5">
          {c.location_text || 'No location'} · {c.citizen_name || 'Citizen'} · {new Date(c.created_at).toLocaleDateString()}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {c.urgency_score != null && c.urgency_score > 0 && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${urgencyBadgeClass(c.urgency_score)}`}>{c.urgency_score}</span>
        )}
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusBadgeClass(c.status)}`}>
          {STATUS_LABELS[c.status] || c.status}
        </span>
        <Link to={`/reviews/${c.complaint_id}`} className="text-primary text-xs font-bold hover:underline">Open →</Link>
      </div>
    </div>
  )
}

function ProfileTab({ user }) {
  const rows = [
    ['Name', user.full_name],
    ['Phone', user.phone],
    ['Email', user.email || '-'],
    ['Role', user.role_name],
    ['Department', user.department_name || '-'],
  ]
  return (
    <div className="bg-surface border border-line rounded-xl p-6 max-w-xl">
      <dl className="grid gap-3 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between border-b border-line pb-2">
            <dt className="text-muted font-semibold">{k}</dt>
            <dd className="font-medium">{v || '-'}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted mt-4">Profile editing is not available yet — contact the administrator.</p>
    </div>
  )
}

export default function Dashboard() {
  const user = getUser()
  const [searchParams] = useSearchParams()
  const [tab, setTab] = useState(() => {
    const t = Number.parseInt(searchParams.get('tab'), 10)
    return Number.isInteger(t) && t >= 0 ? t : 0
  })
  const [complaints, setComplaints] = useState([])
  const [departments, setDepartments] = useState([])
  const [adminStats, setAdminStats] = useState(null)
  const [adminDepts, setAdminDepts] = useState([])
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [fStatus, setFStatus] = useState('')
  const [fDepartment, setFDepartment] = useState('')
  const [fCategory, setFCategory] = useState('')
  const [fSeverity, setFSeverity] = useState('')

  // load() refreshes complaints AND, for admins, stats + department counts —
  // called on mount, tab change, window focus, every 30s, and via Refresh.
  const load = useCallback(async () => {
    try {
      const res = await api.get('/complaints')
      setComplaints(res.data.data || [])
    } catch {
      setError('Failed to load complaints')
    }
    if (user.role_name === 'Administrator') {
      api.get('/admin/stats').then((r) => setAdminStats(r.data.data)).catch(() => {})
      api.get('/admin/departments').then((r) => setAdminDepts(r.data.data || [])).catch(() => {})
    }
  }, [user.role_name])

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
  }, [])

  // Refetch on mount and whenever the tab changes
  useEffect(() => { load() }, [load, tab])

  // Refetch on window focus and every 30 seconds
  useEffect(() => {
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    const iv = setInterval(load, 30000)
    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(iv)
    }
  }, [load])

  const role = user.role_name
  const deptComplaints = complaints // backend already filters by role

  let content
  if (role === 'Citizen') {
    content = [
      <ComplaintComposer key="c" user={user} onSubmitted={load} />,
      <CardList key="l" items={complaints} user={user} departments={departments} onRefresh={load} />,
      <ProfileTab key="p" user={user} />,
      <ComplaintMap key="m" items={complaints} />,
    ][tab]
  } else if (role === 'Operator') {
    content = [
      <ComplaintComposer key="c" user={user} onSubmitted={load} />,
      <CardList key="l" items={complaints} user={user} departments={departments} onRefresh={load} />,
      <ComplaintMap key="m" items={complaints} />,
    ][tab]
  } else if (role === 'Department Officer') {
    const open = deptComplaints.filter((c) => !isTerminal(c.status))
    const topUrgent = [...open].sort((a, b) => (b.urgency_score ?? 0) - (a.urgency_score ?? 0)).slice(0, 5)

    const statusCounts = deptComplaints.reduce((m, c) => ({ ...m, [c.status]: (m[c.status] || 0) + 1 }), {})
    const categoryCounts = deptComplaints.reduce((m, c) => ({ ...m, [c.category || 'other']: (m[c.category || 'other'] || 0) + 1 }), {})

    const q = search.trim().toLowerCase()
    const filtered = deptComplaints.filter((c) => {
      if (fStatus && c.status !== fStatus) return false
      if (fCategory && (c.category || 'other') !== fCategory) return false
      if (fSeverity && c.severity !== fSeverity) return false
      if (q && ![c.reference_code, c.description, c.location_text, c.citizen_name]
          .filter(Boolean).join(' ').toLowerCase().includes(q)) return false
      return true
    })

    const filterBar = (
      <div className="bg-surface border border-line rounded-xl p-4 mb-4 flex flex-wrap gap-3 items-end">
        <input
          className="border border-line rounded-lg px-3 py-2 text-sm bg-surface flex-1 min-w-[180px]"
          placeholder="Search reference, text, area, citizen…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.keys(STATUS_LABELS).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fCategory} onChange={(e) => setFCategory(e.target.value)}>
          <option value="">All categories</option>
          {Object.keys(CATEGORY_LABELS).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fSeverity} onChange={(e) => setFSeverity(e.target.value)}>
          <option value="">All severities</option>
          {['low', 'medium', 'high', 'critical'].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
      </div>
    )

    content = [
      <div key="o">
        <StatsCards items={deptComplaints} />
        <div className="grid sm:grid-cols-2 gap-4 mb-6">
          <div className="bg-surface border border-line rounded-xl p-4">
            <h4 className="font-bold text-sm mb-2">By status</h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(statusCounts).map(([s, n]) => (
                <span key={s} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusBadgeClass(s)}`}>
                  {STATUS_LABELS[s] || s}: {n}
                </span>
              ))}
              {Object.keys(statusCounts).length === 0 && <p className="text-sm text-muted">No complaints yet.</p>}
            </div>
          </div>
          <div className="bg-surface border border-line rounded-xl p-4">
            <h4 className="font-bold text-sm mb-2">By category</h4>
            <div className="flex flex-wrap gap-2">
              {Object.entries(categoryCounts).map(([c, n]) => (
                <span key={c} className="rounded-full bg-primary/10 text-primary px-2.5 py-0.5 text-xs font-bold">
                  {CATEGORY_LABELS[c] || c}: {n}
                </span>
              ))}
              {Object.keys(categoryCounts).length === 0 && <p className="text-sm text-muted">No complaints yet.</p>}
            </div>
          </div>
        </div>
        <h4 className="font-bold mb-2">Most urgent open complaints</h4>
        {topUrgent.length === 0 ? (
          <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted">No open complaints in your department.</div>
        ) : (
          <div className="grid gap-3">
            {topUrgent.map((c) => (
              <div key={c.complaint_id} className="bg-surface border border-line rounded-xl p-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-bold text-sm">{c.reference_code}</p>
                  <p className="text-sm text-muted truncate">{c.description}</p>
                  <p className="text-xs text-muted mt-1">
                    {c.location_text || 'No location'} · {STATUS_LABELS[c.status] || c.status}
                  </p>
                </div>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${urgencyBadgeClass(c.urgency_score)}`}>
                  {c.urgency_score ?? '—'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>,
      <ComplaintMap key="m" items={deptComplaints} />,
      <div key="l">
        {filterBar}
        <CardList items={filtered} user={user} departments={departments} onRefresh={load} emptyText="No complaints match the filters." />
      </div>,
    ][tab]
  } else {
    // Administrator — sees every complaint (backend returns all for this role)
    const aq = search.trim().toLowerCase()
    const adminFiltered = complaints.filter((c) => {
      if (fStatus && c.status !== fStatus) return false
      if (fCategory && (c.category || 'other') !== fCategory) return false
      if (fSeverity && c.severity !== fSeverity) return false
      if (fDepartment && c.department_id !== Number(fDepartment)) return false
      if (aq && ![c.reference_code, c.description, c.location_text, c.citizen_name, c.department_name]
          .filter(Boolean).join(' ').toLowerCase().includes(aq)) return false
      return true
    }) // API returns newest first — order preserved

    const adminFilterBar = (
      <div className="bg-surface border border-line rounded-xl p-4 mb-4 flex flex-wrap gap-3 items-end">
        <input
          className="border border-line rounded-lg px-3 py-2 text-sm bg-surface flex-1 min-w-[180px]"
          placeholder="Search reference, text, area, citizen, department…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fStatus} onChange={(e) => setFStatus(e.target.value)}>
          <option value="">All statuses</option>
          {Object.keys(STATUS_LABELS).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
        </select>
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fDepartment} onChange={(e) => setFDepartment(e.target.value)}>
          <option value="">All departments</option>
          {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
        </select>
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fCategory} onChange={(e) => setFCategory(e.target.value)}>
          <option value="">All categories</option>
          {Object.keys(CATEGORY_LABELS).map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
        <select className="border border-line rounded-lg px-3 py-2 text-sm bg-surface" value={fSeverity} onChange={(e) => setFSeverity(e.target.value)}>
          <option value="">All severities</option>
          {['low', 'medium', 'high', 'critical'].map((s) => <option key={s} value={s} className="capitalize">{s}</option>)}
        </select>
      </div>
    )

    const recent = complaints.slice(0, 8)

    content = [
      <div key="o">
        {adminStats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
            {[
              ['Total Complaints', adminStats.complaints],
              ['Open', adminStats.open],
              ['Resolved', adminStats.resolved],
              ['Users', adminStats.users],
              ['Departments', adminStats.departments],
            ].map(([label, value]) => (
              <div key={label} className="bg-surface border border-line rounded-xl p-4">
                <p className="text-xs text-muted">{label}</p>
                <p className="text-3xl font-extrabold text-primary">{value}</p>
              </div>
            ))}
          </div>
        )}
        <div className="bg-surface border border-line rounded-xl overflow-hidden mb-6">
          <table className="w-full text-sm">
            <thead className="bg-soft text-left">
              <tr>
                <th className="p-3">Department</th>
                <th className="p-3">Complaints</th>
                <th className="p-3">Officers</th>
              </tr>
            </thead>
            <tbody>
              {adminDepts.map((d) => (
                <tr key={d.department_id} className="border-t border-line">
                  <td className="p-3 font-semibold">{d.name}</td>
                  <td className="p-3">{d.complaint_count}</td>
                  <td className="p-3">{d.officer_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h4 className="font-bold mb-2">Recent complaints</h4>
        {recent.length === 0 ? (
          <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted">No complaints yet.</div>
        ) : (
          <div className="bg-surface border border-line rounded-xl divide-y divide-line">
            {recent.map((c) => <ComplaintRow key={c.complaint_id} c={c} />)}
          </div>
        )}
      </div>,
      <div key="l">
        {adminFilterBar}
        {adminFiltered.length === 0 ? (
          <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted">No complaints match the filters.</div>
        ) : (
          <div className="bg-surface border border-line rounded-xl divide-y divide-line">
            {adminFiltered.map((c) => <ComplaintRow key={c.complaint_id} c={c} />)}
          </div>
        )}
        <p className="text-xs text-muted mt-2">{adminFiltered.length} complaint(s), newest first.</p>
      </div>,
      <UsersTab key="u" departments={departments} />,
      <DepartmentsTab key="d" />,
      <RulesTab key="r" departments={departments} />,
      <AuditTab key="a" />,
      <ComplaintMap key="m" items={complaints} />,
    ][tab]
  }

  return (
    <AppShell user={user} tab={tab} onTab={setTab}>
      {error && <p className="text-danger text-sm mb-3">{error}</p>}
      <div className="flex justify-end mb-3">
        <button
          onClick={load}
          className="bg-surface border border-line px-4 py-2 rounded-lg text-sm font-semibold hover:bg-soft"
        >
          Refresh
        </button>
      </div>
      {content}
    </AppShell>
  )
}
