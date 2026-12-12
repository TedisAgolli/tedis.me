let audioCtx: AudioContext | null = null
let sfxEnabled = true
let unlockListenersAttached = false

export function isSfxEnabled() {
  return sfxEnabled
}

export function setSfxEnabled(next: boolean) {
  sfxEnabled = next
  if (next) {
    unlockAudio()
  }
}

function configureAudioSession() {
  if (typeof navigator === 'undefined') return
  const nav = navigator as Navigator & {
    audioSession?: { type: string }
  }
  if (nav.audioSession && nav.audioSession.type !== 'playback') {
    try {
      // Allows Web Audio toys to play on iOS Safari even when the hardware ringer switch is on Silent
      nav.audioSession.type = 'playback'
    } catch {
      // Ignore if unsupported or restricted
    }
  }
}

export function getSharedAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  configureAudioSession()

  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (Ctx) {
      audioCtx = new Ctx()
    }
  }

  if (audioCtx && audioCtx.state !== 'running') {
    void audioCtx.resume().catch(() => {})
  }

  return audioCtx
}

/**
 * Unlocks Web Audio on iOS Safari & mobile browsers inside a direct touch/click gesture.
 */
export function unlockAudio() {
  if (typeof window === 'undefined') return
  const ctx = getSharedAudioContext()
  if (!ctx) return

  if (ctx.state !== 'running') {
    void ctx.resume().catch(() => {})
  }

  try {
    // 1-sample silent buffer trick reliably unlocks iOS WebKit audio threads on touchstart/touchend
    const buffer = ctx.createBuffer(1, 1, 22050)
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    // Ignore
  }
}

export function installMobileAudioUnlock() {
  if (typeof window === 'undefined' || unlockListenersAttached) return
  unlockListenersAttached = true

  const onGesture = () => {
    unlockAudio()
  }

  window.addEventListener('touchstart', onGesture, { capture: true, passive: true })
  window.addEventListener('touchend', onGesture, { capture: true, passive: true })
  window.addEventListener('pointerdown', onGesture, { capture: true, passive: true })
  window.addEventListener('click', onGesture, { capture: true, passive: true })
}

installMobileAudioUnlock()

export function playClick(kind: 'press' | 'tick' | 'toggle' = 'press') {
  if (!sfxEnabled) return
  const ctx = getSharedAudioContext()
  if (!ctx) return

  const schedule = () => {
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()

    if (kind === 'press') {
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(520, now)
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.028)
      gain.gain.setValueAtTime(0.08, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03)
    } else if (kind === 'toggle') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(680, now)
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.035)
      gain.gain.setValueAtTime(0.07, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038)
    } else {
      osc.type = 'square'
      osc.frequency.setValueAtTime(900, now)
      osc.frequency.exponentialRampToValueAtTime(300, now + 0.015)
      gain.gain.setValueAtTime(0.035, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.018)
    }

    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + 0.045)
  }

  if (ctx.state === 'running') {
    schedule()
  } else {
    void ctx.resume().then(schedule).catch(() => {})
  }
}
