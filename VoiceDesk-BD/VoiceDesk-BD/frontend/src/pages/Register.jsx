import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import api from '../api'

const input = 'w-full rounded-lg px-4 py-2.5 text-ink'

export default function Register() {
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '', address: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (!form.full_name || !form.password || (!form.phone && !form.email)) {
      setError('Enter your name, password and email or phone number.')
      return
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters.')
      return
    }
    setLoading(true)
    try {
      await api.post('/auth/register', form)
      navigate('/login')
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen grid place-items-center p-4 bg-deep">
      <div className="bg-surface rounded-2xl p-8 w-full max-w-md">
        <Link to="/" className="text-2xl font-extrabold text-primary">VoiceDesk BD</Link>
        <p className="text-accent font-bold my-1">আপনার কণ্ঠ, আপনার অধিকার</p>
        <h2 className="text-xl font-bold mt-4">Create citizen account</h2>
        <form onSubmit={submit} className="grid gap-3 mt-4">
          <input className={input} placeholder="Full name" value={form.full_name} onChange={set('full_name')} required />
          <input className={input} placeholder="Email address" type="email" value={form.email} onChange={set('email')} />
          <input className={input} placeholder="Phone number (optional)" type="tel" value={form.phone} onChange={set('phone')} />
          <input className={input} placeholder="Address (optional)" value={form.address} onChange={set('address')} />
          <input className={input} placeholder="Password (min 6 characters)" type="password" value={form.password} onChange={set('password')} required />
          {error && <p className="text-danger text-sm" role="alert">{error}</p>}
          <button disabled={loading} className="w-full rounded-lg bg-primary text-white py-2.5 font-bold hover:bg-deep disabled:opacity-50">
            {loading ? 'Creating...' : 'Sign up'}
          </button>
        </form>
        <div className="flex justify-between mt-4 text-sm">
          <Link to="/login" className="text-primary font-semibold hover:underline">I already have an account</Link>
          <Link to="/" className="text-muted hover:underline">Back to home</Link>
        </div>
      </div>
    </div>
  )
}
