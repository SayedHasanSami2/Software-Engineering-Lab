import { useState, useEffect, useCallback, useMemo } from 'react'
import api from '../api'
import AppShell from '../components/AppShell'
import ComplaintComposer from '../components/ComplaintComposer'
import ComplaintCard from '../components/ComplaintCard'
import ComplaintMap from '../components/ComplaintMap'
import UsersTab from '../components/admin/UsersTab'
import DepartmentsTab from '../components/admin/DepartmentsTab'
import RulesTab from '../components/admin/RulesTab'
import AuditTab from '../components/admin/AuditTab'
import { STATUS_STEP, isResolved } from '../lib/constants'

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
    const open = items.filter((c) => (STATUS_STEP[c.status] || 0) < 6).length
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
  const [tab, setTab] = useState(0)
  const [complaints, setComplaints] = useState([])
  const [departments, setDepartments] = useState([])
  const [adminStats, setAdminStats] = useState(null)
  const [adminDepts, setAdminDepts] = useState([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await api.get('/complaints')
      setComplaints(res.data.data || [])
    } catch {
      setError('Failed to load complaints')
    }
  }, [])

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
    if (user.role_name === 'Administrator') {
      api.get('/admin/stats').then((r) => setAdminStats(r.data.data)).catch(() => {})
      api.get('/admin/departments').then((r) => setAdminDepts(r.data.data || [])).catch(() => {})
    }
    load()
  }, [load, user.role_name])

  const role = user.role_name
  const reviewQueue = complaints.filter((c) => !c.department_id)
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
      <CardList key="q" items={reviewQueue} user={user} departments={departments} onRefresh={load} emptyText="No complaints waiting for review." />,
      <CardList key="l" items={complaints} user={user} departments={departments} onRefresh={load} />,
      <ComplaintMap key="m" items={complaints} />,
    ][tab]
  } else if (role === 'Department Officer') {
    const active = deptComplaints.filter((c) => !isResolved(c.status))
    content = [
      <div key="o">
        <StatsCards items={deptComplaints} />
        <CardList items={active} user={user} departments={departments} onRefresh={load} emptyText="No open complaints in your department." />
      </div>,
      <ComplaintMap key="m" items={deptComplaints} />,
      <CardList key="l" items={deptComplaints} user={user} departments={departments} onRefresh={load} />,
    ][tab]
  } else {
    // Administrator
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
        <div className="bg-surface border border-line rounded-xl overflow-hidden">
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
      {content}
    </AppShell>
  )
}
