import { roar } from './voice.js'
let ac,
  master,
  buffer,
  channels,
  stands,
  crowd,
  muted = false,
  pack = null
// Furry fighters have voices instead of motors. Takes each side's model, or null for robots.
export function herd(models) {
  pack = models
}
export function unlock() {
  if (!window.AudioContext) return
  if (ac) {
    if (ac.state === 'suspended') ac.resume()
    return
  }
  ac = new AudioContext()
  master = ac.createGain()
  master.gain.value = muted ? 0 : 0.37
  const limit = ac.createDynamicsCompressor()
  limit.threshold.value = -14
  limit.knee.value = 10
  limit.ratio.value = 14
  limit.attack.value = 0.002
  limit.release.value = 0.12
  master.connect(limit)
  const output = ac.createGain()
  output.gain.value = 0.8
  limit.connect(output)
  output.connect(ac.destination)
  channels = [-0.45, 0.45, 0].map((pan) => {
    const channel = ac.createStereoPanner()
    channel.pan.value = pan
    channel.connect(master)
    return channel
  })
  // A short, dark first reflection off each side of the grandstand. No
  // feedback path, so the metal tails cannot accumulate during rapid combos.
  const reflections = ac.createBiquadFilter()
  reflections.type = 'lowpass'
  reflections.frequency.value = 2420
  for (const channel of channels) channel.connect(reflections)
  for (const [seconds, pan, level] of [
    [0.071, 0.73, 0.112],
    [0.119, -0.73, 0.075],
  ]) {
    const time = ac.createDelay(0.15),
      gain = ac.createGain(),
      side = ac.createStereoPanner()
    time.delayTime.value = seconds
    gain.gain.value = level
    side.pan.value = pan
    reflections.connect(time).connect(gain).connect(side).connect(master)
  }
  buffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const x = buffer.getChannelData(0)
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1
}
export function toggle() {
  muted = !muted
  unlock()
  if (muted) stopCrowd()
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.37, ac.currentTime, 0.015)
  return muted
}

// Build a stereo wash of distant voices once. Three bands of resonant noise
// swell independently, so no chants, words or imported samples are needed.
function makeStands() {
  const rate = 12000,
    length = rate * 8,
    overlap = rate / 2
  const field = ac.createBuffer(2, length, rate)
  for (let side = 0; side < 2; side++) {
    const out = field.getChannelData(side)
    for (const [freq, q, level] of [
      [295, 0.94, 0.016],
      [545, 0.977, 0.016],
      [1210, 0.965, 0.019],
    ]) {
      const a = 2 * q * Math.cos((2 * Math.PI * (freq + side * 19)) / rate)
      let y = 0,
        last = 0
      const offset = Math.random() * 6.28
      for (let i = 0; i < length + overlap; i++) {
        const v = Math.random() * 2 - 1 + a * y - q * q * last
        last = y
        y = v
        const swell = 0.76 + 0.24 * Math.sin(offset + i * (0.00019 + freq * 0.00000017))
        const fade = Math.min(1, i / overlap, (length + overlap - i) / overlap)
        out[i % length] += level * y * swell * Math.sqrt(fade)
      }
    }
  }
  return field
}
function stopCrowd() {
  if (!crowd) return
  const { source, level } = crowd
  level.gain.setTargetAtTime(0, ac.currentTime, 0.018)
  source.onended = () => {
    source.disconnect()
    level.disconnect()
  }
  source.stop(ac.currentTime + 0.1)
  crowd = null
}

export function updateAmbience(fighters, dt, active) {
  if (!ac || !active || muted || document.hidden) {
    stopCrowd()
    return
  }
  const now = ac.currentTime
  if (!crowd) {
    const source = ac.createBufferSource(),
      level = ac.createGain()
    stands ??= makeStands()
    source.buffer = stands
    source.loop = true
    level.gain.value = 0
    source.connect(level).connect(master)
    source.start(now, Math.random() * stands.duration)
    crowd = { source, level, steps: [], next: 0 }
  }
  if (dt <= 0) return
  let excitement = 0
  for (const f of fighters) {
    // The planted foot switches at each zero crossing of cos(stride).
    const half = Math.floor(f.stride / Math.PI + 0.5),
      prior = crowd.steps[f.i]
    if (
      prior &&
      half > prior.half &&
      f.walk > 0.22 &&
      !f.fall &&
      !f.destroyed &&
      !f.attack &&
      now - prior.last > 0.13
    ) {
      const leg = half % 2 ? 'leftLeg' : 'rightLeg'
      sound('foot', f.i, { force: f.walk, drag: 1 - f.armor[leg] / 100, mass: f.spec.armor })
      prior.last = now
    }
    if (prior) prior.half = half
    else crowd.steps[f.i] = { half, last: -1 }
    excitement = Math.max(
      excitement,
      (f.lastHit > 0 ? Math.min(f.combo / 5, 1) * 0.44 : 0) +
        (1 - f.hp / 100) * 0.34 +
        (f.shattered > 0 ? 0.35 : 0) +
        (f.destroyed ? 0.52 : 0),
    )
  }
  // Recalculate only a few times per second, including on high refresh displays.
  if (now >= crowd.next) {
    crowd.next = now + 0.14
    const demand = 0.086 + 0.017 * Math.sin(now * 1.2) + excitement * 0.12
    crowd.level.gain.setTargetAtTime(demand, now, 0.33)
  }
}

export function sound(name, player, type) {
  if (!ac || muted) return
  const p = channels[player] || channels[2]
  const now = ac.currentTime
  function synth(freq, end, time, amp, kind = 'sine', wait = 0, attack = 0.004, out = p) {
    const start = now + wait,
      g = ac.createGain()
    g.gain.setValueAtTime(0.0001, start)
    // Let long motor swells build audibly from the start of the windup.
    if (attack > 0.4) g.gain.linearRampToValueAtTime(amp, start + attack)
    else g.gain.exponentialRampToValueAtTime(amp, start + attack)
    g.gain.exponentialRampToValueAtTime(0.0001, start + time)
    g.connect(out)
    const src = kind === 'noise' ? ac.createBufferSource() : ac.createOscillator()
    let param = src.frequency
    if (kind === 'noise') {
      src.buffer = buffer
      const filter = ac.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = 0.75
      src.connect(filter)
      filter.connect(g)
      param = filter.frequency
    } else {
      src.type = kind
      src.connect(g)
    }
    param.setValueAtTime(freq, start)
    param.exponentialRampToValueAtTime(end, start + time)
    // Offset repeated noise bursts so they don't reinforce one another on simultaneous hits.
    if (kind === 'noise') src.start(start, Math.random() * (buffer.duration - time))
    else src.start(start)
    src.stop(start + time)
  }
  function scatter(delays, scale) {
    // One brittle strike and two inharmonic ringing modes per fragment.
    for (const [i, wait] of delays.entries()) {
      const out = i % 2 ? channels[1 - player] || channels[2] : p
      const pitch = ((1480 + Math.random() * 960) * scale) / (1 + 0.21 * i)
      const amp = 1 / (1 + 0.32 * i)
      synth(pitch * 2, pitch * 0.63, 0.18, amp * 0.44, 'noise', wait, 0.001, out)
      synth(pitch, pitch * 0.96, 0.44, amp * 0.113, 'sine', wait, 0.002, out)
      synth(pitch * 2.71, pitch * 2.58, 0.23, amp * 0.054, 'sine', wait, 0.002, out)
    }
  }
  const side = (i) => channels[i] || channels[2]
  if (pack && roar({ ac, buffer, now, synth, near: side, middle: channels[2] }, name, player, pack, type)) return
  const power = type === 'powerKick',
    kick = power || type === 'lowKick'
  const weight = kick ? (power ? 1.55 : 1.19) : type === 'upper' ? 1.36 : type === 'cross' ? 1.1 : 0.86
  if (name === 'foot') {
    const { force, drag, mass } = type
    const scale = 1.04 + 0.07 * Math.random() - 0.09 * (mass - 4)
    synth(104 * scale, 45, 0.32, 0.29 * force)
    synth(340, 110, 0.21, 0.39 * force, 'noise', 0.008)
    synth(2050 * scale, 587, 0.118, 0.3 * force, 'noise', 0, 0.001)
    synth(468 * scale, 415 * scale, 0.215, 0.066 * force, 'sine', 0.006, 0.002)
    synth(199 * scale, 384 * scale, 0.15, 0.044 * force, 'triangle', 0.043, 0.028)
    if (drag > 0.46) {
      synth(2680, 550, 0.24, 0.3 * drag * force, 'noise', 0.045, 0.016)
      synth(823, 404, 0.2, 0.046 * drag * force, 'triangle', 0.068, 0.023)
    }
  } else if (kick && name === 'load') {
    // Knee actuator opening and the pawl dropping into its raised position.
    const rise = power ? 0.21 : 0.155
    synth(134, 417 * weight, rise, 0.116, 'triangle', 0, 0.062)
    synth(474, 2860, rise, 0.35, 'noise', 0, 0.048)
    synth(245, 79, 0.16, 0.18, 'sine', rise - 0.048)
    synth(2300, 735, 0.105, 0.36, 'noise', rise - 0.048, 0.002)
  } else if (kick && name === 'swish') {
    const sweep = power ? 0.152 : 0.104
    synth(760, 101, 0.32, power ? 1.04 : 0.88, 'noise', 0, sweep * 0.58)
    synth(2880, 409, 0.26, 0.41, 'noise', 0.022, sweep * 0.66)
    synth(162, 47, 0.26, 0.25, 'triangle', 0, sweep * 0.43)
    synth(473, 156, 0.148, 0.076, 'sine', 0.021, 0.022)
  } else if (name === 'load') {
    synth(285, 467, 0.135, 0.046, 'triangle')
    synth(1500, 2100, 0.093, 0.09, 'noise')
  } else if (name === 'swish') {
    synth(650 / weight, 150, 0.23, 0.81, 'noise', 0, 0.048)
    synth(174, 52, 0.223, 0.12, 'sine')
  } else if (name === 'guard') {
    // Short servo lift followed by the latch. Only a real block gets the high chime.
    synth(290, 720, 0.14, 0.1, 'triangle', 0, 0.021)
    synth(990, 2020, 0.12, 0.18, 'noise', 0, 0.017)
    synth(238, 137, 0.109, 0.21, 'sine', 0.046)
    synth(3300, 1200, 0.058, 0.34, 'noise', 0.046, 0.001)
  } else if (name === 'block') {
    synth(190 / weight, 89, 0.21, 0.39)
    synth(3480, 1050, 0.12, 0.55, 'noise', 0, 0.001)
    if (kick) {
      synth(137, 42, 0.43, power ? 0.65 : 0.48)
      synth(440, 93, 0.31, 0.62, 'noise', 0.024)
    }
    // Stable ascending fifth with inharmonic metal overtones, regardless of punch weight.
    for (const [pitch, wait] of [
      [1046, 0],
      [1568, 0.078],
    ]) {
      synth(pitch, pitch * 0.993, 0.46, 0.21, 'sine', wait, 0.002)
      synth(pitch * 2.41, pitch * 2.37, 0.2, 0.071, 'sine', wait)
      synth(pitch * 3.73, pitch * 3.69, 0.118, 0.032, 'sine', wait)
    }
  } else if (name === 'hit' && kick) {
    // A shin check is short and bright. A body kick excites the whole chassis.
    synth(power ? 95 : 147, 36, power ? 0.66 : 0.4, power ? 0.98 : 0.79)
    synth(power ? 208 : 317, 68, 0.34, 0.38, 'triangle')
    synth(power ? 1370 : 2990, 358, 0.19, 0.82, 'noise', 0, 0.001)
    synth(329, 72, power ? 0.58 : 0.31, 0.95, 'noise', 0.008)
    synth(1170, 453, 0.151, 0.44, 'noise', power ? 0.075 : 0.044, 0.002)
    for (const [i, frequency] of [287, 579, 994, 1670].entries()) {
      const pitch = frequency / weight
      synth(pitch, pitch * 0.96, (power ? 0.47 : 0.29) - i * 0.035, 0.135 - i * 0.018, 'sine', i * 0.004)
    }
    if (power) synth(88, 36, 0.55, 0.39, 'sine', 0.063, 0.016, channels[2])
  } else if (name === 'hit') {
    synth(111 / weight, 42, 0.42, 0.86)
    synth(225 / weight, 74, 0.31, 0.37, 'triangle')
    synth(2380, 340, 0.19, 0.69, 'noise', 0, 0.002)
    synth(380, 125, 0.35, 0.68, 'noise', 0.011)
    for (const f of [437, 644, 1265, 2184]) {
      const pitch = f / weight
      synth(pitch, pitch * 0.93, 0.16 + Math.random() * 0.15, 0.079, 'sine', Math.random() * 0.012)
    }
  } else if (name === 'guardBreak') {
    // Delayed descending fault tone leaves space for the initial shield contact.
    synth(470, 142, 0.465, 0.24, 'triangle', 0.117)
    synth(344, 92, 0.408, 0.16, 'triangle', 0.19)
    synth(1890, 191, 0.45, 0.35, 'noise', 0.121)
  } else if (name === 'armorBreak') {
    const scale = type === 'head' ? 1.23 : type === 'body' ? 0.78 : 1
    for (const [index, delay] of [0.043, 0.095, 0.17, 0.26].entries()) {
      const pitch = (2790 - index * 450) * scale
      synth(pitch, pitch * 0.45, 0.14, 0.39 / (1 + index * 0.4), 'noise', delay, 0.001)
      synth(pitch * 0.78, pitch * 0.72, 0.135, 0.084 / (1 + index * 0.4), 'sine', delay)
    }
  } else if (name === 'shatter') {
    // Separate the shell release from the punch and local plate damage.
    synth(405, 72, 0.52, 0.41, 'triangle', 0.056)
    synth(3800, 276, 0.58, 0.78, 'noise', 0.056, 0.002)
    synth(980, 128, 0.82, 0.56, 'noise', 0.103, 0.048)
    synth(81, 38, 0.88, 0.61, 'sine', 0.068, 0.023, channels[2])
    scatter([0.091, 0.133, 0.226, 0.369, 0.577, 0.697, 0.774], 0.84)
  } else if (name === 'tear') {
    // Pressurized lines snap and vent out of sync with the heavier chassis.
    synth(370, 63, 0.61, 0.43, 'triangle')
    synth(3870, 403, 0.28, 0.52, 'noise', 0, 0.003)
    synth(6230, 1170, 1.29, 0.31, 'noise', 0.031, 0.093)
    for (const [i, fq] of [1550, 3200, 615, 1250].entries()) {
      synth(fq, fq * 0.36, 0.29, 0.083, 'triangle', i * 0.074)
    }
  } else if (name === 'clank') {
    const force = Math.max(0.27, Number(type) || 0.5)
    const pitch = 1.48 - force * 0.72 + Math.random() * 0.34
    synth(127 * pitch, 48 * pitch, 0.35, 0.43 * force)
    synth(2010 * pitch, 245, 0.27, 0.65 * force, 'noise', 0.004, 0.001)
    for (const fq of [394, 757, 1612]) {
      synth(fq * pitch, fq * pitch * 0.974, 0.34, 0.072 * force, 'sine', 0.01)
    }
  } else if (name === 'ready') {
    // Three gated notes announce the finisher input window.
    for (const [i, pitch] of [392, 587, 784].entries()) {
      const wait = 0.081 + i * 0.113
      synth(pitch, pitch, i === 2 ? 0.66 : 0.25, 0.228, 'triangle', wait)
      synth(pitch * 2, pitch * 2, 0.24, 0.082, 'sine', wait)
      synth(2310, 820, 0.075, 0.24, 'noise', wait, 0.001)
    }
  } else if (name === 'charge') {
    // An accelerating ratchet, rising motor and intake rush stop just before contact.
    synth(62, 196, 1.36, 0.45, 'triangle', 0, 1.18)
    synth(184, 1175, 1.33, 0.162, 'sine', 0, 1.16)
    synth(240, 3630, 1.36, 0.49, 'noise', 0, 1.25)
    for (const [i, wait] of [0, 0.275, 0.51, 0.708, 0.87, 1, 1.1, 1.176].entries()) {
      synth(118 + i * 16, 56, 0.19, 0.39, 'sine', wait)
      synth(1720 + i * 330, 1290, 0.092, 0.27, 'noise', wait, 0.001)
    }
    synth(240, 42, 0.209, 0.55, 'sine', 1.17, 0.021)
  } else if (name === 'overload') {
    // Initial impact, secondary pressure wave and the failing motor winding down.
    synth(281, 55, 0.28, 0.66, 'triangle')
    synth(3500, 430, 0.31, 0.98, 'noise', 0, 0.001)
    synth(93, 31, 1.52, 0.91, 'sine', 0.019, 0.019, channels[2])
    synth(470, 58, 1.52, 1.12, 'noise', 0.05, 0.073)
    synth(146, 42, 0.87, 0.39, 'triangle', 0.113)
    synth(1940, 245, 1.6, 0.39, 'noise', 0.195, 0.171)
    synth(862, 49, 1.38, 0.146, 'triangle', 0.213, 0.314)
    scatter([0.083, 0.129, 0.187, 0.335, 0.566, 0.738, 0.934, 1.064, 1.174], 0.58)
  } else if (name === 'victory') {
    for (const [pitch, wait] of [
      [196, 0],
      [294, 0.135],
      [392, 0.27],
      [587, 0.27],
      [784, 0.27],
    ]) {
      synth(pitch, pitch, 1.77, 0.18, 'triangle', wait, 0.017)
      synth(pitch * 2.012, pitch * 2, 1.1, 0.069, 'sine', wait)
    }
    synth(98, 48, 1.28, 0.63, 'sine', 0.27)
    synth(2680, 670, 1.48, 0.22, 'noise', 0.27, 0.032)
  } else if (name === 'combo') {
    const index = Math.min(5, Math.max(0, Math.floor(Number(type) || 2) - 2))
    const pitch = [392, 494, 587, 698, 784, 988][index]
    synth(pitch, pitch, 0.225, 0.128, 'triangle', 0.064)
    synth(pitch * 2, pitch * 2, 0.167, 0.059, 'sine', 0.085)
  } else if (name === 'bell') {
    for (let f of [664, 1217, 1630, 2530, 3350]) synth(f, f * 0.998, 1.88, 0.19, 'sine')
    synth(4500, 1209, 0.11, 0.32, 'noise')
  } else if (name === 'cheer') {
    synth(575, 405, 1.92, 0.47, 'noise', 0, 0.36)
    synth(1110, 930, 1.87, 0.12, 'noise', 0, 0.18)
  } else synth(755, 286, 0.1, 0.195)
}
