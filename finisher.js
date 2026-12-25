import { angle, EDGE, MIN_GAP, roundWinner } from './combat.js'
import { clamp, mix } from './math.js'
export const WINDOW = 4,
  CONTACT = 1.4,
  LENGTH = 3.93
// Each machine has its own opening combination, final strike and knockback.
export const signatures = [
  {
    name: 'Core Driver',
    beats: [
      [0.36, 'jab'],
      [CONTACT, 'cross'],
    ],
    lift: 0.34,
    push: 1.52,
  },
  {
    name: 'Skybreaker',
    beats: [
      [0.43, 'cross'],
      [CONTACT, 'upper'],
    ],
    lift: 1.15,
    push: 0.93,
  },
  {
    name: 'Arc Flash',
    beats: [
      [0.23, 'jab'],
      [0.47, 'cross'],
      [0.71, 'jab'],
      [CONTACT, 'upper'],
    ],
    lift: 0.72,
    push: 1.29,
  },
  {
    name: 'Aftershock',
    beats: [
      [0.48, 'upper'],
      [CONTACT, 'cross'],
    ],
    lift: 0.53,
    push: 1.94,
  },
]
// The animals trade the machines' combinations for their own, kicks included.
export const instincts = [
  {
    name: 'Full Moon',
    beats: [
      [0.27, 'jab'],
      [0.56, 'cross'],
      [CONTACT, 'upper'],
    ],
    lift: 1.05,
    push: 1.12,
  },
  {
    name: 'Claw Storm',
    beats: [
      [0.22, 'jab'],
      [0.45, 'cross'],
      [0.67, 'jab'],
      [CONTACT, 'cross'],
    ],
    lift: 0.42,
    push: 1.62,
  },
  {
    name: 'Sand Devil',
    beats: [
      [0.24, 'jab'],
      [0.53, 'lowKick'],
      [CONTACT, 'powerKick'],
    ],
    lift: 0.8,
    push: 1.46,
  },
  {
    name: 'Avalanche',
    beats: [
      [0.52, 'powerKick'],
      [CONTACT, 'cross'],
    ],
    lift: 0.56,
    push: 1.94,
  },
]
const struck = { cross: 'body', powerKick: 'body', lowKick: 'leftLeg' }
export function canFinish(fs) {
  const who = roundWinner(fs)
  return who >= 0 && !fs[1 - who].hp && !fs[1 - who].shell && fs[who].hp > 0 ? who : -1
}
export function smooth(t) {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
export function standDown(fs) {
  for (const f of fs) {
    f.attack = f.outcome = f.breach = null
    f.pending = f.dashRequest = ''
    f.guardHeld = false
    for (const k of [
      'pushback',
    'stagger',
      'dash',
      'dodge',
      'evade',
      'guard',
      'stun',
      'walk',
      'moveX',
      'moveZ',
      'dip',
      'lock',
      'recoil',
      'shake',
      'shattered',
      'combo',
      'lastHit',
      'lift',
    ])
      f[k] = 0
  }
}
export function waitPose(fs, who, time) {
  const a = fs[who],
    b = fs[1 - who]
  b.stun = 0.57 + 0.13 * Math.sin(time * 5.1)
  b.dip = 0.34 + 0.13 * Math.cos(time * 4.4)
  b.recoil = 0.55 * clamp(1 - time * 3.5)
  a.guard = 0.17 * smooth(time * 2.6)
  for (const f of fs)
    if (f.attack) {
      f.attack.extend = Math.max(0, 1 - time * 4.2)
      if (!f.attack.extend) f.attack = null
    }
}
// Track the two bodies in a ring-local frame. Contact stays continuous even in a corner.
export function choreography(fs, who, events, moves = signatures) {
  const a = fs[who],
    b = fs[1 - who],
    spec = moves[a.model]
  standDown(fs)
  angle(a, b)
  const ax = a.x,
    az = a.z,
    bx = b.x,
    bz = b.z
  const dx = Math.cos(a.angle),
    dz = Math.sin(a.angle)
  const stepIn = Math.max(0, a.target - MIN_GAP)
  let prior = -1,
    lastBeat = -1,
    punch
  const shot = { who, spec, t: 0, charge: 0, impact: false, timeScale: 1 }
  function play(t) {
    shot.t = t
    const post = t - CONTACT
    shot.timeScale = post >= 0 && post < 0.31 ? 0.31 : post >= 0.31 && post < 0.91 ? 0.5 : 1
    const entry = smooth(t / 0.23)
    const away = clamp((post - 0.16) / 0.87),
      travel = spec.push * (1 - (1 - away) ** 2)
    a.x = ax + dx * stepIn * entry
    a.z = az + dz * stepIn * entry
    a.walk = stepIn * Math.sin(entry * Math.PI)
    a.stride = entry * Math.PI
    b.x = clamp(bx + dx * travel, -EDGE, EDGE)
    b.z = clamp(bz + dz * travel, -EDGE, EDGE)
    angle(a, b)
    angle(b, a)
    b.lift = spec.lift * 4 * away * (1 - away)
    b.fall = smooth((post - 0.76) / 0.53)
    b.stun = 0.59 * (1 - b.fall)
    b.dip = 0.19 * (1 - smooth(t / 0.2))
    b.recoil = 0
    b.shake = 0
    const beats = spec.beats
    let n = 0
    while (n < beats.length - 1 && t > beats[n][0] + Math.min(0.14, (beats[n + 1][0] - beats[n][0]) * 0.48))
      n++
    const [hit, type] = beats[n],
      final = hit === CONTACT
    if (n !== lastBeat) {
      punch = { type, short: true, final, hit: false, wind: 0, extend: 0 }
      lastBeat = n
    }
    const start = n ? beats[n - 1][0] + Math.min(0.14, (hit - beats[n - 1][0]) * 0.48) : 0
    const release = hit - (final ? 0.185 : Math.min(0.115, (hit - start) * 0.54))
    const reach = smooth((t - release) / (hit - release))
    const end = final
      ? smooth((post - 0.14) / 0.47)
      : smooth((t - hit) / Math.min(0.14, (beats[n + 1][0] - hit) * 0.48))
    punch.wind = smooth((t - start) / (release - start)) * (1 - reach)
    punch.extend = reach * (1 - end)
    punch.hit = t >= hit
    punch.lead = clamp((t - start) / (hit - start))
    punch.after = Math.max(0, t - hit)
    a.attack = end >= 1 ? null : punch
    a.dip = punch.wind * (type === 'upper' ? 0.82 : 0.35)
    shot.charge = final && t < hit ? 0.22 + 0.78 * smooth((t - start) / (hit - start)) : 0
    for (let i = 0; i < beats.length; i++) {
      const [beat, move] = beats[i]
      const isLast = beat === CONTACT
      if (prior < beat - 0.095 && t >= beat - 0.095) events.sound('swish', who, move)
      if (t >= beat && prior < beat) {
        b.blow = move
        events.impact(b.i, struck[move] || 'head', false, isLast, move, {
          combo: i + 1,
          finisher: isLast,
        })
        if (isLast) {
          b.destroyed = true
          shot.impact = true
          events.sound('overload', who)
        } else events.sound('hit', b.i, move)
      }
      const delta = t - beat
      if (delta >= 0) {
        b.recoil = Math.max(
          b.recoil,
          isLast
            ? 1.2 * smooth(delta / 0.24) * (1 - smooth((delta - 0.4) / 0.54))
            : 0.58 * Math.sin(Math.PI * clamp(delta / 0.218)),
        )
        b.shake = Math.max(b.shake, (isLast ? 0.24 : 0.079) * clamp(1 - delta / (isLast ? 0.58 : 0.185)))
      }
    }
    prior = t
  }
  play(0)
  return { shot, play }
}
