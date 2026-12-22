// Web Audio API Ringtone Generator - 100% native, zero external audio asset dependencies

let audioCtx = null
let activeToneInterval = null
let activeNodes = []

function getAudioContext() {
  if (typeof window === 'undefined') return null
  const AudioContextClass = window.AudioContext || window.webkitAudioContext
  if (!AudioContextClass) return null
  if (!audioCtx || audioCtx.state === 'closed') {
    audioCtx = new AudioContextClass()
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {})
  }
  return audioCtx
}

export function stopCallSounds() {
  if (activeToneInterval) {
    clearInterval(activeToneInterval)
    activeToneInterval = null
  }
  activeNodes.forEach(node => {
    try {
      node.stop()
      node.disconnect()
    } catch { /* Audio may already be stopped. */ }
  })
  activeNodes = []
}

function playDualBeep(freq1, freq2, durationMs, gainLevel = 0.08) {
  const ctx = getAudioContext()
  if (!ctx) return
  try {
    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    osc1.type = 'sine'
    osc2.type = 'sine'
    osc1.frequency.value = freq1
    osc2.frequency.value = freq2

    gain.gain.setValueAtTime(gainLevel, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.start()
    osc2.start()

    activeNodes.push(osc1, osc2)

    setTimeout(() => {
      try {
        osc1.stop()
        osc2.stop()
        osc1.disconnect()
        osc2.disconnect()
        gain.disconnect()
      } catch { /* Audio may already be stopped. */ }
    }, durationMs + 50)
  } catch { /* Audio may already be stopped. */ }
}

export function playOutgoingDialTone() {
  stopCallSounds()
  playDualBeep(440, 480, 1200, 0.06)
  activeToneInterval = setInterval(() => {
    playDualBeep(440, 480, 1200, 0.06)
  }, 3200)
}

export function playIncomingRingTone() {
  stopCallSounds()
  const ringPattern = () => {
    playDualBeep(440, 480, 450, 0.1)
    setTimeout(() => {
      playDualBeep(440, 480, 450, 0.1)
    }, 600)
  }
  ringPattern()
  activeToneInterval = setInterval(ringPattern, 3000)
}

