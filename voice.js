// Voices, paws and padded blows for the furry cast. Everything is synthesized from the
// oscillators and noise that sound.js already uses, so there are no samples to load.
const { max, min, random, tanh } = Math

// Each animal has an effort for heavy strikes, a yelp when it is hurt, a war cry for its
// finisher and another for a win.
//   pitch   the voice box: [[seconds, hertz], ...]
//   mouth   resonances: [[hertz, Q, level], ...], which open up from `shut` and close again
//   rasp    0 to 1, how hard the throat rattles, at `rattle` hertz
//   breath  0 to 1, how much of the voice is air
const kin = [
  {
    // Wolf: a bark with a growl under it, and a long howl.
    pad: 1,
    claw: 0.5,
    dark: 3600,
    effort: { pitch: [[0, 116], [0.07, 186], [0.24, 94]], mouth: [[460, 4, 1], [1180, 6, 0.6], [2500, 7, 0.25]], rasp: 0.75, rattle: 34, breath: 0.3, level: 0.85 },
    hurt: { pitch: [[0, 410], [0.05, 850], [0.21, 350]], mouth: [[850, 4, 1], [1800, 6, 0.55], [3200, 7, 0.2]], rasp: 0.12, rattle: 47, breath: 0.14, level: 0.29 },
    cry: { at: 0.64, pitch: [[0, 236], [0.36, 452], [0.64, 505], [1.24, 492], [1.56, 415], [1.86, 318]], mouth: [[480, 5, 1], [940, 6, 0.5], [2300, 7, 0.07]], breath: 0.08, waver: 0.016, attack: 0.15, fade: 0.45, level: 0.42 },
    charge: { at: 0.75, pitch: [[0, 262], [0.14, 470], [0.27, 515], [0.42, 380]], mouth: [[500, 5, 1], [980, 6, 0.5]], breath: 0.08, waver: 0.012, attack: 0.05, fade: 0.14, level: 0.5 },
  },
  {
    // Tiger: all throat.
    pad: 1.15,
    claw: 0.2,
    dark: 1700,
    effort: { pitch: [[0, 72], [0.1, 112], [0.3, 60]], mouth: [[330, 2.6, 1], [820, 4, 0.7], [1900, 6, 0.3]], rasp: 0.95, rattle: 27, breath: 0.4, level: 1.3 },
    hurt: { pitch: [[0, 205], [0.08, 335], [0.3, 150]], mouth: [[560, 4, 1], [1250, 5, 0.6], [2700, 6, 0.2]], rasp: 0.5, rattle: 38, breath: 0.25, level: 0.49 },
    cry: { at: 0.86, pitch: [[0, 78], [0.26, 154], [0.85, 132], [1.25, 88], [1.62, 54]], mouth: [[430, 2, 1], [940, 3, 0.75], [2100, 5, 0.3]], shut: 0.55, rasp: 1, rattle: 25, breath: 0.42, attack: 0.09, fade: 0.6, level: 2.1 },
    charge: { at: 0.83, pitch: [[0, 84], [0.13, 158], [0.33, 122], [0.47, 76]], mouth: [[450, 2, 1], [960, 3, 0.75], [2100, 5, 0.3]], shut: 0.55, rasp: 1, rattle: 27, breath: 0.42, attack: 0.05, fade: 0.14, level: 2 },
  },
  {
    // Fennec fox: tiny, sharp and never quiet for long.
    pad: 0.62,
    claw: 0.32,
    dark: 7000,
    effort: { pitch: [[0, 690], [0.035, 1240], [0.12, 760]], mouth: [[1350, 3, 1], [2700, 5, 0.5], [4100, 6, 0.2]], rasp: 0.2, rattle: 61, breath: 0.18, level: 0.36 },
    hurt: { pitch: [[0, 1180], [0.05, 1960], [0.11, 1540], [0.2, 880]], mouth: [[1700, 3, 1], [3300, 5, 0.4]], rasp: 0.1, rattle: 58, breath: 0.12, level: 0.2 },
    // A yip for every bounce and a squeal for the backflip.
    cry: { at: 0.5, repeat: [0, 0.52, 1.92], pitch: [[0, 780], [0.05, 1420], [0.17, 900]], mouth: [[1450, 3, 1], [2900, 5, 0.45]], rasp: 0.15, rattle: 57, breath: 0.14, level: 0.4, last: { at: 1.54, pitch: [[0, 900], [0.2, 1750], [0.42, 1180]], mouth: [[1600, 3, 1], [3100, 5, 0.4]], breath: 0.1, waver: 0.03, attack: 0.03, fade: 0.14, level: 0.34 } },
    charge: { at: 0.72, repeat: [0, 0.09, 0.18, 0.27], pitch: [[0, 620], [0.03, 980], [0.075, 700]], mouth: [[1300, 3, 1], [2600, 5, 0.5]], rasp: 0.6, rattle: 72, breath: 0.2, level: 0.55 },
  },
  {
    // Bear: a huff from the bottom of a barrel.
    pad: 1.4,
    claw: 0.4,
    dark: 1150,
    effort: { pitch: [[0, 56], [0.12, 88], [0.36, 46]], mouth: [[250, 2.4, 1], [620, 3, 0.75], [1500, 5, 0.25]], rasp: 0.9, rattle: 21, breath: 0.5, level: 1.7 },
    hurt: { pitch: [[0, 118], [0.1, 168], [0.38, 84]], mouth: [[380, 3, 1], [840, 5, 0.65], [1900, 6, 0.2]], rasp: 0.55, rattle: 29, breath: 0.28, level: 0.78 },
    cry: { at: 0.56, pitch: [[0, 62], [0.3, 124], [0.85, 108], [1.2, 74], [1.5, 46]], mouth: [[320, 2, 1], [720, 3, 0.8], [1600, 5, 0.28]], shut: 0.55, rasp: 0.95, rattle: 19, breath: 0.42, attack: 0.12, fade: 0.55, level: 2.5 },
    charge: { at: 0.72, pitch: [[0, 66], [0.18, 128], [0.42, 102], [0.58, 62]], mouth: [[330, 2, 1], [740, 3, 0.8], [1600, 5, 0.28]], shut: 0.55, rasp: 0.95, rattle: 21, breath: 0.42, attack: 0.07, fade: 0.18, level: 2.3 },
  },
]

let grit
// Sing one line through a mouth. Returns a way to cut it short.
function throat({ ac, buffer }, out, start, v, dark, loud = 1, tune = 1) {
  const { pitch, mouth, shut = 0.72, rasp = 0, rattle = 30, breath = 0.1, waver = 0, attack = 0.012, fade = 0.08 } = v
  const length = pitch[pitch.length - 1][0],
    end = start + length + 0.02,
    low = pitch[0][1] * tune
  const node = (kind, values = {}) => {
    const n = ac['create' + kind]()
    for (const k in values) if (n[k]?.setValueAtTime) n[k].value = values[k]
      else n[k] = values[k]
    return n
  }
  const gain = (x) => node('Gain', { gain: x })
  const line = (param, points) => {
    param.setValueAtTime(points[0][1], start)
    for (const [t, x] of points.slice(1)) param.linearRampToValueAtTime(x, start + t)
  }
  const run = (source) => {
    source.start(start, ...(source.buffer ? [random() * 1.5] : []))
    source.stop(end)
    return source
  }
  const body = gain(1 - rasp * 0.44)
  const folds = node('Oscillator', { type: 'sawtooth' })
  line(
    folds.frequency,
    pitch.map(([t, hz]) => [t, hz * tune]),
  )
  folds.connect(gain(1 - breath)).connect(body)
  // Air only gets through while the folds are open, so breath sounds hoarse, not like hiss.
  const air = run(node('BufferSource', { buffer, loop: true })),
    valve = gain(0.55)
  folds.connect(gain(0.45)).connect(valve.gain)
  air.connect(valve).connect(gain(breath * 1.5)).connect(body)
  if (rasp) {
    // Two uneven rattles and a wandering pitch keep a growl from sounding like a motor.
    for (const [ratio, depth] of [
      [1, 0.3],
      [1.61, 0.18],
    ]) {
      const flutter = run(node('Oscillator', { type: 'triangle', frequency: rattle * ratio * (0.94 + 0.12 * random()) }))
      flutter.connect(gain(rasp * depth)).connect(body.gain)
      flutter.connect(gain(rasp * low * 0.07)).connect(folds.frequency)
    }
    air
      .connect(node('BiquadFilter', { type: 'lowpass', frequency: 48 }))
      .connect(gain(rasp * low * 2.2))
      .connect(folds.frequency)
  }
  if (waver) {
    const depth = gain(0),
      top = pitch[1][1] * waver
    line(depth.gain, [
      [0, 0],
      [length * 0.4, top],
      [length, top * 1.6],
    ])
    run(node('Oscillator', { frequency: 5.2 + random() })).connect(depth).connect(folds.frequency)
  }
  const level = gain(0),
    peak = v.level * loud
  line(level.gain, [
    [0, 0],
    [attack, peak],
    [max(attack + 0.01, length - fade), peak * 0.82],
    [length, 0],
  ])
  for (const [hz, q, share] of mouth) {
    const formant = node('BiquadFilter', { type: 'bandpass', Q: q })
    line(formant.frequency, [
      [0, hz * shut],
      [length * 0.32, hz],
      [length * 0.62, hz],
      [length, hz * shut],
    ])
    body.connect(formant).connect(gain(share)).connect(level)
  }
  grit ??= Float32Array.from({ length: 257 }, (_, i) => 0.7 * tanh((i / 128 - 1) * 2.4))
  const last = gain(1)
  level
    .connect(node('WaveShaper', { curve: grit }))
    .connect(node('BiquadFilter', { type: 'lowpass', frequency: dark, Q: 0.5 }))
    .connect(last)
    .connect(out)
  run(folds)
  return (when) => last.gain.setTargetAtTime(0, when, 0.012)
}

// When each side may speak again, may cry out again, and how to silence it.
const busy = [0, 0],
  sore = [0, 0],
  hush = [null, null]
// Plays an animal's version of a cue. Returns false when the armor itself makes the sound.
export function roar(kit, name, who, pack, type) {
  const { now, synth, near, middle } = kit
  const animal = kin[pack[who]] || kin[0]
  const power = type === 'powerKick',
    kick = power || type === 'lowKick'
  const weight = kick ? (power ? 1.5 : 1.15) : type === 'upper' ? 1.32 : type === 'cross' ? 1.1 : 0.84
  // One voice per animal at a time, and pain cuts any other line short.
  function speak(line, wait = 0, loud = 1, force = false, player = who) {
    const beast = kin[pack[player]]
    if (!beast) return
    const v = beast[line],
      start = now + wait,
      length = v.pitch[v.pitch.length - 1][0],
      pain = line === 'hurt'
    if (!force && start < (pain ? sore : busy)[player]) return
    if (start < busy[player]) hush[player]?.(start)
    const out = v.at ? middle : near(player),
      tune = 0.94 + 0.13 * random()
    for (const later of v.repeat || [0])
      hush[player] = throat(kit, out, start + (v.at || 0) + later, v, beast.dark, loud, tune * (1 + later * 0.05))
    if (v.last) throat(kit, out, start + v.last.at, v.last, beast.dark, loud, tune)
    busy[player] = start + (v.at || 0) + length * 1.1
    if (pain) sore[player] = start + length * 0.75
  }
  const thud = (wait = 0, force = 1, mass = animal.pad) => {
    synth(118 / mass ** 0.5, 41, 0.3, 0.62 * force, 'sine', wait, 0.004)
    synth(330 / mass ** 0.5, 88, 0.17, 0.6 * force, 'noise', wait, 0.005)
  }
  if (name === 'foot') {
    // A soft pad, then the claws.
    const { force, drag } = type,
      { pad, claw } = animal
    synth(98 / pad ** 0.6, 42, 0.17 + 0.06 * pad, 0.34 * force * pad, 'sine', 0, 0.006)
    synth(420 / pad ** 0.6, 130, 0.12, 0.42 * force * min(1, pad), 'noise', 0, 0.007)
    synth(3300, 2100, 0.03, 0.13 * force * claw, 'noise', 0.02 + 0.012 * random(), 0.001)
    if (drag > 0.46) synth(1350, 480, 0.24, 0.3 * drag * force, 'noise', 0.04, 0.05)
  } else if (name === 'load') {
    synth(900, 1700, 0.1, 0.13, 'noise', 0, 0.03)
    if (kick || type === 'cross' || type === 'upper') speak('effort', 0.03, kick ? 1 : 0.8)
  } else if (name === 'swish') {
    synth(820 / weight, 165, 0.22 + (kick ? 0.08 : 0), kick ? 0.98 : 0.8, 'noise', 0, kick ? 0.075 : 0.046)
    synth(2500, 620, 0.16, 0.22, 'noise', 0.015, 0.05)
  } else if (name === 'guard') {
    // Leather on leather.
    synth(1500, 520, 0.07, 0.46, 'noise', 0.02, 0.003)
    synth(196, 104, 0.1, 0.27, 'sine', 0.02)
    synth(2300, 900, 0.05, 0.2, 'noise', 0.058, 0.002)
  } else if (name === 'block') {
    synth(210 / weight, 78, 0.22, 0.5)
    synth(1900, 560, 0.09, 0.85, 'noise', 0, 0.001)
    synth(620, 190, 0.16, 0.5, 'noise', 0.006, 0.002)
    if (kick) thud(0.012, power ? 0.85 : 0.6)
    // The same rising fifth that rewards a robot's block, struck on wood instead of steel.
    for (const [hz, wait] of [
      [784, 0.012],
      [1176, 0.09],
    ]) {
      synth(hz, hz * 0.985, 0.17, 0.3, 'sine', wait, 0.002)
      synth(hz * 2.76, hz * 2.6, 0.055, 0.11, 'sine', wait, 0.001)
    }
  } else if (name === 'hit') {
    // A glove or a paw on muscle and fur.
    synth(132 / weight, 38, 0.36 + (power ? 0.2 : 0), kick ? 0.98 : 0.86)
    synth(1750 / weight ** 0.5, 430, 0.085, 1.05, 'noise', 0, 0.001)
    synth(520 / weight, 120, 0.24, 0.92, 'noise', 0.006, 0.003)
    if (kick) synth(260, 74, 0.3, 0.55, 'noise', 0.02, 0.006)
    if (power) synth(74, 34, 0.5, 0.42, 'sine', 0.05, 0.016, middle)
    if (type !== 'jab' || random() < 0.45) speak('hurt', 0.035, type === 'jab' ? 0.65 : min(1.15, 0.8 * weight))
  } else if (name === 'guardBreak') {
    synth(1400, 210, 0.4, 0.42, 'noise', 0.1, 0.01)
    synth(360, 96, 0.42, 0.2, 'sine', 0.12, 0.012)
    speak('hurt', 0.13, 0.9, true)
  } else if (name === 'shatter') {
    speak('hurt', 0.12, 1.25, true)
    return false
  } else if (name === 'ready') {
    // The same three rising notes on a drum, over a growl.
    for (const [i, hz] of [392, 587, 784].entries()) {
      const wait = 0.081 + i * 0.113
      synth(hz, hz * 0.98, i === 2 ? 0.5 : 0.22, 0.26, 'sine', wait, 0.003)
      synth(hz / 4, 46, 0.3, 0.42, 'sine', wait, 0.003)
      synth(900, 300, 0.07, 0.35, 'noise', wait, 0.001)
    }
    speak('effort', 0.36, 1.1, true)
  } else if (name === 'charge') {
    // A heartbeat that speeds up under the animal's own war cry.
    for (const [i, wait] of [0, 0.275, 0.51, 0.708, 0.87, 1, 1.1, 1.176].entries()) {
      synth(84 + i * 5, 40, 0.2, 0.44 + i * 0.03, 'sine', wait, 0.006)
      synth(240 + i * 22, 90, 0.1, 0.26, 'noise', wait, 0.006)
    }
    synth(170, 900, 1.36, 0.2, 'noise', 0, 1.25)
    speak('charge', 0, 1, true)
  } else if (name === 'overload') {
    // The big one: the blow, the air going out of the loser, and the fall.
    synth(96, 30, 1.25, 1.0, 'sine', 0, 0.006, middle)
    synth(2300, 380, 0.16, 1.2, 'noise', 0, 0.001)
    synth(560, 74, 0.8, 1.15, 'noise', 0.012, 0.012)
    synth(190, 44, 0.6, 0.45, 'triangle', 0.02, 0.01)
    speak('hurt', 0.1, 1.35, true, 1 - who)
    const mass = kin[pack[1 - who]]?.pad || 1
    thud(1.1, 0.95, mass)
    thud(1.31, 0.42, mass)
  } else if (name === 'victory' || (name === 'bell' && kin[pack[who]])) {
    speak('cry', 0, 1, true)
    // Fists on a barrel chest.
    if (animal === kin[3]) for (let i = 0; i < 4; i++) thud(2.24 + i * 0.242, 0.5, 1)
    if (name === 'bell') return false
    for (const [i, wait] of [0, 0.14, 0.28].entries()) thud(wait, 0.6 + 0.2 * i, 1.2 - i * 0.15)
    for (const hz of [196, 294, 392]) synth(hz, hz, 1.2, 0.1, 'triangle', 0.28, 0.02)
  } else return false
  return true
}
