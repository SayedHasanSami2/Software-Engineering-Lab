import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api'

const STAFF_ROLES = ['Operator', 'Department Officer', 'Administrator']
const input = 'w-full rounded-lg px-4 py-2.5 text-ink'

export default function StaffLogin() {
  const [role, setRole] = useState('Operator')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const res = await api.post('/auth/login', { identifier, password })
      if (!STAFF_ROLES.includes(res.data.user.role_name)) {
        setError('This account is a citizen account. Use citizen sign in.')
        return
      }
      localStorage.setItem('vd_token', res.data.token)
      localStorage.setItem('vd_user', JSON.stringify(res.data.user))
      navigate('/dashboard')
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 bg-deep">
      <div className="bg-surface rounded-2xl p-8 w-full max-w-md">
        <Link to="/" className="text-2xl font-extrabold text-primary">VoiceDesk BD</Link>
        <p className="text-accent font-bold my-1">আপনার কণ্ঠ, আপনার অধিকার</p>
        <h2 className="text-xl font-bold mt-4">Staff login</h2>
        <div className="flex gap-2 mt-3 flex-wrap">
          {STAFF_ROLES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRole(r)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold border ${role === r ? 'bg-primary text-white border-primary' : 'border-line text-muted'}`}
            >
              {r}
            </button>
          ))}
        </div>
        <form onSubmit={submit} className="grid gap-3 mt-4">
          <input className={input} placeholder="Email or phone number" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required />
          <input className={input} placeholder="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-danger text-sm" role="alert">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-primary text-white py-2.5 font-bold hover:bg-deep disabled:opacity-50">
            {loading ? 'Signing in...' : `Sign in as ${role}`}
          </button>
        </form>
        <div className="flex justify-between mt-4 text-sm">
          <span className="text-muted text-xs">Staff accounts are created by the administrator.</span>
          <Link to="/" className="text-muted hover:underline">Back to home</Link>
        </div>
      </div>
    </div>
  )
}
