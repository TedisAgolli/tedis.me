import { getSharedAudioContext, isSfxEnabled } from './sound'

let noiseBuffer: AudioBuffer | null = null
let masterBus: GainNode | null = null
let masterBusCtx: AudioContext | null = null
let lastClinkTime = 0
let lastRubTime = 0
let lastChordTime = 0

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !isSfxEnabled()) return null
  return getSharedAudioContext()
}

function getOutput(audio: AudioContext): AudioNode {
  if (!masterBus || masterBusCtx !== audio) {
    masterBus = audio.createGain()
    // Gentle boost so delicate acrylic taps & clinks read clearly on mobile phone speakers too
    masterBus.gain.value = 1.85
    masterBus.connect(audio.destination)
    masterBusCtx = audio
  }
  return masterBus
}

function runWhenReady(audio: AudioContext, fn: (out: AudioNode) => void) {
  const out = getOutput(audio)
  if (audio.state === 'running') {
    fn(out)
  } else {
    void audio
      .resume()
      .then(() => {
        if (audio.state === 'running') fn(out)
      })
      .catch(() => {})
  }
}

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === audio.sampleRate) {
    return noiseBuffer
  }
  const length = Math.floor(audio.sampleRate * 0.14)
  const buf = audio.createBuffer(1, length, audio.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.25))
  }
  noiseBuffer = buf
  return buf
}

/**
 * Subtle high-register acrylic lift sound when pinching a piece off the glass.
 */
export function playAcrylicLift(mass = 1) {
  const audio = getAudioContext()
  if (!audio) return

  runWhenReady(audio, (out) => {
    const now = audio.currentTime
    const baseFreq = Math.max(540, Math.min(1350, 980 / Math.sqrt(Math.max(0.35, mass))))

    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(baseFreq * 0.88, now)
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.26, now + 0.028)

    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(0.024, now + 0.005)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036)

    osc.connect(gain)
    gain.connect(out)
    osc.start(now)
    osc.stop(now + 0.04)
  })
}

/**
 * Crisp, warm acrylic-on-glass settle tap when placing or releasing a piece.
 */
export function playAcrylicSettle(mass = 1, speed = 0) {
  const audio = getAudioContext()
  if (!audio) return

  const now = audio.currentTime
  const weightFactor = Math.sqrt(Math.max(0.3, Math.min(3.5, mass)))
  const rootFreq = Math.max(340, Math.min(1150, 740 / weightFactor))
  const intensity = Math.min(1, 0.45 + speed * 0.0007)

  const osc1 = audio.createOscillator()
  const osc2 = audio.createOscillator()
  const gain = audio.createGain()

  osc1.type = 'triangle'
  osc1.frequency.setValueAtTime(rootFreq, now)
  osc1.frequency.exponentialRampToValueAtTime(rootFreq * 0.72, now + 0.045)

  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(rootFreq * 2.42, now)
  osc2.frequency.exponentialRampToValueAtTime(rootFreq * 1.95, now + 0.024)

  const peak = 0.032 * intensity
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peak, now + 0.003)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)

  osc1.connect(gain)
  osc2.connect(gain)
  gain.connect(getOutput(audio))

  osc1.start(now)
  osc2.start(now)
  osc1.stop(now + 0.06)
  osc2.stop(now + 0.03)

  const noise = audio.createBufferSource()
  noise.buffer = getNoiseBuffer(audio)
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(2400 + (1 / weightFactor) * 900, now)
  filter.Q.setValueAtTime(3.2, now)

  const noiseGain = audio.createGain()
  noiseGain.gain.setValueAtTime(0.02 * intensity, now)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022)

  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(getOutput(audio))
  noise.start(now)
  noise.stop(now + 0.025)
}

/**
 * Velocity-scaled translucent acrylic-on-acrylic clink when pieces collide or get pushed.
 */
export function playAcrylicClink(
  impactSpeed: number,
  mass = 1,
  material: 'acrylic' | 'metal' | 'marble' = 'acrylic',
) {
  const audio = getAudioContext()
  if (!audio) return

  const nowMs = performance.now()
  if (nowMs - lastClinkTime < 34) return
  if (impactSpeed < 42) return
  lastClinkTime = nowMs

  if (material === 'metal') {
    playMetalClink(impactSpeed)
    return
  }
  if (material === 'marble') {
    playMarbleClack(impactSpeed)
    return
  }

  const now = audio.currentTime
  const norm = Math.min(1, (impactSpeed - 42) / 580)
  const jitter = 0.94 + Math.random() * 0.12
  const baseFreq =
    Math.max(680, Math.min(2200, 1480 / Math.sqrt(Math.max(0.35, mass)))) * jitter

  const osc1 = audio.createOscillator()
  const osc2 = audio.createOscillator()
  const gain = audio.createGain()

  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(baseFreq, now)
  osc1.frequency.exponentialRampToValueAtTime(baseFreq * 0.92, now + 0.04)

  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(baseFreq * 2.76, now)
  osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.58, now + 0.025)

  const peak = 0.008 + norm * 0.036
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peak, now + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.048)

  osc1.connect(gain)
  osc2.connect(gain)
  gain.connect(getOutput(audio))

  osc1.start(now)
  osc2.start(now)
  osc1.stop(now + 0.052)
  osc2.stop(now + 0.03)
}

/**
 * Bright, delicate metallic tink for keys & paperclips on glass.
 */
export function playMetalClink(impactSpeed: number) {
  const audio = getAudioContext()
  if (!audio) return

  const now = audio.currentTime
  const norm = Math.min(1, Math.max(0.15, impactSpeed / 520))
  const jitter = 0.96 + Math.random() * 0.09
  const freqs = [2950 * jitter, 4380 * jitter, 6120 * jitter]

  const master = audio.createGain()
  master.gain.setValueAtTime(0.0001, now)
  master.gain.linearRampToValueAtTime(0.012 + norm * 0.026, now + 0.0015)
  master.gain.exponentialRampToValueAtTime(0.0001, now + 0.14)
  master.connect(getOutput(audio))

  for (let i = 0; i < freqs.length; i++) {
    const osc = audio.createOscillator()
    const g = audio.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freqs[i], now)
    g.gain.setValueAtTime(1 / (i + 1), now)
    osc.connect(g)
    g.connect(master)
    osc.start(now)
    osc.stop(now + 0.15)
  }
}

/**
 * Crystalline high-register glass-marble clack.
 */
export function playMarbleClack(impactSpeed: number) {
  const audio = getAudioContext()
  if (!audio) return

  const now = audio.currentTime
  const norm = Math.min(1, Math.max(0.15, impactSpeed / 560))
  const f = (3200 + Math.random() * 900)

  const osc1 = audio.createOscillator()
  const osc2 = audio.createOscillator()
  const gain = audio.createGain()

  osc1.type = 'sine'
  osc1.frequency.setValueAtTime(f, now)
  osc1.frequency.exponentialRampToValueAtTime(f * 0.88, now + 0.022)

  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(f * 1.62, now)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.01 + norm * 0.032, now + 0.0012)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028)

  osc1.connect(gain)
  osc2.connect(gain)
  gain.connect(getOutput(audio))
  osc1.start(now)
  osc2.start(now)
  osc1.stop(now + 0.032)
  osc2.stop(now + 0.022)
}

/**
 * Crisp acrylic-on-glass landing clack when a stood-up piece drops & bounces.
 */
export function playAcrylicDrop(
  impactSpeed: number,
  mass = 1,
  bounceIndex = 0,
) {
  const audio = getAudioContext()
  if (!audio) return
  if (impactSpeed < 55) return

  const now = audio.currentTime
  const norm = Math.min(1, (impactSpeed - 55) / 900)
  const weightFactor = Math.sqrt(Math.max(0.35, Math.min(3.5, mass)))
  const pitchLift = 1 + bounceIndex * 0.12
  const rootFreq =
    Math.max(360, Math.min(1350, (780 / weightFactor) * pitchLift)) *
    (0.96 + Math.random() * 0.08)

  const osc1 = audio.createOscillator()
  const osc2 = audio.createOscillator()
  const gain = audio.createGain()

  osc1.type = 'triangle'
  osc1.frequency.setValueAtTime(rootFreq * 1.15, now)
  osc1.frequency.exponentialRampToValueAtTime(rootFreq * 0.68, now + 0.055)

  osc2.type = 'sine'
  osc2.frequency.setValueAtTime(rootFreq * 2.86, now)
  osc2.frequency.exponentialRampToValueAtTime(rootFreq * 2.35, now + 0.032)

  const peak = (0.016 + norm * 0.055) * Math.pow(0.72, bounceIndex)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peak, now + 0.002)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068)

  osc1.connect(gain)
  osc2.connect(gain)
  gain.connect(getOutput(audio))
  osc1.start(now)
  osc2.start(now)
  osc1.stop(now + 0.072)
  osc2.stop(now + 0.038)

  const noise = audio.createBufferSource()
  noise.buffer = getNoiseBuffer(audio)
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(2800 + (1 / weightFactor) * 1100, now)
  filter.Q.setValueAtTime(2.6, now)

  const noiseGain = audio.createGain()
  noiseGain.gain.setValueAtTime((0.014 + norm * 0.042) * Math.pow(0.7, bounceIndex), now)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026)

  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(getOutput(audio))
  noise.start(now)
  noise.stop(now + 0.03)
}

/**
 * Delicate accelerating rim-on-glass micro-tap during an acrylic disc wobble or edge rock.
 */
export function playAcrylicWobbleTap(
  intensity: number,
  mass = 1,
  pitchBoost = 1,
) {
  const audio = getAudioContext()
  if (!audio) return
  if (intensity < 0.03) return

  const now = audio.currentTime
  const weightFactor = Math.sqrt(Math.max(0.35, Math.min(3.5, mass)))
  const baseFreq =
    Math.max(480, Math.min(2400, (980 / weightFactor) * pitchBoost)) *
    (0.97 + Math.random() * 0.06)

  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(baseFreq * 1.08, now)
  osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.85, now + 0.022)

  const peak = Math.min(0.038, 0.004 + intensity * 0.032)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(peak, now + 0.0018)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.026)

  osc.connect(gain)
  gain.connect(getOutput(audio))
  osc.start(now)
  osc.stop(now + 0.03)

  const noise = audio.createBufferSource()
  noise.buffer = getNoiseBuffer(audio)
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(3100 + pitchBoost * 800, now)
  filter.Q.setValueAtTime(4.0, now)

  const noiseGain = audio.createGain()
  noiseGain.gain.setValueAtTime(Math.min(0.025, 0.003 + intensity * 0.022), now)
  noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.015)

  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(getOutput(audio))
  noise.start(now)
  noise.stop(now + 0.018)
}

/**
 * Soft velvet felt-eraser rub sound when wiping ink off the glass.
 */
export function playFeltRub(speed = 120) {
  const audio = getAudioContext()
  if (!audio) return

  const nowMs = performance.now()
  if (nowMs - lastRubTime < 95) return
  lastRubTime = nowMs

  const now = audio.currentTime
  const norm = Math.min(1, Math.max(0.2, speed / 500))
  const noise = audio.createBufferSource()
  noise.buffer = getNoiseBuffer(audio)

  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(950 + norm * 450, now)
  filter.Q.setValueAtTime(1.4, now)

  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.012 * norm, now + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095)

  noise.connect(filter)
  filter.connect(gain)
  gain.connect(getOutput(audio))
  noise.start(now)
  noise.stop(now + 0.1)
}

/**
 * Meditative glass-marimba harmonic chime triggered when translucent colors newly overlap
 * (only when the user enables Color-Chord Ambience).
 */
const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99]

export function playColorOverlapChord(seedHash: number) {
  const audio = getAudioContext()
  if (!audio) return

  const nowMs = performance.now()
  if (nowMs - lastChordTime < 210) return
  lastChordTime = nowMs

  const now = audio.currentTime
  const idxA = Math.abs(seedHash) % (PENTATONIC_HZ.length - 2)
  const idxB = (idxA + 2) % PENTATONIC_HZ.length
  const notes = [PENTATONIC_HZ[idxA], PENTATONIC_HZ[idxB]]

  for (let i = 0; i < notes.length; i++) {
    const osc = audio.createOscillator()
    const overtone = audio.createOscillator()
    const gain = audio.createGain()

    osc.type = 'sine'
    osc.frequency.setValueAtTime(notes[i], now + i * 0.035)
    overtone.type = 'triangle'
    overtone.frequency.setValueAtTime(notes[i] * 2, now + i * 0.035)

    const otGain = audio.createGain()
    otGain.gain.setValueAtTime(0.14, now + i * 0.035)

    gain.gain.setValueAtTime(0.0001, now + i * 0.035)
    gain.gain.linearRampToValueAtTime(0.022, now + i * 0.035 + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.035 + 1.15)

    osc.connect(gain)
    overtone.connect(otGain)
    otGain.connect(gain)
    gain.connect(getOutput(audio))

    osc.start(now + i * 0.035)
    overtone.start(now + i * 0.035)
    osc.stop(now + i * 0.035 + 1.2)
    overtone.stop(now + i * 0.035 + 1.2)
  }
}

/**
 * Gentle balance chime when a piece hits the upright edge-balancing sweet spot!
 */
export function playBalanceChime() {
  const audio = getAudioContext()
  if (!audio) return
  const now = audio.currentTime
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(1046.5, now)
  osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.09)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.018, now + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35)
  osc.connect(gain)
  gain.connect(getOutput(audio))
  osc.start(now)
  osc.stop(now + 0.38)
}

/**
 * Soft tactile shimmer when scattering or adding a new acrylic piece.
 */
export function playAcrylicPop() {
  const audio = getAudioContext()
  if (!audio) return

  const now = audio.currentTime
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(520, now)
  osc.frequency.exponentialRampToValueAtTime(1040, now + 0.045)

  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.025, now + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)

  osc.connect(gain)
  gain.connect(getOutput(audio))
  osc.start(now)
  osc.stop(now + 0.06)
}
