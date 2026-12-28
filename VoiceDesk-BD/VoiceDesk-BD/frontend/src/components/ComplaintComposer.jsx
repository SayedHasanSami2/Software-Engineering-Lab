import { useRef, useState } from 'react'
import api from '../api'
import AIResultCard from './AIResultCard'
import { LocationPickerMap } from './LocationMaps'
import {
  isEmptyAudio,
  isServerVoiceDisabled,
  mapVoiceError,
  transcribeAudio,
} from '../lib/voice'

const CATEGORIES = ['roads', 'water', 'drainage', 'electricity', 'sanitation', 'other']
const MAX_RECORD_MS = 60_000 // auto-stop — long recordings upload + transcribe slowly
const input = 'w-full border border-line rounded-lg px-4 py-2.5 text-ink bg-surface'

export default function ComplaintComposer({ user, onSubmitted }) {
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null) // { text, category, location_text, latitude, longitude, severity }
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [aiResult, setAiResult] = useState(null)
  const [citizenId, setCitizenId] = useState('')
  const [photos, setPhotos] = useState([])

  const mediaRecorderRef = useRef(null)
  const streamRef = useRef(null)
  const chunksRef = useRef([])
  const recordStartRef = useRef(0)
  const recognitionRef = useRef(null)
  // Raw transcript + extracted fields from the voice API (unedited)
  const voiceMetaRef = useRef(null)
  const heardRef = useRef('') // browser STT fallback transcript
  const baseTextRef = useRef('')

  const appendTranscript = (transcript, meta = null) => {
    const base = baseTextRef.current.trimEnd()
    setText(base ? `${base} ${transcript}` : transcript)
    if (meta) voiceMetaRef.current = meta
  }

  // Browser Web Speech API — real fallback when the server voice API is unavailable
  const startBrowserSTT = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) return false
    const recognition = new SpeechRecognition()
    recognition.lang = 'bn-BD'
    recognition.interimResults = true
    recognition.onresult = (event) => {
      const heard = Array.from(event.results).map((r) => r[0].transcript).join(' ')
      heardRef.current = heard
      appendTranscript(heard)
    }
    recognition.onerror = () => {
      setRecording(false)
      setError('Could not hear you. Try again or type below.')
    }
    recognition.onend = () => setRecording(false)
    recognitionRef.current = recognition
    setRecording(true)
    recognition.start()
    return true
  }

  const processAudio = async (blob) => {
    setProcessing(true)
    setError('')
    try {
      if (isEmptyAudio(blob)) {
        const e = new Error('empty')
        e.isEmptyAudio = true
        throw e
      }
      if (isServerVoiceDisabled()) {
        const e = new Error('disabled')
        e.voiceDisabled = true
        throw e
      }
      const result = await transcribeAudio(blob)
      const transcript = result.transcript || ''
      if (!transcript.trim()) {
        setError('No speech detected in the recording. Try again or type below.')
        return
      }
      appendTranscript(transcript, {
        transcript,
        category: result.category || null,
        location_text: result.location_text || null,
        severity: result.severity || null,
      })
      setMsg('Transcript added — please review and edit before submitting.')
    } catch (err) {
      const message = err.voiceDisabled
        ? 'Voice transcription is not configured yet.'
        : mapVoiceError(err)
      setError(message)
      // Real fallback: browser speech recognition, then typing
      if (!startBrowserSTT()) {
        setError(`${message} You can type your complaint below.`)
      }
    } finally {
      setProcessing(false)
    }
  }

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  const startRecording = async () => {
    setError('')
    setMsg('')
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Audio recording is not supported in this browser. Try Chrome, or type below.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      chunksRef.current = []
      recordStartRef.current = Date.now()
      const recorder = new MediaRecorder(stream)
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const durationMs = Date.now() - recordStartRef.current
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        // Sub-second or tiny blobs are treated as empty audio
        if (durationMs < 800 || isEmptyAudio(blob)) {
          setError('No audio was captured. Try again or type below.')
          return
        }
        processAudio(blob)
      }
      mediaRecorderRef.current = recorder
      baseTextRef.current = text
      heardRef.current = ''
      voiceMetaRef.current = null
      recorder.start(1000) // timeslice: chunks stream in, stop() stays fast
      setRecording(true)
      // Auto-stop so very long recordings don't stall transcription
      setTimeout(() => {
        if (mediaRecorderRef.current?.state === 'recording') {
          setMsg('Recording stopped automatically after 60s.')
          stopRecording()
          setRecording(false)
        }
      }, MAX_RECORD_MS)
    } catch (err) {
      setError(mapVoiceError(err))
      if (!startBrowserSTT()) {
        setError(`${mapVoiceError(err)} You can type your complaint below.`)
      }
    }
  }

  const toggleVoice = () => {
    if (recording) {
      const recognition = recognitionRef.current
      if (recognition) {
        try { recognition.stop() } catch { /* already stopped */ }
      } else {
        stopRecording()
      }
      setRecording(false)
      return
    }
    // Server voice API unavailable — go straight to browser speech
    // recognition instead of recording audio that cannot be transcribed.
    if (isServerVoiceDisabled()) {
      if (!startBrowserSTT()) {
        setError('Voice transcription is not configured yet. You can type your complaint below.')
      }
      return
    }
    startRecording()
  }

  const review = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (trimmed.length < 5) {
      setError('Describe the problem first (at least 5 characters).')
      return
    }
    setError('')
    setAiResult(null)
    const meta = voiceMetaRef.current || {}
    setDraft({
      text: trimmed,
      category: meta.category || 'roads',
      location_text: meta.location_text || '',
      latitude: null,
      longitude: null,
      severity: meta.severity || 'medium',
    })
    // Ask the AI module for a department suggestion — silent if unavailable
    api.post('/ai/analyze', {
      description: trimmed,
      category: meta.category || undefined,
      location_text: meta.location_text || undefined,
      severity: meta.severity || undefined,
    }).then((r) => setAiResult(r.data)).catch(() => {})
  }

  const submit = async (e) => {
    e.preventDefault()
    setMsg('')
    setError('')
    // Citizens must pin the location on the map; Operators may skip it
    if (user.role_name === 'Citizen' && (draft.latitude == null || draft.longitude == null)) {
      setError('Please drop a pin on the map to mark where the problem is.')
      return
    }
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
      const transcript = voiceMetaRef.current?.transcript || heardRef.current
      if (transcript) payload.transcript = transcript
      if (user.role_name === 'Operator' && citizenId) {
        payload.citizen_id = Number(citizenId)
      }
      let res
      if (photos.length > 0) {
        // Photos attached -> multipart/form-data (backend: images[] max 5)
        const formData = new FormData()
        for (const [k, v] of Object.entries(payload)) {
          if (v != null) formData.append(k, v)
        }
        photos.forEach((f) => formData.append('images', f))
        res = await api.post('/complaints', formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
      } else {
        res = await api.post('/complaints', payload)
      }
      setMsg(`Complaint ${res.data.data.reference_code} submitted!`)
      setDraft(null)
      setText('')
      setPhotos([])
      heardRef.current = ''
      voiceMetaRef.current = null
      setAiResult(null)
      onSubmitted?.()
    } catch (err) {
      const data = err.response?.data
      setError(
        data?.errors
          ? Object.values(data.errors).join(' ')
          : data?.message || 'Submit failed'
      )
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
          <AIResultCard analysis={aiResult} />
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
          <LocationPickerMap
            latitude={draft.latitude}
            longitude={draft.longitude}
            onChange={(lat, lng) => setDraft({ ...draft, latitude: lat, longitude: lng })}
          />
          <div className="text-left">
            <label className="text-xs font-semibold text-muted">Photos (max 5)</label>
            <input
              type="file"
              accept="image/*"
              multiple
              className="block text-sm mt-1 w-full"
              onChange={(e) => setPhotos(Array.from(e.target.files || []).slice(0, 5))}
            />
            {photos.length > 0 && (
              <p className="text-xs text-muted mt-1">
                {photos.length} photo{photos.length > 1 ? 's' : ''} attached:{' '}
                {photos.map((p) => p.name).join(', ')}
              </p>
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
              onClick={() => { setDraft(null); setMsg(''); setError(''); setAiResult(null); setPhotos([]) }}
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
        disabled={processing}
        className={`w-28 h-28 rounded-full font-bold text-lg border-8 transition-colors mx-auto flex items-center justify-center ${
          recording ? 'bg-accent text-[#2b1a00] border-soft animate-pulse' : 'bg-primary text-white border-soft hover:bg-deep'
        } disabled:opacity-50`}
        aria-label={recording ? 'Stop recording' : 'Speak'}
      >
        {processing ? '…' : recording ? 'Stop' : 'Speak'}
      </button>
      <p className="text-sm text-muted mt-3" role="status">
        {processing
          ? 'Transcribing your voice…'
          : recording
            ? isServerVoiceDisabled() ? 'Listening… tap Stop when done.' : 'Recording… tap Stop when done.'
            : 'Tap and speak in Bangla. You can also type.'}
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
