import { useRef, useState } from 'react'
import api from '../api'

const CATEGORIES = ['roads', 'water', 'drainage', 'electricity', 'sanitation', 'other']
const input = 'w-full border border-line rounded-lg px-4 py-2.5 text-ink bg-surface'

export default function ComplaintComposer({ user, onSubmitted }) {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null) // { text, category, location_text, latitude, longitude, severity }
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [citizenId, setCitizenId] = useState('')

  const recognitionRef = useRef(null)
  const heardRef = useRef('')
  const baseTextRef = useRef('')

  const toggleVoice = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Try Chrome, or type below.')
      return
    }
    if (recording) {
      recognitionRef.current?.stop()
      return
    }
    setError('')
    const recognition = new SpeechRecognition()
    recognition.lang = 'bn-BD'
    recognition.interimResults = true
    recognition.onresult = (event) => {
      // event.results is cumulative for this session — replace, don't append
      const heard = Array.from(event.results).map((r) => r[0].transcript).join(' ')
      heardRef.current = heard
      const base = baseTextRef.current.trimEnd()
      setText(base ? `${base} ${heard}` : heard)
    }
    recognition.onerror = (e) => {
      setError(
        e.error === 'not-allowed'
          ? 'The microphone is blocked on this page. Allow it in the browser, or type below.'
          : 'Could not hear you. Try again or type below.'
      )
    }
    recognition.onend = () => setRecording(false)
    recognitionRef.current = recognition
    baseTextRef.current = text
    heardRef.current = ''
    setRecording(true)
    recognition.start()
  }

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Location is not supported in this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setDraft((d) => ({ ...d, latitude: pos.coords.latitude, longitude: pos.coords.longitude })),
      () => setError('Could not get your location. You can type the area instead.')
    )
  }

  const review = (e) => {
    e.preventDefault()
    if (text.trim().length < 5) {
      setError('Describe the problem first (at least 5 characters).')
      return
    }
    setError('')
    setDraft({
      text: text.trim(),
      category: 'roads',
      location_text: '',
      latitude: null,
      longitude: null,
      severity: 'medium',
    })
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg('')
    setError('')
    setLoading(true)
    try {
      const payload = {
        description: draft.text,
        category: draft.category,
        location_text: draft.location_text || null,
        severity: draft.severity,
      }
      if (draft.latitude != null) {
        payload.latitude = draft.latitude
        payload.longitude = draft.longitude
      }
      if (heardRef.current) payload.transcript = heardRef.current
      if (user.role_name === 'Operator' && citizenId) {
        payload.citizen_id = Number(citizenId)
      }
      const res = await api.post('/complaints', payload)
      setMsg(`Complaint ${res.data.data.reference_code} submitted!`)
      setDraft(null)
      setText('')
      heardRef.current = ''
      onSubmitted?.()
    } catch (err) {
      setError(err.response?.data?.message || 'Submit failed')
    } finally {
      setLoading(false)
    }
  }

  if (draft) {
    return (
      <div className="bg-surface border border-line rounded-xl p-6 max-w-xl">
        <h3 className="font-bold text-lg">Check what we understood</h3>
        <p className="text-sm text-muted mb-3">Fix anything before submitting.</p>
        <form onSubmit={submit} className="grid gap-3">
          <textarea
            className={input}
            rows="3"
            value={draft.text}
            onChange={(e) => setDraft({ ...draft, text: e.target.value })}
            required
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <select
              className={input}
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value })}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              className={input}
              placeholder="Area or landmark"
              value={draft.location_text}
              onChange={(e) => setDraft({ ...draft, location_text: e.target.value })}
            />
          </div>
          <select
            className={input}
            value={draft.severity}
            onChange={(e) => setDraft({ ...draft, severity: e.target.value })}
          >
            {['low', 'medium', 'high', 'critical'].map((s) => (
              <option key={s} value={s}>Severity: {s}</option>
            ))}
          </select>
          <div className="flex items-center gap-3">
            <button type="button" onClick={useMyLocation} className="text-primary font-bold text-sm hover:underline">
              Use my location
            </button>
            {draft.latitude != null && (
              <span className="text-xs text-success font-semibold">Location attached</span>
            )}
          </div>
          {msg && <p className="text-success text-sm">{msg}</p>}
          {error && <p className="text-danger text-sm">{error}</p>}
          <div className="flex gap-3">
            <button disabled={loading} className="bg-primary text-white px-6 py-2.5 rounded-lg font-bold hover:bg-deep disabled:opacity-50">
              {loading ? 'Submitting...' : 'Submit complaint'}
            </button>
            <button
              type="button"
              onClick={() => { setDraft(null); setMsg(''); setError('') }}
              className="px-4 py-2.5 rounded-lg border border-line font-semibold text-muted hover:text-ink"
            >
              Start over
            </button>
          </div>
        </form>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-line rounded-xl p-6 max-w-xl text-center">
      {user.role_name === 'Operator' && (
        <input
          className={`${input} mb-4 text-left`}
          type="number"
          placeholder="Citizen user ID (optional — leave empty to file as yourself)"
          value={citizenId}
          onChange={(e) => setCitizenId(e.target.value)}
        />
      )}
      <button
        type="button"
        onClick={toggleVoice}
        className={`w-28 h-28 rounded-full font-bold text-lg border-8 transition-colors mx-auto flex items-center justify-center ${
          recording ? 'bg-accent text-[#2b1a00] border-soft animate-pulse' : 'bg-primary text-white border-soft hover:bg-deep'
        }`}
        aria-label={recording ? 'Stop recording' : 'Speak'}
      >
        {recording ? 'Stop' : 'Speak'}
      </button>
      <p className="text-sm text-muted mt-3" role="status">
        {recording ? 'Listening… tap Stop when done.' : 'Tap and speak in Bangla. You can also type.'}
      </p>
      <form onSubmit={review} className="mt-4 text-left">
        <textarea
          className={input}
          rows="3"
          placeholder="What is the problem?"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        {error && <p className="text-danger text-sm mt-2">{error}</p>}
        {msg && <p className="text-success text-sm mt-2">{msg}</p>}
        <button className="mt-3 bg-primary text-white px-6 py-2.5 rounded-lg font-bold hover:bg-deep">
          Continue
        </button>
      </form>
    </div>
  )
}
