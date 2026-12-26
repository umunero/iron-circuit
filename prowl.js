import * as T from 'three'
import { clamp, mix } from './math.js'
import { strikes } from './combat.js'
import { PI, V, elbow, fatigue, isKick, segment, swivel } from './joints.js'

// How the furry cast moves. combat.js still decides when a strike lands, how far it
// reaches and what it costs. This file decides what the body does in between, so every
// animal keeps the robots' timing and contact points but shares none of their poses.
//
// A pose is a flat sheet of channels. Layers add to it or pull it toward another sheet.
//   x y z       hips, from a neutral stand       hip sway tuck   hips: yaw, roll, pitch
//   yaw lean roll hunch   chest and shoulders    neck crane nod look tilt   head
//   lead rear   gloves in the chest's frame: forward, up, out from the midline
//   front back  paws on the mat: forward, up, out from the midline, heel raise
//   jaw lids ears swish lift          face and tail
//   hop spin flip   the whole body, off the mat
//   turn topple slide raise           the whole body, on its way down
const blank = {
  x: 0, y: 0, z: 0, hip: 0, sway: 0, tuck: 0,
  yaw: 0, lean: 0, roll: 0, hunch: 0,
  neck: 0, crane: 0, nod: 0, look: 0, tilt: 0,
  jaw: 0, lids: 0, ears: 0, swish: 0, lift: 0,
  hop: 0, spin: 0, flip: 0, turn: 0, topple: 0, slide: 0, raise: 0,
  lead: [0, 0, 0], rear: [0, 0, 0],
  front: [0, 0, 0, 0], back: [0, 0, 0, 0],
}
const copy = (p) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]))
const pose = (o, base = blank) => copy({ ...base, ...o })
function add(p, q, k = 1) {
  if (!k || !q) return p
  for (const c in q)
    if (Array.isArray(q[c])) q[c].forEach((v, i) => (p[c][i] += v * k))
    else p[c] += q[c] * k
  return p
}
function to(p, q, k) {
  if (!k) return p
  for (const c in q)
    if (Array.isArray(q[c])) q[c].forEach((v, i) => (p[c][i] = mix(p[c][i], v, k)))
    else p[c] = mix(p[c], q[c], k)
  return p
}
const { sin, cos, max, min, abs, exp, floor } = Math
const ease = (x) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
// Rises from a to b, holds, and falls from c to d.
const swell = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))
// Height of a jump that leaves the mat at `a` and lands `d` later.
const leap = (t, a, d, h) => (t > a && t < a + d ? 4 * h * ((t - a) / d) * (1 - (t - a) / d) : 0)
const HALF = PI / 2
// Flat on the back, limbs wherever they landed.
const sprawl = (i, raise) =>
  pose({
    topple: HALF, turn: i ? 0.3 : -0.3, raise, slide: 1.95, lean: -0.04, nod: -0.2, neck: -0.08, look: i ? 0.55 : -0.55, lids: 1, jaw: 0.75, ears: 0.6, lift: -0.1, swish: i ? -1.87 : 1.87,
    lead: [0.1, 1.5, 1.45], rear: [0.12, 0.72, 1.5], front: [0.5, 0.3, 0.52, 0.2], back: [-0.02, -0.12, 0.62, 0.3],
  })

// ---- Wolf: a stalker. Low, nose first, everything thrown forward. ----
const wolf = {
  shoulder: 0.748,
  stance: pose({
    y: -0.05, hip: -0.46, tuck: 0.12, yaw: -0.5, lean: 0.33, hunch: 0.03, neck: 0.05, crane: -0.05, lift: 0.1,
    lead: [0.98, 0.98, 0.3], rear: [0.64, 0.9, 0.36],
    front: [0.56, 0, 0.42, 0], back: [-0.6, 0, 0.44, 0.3],
  }),
  idle: (t) => ({
    x: 0.07 * sin(1.9 * t), y: -0.035 * cos(3.8 * t), z: 0.05 * sin(0.95 * t),
    lean: 0.035 * sin(1.9 * t + 0.6), roll: 0.04 * sin(0.95 * t), look: 0.07 * sin(0.7 * t), nod: -0.03 * sin(1.9 * t),
    lead: [0.05 * sin(1.9 * t + 1), 0.06 * sin(3.8 * t), 0.02], rear: [0.05 * sin(1.9 * t + 2.4), 0.06 * sin(3.8 * t + 1), 0],
  }),
  gait: ({ step, beat, along }) => ({
    y: -0.05 + 0.05 * beat * beat, lean: 0.07 + 0.1 * along, yaw: 0.13 * step, hip: -0.1 * step, roll: 0.035 * beat,
    lead: [-0.13 * step, -0.1, 0.05], rear: [0.13 * step, -0.1, 0.05], nod: -0.05 * along, lift: 0.4,
  }),
  stride: { lift: 0.2, heel: 0.55 },
  guard: { y: 0.07, lean: 0.17, neck: -0.05, crane: -0.07, nod: 0.24, hunch: 0.11, ears: 0.7 },
  wall: [[1.12, 1.83, 0.31], [1.0, 1.66, 0.33]],
  duck: { y: -0.36, lean: 0.24, nod: -0.16, roll: 0.36, z: 0.12, lead: [0, 0.16, 0], rear: [0, 0.2, 0], ears: 0.8, lift: 0.5 },
  rush: { y: -0.34, lean: 0.72, nod: -0.1, jaw: 0.6, ears: 0.9, lead: [0.2, -0.55, 0.05], rear: [0.35, -0.4, 0.05], lift: 0.6 },
  moves: {
    // A snapping lunge, muzzle and glove together.
    jab: {
      coil: { x: -0.1, y: -0.05, yaw: 0.24, nod: 0.08, jaw: 0.15, lead: [-0.2, 0.05, 0.05] },
      hit: { x: 0.28, y: -0.05, yaw: -0.36, lean: 0.08, neck: 0.05, nod: -0.05, jaw: 0.75, front: [0.16, 0, 0, 0], back: [0.04, 0, 0, 0.12] },
      past: { yaw: 0.1, nod: 0.1 },
      arc: [0, -0.16, 0.06], out: [0, -0.12, -0.1],
    },
    // Drops, then dives through the target.
    cross: {
      coil: { x: -0.17, y: -0.16, yaw: -0.42, hip: -0.2, lean: 0.06, nod: 0.05, jaw: 0.25, rear: [-0.34, -0.1, 0.06] },
      hit: { x: 0.3, y: -0.13, yaw: 1.12, hip: 0.5, lean: 0.06, nod: -0.02, jaw: 0.95, lead: [-0.3, -0.12, 0.2], front: [0.24, 0, 0, 0], back: [0.12, 0, 0, 0.4] },
      past: { yaw: 0.3, roll: -0.16, y: -0.06 },
      arc: [0, -0.22, 0.3], out: [0, -0.3, -0.5],
    },
    // Up out of a crouch with a toss of the head.
    upper: {
      coil: { x: -0.04, y: -0.36, yaw: -0.36, hip: -0.15, lean: 0.24, nod: 0.24, rear: [-0.25, -0.62, 0], back: [0, 0, 0, 0.2] },
      hit: { x: 0.32, y: 0.12, yaw: 0.92, hip: 0.45, lean: -0.13, nod: -0.36, jaw: 0.9, lead: [-0.25, -0.2, 0.15], front: [0.18, 0, 0, 0.1], back: [0.16, 0, 0, 0.5] },
      past: { y: 0.05, lean: -0.14, yaw: 0.2 },
      arc: [0.02, -0.55, 0.12], out: [-0.22, 0.42, -0.25],
    },
    lowKick: {
      coil: { y: -0.12, lean: -0.08, yaw: 0.22 },
      hit: { y: -0.16, lean: -0.16, yaw: -0.2, roll: 0.14, jaw: 0.5, lead: [-0.4, -0.1, 0.4], rear: [0.1, 0.25, 0] },
      past: { yaw: 0.35 },
      arc: [0, 0.06, 0.55], out: [0, 0.12, -0.55],
    },
    powerKick: {
      coil: { y: -0.08, lean: -0.06, yaw: -0.3, lead: [-0.3, 0.1, 0.3], rear: [-0.3, 0, 0.3] },
      hit: { y: 0.05, lean: -0.66, roll: -0.12, yaw: 0.5, nod: 0.1, jaw: 0.8, lead: [-0.45, 0.2, 0.5], rear: [-0.7, -0.35, 0.45] },
      past: { lean: 0.1 },
      arc: [0, 0.12, 0.3], out: [0, -0.1, 0.1],
    },
  },
  flinch: { whip: 1, fold: 1, light: 0.5 },
  // Howls first, then comes up from the mat and leaves it.
  finale(p, lead, ext, after) {
    to(p, { y: 0.02, x: -0.12, yaw: -0.3, lean: -0.2, nod: -1.02, neck: -0.08, jaw: 0.65, lids: 1, ears: 0.9, lift: 0.9, lead: [0.0, 0.5, 0.86], rear: [-0.1, 0.48, 0.9] }, swell(lead, 0.02, 0.16, 0.42, 0.56))
    add(p, { y: -0.16, lean: 0.18, nod: -0.1 }, swell(lead, 0.5, 0.66, 0.74, 0.9))
    p.hop += leap(after, 0.05, 0.62, 0.62)
    add(p, { front: [-0.05, 0.3, 0, 0.5], back: [-0.2, 0.12, 0, 0.7], nod: -0.25 }, swell(after, 0.05, 0.2, 0.4, 0.62))
  },
  // Gathers, then howls with the muzzle to the lights.
  win(q) {
    const c = q % 6.6,
      up = swell(c, 0.25, 0.8, 2.05, 2.5),
      sway = sin(1.7 * q)
    return to(
      pose({
        y: -0.09 + 0.02 * sin(3.4 * q), z: 0.05 * sway, hip: -0.2, yaw: -0.22 + 0.06 * sway, lean: 0.16, nod: 0.12, look: 0.1 * sway, jaw: 0.3 + 0.1 * sin(11 * q), lift: 0.7,
        lead: [0.5, 0.62 + 0.03 * sin(3.4 * q), 0.72], rear: [0.38, 0.6 + 0.03 * sin(3.4 * q + 1), 0.76], front: [0.34, 0, 0.42, 0], back: [-0.34, 0, 0.44, 0.1],
      }),
      {
        y: 0.02, lean: -0.24, nod: -1.06 + 0.025 * sin(31 * q), neck: -0.09, crane: 0.02, jaw: 0.62, lids: 1, ears: 0.8, hunch: -0.03, lift: 1,
        lead: [-0.12, 0.46, 0.92], rear: [-0.16, 0.46, 0.94],
      },
      up,
    )
  },
  // Curls up on its side, facing the crowd.
  down: (i) =>
    pose({
      topple: HALF, turn: i ? 1.12 : -1.12, raise: 0.78, slide: 1.55, y: -0.12, hip: 0, yaw: 0, lean: 0.34, tuck: 0.5, roll: 0, nod: 0.5, neck: 0.02, crane: -0.04,
      lids: 1, jaw: 0.3, ears: 0.9, lift: -0.2, swish: i ? 0.45 : -0.45,
      lead: [0.85, 0.92, 0.3], rear: [0.8, 0.7, 0.3], front: [0.62, 0.5, 0.28, 0.7], back: [0.42, 0.34, 0.24, 0.8],
    }),
  // Prowls on the spot, glancing across at the other corner.
  show(t) {
    const c = t % 7,
      sniff = swell(c, 2.2, 2.5, 3.5, 3.9)
    return pose({
      y: -0.05 - 0.02 * cos(2.6 * t), x: 0.03 * sin(1.3 * t), z: 0.04 * sin(0.9 * t), hip: -0.3, yaw: -0.3 + 0.05 * sin(1.3 * t), lean: 0.17 + 0.02 * sin(2.6 * t),
      nod: 0.06 - 0.3 * sniff, look: 0.24 * swell(c, 4.6, 5, 6, 6.5) - 0.08, tilt: 0.05 * sin(0.9 * t), jaw: 0.14 * sniff + 0.55 * swell(c, 5.1, 5.3, 5.7, 6), lift: 0.35, ears: -0.2 * sniff,
      lead: [0.74, 0.76 + 0.04 * sin(2.6 * t), 0.6], rear: [0.56, 0.62 + 0.04 * sin(2.6 * t + 1), 0.72], front: [0.44, 0, 0.42, 0], back: [-0.44, 0, 0.46, 0.12],
    })
  },
  ear: 0.3,
  tail: { wave: 0.3, rate: 2.2, swing: 0.2 },
}

// ---- Tiger: a brawler. Wide base, rolling shoulders, claws that rake across. ----
const tiger = {
  shoulder: 0.838,
  stance: pose({
    y: -0.08, hip: -0.62, tuck: 0.08, yaw: -0.64, lean: 0.24, hunch: 0.08, neck: 0.05, crane: -0.07, nod: 0.05, lift: 0.05,
    lead: [1.02, 0.78, 0.42], rear: [0.02, 1.52, 1.08],
    front: [0.64, 0, 0.56, 0], back: [-0.64, 0, 0.58, 0.18],
  }),
  idle: (t) => ({
    z: 0.1 * sin(1.35 * t), y: -0.03 * cos(2.7 * t), roll: 0.075 * sin(1.35 * t), sway: 0.05 * sin(1.35 * t), yaw: 0.06 * sin(1.35 * t + 1.2),
    look: 0.04 * sin(1.35 * t), hunch: 0.02 * sin(2.7 * t), tilt: -0.05 * sin(1.35 * t),
    lead: [0.08 * cos(2.3 * t), 0.13 * sin(2.3 * t), 0.05 * sin(2.3 * t)], rear: [0.05 * sin(1.35 * t), 0.06 * cos(1.35 * t), 0.03 * sin(2.7 * t)],
    front: [0, 0, 0, 0.12 * max(0, sin(1.35 * t))],
  }),
  gait: ({ step, beat, along }) => ({
    y: -0.09 + 0.03 * beat * beat, roll: -0.13 * beat, yaw: 0.16 * step, hip: -0.12 * step, z: 0.05 * beat, lean: 0.05 * along,
    lead: [-0.1 * step, 0.12 * beat, 0], rear: [0.1 * step, -0.12 * beat, 0], tilt: 0.06 * beat,
  }),
  stride: { lift: 0.15, heel: 0.35, narrow: 0.24 },
  guard: { y: -0.02, lean: 0.12, neck: -0.05, crane: -0.09, nod: 0.2, hunch: 0.17, ears: 0.8, jaw: 0.2 },
  wall: [[1.13, 1.98, 0.3], [1.09, 1.52, 0.36]],
  duck: { y: -0.4, lean: 0.1, nod: -0.1, roll: 0.42, z: 0.16, yaw: 0.1, ears: 0.9, lift: 0.3 },
  rush: { y: -0.36, lean: 0.62, jaw: 0.7, ears: 1, lead: [0.1, -0.35, 0.1], rear: [0.4, -0.95, -0.1], lift: 0.3 },
  moves: {
    // A flat swat from outside to in.
    jab: {
      coil: { x: -0.05, yaw: 0.42, hip: 0.15, roll: -0.08, jaw: 0.2, lead: [-0.42, 0.5, 0.45] },
      hit: { x: 0.26, y: -0.04, yaw: -0.26, hip: -0.1, lean: 0.14, jaw: 0.6, front: [0.12, 0, 0, 0] },
      past: { yaw: -0.24, roll: 0.14, lean: 0.06 },
      arc: [-0.05, 0.2, 0.75], out: [0, -0.22, -0.8],
    },
    // The high paw comes down like a rake.
    cross: {
      coil: { x: -0.14, y: 0.1, yaw: -0.5, hip: -0.2, lean: -0.24, roll: 0.1, nod: 0.12, jaw: 0.5, rear: [-0.2, 0.7, -0.3], back: [0, 0, 0, -0.1] },
      hit: { x: 0.34, y: -0.15, yaw: 1.16, hip: 0.55, lean: 0.17, nod: -0.05, jaw: 1, lead: [-0.35, 0, 0.35], front: [0.2, 0, 0, 0], back: [0.1, 0, 0, 0.4] },
      past: { yaw: 0.4, lean: 0.14, y: -0.12, roll: -0.12 },
      arc: [0, 0.46, 0.3], out: [0.06, -0.95, -0.5],
    },
    // Hooks up from the hip across the body.
    upper: {
      coil: { y: -0.32, yaw: -0.45, hip: -0.2, lean: 0.24, roll: 0.24, nod: 0.05, jaw: 0.3, rear: [0.2, -1.05, 0.05] },
      hit: { x: 0.3, y: 0.1, yaw: 1.06, hip: 0.5, lean: -0.08, roll: -0.1, nod: -0.16, jaw: 1, lead: [-0.4, 0.1, 0.4], front: [0.14, 0, 0, 0], back: [0.14, 0, 0, 0.45] },
      past: { yaw: 0.4, lean: -0.16, roll: -0.14 },
      arc: [0.02, -0.5, 0.62], out: [-0.12, 0.48, -0.6],
    },
    // Lifts high and stamps down through the shin.
    lowKick: {
      coil: { y: 0.04, lean: -0.1, yaw: 0.2 },
      hit: { y: -0.14, lean: -0.06, roll: 0.16, jaw: 0.7, lead: [-0.5, 0.3, 0.45], rear: [0.1, 0.1, 0.1] },
      past: { y: -0.05 },
      arc: [0.05, 0.62, 0.16], out: [0, 0.05, -0.3],
    },
    // A roundhouse with the whole hip behind it.
    powerKick: {
      coil: { y: -0.1, yaw: -0.35, lean: 0.05 },
      hit: { lean: -0.5, roll: -0.34, yaw: 0.75, nod: 0.05, jaw: 0.9, lead: [-0.4, 0.2, 0.5], rear: [-0.3, -0.5, 0.15] },
      past: { yaw: 0.35 },
      arc: [0, 0.16, 0.8], out: [0, 0.08, -0.6],
    },
  },
  flinch: { whip: 0.8, fold: 0.85, light: 0.3 },
  // Roars with both paws high, then pounces and rakes down with both.
  finale(p, lead, ext, after) {
    const roar = swell(lead, 0.04, 0.2, 0.62, 0.8)
    to(p, { x: -0.14, y: 0.05, lean: -0.24, yaw: -0.18, nod: -0.3 + 0.02 * sin(lead * 90), jaw: 1, lids: 0.3, ears: 1, hunch: 0.14, lead: [0.2, 2.2, 0.98], rear: [0.0, 2.3, 1.06], lift: 0.6 }, roar)
    p.hop += 0.3 * swell(lead, 0.7, 0.86, 0.92, 1.0)
    // The off paw follows the first one across.
    to(p, { lead: [1.05, 0.92, 0.12] }, ext * 0.85)
    add(p, { lean: 0.16, y: -0.14 }, swell(after, 0.02, 0.16, 0.3, 0.6))
  },
  // Draws everything in, then roars with the whole body.
  win(q) {
    const c = q % 7,
      draw = swell(c, 0.05, 0.45, 0.55, 0.75),
      roar = swell(c, 0.55, 0.8, 1.95, 2.45),
      roll = sin(1.6 * q)
    const p = pose({
      y: -0.1 - 0.02 * cos(3.2 * q), z: 0.08 * roll, roll: 0.06 * roll, hip: -0.3, yaw: -0.3 + 0.08 * roll, lean: 0.06, nod: 0.04, hunch: 0.05, jaw: 0.2, lift: 0.4,
      lead: [0.5, 0.86 + 0.05 * roll, 0.72], rear: [0.42, 0.84 - 0.05 * roll, 0.8], front: [0.56, 0, 0.6, 0], back: [-0.46, 0, 0.6, 0],
    })
    to(p, { y: 0.03, lean: -0.2, nod: 0.28, hunch: 0.12, lead: [0.72, 1.12, 0.36], rear: [0.7, 0.98, 0.36], lids: 0.6 }, draw)
    return to(
      p,
      {
        y: -0.2 + 0.01 * sin(47 * q), x: 0.12, lean: 0.46, yaw: -0.14, hip: -0.15, nod: -0.24, look: 0.13 * sin(10 * q), neck: 0.1, crane: 0.02, jaw: 1, lids: 0.35, ears: 1, hunch: 0.14, lift: 0.7,
        lead: [-0.5, 0.86, 1.02], rear: [-0.62, 0.9, 1.06],
      },
      roar,
    )
  },
  // Goes down on its face, haunches last.
  down: (i, q, thrown) =>
    thrown
      ? sprawl(i, 0.64)
      : pose({
          x: -0.42, y: -0.64, hip: 0, tuck: 0.95, yaw: 0, lean: 1.86, roll: 0, hunch: 0.05, look: i ? 1.05 : -1.05, nod: 0.1, tilt: 0, neck: 0.02, crane: -0.1,
          lids: 1, jaw: 0.25, ears: 0.8, lift: -0.35, slide: -0.35, raise: 0.09,
          lead: [0.44, 1.05, 1.0], rear: [0.42, 0.42, 1.0], front: [-1.02, -0.2, 0.36, 2.9], back: [-1.12, -0.2, 0.36, 2.9],
        }),
  // Rolls the shoulders and bares its teeth.
  show(t) {
    const c = t % 6.4,
      snarl = swell(c, 3, 3.3, 4.3, 4.7),
      roll = sin(1.5 * t)
    return pose({
      y: -0.09 - 0.02 * cos(3 * t), z: 0.07 * roll, hip: -0.34, yaw: -0.34 + 0.07 * sin(1.5 * t + 1), roll: 0.06 * roll, lean: 0.12 + 0.1 * snarl, hunch: 0.05 + 0.05 * snarl,
      nod: 0.06 - 0.08 * snarl, look: -0.1 + 0.05 * roll, tilt: -0.05 * roll + 0.16 * swell(c, 0.6, 0.9, 1.3, 1.7) - 0.16 * swell(c, 1.5, 1.8, 2.2, 2.6), jaw: 0.75 * snarl, lids: 0.3 * snarl, ears: 0.8 * snarl, lift: 0.3,
      lead: [0.72, 0.7 + 0.06 * roll, 0.74 + 0.14 * snarl], rear: [0.56, 0.72 - 0.06 * roll, 0.84 + 0.14 * snarl], front: [0.52, 0, 0.54, 0], back: [-0.48, 0, 0.58, 0.06],
    })
  },
  ear: 0.08,
  tail: { wave: 0.62, rate: 3.4, swing: 0.3 },
}

// ---- Fennec fox: all bounce. Never on both heels, attacks from the air. ----
const fennec = {
  shoulder: 0.686,
  stance: pose({
    y: 0.13, hip: -0.34, yaw: -0.42, lean: 0.1, hunch: 0.02, nod: 0.04, lift: 0.25, ears: -0.2,
    lead: [0.95, 1.28, 0.2], rear: [0.62, 1.08, 0.4],
    front: [0.36, 0, 0.34, 0.4], back: [-0.42, 0, 0.36, 0.55],
  }),
  idle: (t) => {
    const up = abs(sin(5.2 * t))
    return {
      hop: 0.075 * up, y: -0.09 * (1 - up), x: 0.05 * sin(2.6 * t), z: 0.04 * sin(5.2 * t), yaw: 0.06 * sin(5.2 * t), tilt: 0.1 * swell(t % 5.3, 1, 1.25, 2.1, 2.4),
      lead: [0.05 * cos(10.4 * t), 0.06 * sin(10.4 * t), 0], rear: [0.05 * sin(10.4 * t), 0.06 * cos(10.4 * t), 0],
      front: [0.06 * sin(5.2 * t), 0, 0, 0.12 * up], back: [0.06 * sin(5.2 * t), 0, 0, 0.12 * up],
    }
  },
  gait: ({ step, along, across }) => ({ lean: 0.12 * along, roll: 0.1 * across, yaw: 0.08 * step, lift: 0.2 }),
  stride: { lift: 0.13, heel: 0.3, hop: 0.24 },
  guard: { y: -0.07, lean: 0, neck: -0.05, crane: -0.05, nod: 0.24, hunch: 0.1, ears: 1 },
  wall: [[1.1, 1.82, 0.3], [1.05, 1.76, 0.31]],
  duck: { hop: 0.34, roll: 0.55, lean: -0.1, z: 0.1, front: [0.1, 0.3, 0, 0.4], back: [0.2, 0.36, 0, 0.5], ears: 0.9, lift: 0.6 },
  rush: { hop: 0.36, lean: 0.4, jaw: 0.3, front: [0.25, 0.2, 0, 0.3], back: [-0.25, 0.25, 0, 0.9], lead: [0.2, 0.1, 0], ears: 0.8, lift: 0.3 },
  moves: {
    // A flick off the front toes.
    jab: {
      coil: { x: -0.04, y: -0.05, yaw: 0.14, lead: [-0.12, 0, 0.02] },
      hit: { x: 0.28, hop: 0.12, yaw: -0.42, lean: 0.1, jaw: 0.35, front: [0.12, 0, 0, 0.1], back: [0, 0.06, 0, 0.3] },
      past: { yaw: 0.1 },
      arc: [0, 0.06, 0.12], out: [0, 0.16, 0.18],
    },
    // Corkscrews in with the back leg flying.
    cross: {
      coil: { x: -0.1, y: -0.16, yaw: -0.55, hip: -0.3, lean: 0.06, rear: [-0.25, -0.1, 0.1] },
      hit: { x: 0.44, hop: 0.13, yaw: 1.3, hip: 0.75, lean: 0.24, jaw: 0.6, lead: [-0.35, -0.25, 0.3], front: [0.26, 0, 0, 0.2], back: [-0.24, 0.42, 0, 1] },
      past: { yaw: 0.3, roll: -0.12 },
      arc: [0, 0.14, 0.42], out: [0, -0.1, -0.35],
    },
    // Leaves the mat.
    upper: {
      coil: { y: -0.44, yaw: -0.35, lean: 0.24, nod: 0.12, rear: [-0.2, -0.7, 0], ears: 0.6 },
      hit: { x: 0.32, y: 0.1, hop: 0.14, yaw: 0.9, hip: 0.4, lean: -0.1, nod: -0.3, jaw: 0.8, lead: [-0.2, -0.6, 0.2], front: [-0.05, 0.12, 0, 0.7], back: [0.1, 0, 0, 0.6] },
      past: { hop: 0.52, lean: -0.16, front: [-0.1, 0.24, 0, 0.3] },
      arc: [0.04, -0.6, 0.06], out: [-0.34, 0.2, 0],
    },
    lowKick: {
      coil: { y: -0.16, lean: 0.12, yaw: 0.3 },
      hit: { y: -0.12, hop: 0.05, lean: 0.06, roll: 0.24, yaw: -0.3, lead: [-0.5, 0, 0.5], rear: [0, 0.2, 0.1] },
      past: { yaw: 0.4 },
      arc: [0, 0.1, 0.42], out: [0, 0.2, -0.45],
    },
    // A flying kick after a full turn.
    powerKick: {
      coil: { y: -0.2, lean: 0.1 },
      hit: { hop: 0.4, lean: -0.55, roll: -0.1, yaw: 0.3, jaw: 0.6, lead: [-0.4, 0, 0.4], rear: [-0.5, -0.4, 0.3], front: [-0.25, 0.36, 0, 0.8] },
      past: {},
      arc: [0, 0.05, 0.2], out: [0, 0, 0],
      spin: 1,
    },
  },
  flinch: { whip: 1.25, fold: 1.1, light: 1 },
  // Winds itself up, then spins twice through the air.
  finale(p, lead, ext, after) {
    add(p, { y: -0.2, lean: 0.12, yaw: -0.4, hip: -0.25, ears: 0.9, jaw: 0.3, lead: [-0.3, -0.35, 0], rear: [-0.2, -0.35, 0.1], z: 0.02 * sin(lead * 80) }, swell(lead, 0.04, 0.22, 0.4, 0.54))
    p.hop += 0.62 * swell(lead, 0.46, 0.7, 0.8, 1.02) + 0.3 * swell(after, 0, 0.12, 0.2, 0.55)
    p.lift += 0.5 * swell(lead, 0.4, 0.6, 1, 1.2)
  },
  // Bounces with alternate paws up, with a backflip every few beats.
  win(q) {
    const c = q % 4.68,
      beat = floor((c < 1.04 ? c : c - 2.6) / 0.52),
      side = beat & 1,
      dance = c < 1.04 || c >= 2.6,
      flip = ease((c - 1.32) / 0.62),
      tuck = swell(c, 1.26, 1.42, 1.76, 1.94)
    const hop = dance ? leap(c % 0.52, 0, 0.52, 0.36) : leap(c, 1.24, 0.8, 1.05) + leap(c, 2.08, 0.46, 0.2)
    const dig = dance ? 0.16 * (1 - hop / 0.36) : 0.4 * swell(c, 0.96, 1.14, 1.18, 1.28) + 0.3 * swell(c, 2.02, 2.06, 2.08, 2.26)
    const p = pose({
      hop, y: -dig, lean: 0.05 + dig * 0.7, hip: -0.15, yaw: side ? 0.2 : -0.2, nod: -0.12, jaw: 0.55, lift: 0.75, ears: -0.3,
      lead: side ? [0.35, 0.9, 0.6] : [-0.05, 2.42, 0.7], rear: side ? [-0.12, 2.42, 0.72] : [0.35, 0.9, 0.6],
      front: [0.22, 0.3 * hop, 0.32, 0.3 + hop], back: [-0.24, 0.4 * hop, 0.34, 0.4 + hop],
    })
    to(p, { lead: [0.6, 1.0, 0.5], rear: [0.6, 1.0, 0.5], yaw: 0 }, swell(c, 1.0, 1.16, 2.1, 2.5))
    to(p, { front: [0.45, 0.72, 0.2, 0.2], back: [0.4, 0.68, 0.2, 0.2], lean: 0.5, nod: 0.3 }, tuck)
    p.flip = 2 * PI * flip
    return p
  },
  // Flat on its back with its paws curled.
  down: (i, q) =>
    pose({
      topple: HALF, turn: i ? 0.24 : -0.24, raise: 0.47, slide: 1.95, y: -0.06, hip: 0, yaw: 0, lean: 0.06, nod: -0.16, neck: -0.1, look: i ? 0.5 : -0.5,
      lids: 1, jaw: 0.5, ears: -0.4, lift: -0.1, swish: i ? -1.81 : 1.81,
      lead: [0.62, 1.0, 0.44], rear: [0.6, 0.94, 0.46],
      front: [0.74 + 0.05 * sin(23 * q) * exp(-(q % 2.6) * 4), 0.98, 0.36, 0.5], back: [0.66, 0.8, 0.42, 0.7],
    }),
  // Shadowboxes, unable to stand still.
  show(t) {
    const c = t % 5.2,
      up = abs(sin(5.2 * t)),
      jab = swell(c, 2, 2.08, 2.1, 2.24) + swell(c, 2.5, 2.58, 2.6, 2.74),
      cross = swell(c, 2.84, 2.94, 2.97, 3.2)
    const p = pose({
      hop: 0.07 * up, y: -0.08 * (1 - up), z: 0.03 * sin(5.2 * t), hip: -0.24, yaw: -0.26 - 0.2 * jab + 0.7 * cross, lean: 0.06 + 0.1 * cross, nod: 0, look: -0.06,
      tilt: 0.22 * swell(c, 3.9, 4.1, 4.7, 4.9), jaw: 0.4 * swell(c, 3.7, 3.9, 4.9, 5.1) + 0.3 * cross, lift: 0.45, ears: -0.3,
      lead: [0.78, 1.0 + 0.03 * sin(10.4 * t), 0.5], rear: [0.6, 0.92 + 0.03 * cos(10.4 * t), 0.56], front: [0.34, 0, 0.34, 0.38 + 0.1 * up], back: [-0.38, 0, 0.36, 0.48 + 0.1 * up],
    })
    add(p, { lead: [0.7, 0.5, -0.2] }, jab)
    return add(p, { rear: [0.85, 0.5, -0.3] }, cross)
  },
  ear: 0.75,
  tail: { wave: 0.22, rate: 5, swing: 0.24 },
}

// ---- Bear: reared up. Slow, wide, and twice as heavy as anything else. ----
const bear = {
  shoulder: 0.884,
  stance: pose({
    y: -0.03, hip: -0.28, yaw: -0.3, lean: 0.02, hunch: 0.05, nod: 0.08,
    lead: [0.88, 1.3, 0.72], rear: [0.5, 1.02, 0.98],
    front: [0.44, 0, 0.56, 0], back: [-0.5, 0, 0.6, 0],
  }),
  idle: (t) => ({
    z: 0.12 * sin(1.05 * t), roll: 0.075 * sin(1.05 * t), sway: 0.05 * sin(1.05 * t), y: -0.03 * cos(2.1 * t), tilt: -0.06 * sin(1.05 * t), lean: 0.03 * sin(2.1 * t),
    lead: [0.05 * sin(1.05 * t), 0.1 * sin(1.05 * t + 0.8), 0], rear: [0.05 * sin(1.05 * t + 2), 0.1 * sin(1.05 * t + 3.6), 0], nod: 0.03 * sin(2.1 * t),
  }),
  gait: ({ step, beat, along }) => ({
    z: 0.13 * beat, roll: 0.15 * beat, sway: 0.09 * beat, yaw: 0.15 * step, y: -0.03 - 0.05 * (1 - abs(beat)), tilt: -0.1 * beat, lean: 0.05 * along,
    lead: [-0.12 * step, 0.12 * beat, 0], rear: [0.12 * step, -0.12 * beat, 0],
  }),
  stride: { lift: 0.24, heel: 0.12 },
  guard: { y: -0.08, lean: 0.06, crane: -0.08, nod: 0.26, hunch: 0.15, yaw: -0.12, ears: 0.6 },
  wall: [[1.15, 1.8, 0.4], [1.1, 1.76, 0.42]],
  duck: { y: -0.3, lean: -0.16, roll: 0.3, z: 0.14, nod: 0.1, lead: [-0.1, 0.1, -0.3], rear: [0, 0.1, -0.3], ears: 0.8 },
  rush: { y: -0.22, lean: 0.46, yaw: -0.4, nod: 0.05, jaw: 0.5, hunch: 0.1, lead: [0, -0.1, -0.35], rear: [-0.1, -0.2, 0], ears: 0.8 },
  moves: {
    // A shove with the heel of the paw.
    jab: {
      coil: { x: -0.05, yaw: 0.28, lean: -0.08, lead: [-0.35, 0.18, 0.1] },
      hit: { x: 0.26, y: -0.05, yaw: -0.36, lean: 0.16, jaw: 0.35, front: [0.14, 0, 0, 0] },
      past: { lean: 0.05, yaw: -0.08 },
      arc: [0, 0.34, 0.36], out: [0, -0.3, -0.25],
    },
    // Both arms go up, one comes down.
    cross: {
      coil: { x: -0.1, y: 0.09, yaw: -0.25, lean: -0.3, nod: -0.05, jaw: 0.6, hunch: 0.06, lead: [-0.75, 0.95, -0.1], rear: [-0.55, 1.25, -0.3] },
      hit: { x: 0.36, y: -0.16, yaw: 0.98, hip: 0.4, lean: 0.27, nod: -0.1, jaw: 0.9, lead: [0.1, -0.45, 0], front: [0.2, 0, 0, 0], back: [0.06, 0, 0, 0.3] },
      past: { lean: 0.14, y: -0.12, yaw: 0.2 },
      arc: [0, 0.4, 0.05], out: [0.04, -0.85, -0.25],
    },
    // Scoops with both arms.
    upper: {
      coil: { y: -0.36, lean: 0.36, yaw: -0.15, nod: -0.05, lead: [-0.1, -0.85, 0], rear: [0.05, -0.62, -0.15] },
      hit: { x: 0.34, y: 0.1, yaw: 0.86, hip: 0.3, lean: -0.08, nod: -0.2, jaw: 0.9, lead: [0.15, 0.5, -0.25], front: [0.12, 0, 0, 0], back: [0.12, 0, 0, 0.35] },
      past: { lean: -0.12, y: 0.04 },
      arc: [0.03, -0.62, 0.2], out: [-0.25, 0.5, 0],
    },
    // Stamps.
    lowKick: {
      coil: { y: 0.06, lean: -0.14, roll: 0.06 },
      hit: { y: -0.12, lean: 0.02, roll: 0.12, jaw: 0.4, lead: [-0.2, 0.25, 0.2], rear: [0, 0.25, 0.1] },
      past: { lean: 0.1, y: -0.06 },
      arc: [0.02, 0.7, 0.1], out: [0, 0, 0],
    },
    // Belly first.
    powerKick: {
      coil: { y: 0.04, lean: -0.1 },
      hit: { lean: -0.44, nod: 0.18, jaw: 0.6, lead: [-0.2, 0.05, 0.3], rear: [-0.3, 0, 0.25] },
      past: { lean: 0.12 },
      arc: [0, 0.2, 0.1], out: [0, -0.1, 0],
    },
  },
  flinch: { whip: 0.55, fold: 0.6, light: 0 },
  // Stands to its full height, bellows, and brings both paws down at once.
  finale(p, lead, ext, after) {
    to(p, { x: -0.12, y: 0.06, lean: -0.24, yaw: -0.12, hip: -0.15, nod: -0.62 + 0.02 * sin(lead * 80), neck: 0.04, crane: 0.09, jaw: 1, lids: 0.6, ears: 0.8, lead: [-0.05, 2.5, 0.86], rear: [-0.1, 2.52, 0.9] }, swell(lead, 0.05, 0.26, 0.64, 0.8))
    p.hop += 0.2 * swell(lead, 0.68, 0.84, 0.9, 1)
    to(p, { lead: [1.12, 0.98, 0.1], yaw: 0.35 }, ext * 0.9)
    add(p, { lean: 0.22, y: -0.18 }, swell(after, 0.02, 0.16, 0.34, 0.66))
  },
  // Rears up to bellow, then beats its chest.
  win(q) {
    const c = q % 6.8,
      up = swell(c, 0.1, 0.55, 1.5, 1.85),
      drum = swell(c, 1.75, 1.95, 3.4, 3.8),
      k = sin(13 * q)
    const p = pose({
      y: -0.04, z: 0.05 * sin(1.6 * q), hip: -0.2, yaw: -0.2, lean: 0.03, nod: 0.05, jaw: 0.15,
      lead: [0.52, 0.74, 0.92], rear: [0.42, 0.72, 0.98], front: [0.44, 0, 0.58, 0], back: [-0.42, 0, 0.6, 0],
    })
    to(p, { y: 0.04, lean: -0.17, nod: -0.74, look: 0.1 * sin(7 * q), jaw: 1, lids: 0.7, ears: 0.7, neck: 0.05, crane: 0.1, lead: [0.0, 2.5, 1.2], rear: [-0.06, 2.5, 1.24] }, up)
    return to(
      p,
      { lean: -0.09, yaw: -0.2 + 0.1 * k, nod: -0.12, jaw: 0.55, lead: [1.02 + 0.3 * max(0, k), 1.12, 0.22 + 0.2 * max(0, k)], rear: [1.02 + 0.3 * max(0, -k), 1.12, 0.22 + 0.2 * max(0, -k)], hunch: 0.06 },
      drum,
    )
  },
  // Sits down hard and nods off.
  down: (i, q, thrown) =>
    thrown
      ? sprawl(i, 0.74)
      : pose({
          x: -0.55, y: -1.12, hip: 0, tuck: -0.1, yaw: 0, lean: 0.2 + 0.03 * sin(1.5 * q), roll: i ? -0.1 : 0.1, nod: 0.72 + 0.05 * sin(1.5 * q), tilt: i ? -0.16 : 0.16, crane: -0.09, neck: 0.03,
          lids: 1, jaw: 0.2 + 0.12 * sin(1.5 * q), ears: 0.5,
          lead: [0.42, 0.12, 0.86], rear: [0.4, 0.12, 0.9], front: [0.84, 0.07, 0.62, -1.15], back: [0.8, 0.07, 0.68, -1.15],
        }),
  // Sways, then bangs its gloves together.
  show(t) {
    const c = t % 6,
      sway = sin(1.15 * t),
      clap = swell(c, 2.6, 2.9, 4.2, 4.5),
      bang = max(0, sin(9 * t)) * clap
    return pose({
      y: -0.03 - 0.02 * cos(2.3 * t), z: 0.09 * sway, roll: 0.06 * sway, sway: 0.04 * sway, hip: -0.2, yaw: -0.22, lean: 0.02 + 0.06 * clap, nod: 0.08 + 0.06 * clap, look: -0.06, tilt: -0.05 * sway,
      jaw: 0.7 * swell(c, 4.6, 4.9, 5.4, 5.7), lift: 0, hunch: 0.04 * clap,
      lead: [mix(0.62, 0.98, clap), 0.78 + 0.05 * sway + 0.16 * clap, mix(0.86, 0.34 + 0.34 * bang, clap)], rear: [mix(0.5, 0.98, clap), 0.76 - 0.05 * sway + 0.16 * clap, mix(0.94, 0.34 + 0.34 * bang, clap)],
      front: [0.42, 0, 0.56, 0], back: [-0.42, 0, 0.6, 0],
    })
  },
  ear: 0.06,
  tail: { wave: 0, rate: 0, swing: 0.1 },
}
// Hurt, dazed and waiting to be finished.
const dizzy = (t, i) => ({
  x: 0.06 * sin(2.6 * t), z: 0.11 * sin(1.9 * t + i), y: -0.16 + 0.03 * sin(3.8 * t), lean: 0.24 + 0.06 * sin(2.6 * t + 1), roll: 0.12 * sin(1.9 * t + i), yaw: -0.2 + 0.1 * sin(1.3 * t), hip: -0.3,
  nod: 0.3 + 0.16 * sin(3.8 * t), tilt: 0.26 * cos(3.8 * t), look: 0.16 * sin(3.8 * t + 0.5), hunch: -0.05, jaw: 0.5 + 0.1 * sin(5 * t), lids: 0.55, ears: 0.9, lift: -0.45,
  lead: [0.42, 0.34, 0.74], rear: [0.3, 0.3, 0.8],
})

// What a clean hit does to the body, by the strike that landed.
const blows = {
  jab: { nod: -0.5, look: 0.36, lean: -0.12, x: -0.1, jaw: 0.6, neck: -0.06 },
  cross: { lean: 0.36, x: -0.34, y: -0.1, tuck: 0.2, nod: 0.12, jaw: 0.9, lead: [-0.16, -0.3, -0.1], rear: [0, -0.3, -0.2] },
  upper: { nod: -0.85, lean: -0.36, x: -0.12, y: 0.06, jaw: 0.3, neck: -0.06, lead: [-0.25, 0.3, 0.45], rear: [-0.2, 0.2, 0.4] },
  lowKick: { y: -0.2, roll: 0.24, lean: 0.16, jaw: 0.7, lead: [0, -0.2, 0.3], rear: [0, -0.1, 0.3] },
  powerKick: { lean: 0.56, x: -0.42, y: -0.1, tuck: 0.35, nod: -0.05, jaw: 1, lead: [0.3, -0.2, 0.1], rear: [0.4, -0.15, 0] },
}

const cast = [wolf, tiger, fennec, bear]
const UPPER = 0.853,
  WRIST = 0.979,
  STAND = 1.585,
  MAT = 0.285,
  ROPES = 5.05

export function prowl(model, { root, hips, torso, head, sides, ears, lids, jaw, tail, bend }) {
  const style = cast[model]
  const slim = [0.94, 0.97, 0.86, 1][model],
    glove = [0.92, 0.99, 0.86, 1][model],
    cap = [0.896, 0.935, 0.906, 0.981][model]
  const girth = torso.scale.clone()
  const turnUpper = [1, -1].map((s) => swivel(V(0.35, -0.6, 0.7 * s))),
    turnLower = swivel(V(0.7, 0.7, 0))
  // What the pose alone cannot say: when a moment began, and what is still swinging.
  const now = { f: null, t: null, dt: 0, breath: 0, won: null, fell: null, height: 0, speed: 0, facing: 0 }
  const flop = { x: 0, v: 0 },
    wag = { x: 0, v: 0 },
    droop = { x: 0, v: 0 }
  function spring(s, target, push, stiff, damp) {
    if (!now.dt) return s.x
    s.v += ((target - s.x) * stiff - s.v * damp) * now.dt + push
    s.x += s.v * now.dt
    return s.x
  }
  function clock(f, t) {
    const dt = now.t === null ? -1 : t - now.t
    now.t = t
    now.f = f
    now.fresh = dt < 0 || dt > 0.3
    now.dt = now.fresh ? 0 : min(dt, 0.04)
    now.won = f.win ? (now.won ?? t) : null
    now.fell = f.fall ? (now.fell ?? t) : null
    now.breath += now.dt * mix(2.1, 8.5, tired(f))
  }
  const tired = (f) => clamp((36 - f.stamina) / 30)

  function chart(f, t, preview) {
    const { walk, attack: a, guard: g, recoil: hit, stun, win, fall } = f
    const p = copy(style.stance)
    const step = sin(f.stride),
      beat = cos(f.stride)
    const along = clamp(f.moveX / 2.3, -1, 1),
      across = clamp(f.moveZ / 2.1, -1, 1)
    const wind = a?.wind || 0,
      ext = a?.extend || 0
    const calm = (1 - walk) * (1 - 0.6 * g) * (1 - max(wind, ext))
    // Cheat both faces a little toward the shared camera.
    p.look += f.i ? 0.12 : -0.12
    add(p, style.idle(t + f.i * 1.9), calm)
    add(p, style.gait({ step, beat, along, across }), walk)
    // Out of stamina: heave for breath with the tongue out.
    const heave = sin(now.breath)
    add(p, { jaw: 0.4 + 0.12 * heave, lean: 0.07, y: -0.03 + 0.02 * heave, hunch: 0.03 * heave, nod: 0.06, ears: 0.3 }, tired(f) * (1 - max(wind, ext)))

    // Paws. A bounding animal plants both together and lands on the footstep cue.
    const { lift, heel, hop = 0, narrow = 0 } = style.stride
    const drift = abs(along) + abs(across) < 0.1 ? 1 : along
    for (const [s, foot] of [[-1, p.front], [1, p.back]]) {
      const wear = fatigue(f, s, 'Leg')
      let swing = -s * step,
        up = max(0, -s * beat)
      if (hop) {
        const u = (((f.stride / PI + 0.5) % 1) + 1) % 1
        swing = u < 0.35 ? 1 - u / 0.175 : -cos((PI * (u - 0.35)) / 0.65)
        up = u < 0.35 ? 0 : sin((PI * (u - 0.35)) / 0.65)
        if (s < 0) p.hop += hop * up * walk
        swing *= 0.55
      }
      foot[0] += swing * 0.235 * walk * drift
      foot[1] += lift * up * walk * (1 - 0.66 * wear)
      foot[2] += s * swing * 0.208 * walk * across - narrow * walk * abs(along)
      foot[3] += heel * up * walk
      p.y -= 0.057 * wear
      p.roll += s * 0.07 * wear
    }

    to(p, style.guard, g)
    if (f.evade) {
      const { roll, z, ...rest } = style.duck
      add(p, rest, f.evade)
      p.roll += roll * f.evade * f.strafe
      p.z += z * f.evade * f.strafe
    }
    if (f.dashX > 0) add(p, style.rush, sin((f.dash / 0.23) * PI))
    if (a) strike(p, f, a, wind, ext)
    if (f.stagger) add(p, { y: -0.3, lean: 0.2, roll: f.impactId % 2 ? 0.2 : -0.2, jaw: 0.6, lead: [0, 0, 0.4], rear: [0, 0, 0.4] }, sin((PI * f.stagger) / 0.43))
    to(p, dizzy(t, f.i), ease(stun / 0.5) * (1 - fall))
    if (hit) flinch(p, f, hit)

    if (win) to(p, style.win(t - now.won), ease(win * 1.4))
    if (fall) {
      const q = t - now.fell
      const flat = style.down(f.i, q, f.destroyed)
      // One bounce when the body meets the mat, then slow breaths.
      const land = max(0, q - (f.destroyed ? 0.4 : 0.56))
      flat.raise += 0.13 * abs(sin(9.5 * land)) * exp(-7 * land) * (land > 0)
      flat.lean += 0.012 * sin(2 * t)
      to(p, flat, fall)
      p.slide = room(f, p.slide)
    }
    // Thrown by a finisher: off the feet and laid out on the air.
    const air = f.destroyed ? clamp((f.lift || 0) * 1.7) * (1 - fall) : 0
    if (air) add(p, { topple: 0.62, tuck: -0.3, nod: 0.3, jaw: 0.7, lids: 1, front: [0.5, 0.3, 0, -0.5], back: [0.75, 0.22, 0, -0.5], lead: [0.35, 0.5, 0.3], rear: [0.4, 0.4, 0.3] }, air)
    if (preview) to(p, style.show(t + f.i * 2.3), preview)
    return p
  }

  // Keep a fallen body inside the ropes.
  function room(f, slide) {
    const c = cos(f.angle),
      s = sin(f.angle)
    const reach = (x) => max(abs(f.x + c * x), abs(f.z + s * x))
    const [tail, nose] = f.destroyed || model === 0 || model === 2 ? [-3.75, -0.5] : [-1.9, 1.5]
    for (let i = 0; i < 40 && reach(slide + tail) > ROPES && slide + nose < 1.9; i++) slide += 0.05
    return slide
  }

  // Limp paws and elbows rest on the mat instead of sinking into it.
  function rest(f, at, radius) {
    if (!f.fall) return at
    const c = cos(f.angle),
      s = sin(f.angle)
    const q = at.clone().applyMatrix4(root.matrix)
    const x = clamp(f.x + c * q.x - s * q.z, radius - 5.6, 5.6 - radius) - f.x,
      z = clamp(f.z + s * q.x + c * q.z, radius - 5.6, 5.6 - radius) - f.z
    q.set(c * x + s * z, max(q.y, radius), c * z - s * x)
    return at.lerp(q.applyMatrix4(root.matrix.clone().invert()), f.fall)
  }

  function flinch(p, f, hit) {
    if (f.outcome?.kind === 'block') return add(p, { x: -0.3, lean: -0.2, y: -0.12, hunch: 0.2, lids: 1 }, hit)
    const type = f.blow || f.outcome?.move || 'upper',
      head = type === 'jab' || type === 'upper'
    const { whip, fold, light } = style.flinch
    add(p, blows[type], hit * (head ? whip : fold))
    p.look += (f.impactId % 2 ? 0.3 : -0.3) * hit * whip
    p.hop += 0.22 * light * hit * (type === 'lowKick' ? 0.2 : 1)
    p.lids += 1.6 * hit
    p.ears += 1.4 * hit
  }

  function strike(p, f, a, wind, ext) {
    const m = style.moves[a.type],
      kick = isKick(a),
      low = a.type === 'lowKick'
    // Lunges shorten when the target is already close.
    const range = clamp((f.target - 2.94) / 0.65)
    const { x: reach = 0, ...rest } = m.hit
    add(p, m.coil, wind)
    add(p, rest, ext)
    p.x += reach * ext * mix(0.55, 1, range)
    if (a.hit && !a.blocked) add(p, m.past, sin(PI * ext))
    p.lids += 0.25 * max(wind, ext)
    p.ears += 0.5 * max(wind, ext)
    // A finisher holds its windup far longer, so it spins late and twice.
    if (m.spin) p.spin += 2 * PI * m.spin * (a.final ? 2 * ease((progress(a) - 0.42) / 0.58) : ease(progress(a)))
    if (a.final) style.finale(p, a.lead, ext, a.after)
    if (!kick) {
      if (a.type === 'cross' && a.targetPart?.endsWith('Arm')) p.x += 0.2 * ext * range
      return
    }
    // Carry the weight over the planted leg and drive the hips in behind the foot.
    const leg = low ? -1 : 1,
      far = low && a.targetPart === 'rightLeg'
    const raised = clamp(wind + ext + sin(PI * ext) * 0.62),
      chamber = raised * (1 - ext)
    p.x +=
      chamber * (far ? 0.56 : low ? 0.22 : 0.34) + ext * ((far ? 0.887 : low ? 0.36 : 0.39) + range * (far ? 0.62 : 0.407))
    p.z -= leg * raised * 0.188
    p.y -= 0.118 * chamber
    p.hip = mix(p.hip, leg * 0.93, clamp(ext + chamber * 0.37))
    const planted = low ? p.back : p.front
    const [x, z] = low ? [far ? 0.613 + 0.199 * range : 0.016, 0.42] : [0.54, 0.42]
    to({ planted }, { planted: [x, planted[1], z] }, raised)
    if (low) planted[1] += 0.111 * sin(raised * PI)
  }
  const progress = (a) => (a.hit ? 1 : (a.lead ?? clamp(a.t / strikes[a.type].contact)))

  function solve(p, f) {
    const c = 1.45
    root.rotation.set(0, p.spin + p.turn, p.topple + p.flip, 'ZYX')
    root.position.set(p.slide + c * sin(p.flip), p.hop + p.raise + c * (1 - cos(p.flip)), 0)
    root.updateMatrix()
    // Keep the hips low enough for both paws to reach the mat.
    let height = STAND + p.y
    if (!f.fall)
      for (const foot of [p.front, p.back]) {
        const dx = foot[0] - p.x,
          ankle = MAT + foot[1] + 0.42 * max(0, sin(foot[3]))
        height = min(height, ankle + 0.03 + Math.sqrt(max(0.2, 1.53 ** 2 - dx * dx - 0.02)))
      }
    hips.position.set(p.x, height, p.z)
    hips.rotation.set(p.sway, p.hip, -p.tuck, 'YXZ')
    torso.position.copy(hips.position)
    torso.rotation.set(p.roll, p.yaw, -p.lean, 'ZXY')
    const chest = 1 + 0.011 * sin(now.breath) * (1 + tired(f))
    torso.scale.set(girth.x * chest, girth.y, girth.z * chest)
    const spine = (x, y, z) => V(x, y, z).applyQuaternion(torso.quaternion).add(torso.position)
    head.position.copy(spine(0.152 + p.neck, 1.785 + p.crane, 0))
    head.rotation.set(p.tilt, p.look, -p.nod, 'ZXY')
    for (const side of sides) {
      const { s, thigh, shin, foot, pad, fist } = side
      const paw = s < 0 ? p.front : p.back,
        hand = s < 0 ? p.lead : p.rear
      const anchor = V(0, -0.035, s * 0.36).applyQuaternion(hips.quaternion).add(hips.position)
      const ankle = rest(f, V(paw[0], MAT + paw[1] + 0.42 * max(0, sin(paw[3])), s * paw[2]), 0.2)
      const knee = elbow(anchor, ankle, V(1, 0.4 * f.fall, s * 0.32), 0.776, 0.774)
      segment(thigh, anchor, knee, 0.774, true)
      segment(shin, knee, ankle, 0.774, true)
      foot.position.copy(ankle)
      foot.rotation.set(0, (s < 0 ? 0.075 : -0.48) * (1 - 0.6 * f.walk) * (1 - f.fall), -paw[3], 'YXZ')
      const sag = fatigue(f, s, 'Arm') * (1 - f.fall)
      const at = spine(hand[0] - 0.13 * sag, hand[1] - 0.355 * sag, s * hand[2])
      const wall = style.wall[s < 0 ? 0 : 1]
      const braced = f.outcome?.kind === 'block' ? clamp((f.outcome.life - 0.77) / 0.21) : 0
      at.lerp(V(p.x + wall[0] - 0.1 * braced, height + wall[1] - 0.2 * sag, s * wall[2]), f.guard)
      const raise = clamp((hand[1] - 1.5) / 1.1)
      rest(f, at, 0.37 * glove)
      side.anchor = spine(0.009 + 0.05 * raise, 1.216 + p.hunch + 0.09 * raise, s * style.shoulder)
      pad.position.copy(side.anchor)
      fist.position.copy(at)
      fist.scale.setScalar(glove)
      pad.scale.setScalar(cap)
      const a = f.attack,
        active = a && !isKick(a) && s === (a.type === 'jab' ? -1 : 1)
      side.ext = active ? a.extend : 0
      side.load = active ? a.wind : 0
    }
  }

  // A paw or foot leaves the straight line to its target, then carries through.
  function swing(a, s) {
    const m = style.moves[a.type]
    const [x, y, z] = a.hit && !a.blocked ? m.out : m.arc
    return V(x, y, z * s).multiplyScalar(sin(PI * a.extend) * (a.blocked ? 0.45 : 1))
  }

  // The face follows the fight. Ears and tail lag behind whatever the body does.
  function mood(p, f, t) {
    const height = root.position.y + head.position.y,
      facing = p.spin + p.hip * 0.6
    if (now.fresh) {
      now.height = height
      now.speed = 0
      now.facing = facing
      Object.assign(flop, { x: p.ears, v: 0 })
      Object.assign(wag, { x: p.swish, v: 0 })
      Object.assign(droop, { x: p.lift, v: 0 })
    }
    let kick = 0,
      whirl = 0
    if (now.dt) {
      const speed = clamp((height - now.height) / now.dt, -9, 9)
      kick = speed - now.speed
      whirl = clamp((facing - now.facing) / now.dt, -14, 14)
      now.speed = speed
      now.height = height
      now.facing = facing
    }
    const blink = swell((t * 0.31 + f.i * 0.37 + model * 0.21) % 1, 0, 0.02, 0.03, 0.055)
    const shut = clamp(max(p.lids, blink))
    for (const lid of lids) lid.scale.set(1, mix(0.1, 1, shut), 1)
    jaw.rotation.z = -0.62 * clamp(p.jaw)
    const e = clamp(spring(flop, p.ears, style.ear * kick, 210, 17), -0.7, 1.5)
    for (const { node, s, lean } of ears) {
      const twitch = max(0, sin(t * 1.7 + s * 2.1 + f.i * 1.3) - 0.93) * 3.2
      node.rotation.set(s * (lean + e * 0.24 + twitch * 0.35), -s * (0.28 + twitch), e * 0.62, 'YXZ')
    }
    const { wave, rate, swing } = style.tail
    const excite = 1 + 1.6 * f.win + 0.4 * f.walk
    const side = spring(wag, p.swish + swing * excite * sin(t * rate * (f.win ? 1.9 : 1) + f.i * 1.9) * (1 - f.fall), -0.035 * whirl, 90, 9),
      lift = spring(droop, p.lift, -0.12 * kick, 80, 8)
    tail.rotation.set(0.12 * sin(t * 1.15), side, 0.07 * sin(t * 1.4 + 1) * (1 - f.fall) - lift, 'YXZ')
    bend.value.set(clamp(-wag.v * 0.09, -0.9, 0.9), clamp(droop.v * 0.08, -0.8, 0.8), wave * excite * (1 - f.fall), t * rate)
  }

  return {
    chin: V([0.4, 0.3, 0.38, 0.3][model], -0.03, 0),
    pose(f, t, preview = 0) {
      clock(f, t)
      const p = chart(f, t, preview)
      solve(p, f)
      mood(p, f, t)
    },
    swing,
    // The same habits seen from behind the gloves: right, up, toward the eyes.
    glimpse(f, s, t) {
      const a = f.attack,
        active = a && !isKick(a) && s === (a.type === 'jab' ? -1 : 1)
      const free = (1 - f.guard) * (1 - f.fall) * (active ? 1 - max(a.wind, a.extend) : 1)
      const idle = style.idle(t + f.i * 1.9)[s < 0 ? 'lead' : 'rear']
      const step = sin(f.stride) * f.walk * 0.11
      const at = V(s * idle[2], idle[1] * 1.3, -idle[0]).multiplyScalar(free)
      at.y += s * step * (model === 2 ? 0.3 : 1) * free
      if (!active) return at
      const [, y, z] = style.moves[a.type].coil[s < 0 ? 'lead' : 'rear'] || [0, 0, 0]
      at.add(V(s * clamp(z, -0.2, 0.4), clamp(y, -0.75, 0.62) * 0.8, 0).multiplyScalar(a.wind))
      const arc = swing(a, s)
      return at.add(V(arc.z, arc.y, -arc.x))
    },
    // Where a raised guard meets a strike: gloves for the head, forearms for the body.
    brace(low) {
      const [a, b] = sides.map((s) => s.fist.position)
      return V((a.x + b.x) / 2 + 0.34, (a.y + b.y) / 2 - (low ? 0.4 : 0.02), 0)
    },
    connect() {
      const upright = torso.quaternion.clone().invert()
      for (const [i, side] of sides.entries()) {
        const { s, upper, lower, fist, pad, anchor, ext, load } = side
        const wrist = fist.position
        const joint = rest(now.f, elbow(anchor, wrist, V(-0.12, -1, s * (0.39 + 0.5 * load + 0.5 * ext)), 0.854, WRIST), 0.24 * slim)
        segment(upper, anchor, joint, UPPER, true)
        segment(lower, joint, wrist, WRIST)
        const arm = joint.clone().sub(anchor).normalize()
        turnUpper[i](upper, arm)
        turnLower(lower, wrist.clone().sub(joint).normalize())
        upper.scale.x = -slim
        upper.scale.z = lower.scale.x = lower.scale.z = slim
        // The glove follows the forearm and the shoulder guard rides on the raised arm.
        fist.quaternion.copy(lower.quaternion)
        const ride = new T.Quaternion().setFromUnitVectors(V(0, -0.8, 0.6 * s), arm.applyQuaternion(upright))
        pad.quaternion.copy(torso.quaternion).multiply(new T.Quaternion().slerp(ride, 0.4))
      }
    },
  }
}
