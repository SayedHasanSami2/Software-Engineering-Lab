import test from 'node:test'
import assert from 'node:assert/strict'
import {
  MIN_AUDIO_BYTES,
  isEmptyAudio,
  mapVoiceError,
} from './voice.js'

test('isEmptyAudio detects tiny or missing blobs', () => {
  assert.equal(isEmptyAudio(null), true)
  assert.equal(isEmptyAudio({ size: 0 }), true)
  assert.equal(isEmptyAudio({ size: MIN_AUDIO_BYTES - 1 }), true)
  assert.equal(isEmptyAudio({ size: MIN_AUDIO_BYTES }), false)
  assert.equal(isEmptyAudio({ size: 5000 }), false)
})

test('mapVoiceError handles permission denied', () => {
  const msg = mapVoiceError({ name: 'NotAllowedError' })
  assert.match(msg, /denied/i)
})

test('mapVoiceError handles missing microphone', () => {
  assert.match(mapVoiceError({ name: 'NotFoundError' }), /microphone/i)
})

test('mapVoiceError handles empty audio', () => {
  assert.match(mapVoiceError({ isEmptyAudio: true }), /no audio/i)
})

test('mapVoiceError handles service not configured (503)', () => {
  assert.match(mapVoiceError({ response: { status: 503 } }), /not configured/i)
})

test('mapVoiceError handles upload failure without response', () => {
  assert.match(mapVoiceError(new Error('Network Error')), /upload failed|connection/i)
})

test('mapVoiceError falls back to server message', () => {
  const msg = mapVoiceError({ response: { status: 400, data: { message: 'Bad audio format' } } })
  assert.equal(msg, 'Bad audio format')
})
