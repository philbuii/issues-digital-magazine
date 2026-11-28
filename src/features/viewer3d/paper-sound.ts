import { useSyncExternalStore } from 'react'

/**
 * A soft paper rustle for page turns, synthesised with the Web Audio API (filtered
 * noise), so there is no sound file to load and nothing leaves the browser.
 */
let context: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  return context
}

/** Plays one page turn. `strength` 0–1 scales loudness (a fast flick is louder). */
export function playPageTurn(strength = 1): void {
  const audio = audioContext()
  if (!audio) return
  if (audio.state === 'suspended') void audio.resume()

  const duration = 0.42 + Math.random() * 0.12
  const rate = audio.sampleRate
  const buffer = audio.createBuffer(1, Math.ceil(duration * rate), rate)
  const samples = buffer.getChannelData(0)
  // Noise with random crackles: paper fibres catching on each other.
  let crackle = 0
  for (let i = 0; i < samples.length; i++) {
    if (Math.random() < 0.0016) crackle = 0.6 + Math.random() * 0.8
    crackle *= 0.9965
    samples[i] = (Math.random() * 2 - 1) * (0.35 + crackle)
  }

  const source = audio.createBufferSource()
  source.buffer = buffer

  const now = audio.currentTime
  const band = audio.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.7
  band.frequency.setValueAtTime(1100, now)
  band.frequency.exponentialRampToValueAtTime(3800, now + duration * 0.55)
  band.frequency.exponentialRampToValueAtTime(1600, now + duration)

  const highpass = audio.createBiquadFilter()
  highpass.type = 'highpass'
  highpass.frequency.value = 450

  const gain = audio.createGain()
  const peak = 0.16 * Math.min(1, Math.max(0.3, strength))
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(peak * 0.5, now + 0.05)
  gain.gain.exponentialRampToValueAtTime(peak, now + duration * 0.5)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  source.connect(band).connect(highpass).connect(gain).connect(audio.destination)
  source.start(now)
  source.stop(now + duration)
}

const STORAGE_KEY = 'issues:reader-sound'
const listeners = new Set<() => void>()
let memory: boolean | null = null

/** The reader's sound setting, kept in this browser only (on unless switched off). */
export function isSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off')
  } catch {
    // Storage blocked (private mode): the setting lasts until the page reloads.
  }
  memory = enabled
  for (const listener of listeners) listener()
}

/** The sound setting as React state (on during server rendering). */
export function useSoundEnabled(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => memory ?? isSoundEnabled(),
    () => true,
  )
}
