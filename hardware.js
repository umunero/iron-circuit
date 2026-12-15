// Machined details share the parent part's vertex buffers, wear and transforms.
// All lengths here are local to the rigid part. Hoses terminate on that same part.
import * as T from 'three'
import { black, rubber, steel, graphite, silver, chrome, metal, V, PI } from './metal.js'

const bronze = metal(0xb67a42, 0.86, 0.29)
const steelBlue = metal(0x72849b, 0.83, 0.35)
const jacket = metal(0x151822, 0.24, 0.48)
const amber = metal(0xe79f22, 0.39, 0.4)

function socket(p, x, y, z, s, r = 0.022) {
  p.cyl(rubber, x, y, z, r, 0.014, 'z', 8)
  p.cyl(silver, x, y, z + 0.008 * s, r * 0.72, 0.012, 'z', 6)
  p.cyl(black, x, y, z + 0.014 * s, r * 0.35, 0.003, 'z', 6)
}

function line(p, mat, r, pts) {
  const path = new T.CatmullRomCurve3(pts.map((pt) => V(...pt)))
  p.addShape(new T.TubeGeometry(path, 8, r, 6, false), mat)
}

// Socket head retaining screws and a wear indicator on each rotary bearing.
export function bearing(p, x, y, z, s, r) {
  const n = r > 0.16 ? 6 : 4
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * 2 * PI) / n
    const dx = Math.cos(a) * r * 0.665,
      dy = Math.sin(a) * r * 0.665
    p.cyl(i === 0 ? bronze : steelBlue, x + dx, y + dy, z + 0.063 * s, 0.105 * r, 0.012, 'z', 6)
  }
  p.cyl(black, x, y, z + 0.09 * s, r * 0.131, 0.014, 'z', 6)
}

export function harness(p, s) {
  // Flexible feed and a polished shock piston on either side of the core.
  line(p, jacket, 0.042, [
    [-0.22, 0.78, s * 0.455],
    [-0.305, 0.606, s * 0.48],
    [-0.283, 0.37, s * 0.425],
    [-0.135, 0.255, s * 0.34],
  ])
  line(p, bronze, 0.024, [
    [-0.15, 0.8, s * 0.5],
    [-0.223, 0.603, s * 0.506],
    [-0.213, 0.363, s * 0.46],
    [-0.067, 0.252, s * 0.358],
  ])
  p.rod(chrome, [0.1, 0.236, s * 0.354], [0.035, 0.822, s * 0.514], 0.044)
  p.rod(steel, [0.067, 0.51, s * 0.43], [0.03, 0.825, s * 0.51], 0.066)
  for (const [y, mat] of [
    [0.296, steel],
    [0.5, bronze],
    [0.54, chrome],
    [0.668, rubber],
  ]) {
    const t = (y - 0.236) / 0.586,
      x = 0.1 - 0.065 * t,
      z = 0.354 + 0.16 * t
    p.rod(mat, [x, y, s * z], [x - 0.004, y + 0.032, s * (z + 0.01)], 0.072, 10)
  }
}

export function radiator(p) {
  // The grille belongs to the back plate and ejects with it.
  for (const s of [-1, 1]) {
    p.box(rubber, -0.662, 1.235, 0.173 * s, 0.028, 0.36, 0.271, 0.012, 0, 0, -0.12)
    for (let j = 0; j < 6; j++)
      p.box(
        steelBlue,
        -0.695 + j * 0.0065,
        1.105 + j * 0.052,
        0.173 * s,
        0.044,
        0.024,
        0.222,
        0,
        0,
        0,
        -0.31,
      )
    p.box(bronze, -0.666, 1.25, 0.304 * s, 0.024, 0.37, 0.019, 0, 0, 0, -0.12)
  }
}

export function pauldron(p, s, model) {
  if (model === 2) {
    // Swept racing cowl with a recessed intake over the rotary bearing.
    p.box(rubber, -0.15, 0.309, s * 0.341, 0.26, 0.072, 0.042, 0.012, 0, 0, -0.26)
    for (let i = -1; i <= 1; i++)
      p.box(steelBlue, -0.15 + 0.057 * i, 0.308 - 0.014 * i, s * 0.366, 0.026, 0.061, 0.02, 0, 0, 0, -0.43)
    return
  }
  const heavy = model % 2 === 1,
    z = heavy ? 0.596 : 0.577
  const x = heavy ? 0.29 : 0.244
  // A raised seam follows the angle of the armor's lower lip.
  p.box(rubber, 0, heavy ? 0.01 : 0.022, s * (z - 0.003), heavy ? 0.708 : 0.58, 0.02, 0.023, 0)
  p.box(steelBlue, 0, heavy ? 0.023 : 0.035, s * (z + 0.002), heavy ? 0.66 : 0.535, 0.009, 0.015)
  for (const d of [-1, 1]) {
    if (d === -1 && model === 1) continue
    const px = d === 1 ? x : -x - (heavy ? 0.015 : 0.018)
    socket(p, px, 0.061, s * z, s, 0.024)
    socket(p, px, heavy ? 0.202 : 0.238, s * (z - (heavy ? 0 : 0.006)), s, 0.022)
  }
  // Two oblique vents on the upper bevel, with inset steel louvers.
  const h = heavy ? 0.307 : 0.317,
    depth = heavy ? 0.491 : 0.466
  const rake = (heavy ? -0.47 : -0.68) * s
  for (const d of [-1, 1]) {
    p.box(graphite, 0.149 * d, h, s * depth, 0.254, 0.084, 0.027, 0.013, rake)
    p.box(black, 0.149 * d, h + 0.004, s * (depth + 0.009), 0.221, 0.059, 0.027, 0.012, rake)
    for (let i = -1; i <= 1; i++)
      p.box(
        steelBlue,
        0.149 * d + i * 0.051,
        h + 0.015,
        s * (depth + 0.022),
        0.019,
        0.056,
        0.011,
        0,
        rake,
        0,
        -0.18,
      )
  }
  if (heavy) {
    p.box(graphite, 0.011, -0.091, s * 0.521, 0.427, 0.102, 0.062, 0.012)
    if (model === 1)
      for (let j = 0; j < 4; j++)
        p.box(steelBlue, -0.123 + j * 0.083, -0.091, s * 0.555, 0.057, 0.028, 0.011)
  }
}

// Recessed shaft sockets are hidden by the adjacent component until a joint separates.
export function flange(p, x, y, s, r) {
  for (const [mat, h, k] of [
    [steel, -0.02, 1],
    [steelBlue, -0.003, 0.91],
    [black, 0.006, 0.68],
    [bronze, 0.012, 0.48],
    [rubber, 0.019, 0.32],
  ]) {
    p.cyl(mat, x, y + h * s, 0, r * k, 0.016, 'y', 12)
  }
  for (let i = 0; i < 6; i++) {
    const a = (PI * i) / 3
    p.cyl(
      i === 0 ? bronze : chrome,
      x + r * 0.8 * Math.cos(a),
      y + 0.009 * s,
      r * 0.8 * Math.sin(a),
      r * 0.086,
      0.012,
      'y',
      6,
    )
  }
}

export function servo(p, s) {
  flange(p, 0, 0.02, -1, 0.209)
  line(p, jacket, 0.031, [
    [-0.154, 0.157, s * 0.156],
    [-0.221, 0.292, s * 0.237],
    [-0.254, 0.507, s * 0.262],
    [-0.166, 0.698, s * 0.151],
  ])
  p.box(silver, -0.238, 0.389, s * 0.254, 0.068, 0.049, 0.041, 0.009)
  p.box(steelBlue, 0.103, 0.434, s * 0.233, 0.176, 0.251, 0.062, 0.017)
  p.box(black, 0.103, 0.434, s * 0.269, 0.134, 0.166, 0.036, 0.01)
  for (let i = -1; i <= 1; i++)
    p.box(i === 1 ? bronze : silver, 0.103, 0.437 + i * 0.046, s * 0.29, 0.103, 0.019, 0.011)
  p.cyl(graphite, 0, 0.675, 0, 0.241, 0.051, 'y', 12)
  p.cyl(bronze, 0, 0.691, 0, 0.244, 0.014, 'y', 12)
}

export function cuff(p, s, cover) {
  flange(p, 0, 0.849, 1, 0.204)
  flange(p, 0, 0.059, -1, 0.199)
  for (const [y, r, h, m] of [
    [0.19, 0.263, 0.037, black],
    [0.209, 0.266, 0.013, bronze],
    [0.72, 0.273, 0.051, graphite],
    [0.742, 0.256, 0.015, chrome],
    [0.783, 0.229, 0.062, black],
    [0.8, 0.237, 0.02, steelBlue],
  ])
    p.cyl(m, 0, y, 0, r, h, 'y', 16)
  for (let i = 0; i < 10; i++) {
    const a = (2 * PI * i) / 10
    p.box(steelBlue, Math.sin(a) * 0.28, 0.707, Math.cos(a) * 0.28, 0.077, 0.059, 0.023, 0, 0, a)
  }
  for (const x of [-0.191, 0.16]) for (const y of [0.343, 0.53]) socket(cover, x, y, 0.329 * s, s, 0.019)
  // Three knurled gauges on the inner forearm visible in first person.
  cover.box(steel, -0.024, 0.42, -s * 0.303, 0.312, 0.208, 0.037, 0.016)
  cover.box(rubber, -0.025, 0.42, -s * 0.326, 0.271, 0.135, 0.022, 0.008)
  for (const i of [-1, 0, 1])
    cover.box(
      i === -1 ? bronze : steelBlue,
      -0.024 + i * 0.071,
      0.42,
      -s * 0.339,
      0.039,
      0.113,
      0.021,
      0,
      0,
      0,
      -0.23,
    )
  for (const i of [-1, 1]) cover.box(black, -0.015, 0.437 + i * 0.139, s * 0.308, 0.392, 0.012, 0.02)
}

export function knuckles(p, s) {
  flange(p, 0, -0.266, -1, 0.153)
  // Knuckle hinge, return spring cover and an inspection mark on the pinky side.
  p.cyl(black, 0.164, 0.19, 0.307 * s, 0.086, 0.043, 'z', 12)
  p.cyl(steelBlue, 0.164, 0.19, 0.329 * s, 0.069, 0.031, 'z', 10)
  socket(p, 0.164, 0.19, 0.346 * s, s, 0.042)
  p.box(steel, 0.134, 0.032, 0.308 * s, 0.076, 0.108, 0.036, 0.009, 0, 0, 0.3)
  p.box(rubber, -0.036, -0.102, 0.345 * s, 0.304, 0.061, 0.023, 0.009)
  for (let i = 0; i < 5; i++)
    p.box(
      i === 0 ? amber : steelBlue,
      -0.127 + i * 0.046,
      -0.102,
      0.358 * s,
      0.029,
      0.044,
      0.015,
      0,
      0,
      0,
      -0.35,
    )
  for (const x of [-0.183, 0.063]) for (const y of [-0.009, 0.148]) socket(p, x, y, 0.356 * s, s, 0.017)
}

export function runningGear(thigh, shin, foot, s, cover) {
  flange(thigh, 0, -0.23, -1, 0.157)
  flange(shin, 0, 0.016, -1, 0.201)
  flange(shin, 0, 0.776, 1, 0.19)
  flange(foot, 0, 0.119, 1, 0.154)
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1]) {
      const x = -0.219 + i * 0.117
      foot.box(graphite, x, -0.28, 0.161 * s, 0.084, 0.01, 0.153, 0, 0, 0, 0)
      foot.cyl(steel, x, -0.282, 0.161 * s, 0.027, 0.007, 'y', 6)
    }
  thigh.cyl(black, 0, 0.537, 0, 0.232, 0.071, 'y', 12)
  thigh.cyl(steelBlue, 0, 0.555, 0, 0.239, 0.021, 'y', 12)
  // Knee lift cylinder, return line and swaged ferrules.
  thigh.cyl(chrome, -0.132, 0.406, 0.271 * s, 0.043, 0.416, 'y', 10)
  thigh.cyl(steel, -0.132, 0.314, 0.271 * s, 0.059, 0.25, 'y', 10)
  thigh.cyl(bronze, -0.132, 0.439, 0.271 * s, 0.063, 0.033, 'y', 10)
  thigh.cyl(steelBlue, -0.132, 0.212, 0.271 * s, 0.063, 0.028, 'y', 10)
  line(thigh, jacket, 0.024, [
    [-0.147, 0.173, 0.231 * s],
    [-0.213, 0.254, 0.277 * s],
    [-0.224, 0.431, 0.245 * s],
    [-0.174, 0.538, 0.173 * s],
  ])
  for (const x of [-0.009, 0.239]) for (const y of [0.221, 0.428]) socket(thigh, x, y, 0.287 * s, s, 0.021)
  for (const x of [0.086, 0.16])
    cover.box(black, x, 0.398, 0.262 * s, 0.029, 0.277, 0.031, 0.006, 0, 0, -0.107)
  cover.box(steelBlue, 0.129, 0.359, s * 0.278, 0.135, 0.05, 0.025, 0.009)
  shin.cyl(graphite, 0, 0.599, 0, 0.251, 0.051, 'y', 12)
  shin.cyl(steelBlue, 0, 0.62, 0, 0.247, 0.021, 'y', 12)
  for (const x of [-0.226, -0.051]) socket(cover, x, 0.249, s * 0.288, s, 0.017)
  // A segmented elastomer outsole with a continuous metal mounting rail.
  for (let i = 0; i < 7; i++) {
    const x = -0.219 + i * 0.117
    foot.box(rubber, x, -0.229, 0, 0.098, 0.112, 0.605, 0.019)
    foot.box(steelBlue, x, -0.198, 0.304 * s, 0.074, 0.028, 0.012)
  }
  foot.box(graphite, 0.374, -0.057, 0.288 * s, 0.214, 0.065, 0.024, 0.007, 0, 0, -0.085)
  for (const x of [0.305, 0.439]) socket(foot, x, -0.057, s * 0.304, s, 0.021)
  for (let i = -1; i <= 1; i++) foot.box(steelBlue, 0.607, -0.075, 0.083 * i, 0.022, 0.074, 0.046, 0.006)
}

// Forge a tapered casting from superelliptical sections, with normals blended
// across each rolled face and a hard break where the stamping is trimmed.
export function pressed(p, m, rings, squareness = 0.82, n = 16) {
  const pos = [],
    uv = [],
    ix = []
  const coord = (v) => Math.sign(v) * Math.pow(Math.abs(v), squareness)
  for (const [j, [y, dx, dz, x = 0, z = 0]] of rings.entries()) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * PI) / n,
        k = j * n + i,
        h = j * n + ((i + 1) % n)
      pos.push(x + dx * coord(Math.cos(a)), y, z + dz * coord(Math.sin(a)))
      uv.push(i / n, j / (rings.length - 1))
      if (j > 0) ix.push(k - n, k, h, h, h - n, k - n)
    }
  }
  for (const cap of [0, rings.length - 1]) {
    const first = pos.length / 3
    for (let i = 0; i < n; i++) {
      const k = 3 * (cap * n + i)
      pos.push(...pos.slice(k, k + 3))
      uv.push(0.5 + 0.48 * Math.cos((i * 2 * PI) / n), 0.5 + 0.48 * Math.sin((i * 2 * PI) / n))
    }
    for (let i = 1; i < n - 1; i++)
      if (cap) ix.push(first, first + i + 1, first + i)
      else ix.push(first, first + i, first + i + 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  p.addShape(g, m)
}

export function mask(p, crown, M, S, H, L, bright, model) {
  const bulky = model === 1 || model === 3,
    visor = model === 3,
    light = model === 2
  const w = bulky ? 0.315 : 0.28,
    setback = light ? -0.074 : -0.026
  // Exposed cheek frame over a neck swivel and shaved cast cranium.
  pressed(
    p,
    graphite,
    [
      [-0.31, 0.139, 0.142, 0.068],
      [-0.25, 0.219, w * 0.71, 0.058],
      [-0.119, 0.307, w, 0.035],
      [0.07, 0.313, w],
      [0.199, 0.239, w * 0.9, -0.044],
      [0.26, 0.154, w * 0.62, -0.052],
    ],
    0.82,
  )
  pressed(
    p,
    rubber,
    [
      [-0.075, 0.333, w, 0.074],
      [0.059, 0.345, w + 0.009, 0.063],
      [0.147, 0.302, w * 0.96, 0.036],
    ],
    0.72,
  )
  pressed(
    crown,
    steel,
    [
      [0.086, 0.371, w + 0.018, setback],
      [0.122, 0.389, w + 0.03, setback],
      [0.151, 0.376, w + 0.027, setback],
    ],
    0.8,
  )
  pressed(
    crown,
    model === 0 ? S : M,
    [
      [0.115, 0.39, w + 0.031, setback],
      [0.151, 0.391, w + 0.029, setback],
      [0.241, 0.302, w * 0.95, setback - 0.032],
      [0.312, 0.199, w * 0.69, setback - 0.033],
      [0.343, 0.077, w * 0.38, setback - 0.042],
    ],
    bulky ? 0.69 : 0.91,
  )
  // The edges of the central ridge expose the raw metal under the finish.
  for (const d of [-1, 1]) {
    line(crown, steelBlue, 0.016, [
      [0.312 + setback, 0.179, d * 0.09],
      [0.145 + setback, 0.298, d * 0.124],
      [-0.038 + setback, 0.335, d * 0.123],
      [-0.262 + setback, 0.251, d * 0.096],
      [-0.353 + setback, 0.136, d * 0.061],
    ])
    crown.box(black, 0.179, 0.133, d * (w - 0.023), 0.157, 0.04, 0.042, 0.006, 0, d * 0.42, -0.089)
    for (let i = -1; i <= 1; i++)
      crown.box(
        silver,
        0.172 + 0.033 * i,
        0.143,
        d * (w - 0.006 - 0.017 * i),
        0.012,
        0.039,
        0.018,
        0,
        0,
        d * 0.42,
        -0.15,
      )
  }
  if (light) {
    for (const s of [-1, 1]) {
      crown.box(H, -0.191, 0.235, 0.181 * s, 0.369, 0.07, 0.058, 0.021, 0, 0.18 * s, 0.18)
      crown.box(graphite, -0.261, 0.146, 0.208 * s, 0.281, 0.056, 0.091, 0.018, 0, 0.31 * s, 0.17)
    }
  } else if (bulky) {
    for (const s of [-1, 1])
      crown.box(model === 3 ? H : steel, -0.035, 0.312, s * 0.089, 0.385, 0.076, 0.067, 0.024, 0, 0, -0.087)
    crown.box(M, 0.327, 0.151, 0, 0.121, 0.127, 0.115, 0.025, 0, 0, 0.39)
  } else {
    line(crown, M, 0.04, [
      [0.323, 0.17, 0],
      [0.198, 0.268, 0],
      [-0.019, 0.327, 0],
      [-0.239, 0.281, 0],
      [-0.366, 0.156, 0],
    ])
  }

  // Deep binocular optics with sloped armored brows. Onyx uses a single
  // recessed focus assembly behind the bars.
  for (const s of [-1, 1]) {
    const width = w * s
    if (!visor) {
      const eyeX = 0.36,
        eyeY = 0.013,
        eyeZ = (light ? 0.136 : 0.138) * s
      for (const [mat, dx, r] of [
        [steel, 0, 0.092],
        [rubber, 0.016, 0.078],
        [bronze, 0.03, 0.066],
        [L, 0.038, 0.039],
        [black, 0.043, 0.028],
        [bright, 0.05, 0.023],
      ]) {
        p.cyl(mat, eyeX + dx, eyeY, eyeZ, r, 0.019, 'x', 14)
      }
      p.box(
        model === 0 ? S : M,
        0.398,
        0.089,
        0.143 * s,
        0.11,
        bulky ? 0.086 : 0.067,
        0.297,
        0.015,
        -0.252 * s,
        0.18 * s,
        -0.217,
      )
      p.box(steelBlue, 0.414, 0.061, 0.143 * s, 0.057, 0.018, 0.255, 0, -0.24 * s, 0.15 * s)
      p.box(M, 0.281, 0.094, 0.241 * s, 0.188, 0.054, 0.081, 0.017, -0.17 * s, 0.431 * s, -0.14)
      p.box(black, 0.254, 0.008, 0.245 * s, 0.185, 0.093, 0.091, 0.021, -0.17 * s, 0.463 * s)
      p.box(L, 0.283, 0.021, 0.278 * s, 0.117, 0.021, 0.027, 0, -0.09 * s, 0.555 * s, -0.17)
      if (!light) {
        p.box(rubber, 0.402, -0.038, 0.14 * s, 0.053, 0.06, 0.226, 0.011, -0.16 * s, 0.09 * s)
        p.box(L, 0.43, 0.019, 0.138 * s, 0.019, 0.034, 0.164, 0.004, -0.19 * s, 0.162 * s)
        p.box(bright, 0.442, 0.02, 0.119 * s, 0.009, 0.012, 0.061, 0, -0.19 * s, 0.162 * s)
      }
    }
    p.rod(M, [0.044, 0.095, width + 0.002 * s], [0.193, 0.068, width + 0.004 * s], 0.03, 8)
    // Side-mounted ear bearing and exposed conduits into the jaw.
    for (const [mat, z, r] of [
      [black, 0.005, 0.147],
      [M, 0.031, 0.138],
      [steel, 0.046, 0.106],
      [rubber, 0.061, 0.083],
      [bronze, 0.071, 0.056],
      [steelBlue, 0.078, 0.04],
    ]) {
      p.cyl(mat, -0.111, 0.003, width + z * s, r, 0.037, 'z', 16)
    }
    socket(p, -0.111, 0.003, width + 0.093 * s, s, 0.035)
    for (let i = 0; i < 6; i++)
      socket(
        p,
        -0.111 + 0.123 * Math.cos((i * PI) / 3),
        0.003 + 0.123 * Math.sin((i * PI) / 3),
        width + 0.047 * s,
        s,
        0.014,
      )
    line(p, jacket, 0.031, [
      [-0.215, 0.075, width],
      [-0.307, -0.056, width],
      [-0.185, -0.193, width],
      [-0.018, -0.241, width * 0.69],
    ])
    line(p, bronze, 0.017, [
      [-0.203, -0.037, width + 0.022 * s],
      [-0.195, -0.151, width + 0.014 * s],
      [-0.057, -0.219, width * 0.88],
      [0.102, -0.2, width * 0.74],
    ])
    p.rod(steel, [0.013, 0.024, width * 0.97], [0.179, -0.196, width * 0.79], 0.055)
    p.rod(chrome, [0.056, -0.054, width + 0.009 * s], [0.171, -0.21, width * 0.88], 0.026)
    p.box(M, 0.199, -0.121, width * 0.896, 0.201, 0.103, 0.085, 0.029, 0, s * 0.289, -0.54)
    p.cyl(steel, 0.091, -0.068, width, 0.063, 0.064, 'z', 10)
    socket(p, 0.091, -0.068, width + 0.033 * s, s, 0.032)
    p.rod(steelBlue, [0.084, -0.07, width + 0.027 * s], [0.291, -0.201, width * 0.833], 0.024)
  }
  if (visor) {
    for (const [mat, x, r] of [
      [steel, 0.367, 0.144],
      [rubber, 0.388, 0.122],
      [H, 0.399, 0.097],
      [L, 0.421, 0.076],
      [black, 0.43, 0.061],
      [bright, 0.442, 0.033],
    ])
      p.cyl(mat, x, 0.039, 0, r, 0.027, 'x', 16)
    for (const s of [-1, 1]) p.rod(steelBlue, [0.427, 0.148, 0.172 * s], [0.406, -0.12, 0.2 * s], 0.019)
  } else {
    p.box(steel, 0.382, -0.009, 0, 0.085, 0.177, 0.074, 0.024, 0, 0, 0.24)
  }
  flange(p, 0, -0.318, -1, 0.137)
  const taper = bulky ? 0.96 : 0.8
  // A bowed steel cage over a recessed bank of oil cooler vanes.
  pressed(
    p,
    black,
    [
      [-0.299, 0.117, 0.098 * taper, 0.206],
      [-0.25, 0.182, 0.19 * taper, 0.196],
      [-0.1, 0.166, 0.214 * taper, 0.202],
      [-0.065, 0.126, 0.166, 0.204],
    ],
    0.69,
  )
  for (let i = -3; i <= 3; i++)
    p.box(
      i % 2 === 0 ? graphite : steelBlue,
      0.383 - 0.0037 * i * i,
      -0.182,
      i * 0.048 * taper,
      0.033,
      0.157,
      0.025,
      0.005,
      0,
      i * 0.091,
      0.08,
    )
  for (const y of light ? [-0.248, -0.168] : [-0.255, -0.169, -0.091]) {
    line(p, bulky ? steelBlue : silver, 0.016, [
      [0.196, y + 0.045, -w * 0.88],
      [0.362, y + 0.007, -0.196 * taper],
      [0.423, y, 0],
      [0.362, y + 0.007, 0.196 * taper],
      [0.196, y + 0.045, w * 0.88],
    ])
  }
  for (const s of [-1, 1]) {
    if (model === 1) {
      p.box(M, 0.341, -0.206, 0.179 * s, 0.125, 0.185, 0.091, 0.022, 0, s * 0.38, 0.16)
      p.cyl(steel, 0.362, -0.188, s * 0.22, 0.046, 0.038, 'z', 12)
      socket(p, 0.362, -0.188, s * 0.238, s, 0.027)
    }
    p.rod(
      model === 1 ? M : steel,
      [0.389, -0.091, s * 0.172 * taper],
      [0.373, -0.258, s * 0.164 * taper],
      0.02,
      8,
    )
  }
  pressed(
    p,
    M,
    [
      [-0.328, 0.075, 0.105 * taper, 0.237],
      [-0.293, 0.15, 0.17 * taper, 0.231],
      [-0.271, 0.154, 0.17 * taper, 0.231],
    ],
    0.58,
  )
}

// Havoc's single cast jaw shield is bolted to both cheek pivots, with an
// inset slatted air intake and two armored temple flanges.
export function heavyMask(p, crown, M, H, S, light) {
  pressed(
    p,
    M,
    [
      [-0.318, 0.061, 0.117, 0.324],
      [-0.28, 0.102, 0.174, 0.327],
      [-0.148, 0.137, 0.235, 0.304],
      [-0.081, 0.142, 0.228, 0.293],
      [-0.058, 0.108, 0.198, 0.298],
    ],
    0.55,
  )
  for (const s of [-1, 1]) {
    p.box(steel, 0.344, -0.119, 0.207 * s, 0.157, 0.136, 0.069, 0.016, -0.08 * s, 0.33 * s, 0.42)
    p.box(H, 0.372, -0.14, 0.218 * s, 0.118, 0.04, 0.078, 0.012, 0, 0.36 * s, 0.416)
    p.rod(graphite, [0.337, -0.216, 0.21 * s], [0.06, -0.116, 0.297 * s], 0.029, 10)
    p.rod(bronze, [0.331, -0.223, 0.206 * s], [0.234, -0.189, 0.24 * s], 0.034, 10)
    p.cyl(silver, 0.4, -0.112, 0.194 * s, 0.024, 0.026, 'z', 6)
    p.cyl(black, 0.4, -0.112, 0.208 * s, 0.011, 0.026, 'z', 6)
    crown.box(M, -0.129, 0.181, s * 0.31, 0.363, 0.184, 0.09, 0.031, 0.33 * s, 0.17 * s, 0.13)
    for (let j = 0; j < 4; j++)
      crown.box(
        black,
        -0.24 + 0.052 * j,
        0.206,
        0.362 * s,
        0.019,
        0.092,
        0.013,
        0,
        0.27 * s,
        0.17 * s,
        -0.21,
      )
  }
  p.box(graphite, 0.437, -0.171, 0, 0.033, 0.146, 0.252, 0.011, 0, 0, -0.042)
  for (let j = 0; j < 4; j++)
    p.box(j === 0 ? H : steelBlue, 0.456, -0.22 + j * 0.033, 0, 0.026, 0.014, 0.219, 0.004, 0, 0, -0.1)
  crown.box(M, 0.209, 0.198, 0, 0.268, 0.126, 0.327, 0.037, 0, 0, -0.34)
  crown.box(S, 0.28, 0.193, 0, 0.173, 0.105, 0.103, 0.024, 0, 0, -0.42)
  p.box(black, 0.431, 0.012, 0, 0.044, 0.064, 0.338, 0.007)
  p.box(light, 0.455, 0.011, 0, 0.014, 0.021, 0.321, 0.004)
}
