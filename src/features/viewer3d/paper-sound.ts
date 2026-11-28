import { useSyncExternalStore } from 'react'

/**
 * Paper sounds for page turns: short recordings (ElevenLabs sound effects, shipped with
 * the app in `public/sounds/`, so nothing is requested from anyone else). They load on
 * the first turn; until then a rustle is synthesised from filtered noise.
 */
export type TurnKind = 'page' | 'pages' | 'cover'

const SOUND_FILES: Record<TurnKind, readonly string[]> = {
  page: ['turn-1', 'turn-2', 'turn-3', 'turn-4'],
  pages: ['riffle'],
  cover: ['cover'],
}

/** Loudness of the recordings relative to full scale. */
const VOLUME = 0.55

let context: AudioContext | null = null
const buffers = new Map<string, Promise<AudioBuffer | null>>()
let lastPageSound = ''

function audioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return null
  context ??= new AudioContext()
  return context
}

function loadSound(audio: AudioContext, name: string): Promise<AudioBuffer | null> {
  let buffer = buffers.get(name)
  if (!buffer) {
    buffer = fetch(`/sounds/${name}.mp3`)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject()))
      .then((data) => audio.decodeAudioData(data))
      .catch(() => null)
    buffers.set(name, buffer)
  }
  return buffer
}

/** Loads every sound, so the first turns don't have to wait. */
function preload(audio: AudioContext) {
  for (const names of Object.values(SOUND_FILES)) {
    for (const name of names) void loadSound(audio, name)
  }
}

/** A page sound other than the one played last, so repeated turns don't sound alike. */
function pickSound(kind: TurnKind): string {
  const names = SOUND_FILES[kind]
  const choices = names.length > 1 ? names.filter((name) => name !== lastPageSound) : names
  const name = choices[Math.floor(Math.random() * choices.length)] ?? names[0] ?? ''
  if (kind === 'page') lastPageSound = name
  return name
}

/**
 * Plays a page turn. `strength` 0–1 scales loudness (a fast flick is louder); `delay`
 * in seconds waits for the paper to start moving.
 */
export function playPageTurn(kind: TurnKind = 'page', strength = 1, delay = 0): void {
  const audio = audioContext()
  if (!audio) return
  if (audio.state === 'suspended') void audio.resume()
  preload(audio)

  const name = pickSound(kind)
  const when = audio.currentTime + delay
  const loudness = Math.min(1, Math.max(0.3, strength))
  void loadSound(audio, name).then((buffer) => {
    // Too late to match the paper: skip rather than play out of step.
    if (audio.currentTime > when + 0.25) return
    if (!buffer) {
      synthesisedRustle(audio, loudness, Math.max(when, audio.currentTime))
      return
    }
    const source = audio.createBufferSource()
    source.buffer = buffer
    // A slightly different pitch each time, as no two pages sound the same.
    source.playbackRate.value = 0.94 + Math.random() * 0.12
    const gain = audio.createGain()
    gain.gain.value = VOLUME * loudness
    source.connect(gain).connect(audio.destination)
    source.start(Math.max(when, audio.currentTime))
  })
}

/** A soft rustle made from filtered noise, for when a recording can't be loaded. */
function synthesisedRustle(audio: AudioContext, strength: number, now: number) {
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
  const peak = 0.16 * strength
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
