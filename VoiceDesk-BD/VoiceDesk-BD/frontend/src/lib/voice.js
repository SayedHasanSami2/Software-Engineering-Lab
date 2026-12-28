// Audio blobs smaller than this are treated as empty recordings
export const MIN_AUDIO_BYTES = 400

export function isEmptyAudio(blob) {
  return !blob || blob.size < MIN_AUDIO_BYTES
}

// Map any voice failure to a citizen-friendly message. Typing is always the fallback.
export function mapVoiceError(err) {
  if (!err) return 'Voice input failed. Please type your complaint below.'
  const name = err.name || ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || err.code === 1) {
    return 'Microphone access was denied. Allow it in the browser settings, or type below.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone found. Type your complaint below.'
  }
  if (err.isEmptyAudio) return 'No audio was captured. Try again or type below.'
  const status = err.response?.status
  if (status === 503) return 'Voice transcription is not configured yet. Please type below.'
  if (status === 502) return 'Voice service error. Please try again or type below.'
  if (!err.response) return 'Upload failed — check your connection, or type below.'
  return err.response?.data?.message || 'Voice input failed. Please type below.'
}

// Once the server reports the voice service is not configured (503),
// skip the doomed upload on later attempts and go straight to the
// browser speech-recognition fallback — avoids a wasted round-trip
// (and a second recording) every time the user taps Speak.
let serverVoiceDisabled = false

export function isServerVoiceDisabled() {
  return serverVoiceDisabled
}

// Upload a recorded audio blob to the backend voice API.
// Returns { transcript, category, location_text, severity }.
export async function transcribeAudio(blob) {
  // Lazy import keeps this module loadable in Node tests (no axios/localStorage at import time)
  const { default: api } = await import('../api.js')
  const formData = new FormData()
  formData.append('audio', blob, 'recording.webm')
  try {
    const res = await api.post('/ai/transcribe', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return res.data.data
  } catch (err) {
    // Service not configured — don't retry the doomed upload later
    if (err.response?.status === 503) serverVoiceDisabled = true
    throw err
  }
}
