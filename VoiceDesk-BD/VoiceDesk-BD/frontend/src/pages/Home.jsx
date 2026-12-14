import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api'
import SiteHeader from '../components/SiteHeader'
import SiteFooter from '../components/SiteFooter'

export default function Home() {
  const [departments, setDepartments] = useState([])
  const [total, setTotal] = useState(null)
  const [code, setCode] = useState('')
  const [track, setTrack] = useState(null)
  const [trackError, setTrackError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    api.get('/departments').then((r) => setDepartments(r.data.data || [])).catch(() => {})
    api.get('/public/map').then((r) => setTotal((r.data.data || []).length)).catch(() => {})
  }, [])

  const doTrack = async (e) => {
    e.preventDefault()
    setTrack(null)
    setTrackError('')
    try {
      const res = await api.get(`/public/track/${encodeURIComponent(code.trim())}`)
      setTrack(res.data.data)
    } catch (err) {
      setTrackError(err.response?.data?.message || 'No complaint found with that number.')
    }
  }

  const steps = [
    ['1. Speak', 'Describe the problem by voice or text.'],
    ['2. Confirm', 'Check what the system understood.'],
    ['3. Route', 'It goes to the right department, or a human reviewer.'],
    ['4. Track', 'Follow progress, then confirm or reopen.'],
  ]

  return (
    <div>
      <SiteHeader />

      {/* Hero */}
      <section className="bg-deep text-white">
        <div className="max-w-6xl mx-auto px-5 py-16 grid gap-10 lg:grid-cols-2 items-center">
          <div>
            <h1 className="text-4xl sm:text-5xl font-extrabold leading-tight mb-3">
              Report a civic problem in your own voice
            </h1>
            <p className="text-accent font-bold mb-4">আপনার কণ্ঠ, আপনার অধিকার</p>
            <p className="text-[#bcd4cf] max-w-lg mb-6">
              Speak in your dialect. VoiceDesk sends your complaint to the responsible
              department and lets you follow it until it is fixed.
            </p>
            <div className="flex gap-3 flex-wrap mb-6">
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-lg bg-accent text-[#2b1a00] font-bold hover:brightness-95"
              >
                Report a problem
              </Link>
              <Link
                to="/map"
                className="px-5 py-2.5 rounded-lg border border-white/30 font-semibold hover:bg-white/10"
              >
                See problems on map
              </Link>
            </div>
            <form onSubmit={doTrack} className="flex gap-2 max-w-md">
              <input
                className="flex-1 rounded-lg px-4 py-2.5 bg-white text-ink placeholder:text-slate-400 border border-line"
                placeholder="Complaint no. e.g. VD-2026-0001"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                aria-label="Complaint number"
              />
              <button className="px-5 py-2.5 rounded-lg bg-accent text-[#2b1a00] font-bold hover:brightness-95">
                Track
              </button>
            </form>
            {trackError && <p className="text-red-300 text-sm mt-2">{trackError}</p>}
            {track && (
              <div className="mt-4 bg-surface text-ink rounded-xl p-4 max-w-md">
                <div className="flex justify-between items-center">
                  <p className="font-bold">{track.reference_code}</p>
                  <span className="bg-soft text-primary rounded-full px-3 py-0.5 text-xs font-bold capitalize">
                    {track.status.replace('_', ' ')}
                  </span>
                </div>
                <p className="text-sm text-muted mt-1">
                  {track.location_text || 'Location not given'} · {(track.category || 'other').replace('_', ' ')}
                </p>
                <button
                  onClick={() => navigate(`/map?code=${track.reference_code}`)}
                  className="text-primary font-bold text-sm mt-2 hover:underline"
                >
                  View on live map →
                </button>
              </div>
            )}
          </div>

          {/* Live stats card — real data from public map endpoint */}
          <div className="bg-surface text-ink rounded-2xl p-6">
            <span className="bg-soft text-primary rounded-full px-3 py-1 text-xs font-bold">Live</span>
            <h3 className="text-xl font-bold mt-3">Problems reported near you</h3>
            <p className="text-5xl font-extrabold text-primary my-2">{total ?? '—'}</p>
            <p className="text-muted text-sm mb-4">
              complaints with a map location are visible on the public live map right now.
            </p>
            <Link to="/map" className="text-primary font-bold text-sm hover:underline">
              Open live map →
            </Link>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="max-w-6xl mx-auto px-5 pt-12">
        <h2 className="text-2xl font-extrabold mb-4">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map(([t, d]) => (
            <div key={t} className="bg-surface border border-line rounded-xl p-5">
              <h3 className="font-bold">{t}</h3>
              <p className="text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Built for everyone */}
      <section className="max-w-6xl mx-auto px-5 pt-10">
        <h2 className="text-2xl font-extrabold mb-4">Built for everyone</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ['Voice first', 'No fast typing needed — speak in Bangla.'],
            ['Operator support', 'Staff can file for people without smartphones.'],
            ['Clear accountability', 'Every status change is recorded.'],
          ].map(([t, d]) => (
            <div key={t} className="bg-surface border border-line rounded-xl p-5">
              <h3 className="font-bold">{t}</h3>
              <p className="text-sm text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Departments */}
      <section id="departments" className="max-w-6xl mx-auto px-5 pt-12 pb-4">
        <h2 className="text-2xl font-extrabold mb-4">Departments</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <div key={d.department_id} className="bg-surface border border-line rounded-xl p-5">
              <h3 className="font-bold">{d.name}</h3>
              <p className="text-sm text-muted">{d.description || 'Public services'}</p>
              <p className="text-sm mt-2">{d.contact_info || 'Hotline: Not set'}</p>
            </div>
          ))}
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
