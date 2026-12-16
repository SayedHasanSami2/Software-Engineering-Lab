import { useState, useEffect, useCallback } from 'react'
import { getApiErrorMessage } from '../../services/api'
import {
  createRoutingRule,
  deleteRoutingRule,
  listRoutingRules,
} from '../../services/admin'

const input = 'w-full border rounded-lg px-3 py-2 text-sm'
const btn = 'bg-primary text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-deep'

export default function RulesTab({ departments }) {
  const [rules, setRules] = useState([])
  const [form, setForm] = useState({ department_id: '', category: '', keywords: '', priority: 0, description: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await listRoutingRules()
      setRules(res.data.data)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Failed to load routing rules.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await createRoutingRule({ ...form, department_id: Number(form.department_id), priority: Number(form.priority) })
      setForm({ department_id: '', category: '', keywords: '', priority: 0, description: '' })
      load()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Create failed.'))
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this routing rule?')) return
    try {
      await deleteRoutingRule(id)
      load()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Delete failed.'))
    }
  }

  return (
    <div className="space-y-4">
      <section className="bg-surface rounded-xl shadow p-6">
        <h3 className="font-bold mb-1">Add Routing Rule</h3>
        <p className="text-sm text-muted mb-3">Keywords the AI will match (comma-separated, Bengali + English supported)</p>
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <select className={input} value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} required>
            <option value="">Select department...</option>
            {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
          </select>
          <input className={input} placeholder="Category (e.g. roads)" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          <input className={`${input} sm:col-span-2`} placeholder="Keywords: রাস্তা, road, গর্ত, pothole" value={form.keywords} onChange={(e) => setForm({ ...form, keywords: e.target.value })} required />
          <input className={input} type="number" placeholder="Priority" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} />
          <input className={input} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <button className={btn}>Add Rule</button>
        </form>
        {error && <p className="text-danger text-sm mt-2">{error}</p>}
      </section>

      <div className="bg-surface rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="text-left p-3">Department</th>
              <th className="text-left p-3">Category</th>
              <th className="text-left p-3">Keywords</th>
              <th className="text-left p-3">Priority</th>
              <th className="text-left p-3">Active</th>
              <th className="text-left p-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan="6" className="p-6 text-center text-muted">Loading routing rules...</td></tr>
            )}
            {!loading && !error && rules.length === 0 && (
              <tr><td colSpan="6" className="p-6 text-center text-muted">No routing rules yet — add some so AI can route complaints</td></tr>
            )}
            {rules.map((r) => (
              <tr key={r.rule_id} className="border-t">
                <td className="p-3 font-medium">{r.department_name}</td>
                <td className="p-3">{r.category || '-'}</td>
                <td className="p-3 max-w-xs truncate" title={r.keywords}>{r.keywords}</td>
                <td className="p-3">{r.priority}</td>
                <td className="p-3">{r.is_active ? 'Yes' : 'No'}</td>
                <td className="p-3">
                  <button onClick={() => remove(r.rule_id)} className="text-sm text-danger hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
