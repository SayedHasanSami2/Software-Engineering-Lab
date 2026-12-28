import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'
import AppShell from '../components/AppShell'
import { CATEGORY_LABELS, STATUS_LABELS, statusBadgeClass } from '../lib/constants'

const PAGE_SIZE = 10

function urgencyBadge(score) {
  if (score == null) return 'bg-line/40 text-muted'
  if (score >= 70) return 'bg-danger/10 text-danger'
  if (score >= 40) return 'bg-warning/10 text-warning'
  return 'bg-success/10 text-success'
}

export default function ReviewQueue() {
  const navigate = useNavigate()
  const user = JSON.parse(localStorage.getItem('vd_user') || '{}')
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [departments, setDepartments] = useState([])
  const [filters, setFilters] = useState({ category: '', department_id: '' })
  const [applied, setApplied] = useState({ category: '', department_id: '' })
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
      if (applied.category) params.set('category', applied.category)
      if (applied.department_id) params.set('department_id', applied.department_id)
      const res = await api.get(`/reviews?${params}`)
      setRows(res.data.data || [])
      setPagination(res.data.pagination || { page: 1, totalPages: 1, total: 0 })
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load review queue')
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [page, applied])

  useEffect(() => { load() }, [load])

  // Refetch on window focus and every 30 seconds so the queue stays current
  useEffect(() => {
    const onFocus = () => load()
    window.addEventListener('focus', onFocus)
    const iv = setInterval(load, 30000)
    return () => {
      window.removeEventListener('focus', onFocus)
      clearInterval(iv)
    }
  }, [load])

  const applyFilters = () => {
    setPage(1)
    setApplied({ ...filters })
  }

  const input = 'border border-line rounded-lg px-3 py-2 text-sm bg-surface'

  return (
    <AppShell user={user} tab={-1} title="Review queue" onTab={(i) => navigate(`/dashboard?tab=${i}`)}>
      {/* Filters */}
      <div className="bg-surface border border-line rounded-xl p-4 mb-5 flex flex-wrap gap-3 items-end">
        <label className="text-sm">
          <span className="block text-xs text-muted font-semibold mb-1">Category</span>
          <select className={input} value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })}>
            <option value="">All categories</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="block text-xs text-muted font-semibold mb-1">Department</span>
          <select className={input} value={filters.department_id} onChange={(e) => setFilters({ ...filters, department_id: e.target.value })}>
            <option value="">All departments</option>
            {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
          </select>
        </label>
        <button onClick={applyFilters} className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold">
          Apply
        </button>
        <button onClick={load} className="bg-surface border border-line px-4 py-2 rounded-lg text-sm font-semibold hover:bg-soft">
          Refresh
        </button>
        {(applied.category || applied.department_id) && (
          <button
            onClick={() => { setFilters({ category: '', department_id: '' }); setApplied({ category: '', department_id: '' }); setPage(1) }}
            className="text-sm text-muted font-semibold hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <div className="bg-surface border border-line rounded-xl p-6 text-center">
          <p className="text-danger text-sm mb-3">{error}</p>
          <button onClick={load} className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-bold">Retry</button>
        </div>
      )}

      {!error && loading && (
        <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted text-sm">Loading review queue…</div>
      )}

      {!error && !loading && rows.length === 0 && (
        <div className="bg-surface border border-line rounded-xl p-6 text-center text-muted">
          No complaints waiting for review.{applied.category || applied.department_id ? ' Try clearing the filters.' : ''}
        </div>
      )}

      {!error && !loading && rows.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-surface border border-line rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-soft text-left">
                <tr>
                  <th className="p-3">ID</th>
                  <th className="p-3">Complaint</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Urgency</th>
                  <th className="p-3">Confidence</th>
                  <th className="p-3">Status</th>
                  <th className="p-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.complaint_id} className="border-t border-line align-top">
                    <td className="p-3 font-bold whitespace-nowrap">{r.reference_code || `#${r.complaint_id}`}</td>
                    <td className="p-3 max-w-xs">
                      <p className="truncate">{r.description || r.transcript || '—'}</p>
                      {r.location_text && <p className="text-xs text-muted">{r.location_text}</p>}
                    </td>
                    <td className="p-3">{CATEGORY_LABELS[r.category] || r.category || '—'}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${urgencyBadge(r.urgency_score)}`}>
                        {r.urgency_score ?? '—'}
                      </span>
                    </td>
                    <td className="p-3">{r.confidence != null ? `${Math.round(Number(r.confidence) * 100)}%` : '—'}</td>
                    <td className="p-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusBadgeClass(r.status)}`}>
                        {STATUS_LABELS[r.status] || r.status}
                      </span>
                    </td>
                    <td className="p-3">
                      <Link to={`/reviews/${r.complaint_id}`} className="text-primary font-bold hover:underline whitespace-nowrap">
                        Review →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden grid gap-3">
            {rows.map((r) => (
              <Link key={r.complaint_id} to={`/reviews/${r.complaint_id}`}
                className="bg-surface border border-line rounded-xl p-4 block">
                <div className="flex justify-between items-start gap-2">
                  <p className="font-bold">{r.reference_code || `#${r.complaint_id}`}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusBadgeClass(r.status)}`}>
                    {STATUS_LABELS[r.status] || r.status}
                  </span>
                </div>
                <p className="text-sm mt-1 line-clamp-2">{r.description || r.transcript || '—'}</p>
                <p className="text-xs text-muted mt-2">
                  {CATEGORY_LABELS[r.category] || r.category || '—'} · Urgency {r.urgency_score ?? '—'} · Confidence{' '}
                  {r.confidence != null ? `${Math.round(Number(r.confidence) * 100)}%` : '—'}
                </p>
              </Link>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between mt-4 text-sm">
            <p className="text-muted">
              Page {pagination.page} of {pagination.totalPages} · {pagination.total} pending
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="bg-surface border border-line px-4 py-2 rounded-lg font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={page >= pagination.totalPages}
                className="bg-surface border border-line px-4 py-2 rounded-lg font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </AppShell>
  )
}
