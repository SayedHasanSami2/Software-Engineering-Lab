import { useState, useEffect, useCallback } from 'react'
import api from '../../api'

const input = 'w-full border rounded-lg px-3 py-2 text-sm'
const btn = 'bg-primary text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-deep'

export default function DepartmentsTab() {
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState({ name: '', description: '', contact_info: '' })
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/departments')
      setDepartments(res.data.data)
    } catch {
      setError('Failed to load departments')
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await api.post('/admin/departments', form)
      setForm({ name: '', description: '', contact_info: '' })
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Create failed')
    }
  }

  const reactivate = async (d) => {
    setBusyId(d.department_id)
    setError('')
    try {
      await api.patch(`/admin/departments/${d.department_id}`, { is_active: true })
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Reactivate failed')
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (d) => {
    if (!window.confirm(`Deactivate "${d.name}"? It will be hidden from dropdowns and AI routing until reactivated.`)) return
    setBusyId(d.department_id)
    setError('')
    try {
      await api.delete(`/admin/departments/${d.department_id}`)
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Delete failed')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-4">
      <section className="bg-surface rounded-xl shadow p-6">
        <h3 className="font-bold mb-3">Add Department</h3>
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input className={input} placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className={input} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <input className={input} placeholder="Contact info" value={form.contact_info} onChange={(e) => setForm({ ...form, contact_info: e.target.value })} />
          <button className={btn}>Add</button>
        </form>
        {error && <p className="text-danger text-sm mt-2">{error}</p>}
      </section>

      <div className="bg-surface rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Description</th>
              <th className="text-left p-3">Contact</th>
              <th className="text-left p-3">Complaints</th>
              <th className="text-left p-3">Officers</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3"></th>
            </tr>
          </thead>
          <tbody>
            {departments.map((d) => (
              <tr key={d.department_id} className="border-t">
                <td className="p-3 font-medium">{d.name}</td>
                <td className="p-3 text-muted">{d.description || '-'}</td>
                <td className="p-3 text-muted">{d.contact_info || '-'}</td>
                <td className="p-3">{d.complaint_count}</td>
                <td className="p-3">{d.officer_count}</td>
                <td className="p-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${d.is_active ? 'bg-success/10 text-success' : 'bg-line/40 text-muted'}`}>
                    {d.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td className="p-3">
                  {d.is_active ? (
                    <button
                      onClick={() => remove(d)}
                      disabled={busyId === d.department_id}
                      className="text-danger text-xs font-bold hover:underline disabled:opacity-50"
                    >
                      {busyId === d.department_id ? '…' : 'Delete'}
                    </button>
                  ) : (
                    <button
                      onClick={() => reactivate(d)}
                      disabled={busyId === d.department_id}
                      className="text-primary text-xs font-bold hover:underline disabled:opacity-50"
                    >
                      {busyId === d.department_id ? '…' : 'Reactivate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
