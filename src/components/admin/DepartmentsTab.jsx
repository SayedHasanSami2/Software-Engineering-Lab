import { useState, useEffect, useCallback } from 'react'
import { getApiErrorMessage } from '../../services/api'
import { createDepartment, listDepartments } from '../../services/admin'

const input = 'w-full border rounded-lg px-3 py-2 text-sm'
const btn = 'bg-primary text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-deep'

export default function DepartmentsTab() {
  const [departments, setDepartments] = useState([])
  const [form, setForm] = useState({ name: '', description: '', contact_info: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const res = await listDepartments()
      setDepartments(res.data.data)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Failed to load departments.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async (e) => {
    e.preventDefault()
    setError('')
    try {
      await createDepartment(form)
      setForm({ name: '', description: '', contact_info: '' })
      load()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Create failed.'))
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
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan="5" className="p-6 text-center text-muted">Loading departments...</td></tr>}
            {!loading && !error && departments.length === 0 && (
              <tr><td colSpan="5" className="p-6 text-center text-muted">No departments found.</td></tr>
            )}
            {departments.map((d) => (
              <tr key={d.department_id} className="border-t">
                <td className="p-3 font-medium">{d.name}</td>
                <td className="p-3 text-muted">{d.description || '-'}</td>
                <td className="p-3 text-muted">{d.contact_info || '-'}</td>
                <td className="p-3">{d.complaint_count}</td>
                <td className="p-3">{d.officer_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
