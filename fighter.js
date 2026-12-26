import {
  flange,
  pressed,
  mask,
  heavyMask,
  harness,
  radiator,
  pauldron,
  bearing,
  servo,
  cuff,
  knuckles,
  runningGear,
} from './hardware.js'
import { makeShell, reactor, shoulderJoint } from './shell.js'
import { defense } from './combat.js'
import { beastParts } from './beast.js'
import { furSurface } from './fur.js'
import { prowl } from './prowl.js'
import { elbow, fatigue, isKick, limb, segment } from './joints.js'
import * as T from 'three'
import {
  Piece,
  black,
  rubber,
  steel,
  graphite,
  silver,
  chrome,
  gold,
  badge,
  metal,
  V,
  clamp,
  mix,
  PI,
} from './metal.js'
const steelBlue = metal(0x72849b, 0.83, 0.35)
const white = metal(0x949692, 0.81, 0.33)
// Powder-coated steel, unpainted alloy, and small instrument lights.
const blue = metal(0x275574, 0.77, 0.364),
  azure = metal(0x53849b, 0.71, 0.31),
  red = metal(0x932d1c, 0.71, 0.37),
  redHi = metal(0xc75a32, 0.68, 0.343)
const cyan = metal(0x57c5d4, 0.26, 0.27, 0.91),
  fire = metal(0xfc6024, 0.28, 0.26, 0.89),
  ice = metal(0xaff9ff, 0.08, 0.2, 2.43),
  heat = metal(0xffbd60, 0.12, 0.25, 2.53)
function hinge(p, x, y, z, r, s, m, axis = 'z') {
  for (const [q, h, mat] of [
    [1, 0, black],
    [0.92, 0.025, steel],
    [0.76, 0.042, graphite],
    [0.56, 0.048, rubber],
    [0.41, 0.054, m],
    [0.24, 0.068, steel],
  ]) {
    p.cyl(mat, x, y, z + h * s, r * q, 0.04, axis, q > 0.5 ? 16 : 8)
  }
  bearing(p, x, y, z, s, r)
}
function pelvis(root, M, S, L, cpu) {
  const p = new Piece(root)
  p.box(black, 0, 0, 0, 0.61, 0.38, 1.03, 0.12)
  p.cyl(steel, 0, 0.21, 0, 0.33, 0.12, 'y', 12)
  p.cyl(silver, 0, 0.23, 0, 0.335, 0.035, 'y', 12)
  p.shell(M, [
    [-0.26, 0.35, 0.38, 0.07, 0.18],
    [-0.02, 0.5, 0.73, 0.13, 0.12],
    [0.14, 0.42, 0.76, 0.1, 0.145],
    [0.2, 0.3, 0.64, 0.08, 0.13],
  ])
  p.box(black, 0.355, 0.03, 0, 0.07, 0.13, 0.34, 0.025)
  p.box(L, 0.397, 0.035, 0, 0.018, 0.019, 0.18)
  for (const s of [-1, 1]) {
    p.box(S, -0.05, -0.022, s * 0.48, 0.61, 0.39, 0.21, 0.08, s * -0.16, 0, 0.04)
    p.box(M, -0.05, 0.045, s * 0.585, 0.41, 0.14, 0.07, 0.024)
    p.box(steel, -0.055, -0.087, s * 0.575, 0.3, 0.048, 0.05, 0.012)
    p.box(graphite, -0.25, 0.09, s * 0.27, 0.29, 0.26, 0.31, 0.04)
  }
  flange(p, 0, 0.278, 1, 0.278)
  return p.end()
}
function hull(root, M, S, H, L, bright, cpu, rig) {
  const p = new Piece(root)
  // Flexible rib cage and exposed hydraulic spine
  p.cyl(black, 0, 0.56, 0, 0.31, 0.7)
  for (let i = 0; i < 4; i++) {
    p.cyl(i === 3 ? steel : graphite, 0, 0.285 + i * 0.122, 0, 0.328 + 0.016 * i, 0.069, 'y', 12)
    p.box(
      i === 3 ? M : steel,
      0.268 + i * 0.019,
      0.285 + i * 0.125,
      0,
      0.154,
      0.103,
      0.47 + i * 0.05,
      0.042,
      0,
      0,
      0.08,
    )
  }
  for (const s of [-1, 1]) {
    harness(p, s)
    p.rod(chrome, [-0.17, 0.22, 0.24 * s], [-0.27, 0.88, 0.44 * s], 0.063)
    p.rod(steel, [-0.21, 0.47, 0.31 * s], [-0.27, 0.88, 0.44 * s], 0.088)
    p.rod(rubber, [0.23, 0.21, 0.24 * s], [0.08, 0.88, 0.51 * s], 0.07)
    p.rod(M, [0.19, 0.34, 0.295 * s], [0.095, 0.8, 0.47 * s], 0.052)
    for (let i = 0; i < 3; i++)
      p.box(
        i === 2 ? M : graphite,
        -0.12,
        0.54 + i * 0.124,
        s * (0.34 + i * 0.05),
        0.44,
        0.095,
        0.15,
        0.036,
        0,
        0.16 * s,
        -0.14,
      )
  }
  // Layered sternum, collar and rear heat exchangers
  p.shell(black, [
    [0.61, 0.57, 0.82, 0.13],
    [0.88, 0.84, 1.24, 0.16],
    [1.32, 0.8, 1.48, 0.22],
    [1.52, 0.61, 1.03, 0.1],
  ])
  reactor(rig, p)
  const rear = rig.plate(p, [-3.6, 2.7, -0.8])
  rear.box(graphite, -0.458, 1.09, 0, 0.281, 0.72, 0.735, 0.094, 0, 0, -0.12)
  rear.box(S, -0.584, 1.26, 0, 0.15, 0.48, 0.73, 0.065, 0, 0, -0.12)
  radiator(rear)
  rear.end()
  for (const s of [-1, 1]) {
    p.box(black, -0.46, 1.235, s * 0.393, 0.273, 0.47, 0.163, 0.042, 0, 0, -0.16)
    for (let i = 0; i < 5; i++)
      p.box(steel, -0.465, 1.09 + i * 0.069, s * 0.482, 0.21, 0.027, 0.03, 0.006, 0, 0, -0.17)
    p.rod(steel, [-0.345, 1.48, s * 0.29], [-0.04, 1.54, s * 0.54], 0.079)
    const side = rig.plate(p, [2.17, 1.76 + s * 0.52, s * 3.34])
    pressed(
      side,
      M,
      [
        [0.683, 0.089, 0.125, 0.287, 0.19 * s],
        [0.85, 0.154, 0.215, 0.345, 0.276 * s],
        [1.038, 0.178, 0.296, 0.39, 0.331 * s],
        [1.258, 0.204, 0.335, 0.366, 0.331 * s],
        [1.394, 0.182, 0.331, 0.311, 0.318 * s],
        [1.512, 0.126, 0.233, 0.194, 0.306 * s],
      ],
      cpu ? 0.61 : 0.81,
    )
    for (const y of [1.043, 1.234, 1.359]) {
      const x = y > 1.32 ? 0.513 : 0.553
      side.rod(
        y < 1.05 ? steel : S,
        [x + 0.031, y - 0.021, s * 0.128],
        [x - 0.036, y + 0.045, s * 0.51],
        y > 1.32 ? 0.031 : 0.018,
      )
      for (const t of [0, 1]) {
        side.cyl(
          graphite,
          x + 0.048 - 0.062 * t,
          y - 0.021 + 0.065 * t,
          s * (0.128 + 0.382 * t),
          0.042,
          0.049,
          'x',
          8,
        )
        side.cyl(
          silver,
          x + 0.078 - 0.062 * t,
          y - 0.021 + 0.065 * t,
          s * (0.128 + 0.382 * t),
          0.019,
          0.018,
          'x',
          6,
        )
      }
    }
    for (let i = 0; i < 6; i++) {
      const z = 0.218 + 0.057 * i,
        x = 0.586 - (z - 0.322) * 0.29
      side.box(black, x, 1.15, z * s, 0.032, 0.126, 0.047, 0.006, 0, 0.23 * s, -0.18)
      side.box(steelBlue, x + 0.018, 1.15, z * s, 0.023, 0.121, 0.016, 0, 0, 0.23 * s, -0.18)
    }
    side.box(graphite, 0.302, 0.878, 0.434 * s, 0.372, 0.185, 0.2, 0.045, 0.08 * s, 0.53 * s, 0.27)
    side.box(L, 0.423, 0.89, 0.488 * s, 0.114, 0.037, 0.028, 0.009, 0, 0.53 * s, 0.25)
    side.end()
  }
  const cover = rig.plate(p, [2.47, 4.38, -2.45])
  if (!cpu) {
    for (const [r, x, m] of [
      [0.284, 0.496, black],
      [0.251, 0.546, silver],
      [0.216, 0.579, graphite],
      [0.17, 0.604, steelBlue],
      [0.149, 0.616, black],
      [0.083, 0.624, L],
      [0.069, 0.634, graphite],
      [0.036, 0.642, bright],
    ]) {
      cover.cyl(m, x, 1.094, 0, r, 0.08, 'x', 20)
    }
    for (let i = 0; i < 12; i++) {
      const a = (2 * PI * i) / 12
      cover.box(
        steelBlue,
        0.663,
        1.094 + Math.cos(a) * 0.121,
        Math.sin(a) * 0.121,
        0.027,
        0.053,
        0.027,
        0,
        a + 0.264,
      )
      cover.cyl(silver, 0.626, 1.094 + Math.cos(a) * 0.194, Math.sin(a) * 0.194, 0.013, 0.024, 'x', 6)
    }
  } else {
    cover.box(graphite, 0.54, 1.104, 0, 0.25, 0.52, 0.43, 0.083)
    for (let i = 0; i < 4; i++) {
      cover.box(rubber, 0.671, 0.968 + i * 0.091, 0, 0.044, 0.076, 0.34, 0.02)
      cover.box(i === 3 ? L : steelBlue, 0.696, 0.96 + i * 0.091, 0, 0.02, 0.027, 0.276)
    }
  }
  cover.end()
  flange(p, 0.081, 1.66, 1, 0.223)
  flange(p, 0, 0.202, -1, 0.276)
  p.cyl(rubber, 0.081, 1.519, 0, 0.275, 0.28)
  p.cyl(silver, 0.081, 1.574, 0, 0.255, 0.088)
  p.cyl(steel, 0.081, 1.535, 0, 0.29, 0.041)
  return p.end()
}
function helmet(root, M, S, H, L, bright, cpu, model, rig) {
  const p = new Piece(root)
  const crown = rig.plate(p, [-3.75, 5.6, 1.43], 2)
  mask(p, crown, M, S, H, L, bright, model)
  if (model === 1) heavyMask(p, crown, M, H, S, bright)
  crown.end()
  return p.end()
}
function shoulder(root, M, S, H, L, cpu, s, model, rig) {
  const mount = new Piece(root)
  const p = rig.plate(mount, [-1.73 + s * 0.83, 4.09 + s * 0.67, s * 2.68])
  shoulderJoint(rig, mount, s)
  pauldron(p, s, model)
  if (model === 2) {
    mount.joint(black, 0, 0.004, 0, 0.314)
    mount.cyl(steel, 0, 0.058, s * 0.199, 0.328, 0.306, 'z', 12)
    p.cyl(graphite, 0, 0.058, s * 0.333, 0.303, 0.152, 'z', 12)
    p.shell(M, [
      [-0.034, 0.733, 0.555, 0.108, 0.014, s * 0.114],
      [0.151, 0.864, 0.537, 0.141, -0.012, s * 0.15],
      [0.376, 0.546, 0.36, 0.091, -0.103, s * 0.093],
    ])
    p.box(H, -0.163, 0.296, s * 0.203, 0.694, 0.102, 0.239, 0.037, 0, 0.21 * s, -0.259)
    hinge(p, 0, 0.051, 0.411 * s, 0.226, s, L)
    p.box(M, -0.314, -0.006, 0.34 * s, 0.251, 0.125, 0.139, 0.04, 0, 0.21 * s, -0.24)
    p.end()
    return mount.end()
  }
  mount.joint(rubber, 0, 0, 0, 0.348)
  mount.cyl(steel, 0, 0.038, 0.124 * s, 0.332, 0.388, 'z', 16)
  const k = cpu ? 1 : 0.89
  // Outer guard, rolled lip and stamped plate. The numbered panel separates with the guard.
  pressed(
    p,
    graphite,
    [
      [-0.206, 0.296 * k, 0.272, 0, 0.127 * s],
      [-0.142, 0.432 * k, 0.36, 0, 0.157 * s],
      [-0.041, 0.487 * k, 0.395, 0, 0.162 * s],
      [0.239, 0.417 * k, 0.337, 0, 0.147 * s],
      [0.369, 0.318 * k, 0.273, -0.04, 0.108 * s],
    ],
    0.81,
  )
  pressed(
    p,
    steelBlue,
    [
      [-0.048, 0.496 * k, 0.409, 0, 0.16 * s],
      [-0.023, 0.509 * k, 0.413, 0, 0.16 * s],
    ],
    0.81,
  )
  pressed(
    p,
    M,
    [
      [-0.029, 0.495 * k, 0.412, 0, 0.16 * s],
      [0.018, 0.523 * k, 0.42, 0, 0.16 * s],
      [0.169, 0.507 * k, 0.413, -0.01, 0.163 * s],
      [0.295, 0.431 * k, 0.369, -0.026, 0.149 * s],
      [0.398, 0.324 * k, 0.29, -0.053, 0.136 * s],
      [0.452, 0.189 * k, 0.153, -0.068, 0.115 * s],
    ],
    cpu ? 0.83 : 0.92,
  )
  const face = (cpu ? 0.556 : 0.538) * s
  p.box(cpu ? M : S, 0, 0.133, face, cpu ? 0.714 : 0.593, 0.248, 0.077, 0.036)
  p.box(steel, 0.004, 0.015, face + 0.038 * s, cpu ? 0.62 : 0.521, 0.014, 0.012)
  if (model === 3) {
    for (let n = -1; n <= 1; n++) {
      p.box(steel, n * 0.157 - 0.043, 0.438 - Math.abs(n) * 0.025, 0.108 * s, 0.084, 0.102, 0.406, 0.026)
      p.box(H, n * 0.157 - 0.043, 0.491 - Math.abs(n) * 0.025, 0.108 * s, 0.041, 0.009, 0.261)
    }
  } else if (cpu) {
    p.box(steel, -0.091, 0.43, 0.109 * s, 0.347, 0.058, 0.134, 0.016)
    for (let j = 0; j < 3; j++)
      p.box(gold, -0.301 + j * 0.053, 0.129, 0.601 * s, 0.031, 0.159, 0.012, 0, 0, 0, -0.21)
  } else {
    for (let j = 0; j < 2; j++)
      p.box(j ? H : M, -0.219 + 0.072 * j, 0.145, 0.58 * s, j ? 0.031 : 0.059, 0.207, 0.012, 0, 0, 0, -0.25)
  }
  for (let n = -1; n <= 1; n++) {
    p.box(black, k * 0.487, 0.118, 0.168 * s + n * 0.098, 0.068, 0.149, 0.059, 0.016, 0, 0, 0.169)
    p.box(steelBlue, k * 0.521, 0.119, 0.168 * s + n * 0.098, 0.028, 0.098, 0.023, 0, 0, 0, 0.169)
  }
  if (s === 1)
    badge(
      p,
      model === 3 ? '24' : cpu ? '08' : '01',
      cpu ? 0.076 : 0.041,
      0.139,
      cpu ? 0.602 : 0.583,
      0.327,
      0.171,
      1,
      cpu ? '#e4dbc7' : '#102032',
      true,
    )
  p.end()
  return mount.end()
}
function arm(root, M, S, L, cpu, s) {
  const p = new Piece(root)
  p.cyl(steel, 0, 0.41, 0, 0.225, 0.77)
  p.cyl(black, 0, 0.473, 0, 0.239, 0.314)
  p.box(M, -0.117, 0.47, 0, 0.393, 0.409, 0.48, 0.081, 0, 0, 0.1)
  p.box(graphite, 0.181, 0.503, 0.075 * s, 0.194, 0.33, 0.348, 0.045)
  for (const t of [-1, 1]) {
    p.cyl(chrome, 0.156, 0.465, 0.192 * t, 0.043, 0.61)
    p.cyl(steel, 0.155, 0.594, 0.193 * t, 0.069, 0.228)
  }
  for (let k = 0; k < 3; k++) p.box(steel, -0.117, 0.386 + 0.077 * k, 0.245 * s, 0.193, 0.036, 0.026, 0.009)
  p.joint(black, 0, 0.853, 0, 0.23)
  hinge(p, 0, 0.853, 0.21 * s, 0.184, s, S)
  servo(p, s)
  return p.end()
}
function forearm(root, M, S, H, L, cpu, s, rig) {
  const p = new Piece(root)
  p.cyl(steel, 0, 0.45, 0, 0.213, 0.77)
  p.cyl(chrome, 0, 0.225, 0, 0.246, 0.128)
  // Keep the actuator and its end bearings on the arm after losing the cuff.
  for (const y of [0.30,0.545,0.59]) p.cyl(graphite,0,y,0,0.237,0.029,'y',12)
  for(let i=0;i<8;i++){
    const a = i*PI/4
    const x=0.211*Math.cos(a), z=0.211*Math.sin(a)
    p.cyl(i%2?chrome:steelBlue,x,0.444,z,0.022,0.393,'y',8)
    p.cyl(i%2?gold:black,x,0.316,z,0.034,0.061,'y',8)
  }
  const cover = rig.plate(p, [1.1,2.54,s*2.64], 1, false, limb(s,'Arm'))
  pressed(
    cover,
    M,
    [
      [0.186, 0.236, 0.236],
      [0.298, 0.315, 0.293, -0.028],
      [0.402, 0.338, 0.319, -0.031],
      [0.562, 0.321, 0.3, -0.027],
      [0.666, 0.258, 0.253],
    ],
    0.83,
  )
  cover.box(cpu ? graphite : white, -0.014, 0.438, s * 0.299, 0.449, 0.27, 0.057, 0.023)
  cover.box(black, -0.035, 0.429, s * 0.335, 0.357, 0.116, 0.023, 0.008)
  cover.box(L, -0.035, 0.442, s * 0.351, 0.263, 0.019, 0.02, 0.007)
  cover.box(H, -0.343, 0.439, 0, 0.071, 0.244, 0.301, 0.018)
  for (let i = -1; i <= 1; i++)
    cover.box(black, 0.303, 0.428 + i * 0.077, 0, 0.046, 0.04, 0.285, 0.01, 0, 0, 0.16)
  p.cyl(rubber, 0, 0.681, 0, 0.287, 0.091, 'y', 12)
  p.cyl(silver, 0, 0.675, 0, 0.294, 0.029, 'y', 12)
  cuff(p, s, cover)
  cover.end()
  return p.end()
}
function gauntlet(root, M, S, H, L, cpu, s) {
  const p = new Piece(root)
  pressed(
    p,
    rubber,
    [
      [-0.253, 0.14, 0.191],
      [-0.114, 0.244, 0.292],
      [0.135, 0.244, 0.312],
      [0.252, 0.176, 0.247],
    ],
    0.77,
  )
  pressed(
    p,
    M,
    [
      [-0.196, 0.145, 0.261, -0.14],
      [-0.097, 0.197, 0.336, -0.121],
      [0.14, 0.236, 0.341, -0.1],
      [0.259, 0.208, 0.308, -0.102],
      [0.331, 0.121, 0.252, -0.092],
    ],
    0.73,
  )
  // Service plate and shock isolators across the back of the glove
  p.box(graphite, -0.327, 0.068, 0, 0.054, 0.306, 0.509, 0.023)
  p.box(cpu ? steel : white, -0.356, 0.067, 0, 0.031, 0.268, 0.469, 0.015)
  p.box(M, -0.373, 0.062, 0, 0.029, 0.241, 0.381, 0.013)
  p.box(black, -0.392, 0.063, 0, 0.017, 0.133, 0.304, 0.006)
  p.box(steel, -0.399, 0.062, 0, 0.014, 0.08, 0.257, 0.005)
  for (let n of [-1, 0, 1]) p.box(L, -0.409, 0.063, n * 0.079, 0.016, 0.044, 0.054, 0.006)
  for (let t of [-1, 1]) {
    p.box(H, -0.318, 0.069, 0.266 * t, 0.069, 0.239, 0.052, 0.017)
    for (let j of [-1, 1]) {
      p.cyl(black, -0.375, 0.065 + j * 0.092, t * 0.205, 0.022, 0.031, 'x', 10)
      p.cyl(silver, -0.393, 0.065 + j * 0.092, t * 0.205, 0.012, 0.01, 'x', 6)
    }
  }
  p.box(steel, -0.311, -0.123, 0, 0.04, 0.048, 0.391, 0.009)
  for (let j = 0; j < 6; j++)
    p.box(cpu ? gold : black, -0.334, -0.123, (j - 2.5) * 0.06, 0.011, 0.043, 0.034, 0.003, 0.36)
  for (let n of [-1, 1]) p.box(black, -0.287, 0.24, n * 0.188, 0.056, 0.111, 0.114, 0.014, 0, 0, -0.53)

  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.157
    p.box(cpu ? steel : graphite, 0.169, 0.144, z, 0.244, 0.317, 0.152, 0.039, 0, 0, -0.117)
    p.box(cpu ? silver : white, 0.095, 0.267, z, 0.18, 0.132, 0.154, 0.029, 0, 0, 0.06)
    p.box(steel, 0.219, 0.043, z, 0.137, 0.081, 0.138, 0.02)
    p.box(M, 0.292, 0.164, z, 0.027, 0.141, 0.132, 0.01, 0, 0, -0.117)
    p.box(black, 0.312, 0.181, z, 0.018, 0.055, 0.088, 0.004, 0, 0, -0.117)
    p.box(silver, 0.322, 0.184, z, 0.014, 0.012, 0.067)
    p.box(black, -0.098, 0.33, z, 0.243, 0.023, 0.131, 0.01)
    p.box(cpu ? steel : white, -0.098, 0.35, z, 0.196, 0.031, 0.104, 0.012)
    p.box(graphite, -0.08, 0.372, z, 0.077, 0.017, 0.046, 0.006)
  }
  p.box(M, 0.132, -0.029, -s * 0.264, 0.322, 0.215, 0.201, 0.051, 0, s * 0.21, -0.22)
  p.box(graphite, 0.125, -0.026, -s * 0.363, 0.171, 0.129, 0.053, 0.022)
  p.cyl(silver, 0.114, -0.037, -s * 0.397, 0.042, 0.021, 'z', 8)
  p.box(S, -0.056, 0.068, s * 0.329, 0.305, 0.253, 0.054, 0.023)
  p.box(black, -0.071, 0.08, 0.36 * s, 0.159, 0.135, 0.016, 0.007)
  for (let i = -1; i <= 1; i++)
    p.box(L, -0.066 + i * 0.043, 0.075, 0.372 * s, 0.021, 0.083, 0.01, 0, 0, 0, -0.16)
  knuckles(p, s)
  return p.end()
}
function leg(root, M, S, H, L, cpu, s, rig) {
  const thigh = new Piece(root)
  thigh.joint(black, 0, 0, 0, 0.237)
  thigh.cyl(steel, 0, 0.343, 0, 0.225, 0.63, 'y', 12)
  pressed(
    thigh,
    cpu ? graphite : white,
    [
      [0.102, 0.198, 0.197],
      [0.187, 0.274, 0.259, 0.019],
      [0.284, 0.293, 0.278, 0.019],
      [0.487, 0.255, 0.239, 0.019],
      [0.583, 0.184, 0.197],
    ],
    0.9,
  )
  thigh.box(M, 0.117, 0.324, s * 0.238, 0.308, 0.368, 0.102, 0.037, 0, 0, -0.08)
  thigh.box(black, 0.119, 0.327, s * 0.292, 0.192, 0.184, 0.025, 0.012)
  for (let i = -1; i <= 1; i++)
    thigh.box(steel, 0.117, 0.33 + i * 0.049, s * 0.313, 0.143, 0.025, 0.019, 0.008)
  thigh.cyl(rubber, 0, 0.637, 0, 0.211, 0.215)
  thigh.cyl(silver, 0, 0.609, 0, 0.218, 0.066)
  for (let t of [-1, 1]) thigh.cyl(chrome, -0.177, 0.486, t * 0.154, 0.052, 0.426)
  thigh.joint(steel, 0, 0.774, 0, 0.235)
  hinge(thigh, 0, 0.774, 0.224 * s, 0.177, s, M)
  const shin = new Piece(root)
  shin.cyl(black, 0, 0.393, 0, 0.21, 0.73)
  shin.box(S, 0.205, 0.025, 0, 0.254, 0.376, 0.41, 0.072, 0, 0, -0.14)
  shin.box(M, 0.32, 0.015, 0, 0.088, 0.186, 0.289, 0.029, 0, 0, -0.14)
  for (const y of [0.233,0.493,0.558]) shin.cyl(steel,0,y,0,0.222,0.028,'y',12)
  for(const t of [-1,1]){
    shin.cyl(chrome,0.177,0.408,t*0.107,0.028,0.408,'y',8)
    shin.cyl(graphite,0.177,0.314,t*0.107,0.045,0.168,'y',8)
    shin.cyl(gold,0.177,0.398,t*0.107,0.046,0.021,'y',8)
  }
  const cover = rig.plate(shin, [2.2,2.15,s*1.95], 1, false, limb(s,'Leg'))
  pressed(
    cover,
    M,
    [
      [0.119, 0.208, 0.224],
      [0.249, 0.304, 0.28, -0.011],
      [0.415, 0.286, 0.248, -0.01],
      [0.615, 0.225, 0.212],
      [0.71, 0.178, 0.188],
    ],
    0.88,
  )
  cover.box(cpu ? graphite : white, 0.229, 0.406, 0, 0.126, 0.441, 0.375, 0.047, 0, 0, 0.128)
  cover.box(black, 0.293, 0.376, 0, 0.079, 0.184, 0.232, 0.027, 0, 0, 0.128)
  cover.box(L, 0.335, 0.359, 0, 0.018, 0.046, 0.171, 0.007, 0, 0, 0.128)
  cover.box(graphite, -0.141, 0.371, s * 0.243, 0.301, 0.321, 0.085, 0.031, 0, 0, -0.128)
  for (let i = 0; i < 3; i++)
    cover.box(steel, -0.124, 0.291 + 0.067 * i, s * 0.295, 0.203, 0.034, 0.021, 0.006, 0, 0, 0.035)
  for (let t of [-1, 1]) {
    shin.rod(chrome, [-0.249, 0.257, 0.153 * t], [-0.152, 0.747, 0.153 * t], 0.049)
    shin.rod(steel, [-0.25, 0.211, 0.151 * t], [-0.215, 0.41, 0.151 * t], 0.067)
  }
  shin.cyl(rubber, 0, 0.674, 0, 0.232, 0.177)
  shin.cyl(silver, 0, 0.647, 0, 0.237, 0.057)
  const foot = new Piece(root)
  foot.box(rubber, 0.132, -0.213, 0, 0.883, 0.144, 0.589, 0.068)
  foot.box(steel, 0.133, -0.151, 0, 0.883, 0.054, 0.602, 0.067)
  pressed(
    foot,
    M,
    [
      [-0.139, 0.443, 0.308, 0.119],
      [-0.027, 0.409, 0.291, 0.131],
      [0.049, 0.341, 0.27, 0.069],
      [0.117, 0.23, 0.231, 0.009],
    ],
    0.68,
  )
  foot.box(cpu ? graphite : white, 0.399, -0.037, 0, 0.371, 0.184, 0.587, 0.065, 0, 0, -0.085)
  foot.box(black, 0.574, -0.075, 0, 0.071, 0.094, 0.377, 0.025)
  foot.box(steel, -0.235, -0.054, 0, 0.155, 0.224, 0.518, 0.035)
  hinge(foot, 0, 0.023, s * 0.251, 0.153, s, H)
  for (let i = 0; i < 3; i++) foot.box(rubber, 0.311 + i * 0.077, -0.184, 0.301 * s, 0.041, 0.087, 0.022)
  runningGear(thigh, shin, foot, s, cover)
  cover.end()
  return { thigh: thigh.end(), shin: shin.end(), foot: foot.end() }
}
// Where a paw landed. The struck fighter reels away from it instead of dragging it along.
const touch = (a, p) => (a.hit ? (a.touch ??= p.clone()) : p)

// A knee folds forward when chambering and up at extension. Aim the toe
// against the shin or drive the pad of the sole into the chest/forearm.
function resolveKick(r, o, f, other) {
  const a = f.attack
  if (!isKick(a)) return
  const low = a.type === 'lowKick',
    s = low ? -1 : 1,
    side = r.sides[low ? 1 : 0]
  const { foot, shin, thigh } = side
  const ext = a.extend,
    wind = a.wind
  const waiting = clamp(wind + ext + Math.sin(ext * PI) * 0.62)
  const fold = waiting * (1 - ext)
  const guard = a.hit ? a.blocked : defense(other) === 'guarding'
  const targetSide = a.targetPart === 'rightLeg' ? 0 : 1
  const hitPoint = low
    ? o.sides[targetSide].shin.localToWorld(V(0.28, 0.095, 0))
    : guard
      ? o.root.localToWorld(o.brace?.(true).setZ(-0.3) ?? V(1.14, 2.646, -0.411))
      : o.torso.localToWorld(V(0.63, 0.886, 0.057))
  if (r.swing) hitPoint.copy(touch(a, hitPoint))
  const target = r.root.worldToLocal(hitPoint)
  // The foot rotates independently of the shin so its broad steel sole
  // rises for a push kick and the tapered toe leads the lower sweep.
  const roll = low ? -0.12 * ext : 0.065 * ext
  const yaw = low ? -0.2 * ext : -0.035 * ext
  const pitch = (low ? -0.19 : 0.99) * ext - 0.38 * fold
  foot.rotation.set(roll, mix(low ? 0.075 : -0.48, yaw, waiting), pitch, 'YXZ')
  const strike = V(...(low ? [0.585, -0.08, 0] : [0.37, -0.274, 0])).applyQuaternion(foot.quaternion)
  target.sub(strike)
  if (defense(other) === 'evading') target.z = s * 0.17
  const anchor = thigh.position.clone()
  const chamber = anchor.clone().add(V(low ? 0.53 : 0.57, low ? -0.65 : -0.379, s * (low ? 0.31 : 0.215)))
  const shoe = foot.position.clone().lerp(chamber, waiting)
  const stop = low ? 0.735 : 0.96
  target.x = Math.max(target.x, anchor.x + stop)
  const reach = target.sub(anchor).clampLength(0, 1.674).add(anchor)
  shoe.lerp(reach, ext)
  const flank = low && !targetSide ? Math.sign(reach.z) || s : s
  if (r.swing) shoe.add(r.swing(a, s))
  else shoe.z += flank * Math.sin(ext * PI) * (low ? 0.24 : 0.125)
  shoe.y = Math.max(shoe.y, 0.285 + 0.52 * Math.abs(Math.min(0, Math.sin(pitch))))
  const pole = V(1 - 0.92 * ext, 0.51 * waiting + ext, s * (0.24 + 0.29 * fold))
  const knee = elbow(anchor, shoe, pole, 0.776, 0.774)
  segment(thigh, anchor, knee, 0.774, true)
  segment(shin, knee, shoe, 0.774, true)
  foot.position.copy(shoe)
}

export function createRobot(scene, model, alt = false, furry = false) {
  const cpu = model % 2 === 1
  const base = new T.Group()
  scene.add(base)
  const root = new T.Group()
  base.add(root)
  const enamel = [blue, red, metal(0xb77920, 0.68, 0.356), metal(0x493a53, 0.76, 0.33)][model]
  const M = alt ? metal(0xb5b5ac, 0.84, 0.29) : enamel
  const S = alt
    ? enamel
    : [metal(0x93938a, 0.85, 0.29), metal(0x413936, 0.8, 0.345), steel, metal(0x302d30, 0.84, 0.334)][model]
  const H = [azure, redHi, metal(0xe4b04e, 0.69, 0.3), metal(0x937755, 0.81, 0.352)][model]
  const L = [cyan, fire, metal(0xc6d770, 0.19, 0.25, 1.02), metal(0xcd7647, 0.23, 0.25, 1.08)][model]
  const bright = [ice, heat, metal(0xdaffbc, 0.1, 0.2, 2.32), metal(0xffb560, 0.1, 0.21, 2.53)][model]
  base.rotation.y = cpu ? -PI : 0
  const rig = makeShell(scene, base)
  const beast = furry ? beastParts(root, rig, model, alt, { M, S, H, L, bright }) : null
  const hips = beast ? beast.hips() : pelvis(root, M, S, L, cpu),
    torso = beast ? beast.torso() : hull(root, M, S, H, L, bright, cpu, rig),
    head = beast ? beast.head() : helmet(root, M, S, H, L, bright, cpu, model, rig)
  if (cpu) {
    torso.scale.set(1.065, 1.01, 1.12)
    head.scale.setScalar(1.04)
  }
  const sides = [1, -1].map((s) => beast ? { s, ...beast.side(s) } : ({
    s,
    pad: shoulder(root, M, S, H, L, cpu, s, model, rig),
    upper: arm(root, M, S, L, cpu, s),
    lower: forearm(root, M, S, H, L, cpu, s, rig),
    fist: gauntlet(root, M, S, H, L, cpu, s),
    ...leg(root, M, S, H, L, cpu, s, rig),
  }))
  if (model === 2) {
    torso.scale.set(0.89, 0.99, 0.86)
    hips.scale.set(0.94, 1, 0.93)
  }
  if (model === 3) {
    torso.scale.set(1.114, 1.024, 1.16)
  }
  const eye = V(0.35, 0.04, 0.15)
  const motion = beast && prowl(model, { root, hips, torso, head, sides, ...beast.nodes })
  function pose(f, t, preview = 0) {
    base.position.x = f.x
    if (motion) return motion.pose(f, t, preview)
    const { walk, stride, attack: a, guard: g, recoil: hit, dip, fall, stun, win, evade } = f
    const phase = t * (model === 2 ? 5.25 : cpu ? 3.9 : 4.65) + (f.i ? 1.75 : 0),
      breath = Math.sin(phase),
      bob = breath * 0.044,
      step = Math.sin(stride)
    const kicking = isKick(a),
      low = a?.type === 'lowKick'
    const legSign = low ? -1 : 1
    const thrust = kicking ? a.extend : 0
    const kneeLift = kicking ? clamp(a.wind + thrust + Math.sin(PI * thrust) * 0.62) : 0
    const chamber = kneeLift * (1 - thrust)
    const range = clamp((f.target - 2.94) / 0.65)
    // The opponent's trailing leg is almost a stride farther away. Step
    // through on the supporting foot before attacking across the centerline.
    const farKick = low && a.targetPart === 'rightLeg'
    const reachAcross = a?.type === 'cross' && a.targetPart?.endsWith('Arm') ? a.extend * range : 0
    const drive =
      chamber * (farKick ? 0.56 : low ? 0.22 : 0.34) +
      thrust * ((farKick ? 0.887 : low ? 0.36 : 0.39) + range * (farKick ? 0.62 : 0.407)) +
      reachAcross * 0.197
    const left = fatigue(f, -1, 'Leg'),
      right = fatigue(f, 1, 'Leg')
    const limp = (left - right) * Math.cos(stride) * walk
    const weight = -legSign * kneeLift * 0.188 + (left - right) * 0.055 + limp * 0.039
    const punch = kicking ? 0 : a?.extend || 0,
      wind = kicking ? 0 : a?.wind || 0,
      hand = a?.type === 'jab' ? -1 : 1
    const scoop = a?.type === 'upper',
      heavy = a?.type === 'cross'
    const punchLean = punch * (scoop ? 0.32 : heavy ? 0.325 : 0.23) * (a?.short ? 0.69 : 1)
    const px =
      punchLean -
      0.135 * wind -
      hit * 0.23 -
      evade * 0.33 +
      0.05 * Math.cos(phase) +
      Math.sin((f.dash / 0.23) * PI) * f.dashX * 0.17 +
      step * 0.05 * walk
    const py =
      1.585 +
      bob -
      0.118 * chamber +
      0.042 * thrust -
      0.057 * (left + right) -
      0.067 * limp -
      0.083 * walk -
      0.08 * g -
      0.381 * dip -
      0.118 * hit -
      0.48 * (f.stagger || 0) -
      0.12 * stun +
      (cpu ? 0.025 : 0) -
      0.932 * fall +
      (scoop ? 0.085 * punch : 0)
    const yaw =
      -0.48 +
      legSign * (0.14 * chamber + 0.33 * thrust) +
      0.204 * preview +
      Math.cos(phase) * 0.036 +
      hand * (punch * (hand > 0 ? 1.04 : 0.29) - wind * 0.36) -
      hit * 0.195 -
      0.08 * g +
      0.063 * walk * step
    root.position.set(0, 0, 0)
    root.rotation.z = 0
    hips.position.set(px * 0.44 + drive, py, weight)
    hips.rotation.y = mix(
      -0.46 + hand * (punch * 0.41 - wind * 0.19),
      legSign * 0.93,
      clamp(thrust + chamber * 0.37),
    )
    torso.position.set(px * 0.53 + drive, py, weight)
    torso.rotation.set(
      0.05 * breath + weight * 0.48 - f.strafe * evade * 0.27 + clamp(f.moveZ * 0.039, -0.13, 0.13),
      yaw,
      -0.143 +
        (farKick ? 0.48 : low ? 0.26 : 0.42) * thrust +
        0.041 * chamber -
        0.52 * fall +
        0.061 * preview -
        punchLean * 0.39 +
        hit * 0.36 +
        evade * 0.235 +
        wind * (scoop ? -0.2 : 0.11) +
        0.1 * win,
      'ZXY',
    )
    const spine = (x, y, z) => V(x, y, z).applyQuaternion(torso.quaternion).add(torso.position)
    const h = spine(0.152, 1.785 + 0.02 * win, 0)
    h.x += hit * -0.12
    head.position.copy(h)
    head.rotation.set(
      0.025 * breath,
      -0.244 + yaw * 0.152,
      -0.103 -
        (low ? 0.224 : 0.075) * kneeLift -
        fall * 0.62 +
        0.028 * breath +
        hit * 0.53 -
        0.172 * g +
        evade * 0.22 +
        win * 0.19 -
        0.159 * stun,
      'ZXY',
    )
    for (const side of sides) {
      const { s, thigh, shin, foot, upper, lower, pad, fist } = side
      const lead = s < 0,
        ext = hand === s ? punch : 0,
        load = hand === s ? wind : 0,
        off = hand !== s ? punch : 0
      const along = clamp(f.moveX / 2.3, -1, 1),
        across = clamp(f.moveZ / 2.1, -1, 1)
      const wear = fatigue(f, s, 'Leg'),
        armSag = fatigue(f, s, 'Arm')
      const buckling =
        f.outcome?.part === limb(s, 'Leg') ? Math.max(hit, clamp((f.stagger || 0) / 0.286)) : 0
      const lift =
        Math.max(0, -s * Math.cos(stride)) * walk * (1 - fall) * (1 - kneeLift) * (1 - 0.66 * wear)
      const anchor = V(px * 0.44 - s * 0.145, py - 0.035, s * 0.335)
      const joint = V(0, -0.035, s * 0.36)
        .applyQuaternion(hips.quaternion)
        .add(hips.position)
      anchor.z += weight
      anchor.x += reachAcross * 0.197
      anchor.lerp(joint, kneeLift)
      const shoe = V(
        -s * (lead ? 0.549 : 0.645) -
          walk * step * s * 0.235 * (Math.abs(along) + Math.abs(across) < 0.1 ? 1 : along) +
          punchLean * (lead ? 0.33 : 0.12) -
          0.124 * evade,
        0.285 + 0.185 * lift,
        s * 0.46 - across * walk * step * s * 0.208,
      )
      const supporting = s !== legSign
      if (kicking && supporting) {
        // Turn on the planted foot during extension. The short step completes
        // before the striking boot drives forward and takes the weight again.
        shoe.lerp(V(lead ? 0.54 : farKick ? 0.613 + 0.199 * range : 0.016, 0.285, s * 0.42), kneeLift)
        if (!lead) shoe.y += 0.111 * Math.sin(kneeLift * PI)
      }
      shoe.lerp(V(lead ? 0.646 : -0.768, 0.285, s * 0.499), fall)
      if (!kicking && !fall && !win) {
        // Brace the knee of the checked side independently.
        shoe.y += 0.071 * buckling
        shoe.x -= 0.226 * buckling
      }
      const knee = elbow(anchor, shoe, V(1, 0, s * (0.32 + 0.31 * buckling)), 0.776, 0.774)
      knee.lerp(V(lead ? 0.689 : 0.061, lead ? 0.913 : 0.266, s * 0.471), fall)
      segment(thigh, anchor, knee, 0.774, true)
      segment(shin, knee, shoe, 0.774, true)
      foot.position.copy(shoe)
      foot.rotation.set(0, (lead ? 0.075 : -0.48) - s * 0.37 * kneeLift, 0.088 * lift)
      const shoulderPos = spine(
        0.009,
        1.216 + (cpu ? 0.03 : 0) + g * 0.104 + ext * 0.078,
        s * (model === 2 ? 0.686 : model === 3 ? 0.884 : cpu ? 0.838 : 0.748),
      )
      pad.position.copy(shoulderPos)
      side.anchor = shoulderPos
      pad.rotation.set(
        -s * (0.171 * ext + 0.18 * win),
        yaw * 0.72,
        0.086 - 0.093 * g + 0.135 * ext - 0.12 * load,
        'ZXY',
      )
      // Targets are in the fighter's coordinate frame. The elbows bend down and away from the ribs.
      const wrist = V(
        (lead ? 1.12 : 0.764) + 0.048 * Math.sin(phase + s) + px * 0.49 - 0.1 * hit - 0.086 * off,
        py + (lead ? 1.285 : 1.321) + 0.076 * Math.sin(phase + s * 1.2) - 0.146 * hit + 0.055 * off,
        s * (lead ? 0.628 : 0.709),
      )
      wrist.y -= armSag * 0.355 * (1 - ext)
      wrist.x -= armSag * 0.13 * (1 - ext)
      if (kicking) {
        const onSide = s === legSign
        wrist.lerp(
          V(
            drive + (onSide ? 0.32 : 0.86),
            py + (onSide ? 0.67 : 1.53),
            s * (onSide ? 1.13 : 0.62) + weight,
          ),
          kneeLift,
        )
      }
      wrist.lerp(V(lead ? 1.13 : 1.067, py + 1.81 + (lead ? 0.047 : -0.064), s * 0.388), g)
      const braced = f.outcome?.kind === 'block' ? clamp((f.outcome.life - 0.77) / 0.21) : 0
      wrist.x -= g * braced * 0.102
      wrist.y += g * braced * 0.035
      wrist.z += s * stun * 0.54
      wrist.y -= stun * 0.91
      wrist.x -= stun * 0.41
      wrist.x -= load * (scoop ? 0.082 : 0.26)
      wrist.y -= load * (scoop ? 0.563 : 0.189)
      wrist.z += load * 0.184 * s
      wrist.lerp(V(lead ? 0.968 : 0.57, py + (lead ? 1.061 : 0.76) + breath * 0.046, s * 0.919), preview)
      wrist.lerp(V(lead ? 1.026 : 0.704, lead ? 0.378 : 1.09, s * 0.935), fall)
      wrist.lerp(V(lead ? 0.32 : -0.42, py + (lead ? 2.64 : 2.51), s * 1.178), win)
      fist.position.copy(wrist)
      fist.rotation.set(
        0.115 * s * (1 - ext),
        -0.108,
        -0.289 +
          (scoop ? 0.067 : -1.217) * ext -
          0.062 * breath +
          0.41 * load +
          0.404 * fall +
          0.12 * preview,
      )
      side.ext = ext
      side.load = load
      const size = [0.92, 0.99, 0.86, 1][model]
      fist.scale.setScalar(size)
      pad.scale.setScalar([0.896, 0.935, 0.906, 0.981][model])
    }
  }
  function connect() {
    for (const { s, upper, lower, fist, anchor, load, ext } of sides) {
      const wrist = fist.position
      const joint = elbow(anchor, wrist, V(-0.12, -1, s * (0.39 + 0.58 * load + 0.55 * ext)), 0.854, 0.979)
      segment(upper, anchor, joint, 0.853, true)
      segment(lower, joint, wrist, 0.979)
      if (model === 2) {
        lower.scale.x = 0.86
        lower.scale.z = 0.86
        upper.scale.x = -0.9
        upper.scale.z = 0.9
      } else if (model !== 3) {
        lower.scale.x = lower.scale.z = cpu ? 0.97 : 0.94
        upper.scale.x = -0.94
        upper.scale.z = 0.94
      }
    }
  }
  rig.resetShell()
  return {
    base,
    model,
    root,
    torso,
    hips,
    head,
    sides,
    eye,
    pose,
    connect: motion?.connect ?? connect,
    swing: motion?.swing,
    glimpse: motion?.glimpse,
    brace: motion?.brace,
    chin: motion?.chin,
    updateShell: rig.updateShell,
    resetShell: rig.resetShell,
  }
}

import { armorSurface } from './metal.js'
export function suit(robot) {
  const panels = {
    head: armorSurface(),
    body: armorSurface(),
    leftArm: armorSurface(),
    rightArm: armorSurface(),
    leftLeg: armorSurface(),
    rightLeg: armorSurface(),
  }
  const coats = {}
  function bind(part, k) {
    part.traverse((o) => {
      const { bend } = o.userData
      if (o.geometry?.attributes.pelt) o.material = coats[bend ? 'tail' : k] ??= furSurface(panels[k].userData, bend)
      if (o.geometry?.attributes.finish) o.material = panels[k]
    })
  }
  bind(robot.head, 'head')
  bind(robot.torso, 'body')
  bind(robot.hips, 'body')
  for (let a of robot.sides) {
    for (let k of ['pad', 'upper', 'lower', 'fist']) bind(a[k], limb(a.s, 'Arm'))
    for (let k of ['thigh', 'shin', 'foot']) bind(a[k], limb(a.s, 'Leg'))
  }
  return panels
}
export function makeHands(scene, robot) {
  const base = new T.Group()
  scene.add(base)
  const parts = robot.sides.map(({ s, lower, fist, shin, foot }) => {
    const g = new T.Group()
    base.add(g)
    // Reuse the opponent-visible arm meshes, including the live wear material.
    const copy = (p) => {
      const res = new T.Group()
      for (let child of p.children) {
        const m = child.clone()
        m.castShadow = false
        m.receiveShadow = false
        res.add(m)
      }
      g.add(res)
      return res
    }
    return { s, forearm: copy(lower), hand: copy(fist), leg: copy(shin), boot: copy(foot), shin, foot }
  })
  function pose(cam, f, t, aspect, dist) {
    base.position.copy(cam.position)
    base.quaternion.copy(cam.quaternion)
    const slope = Math.tan((cam.fov * PI) / 360)
    const w = clamp(aspect, 0.64, 2.5),
      a = f.attack
    const kicking = isKick(a)
    const k = kicking ? clamp(a.extend + a.wind) : 0
    const inv = kicking ? cam.matrixWorld.clone().invert() : null
    for (let { s, forearm, hand, leg, boot, shin, foot } of parts) {
      for(const assembly of [forearm,leg]) {
        for(const child of assembly.children) {
          const key = child.userData.limbKey
          if(key) child.visible = f.armor[key] > 0
        }
      }
      const raised = kicking && (a.type === 'lowKick' ? -1 : 1) === s
      leg.visible = boot.visible = raised
      // Keep the visor boot at the actual world contact point. Only draw the
      // striking leg: the rest of this rig is behind the visor's near plane.
      if (raised)
        for (const [dst, src] of [
          [leg, shin],
          [boot, foot],
        ]) {
          src.updateWorldMatrix(true, false)
          dst.matrixAutoUpdate = false
          dst.matrix.multiplyMatrices(inv, src.matrixWorld)
          dst.matrixWorldNeedsUpdate = true
        }
      const active = !kicking && (a?.type === 'jab' ? -1 : 1) === s
      const ext = active && a ? a.extend : 0,
        load = active && a ? a.wind : 0
      const scoop = a?.type === 'upper'
      let g = f.guard
      const wave = t * 4.2 + s * 1.13,
        d = mix(1.71, 1.43, g) - 0.25 * load
      const lateral = d * slope * w
      const pos = V(
        s * lateral * (0.728 - 0.025 * Math.sin(wave)),
        d * slope * (-0.566 + 0.038 * Math.cos(wave) - 0.054 * s),
        -d,
      )
      // Leave a sightline between the fists, even in a narrow split-screen visor.
      pos.x = mix(pos.x, s * Math.max(0.47, lateral * 0.492), g)
      pos.y =
        mix(pos.y, -0.047, g) +
        f.walk * 0.061 * Math.sin(2 * f.stride) +
        0.18 * f.win -
        0.265 * f.recoil -
        0.19 * f.stun
      pos.y -= fatigue(f, s, 'Arm') * 0.215 * (1 - g) * (1 - ext) + 0.13 * k
      pos.x += s * 0.24 * k
      const glimpse = robot.glimpse?.(f, s, t)
      if (glimpse) pos.add(glimpse)
      else {
        pos.y -= load * (scoop ? 0.483 : 0.163)
        pos.x += s * 0.145 * load
      }
      const chest = a?.type === 'cross'
      const throwHeight = chest ? -0.259 : scoop ? 0.461 : 0.349
      const aimed = chest && a.targetPart?.endsWith('Arm')
      const aimX = aimed ? (a.targetPart === 'leftArm' ? 0.55 : -0.55) : s * 0.115
      pos.lerp(V(aimX, throwHeight - (aimed ? 0.15 : 0), -clamp(dist - 1.286, 1.32, 2.613)), ext)
      pos.y -= scoop && !glimpse ? 0.47 * Math.sin(ext * PI) : 0
      pos.y -= f.fall * 1.56
      const start = V(s * (lateral * 0.91 + 0.293) * (1 - ext * 0.32), -1.176 + ext * 0.301, -0.443)
      const delta = pos.clone().sub(start)
      const face = new T.Matrix4().makeBasis(V(0, 0, -1), V(0, 1, 0), V(1, 0, 0))
      const rot = new T.Quaternion().setFromRotationMatrix(face)
      const pivot = delta.clone().applyQuaternion(rot.clone().invert())
      const q = new T.Quaternion().setFromEuler(
        new T.Euler(
          Math.atan2(pivot.z, Math.hypot(pivot.x, pivot.y)),
          0,
          -Math.atan2(pivot.x, pivot.y),
          'ZXY',
        ),
      )
      forearm.position.copy(start)
      forearm.quaternion.copy(rot).multiply(q)
      forearm.scale.set(1, delta.length() / 0.98, 1)
      hand.position.copy(pos)
      hand.quaternion
        .copy(rot)
        .multiply(
          new T.Quaternion().setFromEuler(
            new T.Euler(
              s * (0.235 - 0.24 * ext),
              s * (0.16 + 0.48 * ext),
              -0.25 - ext * (scoop ? 0.03 : 1.065),
              'ZXY',
            ),
          ),
        )
    }
  }
  return { pose, base }
}

// Solve contact after both torsos and guards are posed. Convert back to each rig for elbow IK.
export function solveArms(robots, fs, showcase) {
  const hands = []
  if (!showcase) for (let i = 0; i < 2; i++) resolveKick(robots[i], robots[1 - i], fs[i], fs[1 - i])
  for (let i = 0; i < 2; i++) {
    const r = robots[i],
      o = robots[1 - i],
      f = fs[i],
      other = fs[1 - i]
    r.root.updateWorldMatrix(true, false)
    for (const side of r.sides) {
      const { s, fist, ext } = side,
        w = fist.position
      const a = f.attack,
        op = other.attack
      const incoming = op?.type === 'lowKick' ? 0 : op?.extend || 0
      if (!showcase && !f.fall && !f.win) {
        const idleLimit = Math.max(0.91, f.target * 0.5 - 0.429) + f.guard * 0.145
        w.x = Math.min(w.x, idleLimit)
        // Let an incoming punch pass the outside glove if this fighter isn't blocking.
        if (defense(f) !== 'guarding') {
          w.z += s * incoming * (1 - ext) * 0.25
          w.y -= 0.112 * incoming * (1 - ext)
        }
        if (ext > 0) {
          const chest = a.type === 'cross',
            upper = a.type === 'upper'
          const guarded = a.hit ? a.blocked : defense(other) === 'guarding'
          const proxy = chest ? o.torso : o.head
          const aimArm = chest && a.targetPart?.endsWith('Arm')
          const arm = aimArm ? o.sides[a.targetPart === 'leftArm' ? 1 : 0] : null
          const p = guarded
            ? (o.brace?.(chest) ?? V(1.433 + other.guard * 0.039, chest ? 2.761 : 3.18, 0))
            : proxy.localToWorld(chest ? V(0.665, 1.097, 0.012) : (o.chin?.clone() ?? V(0.381, 0.001, 0)))
          if (aimArm) {
            // Reach the outer forearm at its hydraulic cuff. Recreate the
            // opposing elbow prior to solving the hands so the selected
            // arm can react even in a simultaneous exchange.
            const wrist = arm.fist.position
            const joint = elbow(arm.anchor, wrist, V(-0.12, -1, arm.s * 0.44), 0.854, 0.979)
            p.copy(joint).lerp(wrist, 0.495)
            p.x += 0.277
            o.root.localToWorld(p)
          } else if (guarded) o.root.localToWorld(p)
          if (r.swing) p.copy(touch(a, p))
          r.root.worldToLocal(p)
          const rHand = fist.scale.x * (upper ? 0.332 : 0.379)
          const tx = clamp(p.x - rHand, 1.145, upper ? 2.207 : 2.566)
          const away = other.evade * other.strafe
          const lateral = mix(s * 0.082, r.base.scale.z * 0.39, clamp(incoming * 2))
          const target = V(tx, p.y + (upper ? -0.095 : -0.028), lateral - away * 0.53)
          if (aimArm) target.z = p.z
          else if (guarded) target.z = s * 0.254
          w.lerp(target, ext)
          if (r.swing) {
            // A paw comes in on its own arc and carries on through after it lands.
            w.add(r.swing(a, s))
            w.x = Math.max(w.x, 0.94 * clamp(ext * 2.4))
          } else {
            if (guarded && upper) w.z += s * 0.28 * Math.sin(PI * ext)
            if (upper) w.y -= Math.sin(PI * ext) * 0.451
            // Keep the glove outside its own collar.
            w.x = Math.max(w.x, 0.94)
          }
        }
      }
      hands.push({ i, side, p: r.root.localToWorld(w.clone()), radius: fist.scale.x * 0.383 })
    }
  }
  // Project overlapping glove pairs apart in world space, giving the moving arm priority.
  const shells = robots.flatMap((r, idx) => [
    { p: r.head.localToWorld(V(0.034, 0.008, 0)), radius: 0.368 },
    { p: r.torso.localToWorld(V(0.105, 1.09, 0)), radius: 0.548 },
    { p: r.torso.localToWorld(V(0.077, 0.685, 0)), radius: 0.416 },
  ])
  for (let k = 0; k < 8; k++) {
    for (const h of hands)
      for (const shell of shells) {
        const dist = h.p.distanceTo(shell.p)
        if (dist < h.radius + shell.radius) {
          const n = h.p.clone().sub(shell.p).normalize()
          h.p.addScaledVector(n, h.radius + shell.radius - dist)
        }
      }
    for (let a = 0; a < hands.length; a++)
      for (let b = a + 1; b < hands.length; b++) {
        const h = hands[a],
          g = hands[b],
          d = h.p.clone().sub(g.p)
        const l = d.length(),
          overlap = h.radius + g.radius - l
        if (overlap <= 0) continue
        if (l < 0.0001) d.set(0, 0, 1)
        else d.divideScalar(l)
        const weight = 0.5 + 0.35 * (g.side.ext - h.side.ext)
        h.p.addScaledVector(d, overlap * weight)
        g.p.addScaledVector(d, -overlap * (1 - weight))
      }
  }
  for (const h of hands) h.side.fist.position.copy(robots[h.i].root.worldToLocal(h.p))
  for (const r of robots) r.connect()
}
