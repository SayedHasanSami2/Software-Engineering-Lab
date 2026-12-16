import { useState, useEffect, useCallback } from 'react'
import { getApiErrorMessage } from '../../services/api'
import { listAuditLogs } from '../../services/admin'

export default function AuditTab() {
  const [logs, setLogs] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await listAuditLogs()
      setLogs(res.data.data)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Failed to load audit logs.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  return (
    <div className="bg-surface rounded-xl shadow overflow-hidden">
      {error && <p className="text-danger text-sm p-4">{error}</p>}
      <table className="w-full text-sm">
        <thead className="bg-canvas text-muted">
          <tr>
            <th className="text-left p-3">Time</th>
            <th className="text-left p-3">User</th>
            <th className="text-left p-3">Action</th>
            <th className="text-left p-3">Entity</th>
            <th className="text-left p-3">Details</th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr><td colSpan="5" className="p-6 text-center text-muted">Loading audit logs...</td></tr>
          )}
          {!loading && !error && logs.length === 0 && (
            <tr><td colSpan="5" className="p-6 text-center text-muted">No audit logs yet</td></tr>
          )}
          {logs.map((l) => (
            <tr key={l.log_id} className="border-t">
              <td className="p-3 text-muted whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
              <td className="p-3">{l.user_name || 'system'}</td>
              <td className="p-3 font-mono text-xs">{l.action}</td>
              <td className="p-3">{l.entity_type || '-'}{l.entity_id ? ` #${l.entity_id}` : ''}</td>
              <td className="p-3 text-muted max-w-xs truncate">{l.details ? JSON.stringify(l.details) : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
