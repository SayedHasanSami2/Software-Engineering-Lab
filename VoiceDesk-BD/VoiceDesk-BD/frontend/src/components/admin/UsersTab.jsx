import { useState, useEffect, useCallback } from 'react'
import api from '../../api'

const input = 'w-full border rounded-lg px-3 py-2 text-sm'
const btn = 'bg-primary text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-deep disabled:opacity-50'

// All system roles — never derive from existing users, or a role with no
// users yet could not be selected.
const ALL_ROLES = ['Citizen', 'Operator', 'Department Officer', 'Administrator']

const EMPTY_FORM = { full_name: '', phone: '', email: '', password: '', role_name: 'Citizen', department_id: '', address: '' }

export default function UsersTab({ departments }) {
  const [users, setUsers] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/users')
      setUsers(res.data.data)
    } catch {
      setError('Failed to load users')
    }
  }, [])

  useEffect(() => { load() }, [load])

  const create = async (e) => {
    e.preventDefault()
    setMsg('')
    setError('')
    if (form.role_name === 'Department Officer' && !form.department_id) {
      setError('Department is required for Department Officer')
      return
    }
    try {
      const payload = { ...form }
      if (payload.department_id) payload.department_id = Number(payload.department_id)
      else delete payload.department_id
      await api.post('/admin/users', payload)
      setForm(EMPTY_FORM)
      setMsg('User created')
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Create failed')
    }
  }

  const toggle = async (u) => {
    try {
      await api.patch(`/admin/users/${u.user_id}`, { is_active: !u.is_active })
      load()
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed')
    }
  }

  const remove = async (u) => {
    if (!window.confirm(`Delete ${u.full_name}? Their complaints and history are kept, but they will be signed out and their phone/email freed for reuse.`)) return
    setBusyId(u.user_id)
    setError('')
    try {
      await api.delete(`/admin/users/${u.user_id}`)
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
        <h3 className="font-bold mb-3">Create User</h3>
        <form onSubmit={create} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input className={input} placeholder="Full name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          <input className={input} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
          <input className={input} placeholder="Email (optional)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className={input} type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <select className={input} value={form.role_name} onChange={(e) => setForm({ ...form, role_name: e.target.value })}>
            {ALL_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
          <select
            className={input}
            value={form.department_id}
            onChange={(e) => setForm({ ...form, department_id: e.target.value })}
            required={form.role_name === 'Department Officer'}
          >
            <option value="">{form.role_name === 'Department Officer' ? 'Department (required)' : 'No department'}</option>
            {departments.map((d) => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
          </select>
          <input className={input} placeholder="Address (optional)" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <button className={btn}>Create</button>
        </form>
        {msg && <p className="text-success text-sm mt-2">{msg}</p>}
        {error && <p className="text-danger text-sm mt-2">{error}</p>}
      </section>

      <div className="bg-surface rounded-xl shadow overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-canvas text-muted">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Phone</th>
              <th className="text-left p-3">Role</th>
              <th className="text-left p-3">Department</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.user_id} className="border-t">
                <td className="p-3">{u.full_name}</td>
                <td className="p-3">{u.phone}</td>
                <td className="p-3">{u.role_name}</td>
                <td className="p-3">{u.department_name || '-'}</td>
                <td className="p-3">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${u.is_active ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'}`}>
                    {u.is_active ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td className="p-3 whitespace-nowrap">
                  <button onClick={() => toggle(u)} className="text-sm text-primary hover:underline mr-3">
                    {u.is_active ? 'Disable' : 'Enable'}
                  </button>
                  <button
                    onClick={() => remove(u)}
                    disabled={busyId === u.user_id}
                    className="text-sm text-danger hover:underline disabled:opacity-50"
                  >
                    {busyId === u.user_id ? '…' : 'Delete'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
