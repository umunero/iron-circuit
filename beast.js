import * as T from 'three'
import { Pelt, blend, egg, flexShadow, limbShape, mirror, mount, plateGeometry } from './fur.js'
import { V, PI, clamp, mix, badge, steel, silver, graphite } from './metal.js'

// The furry cast. Each animal uses the same joints, limb lengths and removable
// armor slots as the robots, so contact and damage are shared. prowl.js moves them.
const col = (hex) => new T.Color(hex)
export const animals = [
  {
    // Vector: wolf
    fur: 0x68839b, pale: 0xe9edef, dark: 0x2b3a4b, eye: 0xffb51f, inner: 0xb98d92, nose: 0x15181d,
    cloth: 0x1268c4, trim: 0xe8f3ff, len: 0.075, ruff: 0.15,
    head: { muzzle: 0.375, girth: 0.12, cheek: 0.165, skull: 0.325 },
  },
  {
    // Havoc: tiger
    fur: 0xe0651c, pale: 0xfbeedb, dark: 0x1a110e, eye: 0xb7e23c, inner: 0xd99a8c, nose: 0xb4584e,
    cloth: 0xb81420, trim: 0xffd06a, len: 0.05, ruff: 0.08,
    head: { muzzle: 0.19, girth: 0.165, cheek: 0.205, skull: 0.345 },
  },
  {
    // Volt: fennec fox
    fur: 0xe9b04e, pale: 0xfff6e2, dark: 0x6d3d16, eye: 0x35c9a5, inner: 0xe8a894, nose: 0x1b1412,
    cloth: 0xf08c00, trim: 0x1b1b22, len: 0.07, ruff: 0.15,
    head: { muzzle: 0.31, girth: 0.09, cheek: 0.17, skull: 0.315 },
  },
  {
    // Onyx: bear
    fur: 0x57407a, pale: 0xc3a9d8, dark: 0x271a38, eye: 0xff9a2e, inner: 0x9b7aae, nose: 0x120d18,
    cloth: 0x6424cf, trim: 0xf2d98a, len: 0.085, ruff: 0.11,
    head: { muzzle: 0.19, girth: 0.15, cheek: 0.215, skull: 0.36 },
  },
]
const step = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

export function beastParts(root, rig, model, alt, { M, S, H, L, bright }) {
  const spec = animals[model]
  const tone = (hex, k = 0.62) => (alt ? col(hex).lerp(col(0xdfe5ea), k) : col(hex))
  const fur = tone(spec.fur),
    pale = tone(spec.pale, 0.3),
    dark = tone(spec.dark, 0.25),
    cloth = col(alt ? 0xc9ced4 : spec.cloth),
    trim = col(alt ? spec.cloth : spec.trim)
  const wrap = col(0xe9e3d6),
    claw = col(0xe8dfca),
    pad = col(model === 1 ? 0xb4685c : 0x2b2326)
  const tiger = model === 1
  const down = V(0, -0.75, 0),
    along = V(0, 0.75, 0)
  const plate = (part, m, sdf, shape) => part.addShape(plateGeometry(sdf, shape), m)
  // Everything that moves on its own within a body part.
  const nodes = { ears: [], lids: [], jaw: new T.Group(), tail: new T.Group(), bend: { value: new T.Vector4() } }
  // Broken bands with a wandering edge. `v` runs along the body, `w` around it.
  const stripe = (v, w, count) => {
    const wave = Math.sin(v * count + 0.9 * Math.sin(w * 3.1) + 0.5 * Math.sin(w * 7.3 + v * 5))
    return step(0.42, 0.68, wave)
  }
  const mark = (c, v, w, count, amount = 1) => (tiger ? c.lerp(dark, stripe(v, w, count) * amount) : c)

  function hips() {
    const p = new Pelt(root)
    const shape = blend(
      0.2,
      egg([-0.02, 0.05, 0], [0.28, 0.24, 0.42]),
      ...mirror((s) => egg([-0.05, -0.08, s * 0.27], [0.26, 0.22, 0.25])),
    )
    p.cast([0, 0, 0], shape, {
      color: (q) => (Math.abs(q.z) > 0.36 && Math.abs(q.x) < 0.05 ? trim : cloth).clone(),
      rough: 0.42,
    })
    // Waistband
    const band = new T.TorusGeometry(1, 0.13, 10, 48).rotateX(PI / 2).scale(...(model === 3 ? [0.4, 0.6, 0.47] : model === 2 ? [0.29, 0.6, 0.355] : [0.32, 0.6, 0.41]))
    p.add3(band.translate(-0.01, 0.19, 0), { color: trim, rough: 0.5 })
    p.end()
    nodes.tail.position.set(-0.25, 0.06, 0)
    p.add(nodes.tail)
    makeTail(nodes.tail)
    return p
  }
  function makeTail(node) {
    const p = new Pelt(node)
    const back = V(-0.5, -0.35, 0)
    if (model === 3) {
      p.ball([-0.1, 0.06, 0], [0.13, 0.12, 0.12], { color: fur, len: 0.1, comb: back })
    } else if (tiger) {
      p.sweep(
        [[0, 0, 0], [-0.26, -0.22, 0], [-0.42, -0.62, 0], [-0.6, -0.86, 0], [-0.9, -0.78, 0], [-1.02, -0.5, 0]],
        (t) => 0.075 * Math.min(1, (1 - t) * 14 + 0.02),
        {
          color: (q) => {
            const v = Math.hypot(q.x, q.y)
            return fur.clone().lerp(dark, Math.max(step(0.35, 0.6, Math.sin(v * 27)), step(1.08, 1.13, v)))
          },
          len: 0.04,
          comb: back,
        },
        12,
        64,
      )
    } else {
      const fennec = model === 2
      p.sweep(
        fennec
          ? [[0, 0, 0], [-0.3, -0.14, 0], [-0.66, -0.12, 0], [-0.96, 0.14, 0], [-1.08, 0.52, 0], [-1.0, 0.86, 0]]
          : [[0, 0, 0], [-0.32, 0.0, 0], [-0.62, -0.2, 0], [-0.86, -0.54, 0], [-1.1, -0.8, 0], [-1.38, -0.84, 0]],
        (t) => (fennec ? 0.21 : 0.19) * Math.sqrt(Math.max(0, Math.sin(PI * Math.min(1, 0.09 + 0.91 * t ** 0.8)))) + 0.001,
        {
          color: (q) => {
            const tip = fennec ? step(0.52, 0.7, q.y - q.x * 0.1) : step(1.0, 1.16, -q.x)
            return fur.clone().lerp(dark, fennec ? 0 : 0.35 * step(0.1, 0.5, q.x + 0.62)).lerp(fennec ? pale : dark, tip)
          },
          len: 0.14,
          comb: fennec ? V(-0.35, 0.5, 0) : V(-0.35, -0.6, 0),
        },
        18,
        34,
      )
    }
    p.end()
    for (const mesh of p.children) {
      mesh.userData.bend = nodes.bend
      if (mesh.castShadow) mesh.customDepthMaterial = flexShadow(nodes.bend)
    }
  }

  function torso() {
    const p = new Pelt(root)
    const heavy = model === 3
    const shape = blend(
      0.22,
      egg([0.03, 0.42, 0], [heavy ? 0.37 : 0.29, 0.44, heavy ? 0.43 : 0.36]),
      egg([-0.01, 1.0, 0], [0.38, 0.5, 0.56]),
      ...mirror((s) => egg([0.2, 1.14, s * 0.22], [0.24, 0.24, 0.27])),
      ...mirror((s) => egg([-0.05, 1.36, s * 0.36], [0.24, 0.2, 0.32])),
      limbShape([0.02, 1.4, 0], [0.13, 1.74, 0], 0.27, 0.23),
    )
    const front = (q) => step(0.12, 0.3, q.x - Math.abs(q.z) * 0.42 + (q.y > 1.3 ? 0.06 : 0))
    p.cast(
      [0.02, 0.95, 0],
      shape,
      {
        color: (q) => {
          const belly = front(q)
          const c = fur.clone()
          if (!tiger) c.lerp(dark, 0.55 * step(0.1, 0.36, -q.x))
          mark(c, q.y, Math.atan2(q.z, q.x), 19)
          return c.lerp(pale, belly)
        },
        len: (q) => step(0.2, 0.42, q.y) * mix(spec.len, spec.ruff, step(1.26, 1.5, q.y) * step(-0.25, 0.1, q.x)),
        comb: down,
      },
      tiger ? { rows: 64, n: 52, stretch: 1.7 } : { rows: 44, n: 36, stretch: 1.7 },
    )
    p.end()
    // The core stays strapped to the chest after the breastplate comes off.
    const core = rig.inside(p)
    const at = mount([0.02, 1.08, 0], [1, 0, 0], shape).p.x
    for (const [m, x, r] of [
      [graphite, 0.05, 0.175],
      [silver, 0.075, 0.15],
      [graphite, 0.09, 0.122],
      [L, 0.1, 0.1],
      [bright, 0.112, 0.055],
    ])
      core.cyl(m, at + x, 1.08, 0, r, 0.05, 'x', 24)
    for (const s of [-1, 1])
      for (const y of [1.36, 0.8])
        core.rod(graphite, [at + 0.045, 1.08 + (y - 1.08) * 0.4, s * 0.12], [at - (y > 1 ? 0.13 : 0.1), y, s * 0.4], 0.034)
    core.end()

    for (const s of [-1, 1]) {
      const side = rig.plate(p, [2.17, 1.76 + s * 0.52, s * 3.34])
      const chest = (lo, hi) => (t) => [s * lo, s * (hi - 0.32 * (2 * t - 1) ** 2)]
      plate(side, M, shape, { y0: 0.82, y1: 1.33, span: chest(0.05, 1.32), offset: 0.115, thick: 0.06, rows: 12, n: 20 })
      plate(side, S, shape, { y0: 0.79, y1: 0.85, span: chest(0.07, 1.02), offset: 0.13, thick: 0.05, rows: 4, n: 18 })
      plate(side, H, shape, { y0: 1.2, y1: 1.235, span: () => [s * 0.3, s * 0.95], offset: 0.13, thick: 0.03, rows: 3, n: 14 })
      for (const [y, a] of [
        [0.92, 0.2],
        [1.27, 0.2],
        [0.94, 1.04],
      ]) {
        const { p: q, n } = mount([0, y, 0], [Math.cos(a), 0, s * Math.sin(a)], shape)
        side.joint(silver, ...q.addScaledVector(n, 0.115).toArray(), 0.024)
      }
      side.end()
    }
    const emblem = rig.plate(p, [2.47, 4.38, -2.45])
    for (const [m, x, r] of [
      [steel, 0.13, 0.15],
      [silver, 0.15, 0.126],
      [graphite, 0.165, 0.1],
      [L, 0.177, 0.07],
      [bright, 0.187, 0.036],
    ])
      emblem.cyl(m, at + x, 1.08, 0, r, 0.045, 'x', 24)
    emblem.end()
    const rear = rig.plate(p, [-3.6, 2.7, -0.8])
    plate(rear, M, shape, { y0: 0.78, y1: 1.3, span: (t) => [PI - 0.85 + 0.2 * t, PI + 0.85 - 0.2 * t], offset: 0.11, thick: 0.06, n: 24 })
    plate(rear, S, shape, { y0: 0.86, y1: 1.22, span: () => [PI - 0.1, PI + 0.1], offset: 0.135, thick: 0.05, n: 6 })
    rear.end()
    return p
  }

  function head() {
    const p = new Pelt(root)
    const { muzzle, girth, cheek, skull } = spec.head
    const cat = tiger || model === 3
    // Room for the snout: seat the skull slightly behind the shared head pivot.
    const o = -0.09
    const tip = 0.2 + muzzle + o,
      snoutY = -0.075
    const shape = blend(
      0.15,
      egg([o, 0.1, 0], [skull, skull * 0.95, skull * 1.02]),
      cat
        ? limbShape([0.16 + o, snoutY + 0.055, 0], [tip, snoutY + 0.03, 0], girth * 1.02, girth * 0.68)
        : limbShape([0.16 + o, snoutY + 0.03, 0], [tip, snoutY, 0], girth * 1.25, girth * 0.66),
      ...mirror((s) => egg([0.03 + o, -0.07, s * 0.21], [cheek, cheek * 0.92, cheek * 0.95])),
      ...mirror((s) => egg([0.2 + o, 0.185, s * 0.115], [0.11, 0.06, 0.1])),
      ...(cat ? mirror((s) => egg([tip - 0.03, snoutY - 0.015, s * 0.065], [0.09, 0.075, 0.08])) : []),
      egg([-0.05 + o, -0.26, 0], [0.24, 0.17, 0.23]),
    )
    // The lower jaw swings on its own joint. Surfaces hidden by a closed mouth show gums.
    const chinY = cat ? -0.2 : -0.165
    const lower = blend(
      0.1,
      limbShape([0.06 + o, -0.19, 0], [tip - 0.05, chinY, 0], girth * 0.84, girth * 0.52),
      egg([tip - (cat ? 0.07 : 0.1), chinY - 0.02, 0], [0.11, 0.055, girth * 0.62]),
    )
    const gum = col(0x4d1820)
    const mask = (q) => {
      const side = Math.abs(q.z)
      const c = fur.clone()
      if (!tiger) c.lerp(dark, (model === 2 ? 0.12 : 0.5) * step(0.12, 0.34, q.y - side * 0.4) * step(0.5, 0.1, q.x))
      if (tiger) {
        // Forehead bars and cheek stripes
        const crown = step(0.17, 0.24, q.y) * step(0.1, 0.45, Math.sin(q.y * 62 + side * 9)) * step(0.23, 0.16, side)
        const cheeks = step(0.17, 0.23, side) * step(0.25, 0.55, Math.sin(q.y * 34 + q.x * 21)) * step(0.32, 0.1, q.x)
        c.lerp(dark, Math.max(crown, cheeks))
      }
      // Pale muzzle, jaw, cheeks and eyebrow spots
      const snout = step(0.2 + o, 0.34 + o, q.x) * step(0.03, -0.06, q.y)
      const jaw = step(-0.08, -0.17, q.y)
      const jowl = model === 3 ? 0 : step(0.0, -0.1, q.y - side * 0.12) * step(-0.18, 0.05, q.x) * (tiger ? 0.75 : 1)
      const spot = model === 3 ? 0 : step(0.075, 0.045, Math.hypot(q.y - 0.205, side - 0.12)) * step(0.05, 0.14, q.x) * 0.85
      const pad = model === 3 ? step(0.2 + o, 0.3 + o, q.x) * step(0.06, 0.0, q.y) : 0
      c.lerp(pale, Math.max(model === 3 ? 0 : snout, model === 3 ? 0 : jaw, jowl, spot, pad))
      return c
    }
    p.cast(
      [0.02 + o, 0.0, 0],
      shape,
      {
        color: (q) => (q.x > 0.1 + o && lower(q) < 0.004 ? gum.clone() : mask(q)),
        len: (q) => {
          if (q.x > 0.1 + o && lower(q) < 0.004) return 0
          const face = step(0.08 + o, 0.3 + o, q.x)
          const ruff = step(0.1, 0.25, Math.abs(q.z)) * step(0.1, -0.08, q.y) * step(0.16, -0.02, q.x)
          return mix(mix(spec.len * 0.72, 0.012, face), spec.ruff, ruff * (1 - face))
        },
        comb: (q) => V(-0.75, q.y < 0.05 ? -0.5 : 0, Math.sign(q.z) * 0.1),
      },
      { axis: 'x', rows: 52, n: 44, stretch: 1.25 },
    )
    const hinge = V(0.03 + o, -0.14, 0),
      placed = (q) => q.clone().add(hinge)
    nodes.jaw.position.copy(hinge)
    p.add(nodes.jaw)
    const jaw = new Pelt(nodes.jaw)
    jaw.cast(
      [(tip - 0.06) / 2 + 0.03, -0.045, 0],
      (q) => lower(placed(q)),
      {
        color: (q) => (shape(placed(q)) < 0.004 ? gum.clone() : mask(placed(q))),
        len: (q) => (shape(placed(q)) < 0.004 ? 0 : 0.012),
        comb: V(-0.7, -0.3, 0),
      },
      { axis: 'x', rows: 26, n: 26, stretch: 1.6 },
    )
    const gape = tip - 0.06 - hinge.x
    const tray = (chinY - 0.19) / 2 + girth * 0.68 - hinge.y
    jaw.ball([gape * 0.6, tray - 0.004, 0], [gape * 0.48, 0.024, girth * 0.44], { color: col(0xd4707a), rough: 0.35 }, [0, 0, (chinY + 0.19 - girth * 0.32) * 1.4], 18)
    for (const s of [-1, 1])
      jaw.add3(
        new T.ConeGeometry(0.016, 0.07, 8).translate(gape * 0.9, chinY + girth * 0.5 - hinge.y + 0.02, s * girth * 0.4),
        { color: col(0xfffaf0), rough: 0.25 },
      )
    jaw.end()
    // Nose, mouth and fangs
    const nose = mount([0.1 + o, snoutY + 0.02, 0], [1, 0.1, 0], shape).p
    const nw = cat ? 0.062 : 0.05
    const shiny = { color: col(spec.nose), rough: 0.22 }
    p.ball([nose.x - 0.002, nose.y + 0.018, 0], [0.042, 0.036, nw], shiny)
    p.ball([nose.x - 0.012, nose.y - 0.008, 0], [0.036, 0.034, nw * 0.5], shiny)
    const lip = (x, y, z) => {
      const m = mount([x, -0.09, 0], [0, y, z], shape)
      return m.p.addScaledVector(m.n, 0.008).toArray()
    }
    const inkLine = { color: col(0x120c0e), rough: 0.5 }
    for (const s of [-1, 1]) {
      const chin = mount([0.1 + o, -0.12, 0], [1, -0.02, 0], shape)
      p.cord(
        [
          chin.p.clone().add(V(0.006, 0, 0)).toArray(),
          lip(tip - 0.02, -0.42, s),
          lip(tip - 0.13, -0.3, s),
          lip(tip - 0.21 + (cat ? 0.05 : 0), -0.12, s),
        ],
        0.0095,
        inkLine,
      )
      const root3 = V(...lip(tip - 0.045, -0.42, s))
      p.add3(
        new T.ConeGeometry(0.019, 0.075, 10).rotateX(PI).translate(root3.x, root3.y - 0.028, root3.z),
        { color: col(0xfffaf0), rough: 0.25 },
      )
    }
    p.cord([[nose.x + 0.004, nose.y - 0.03, 0], [nose.x + 0.002, -0.12, 0]], 0.008, inkLine)

    // Eyes sit on the brow line. Each layer is a flattened dome along the surface.
    for (const s of [-1, 1]) {
      const m = mount([o, 0.055, 0], [0.84, 0.13, s * (cat ? 0.52 : 0.5)], shape)
      const gaze = m.n.clone().multiplyScalar(0.65).add(V(0.7, -0.02, 0)).normalize()
      const face = new T.Matrix4().lookAt(gaze, V(), V(0, 1, 0))
      const q = new T.Quaternion().setFromRotationMatrix(face)
      const up = V(0, 1, 0).applyQuaternion(q),
        right = V(1, 0, 0).applyQuaternion(q)
      const dome = (out, dx, dy, rx, ry, rz, color, rough = 0.12, tilt = 0) => {
        const at = m.p.clone().addScaledVector(gaze, out).addScaledVector(right, dx).addScaledVector(up, dy)
        const turn = q.clone().multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), tilt))
        p.ball(at.toArray(), [rx, ry, rz], { color, rough }, turn, 20)
      }
      // Outer corner lifts away from the snout.
      const outer = Math.sign(right.z) * s,
        slant = outer * 0.3
      dome(-0.004, 0, 0, 0.088, 0.068, 0.034, col(0x120d10), 0.4, slant)
      dome(0.006, 0, -0.003, 0.073, 0.054, 0.034, col(0xf7f4ea), 0.12, slant)
      dome(0.02, -outer * 0.008, -0.002, 0.043, 0.046, 0.024, col(spec.eye), 0.12)
      dome(0.031, -outer * 0.009, -0.002, tiger ? 0.019 : 0.024, 0.031, 0.0165, col(0x07060a), 0.08)
      dome(0.044, outer * 0.008, 0.017, 0.0095, 0.0095, 0.006, col(0xffffff), 0.05)
      dome(0.014, 0, 0.045, 0.095, 0.026, 0.045, tiger ? col(0x1a110e) : dark, 0.75, slant * 1.25)
      // The upper lid unrolls downward from the brow.
      const lid = new T.Group()
      lid.position.copy(m.p).addScaledVector(up, 0.066)
      lid.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(V(0, 0, 1), slant))
      p.add(lid)
      const cover = new Pelt(lid)
      cover.ball([0, -0.066, -0.004], [0.089, 0.067, 0.056], { color: tiger ? fur : fur.clone().lerp(dark, 0.18), rough: 0.95 }, [0, 0, 0], 16)
      cover.ball([0, -0.106, 0.022], [0.07, 0.011, 0.026], { color: col(0x120d10), rough: 0.6 }, [0, 0, 0], 12)
      cover.end()
      nodes.lids.push(lid)
    }
    p.end()
    for (const s of [-1, 1]) {
      const node = new T.Group()
      const [dy, dz, lean] = [[0.86, 0.5, 0.2], [0.72, 0.68, 0.5], [0.74, 0.62, 0.5], [0.68, 0.72, 0.6]][model]
      const seat = mount([o - 0.03, 0.08, 0], [-0.08, dy, s * dz], shape).p
      node.position.copy(seat).add(V(0, -0.045, 0))
      node.rotation.set(s * lean, -s * 0.28, 0, 'YXZ')
      p.add(node)
      nodes.ears.push({ node, s, lean })
      makeEar(node, s)
    }
    // Sparring headband and a forehead plate, thrown clear by a finisher.
    const crown = rig.plate(p, [-3.75, 5.6, 1.43], 2)
    plate(crown, M, shape, { x: o - 0.02, y0: 0.215, y1: 0.292, span: () => [-PI * 0.999, PI * 0.999], offset: 0.03, thick: 0.03, rows: 5, n: 60 })
    plate(crown, S, shape, { x: o - 0.02, y0: 0.205, y1: 0.31, span: (t) => [-0.42 + 0.1 * t, 0.42 - 0.1 * t], offset: 0.045, thick: 0.035, rows: 6, n: 14 })
    const jewel = mount([o - 0.02, 0.257, 0], [1, 0, 0], shape).p
    crown.cyl(L, jewel.x + 0.045, 0.257, 0, 0.026, 0.024, 'x', 6)
    crown.end()
    p.scale.setScalar(1)
    return p
  }
  function makeEar(node, s) {
    const p = new Pelt(node)
    const [height, width, round] = [[0.33, 0.125, false], [0.18, 0.14, true], [0.56, 0.19, false], [0.17, 0.145, true]][model]
    const profile = (t) =>
      round ? Math.sqrt(Math.max(0, 1 - t ** 2.4)) : (0.72 + 1.15 * t) * (1 - t) ** 0.72 * (model === 2 ? 1.12 : 1)
    const g = new T.SphereGeometry(1, 24, 22)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i),
        t = (y + 1) / 2
      const r = Math.max(1e-5, Math.hypot(x, z)),
        w = profile(t) * width * Math.min(1, t * 14 + 0.6),
        u = z / r,
        d = x / r
      // Press the front of the cone inward to form the cup.
      const cup = d > 0 ? d * (0.3 - 1.02 * (1 - u * u)) : d * 0.55
      pos.setXYZ(i, w * cup, t * height, w * u)
    }
    g.computeVertexNormals()
    const inside = (q, n) => step(0.05, 0.35, n.x) * step(0.9, 0.62, Math.abs(q.z) / (profile(q.y / height) * width + 1e-4)) * step(0.02, 0.1, height - q.y)
    p.add3(g, {
      color: (q, n) =>
        fur
          .clone()
          .lerp(dark, model === 2 ? 0 : tiger ? step(0, -0.3, n.x) : 0.75 * step(height * 0.45, height, q.y))
          .lerp(col(spec.inner), inside(q, n)),
      len: (q, n) => mix(0.038, 0.004, inside(q, n)),
      comb: V(-0.1, 0.8, 0),
    })
    // Tufts of pale fur spill from the base of the cup.
    p.ball([0.0, height * 0.12, 0], [0.035, height * 0.2, width * 0.5], { color: pale, len: 0.07, comb: V(0.2, 0.8, 0) }, [0, 0, 0], 14)
    p.end()
  }

  function side(s) {
    const big = [1, 1.09, 0.88, 1.13][model]
    const key = (s < 0 ? 'left' : 'right')
    const limbFur = (count, socks) => (q) => {
      const c = mark(fur.clone(), q.y, Math.atan2(q.z, q.x), count, step(-0.95, -0.6, q.z * -s * 4))
      return socks ? c.lerp(socks, step(0.45, 0.68, q.y)) : c
    }
    // Fur lies flat where it runs under the wraps.
    const wrapped = (y) => (q) => spec.len * step(y + 0.05, y - 0.08, q.y)
    // ---- Shoulder ----
    const shoulder = new Pelt(root)
    const cap = egg([0, 0.0, 0], [0.29 * big, 0.29 * big, 0.27 * big])
    shoulder.cast([0, 0, 0], cap, { color: (q) => mark(fur.clone(), q.y + 0.4, Math.atan2(q.z, q.x), 24), len: spec.len, comb: down }, { rows: 18, n: 24 })
    shoulder.end()
    const guard = rig.plate(shoulder, [-1.73 + s * 0.83, 4.09 + s * 0.67, s * 2.68])
    const lid = (m, r, from, to, thick) => {
      // A spherical cap leaning outward over the deltoid
      const g = new T.SphereGeometry(r, 32, 12, 0, PI * 2, from, to - from)
      const lining = new T.SphereGeometry(r - thick, 32, 12, 0, PI * 2, from, to - from).scale(-1, 1, 1)
      for (const k of [g, lining]) guard.addShape(k.scale(1.06, 0.95, 1), m, 0, -0.03, 0.02 * s, s * 0.62, 0, 0)
      const rim = new T.TorusGeometry(r * Math.sin(to), thick * 0.75, 8, 40).rotateX(PI / 2).translate(0, r * Math.cos(to), 0)
      guard.addShape(rim.scale(1.06, 0.95, 1), S, 0, -0.03, 0.02 * s, s * 0.62, 0, 0)
    }
    lid(M, 0.385 * big, 0, 1.18, 0.03)
    guard.addShape(new T.SphereGeometry(0.4 * big, 24, 6, 0, PI * 2, 0, 0.36).scale(1.06, 0.95, 1), H, 0, -0.03, 0.02 * s, s * 0.62, 0, 0)
    for (let i = 0; i < 6; i++) {
      const a = (i * PI) / 3 + 0.5
      const v = V(Math.sin(0.98) * Math.cos(a) * 1.06, Math.cos(0.98) * 0.95, Math.sin(0.98) * Math.sin(a))
        .multiplyScalar(0.388 * big)
        .applyEuler(new T.Euler(s * 0.62, 0, 0))
      guard.joint(silver, v.x, v.y - 0.03, v.z + 0.02 * s, 0.022)
    }
    guard.end()

    // ---- Arm ----
    const upper = new Pelt(root)
    const biceps = blend(
      0.12,
      limbShape([0, -0.04, 0], [0, 0.86, 0], 0.2 * big, 0.155 * big),
      egg([0.05, 0.42, 0], [0.19 * big, 0.27, 0.2 * big]),
    )
    upper.cast([0, 0.42, 0], biceps, { color: limbFur(24), len: spec.len, comb: along }, { rows: tiger ? 38 : 28, n: tiger ? 26 : 20, stretch: 2.6 })
    upper.end()
    const lower = new Pelt(root)
    const forearm = blend(
      0.12,
      limbShape([0, 0, 0], [0, 0.92, 0], 0.16 * big, 0.135 * big),
      egg([0, 0.28, 0], [0.205 * big, 0.27, 0.205 * big]),
    )
    lower.cast([0, 0.42, 0], forearm, { color: limbFur(24, tiger ? null : model === 2 ? pale : dark), len: wrapped(0.6), comb: along }, { rows: tiger ? 38 : 28, n: tiger ? 26 : 20, stretch: 2.6 })
    // Hand wraps run from under the bracer into the glove.
    for (let i = 0; i < 4; i++) {
      const ring = new T.TorusGeometry(0.165 * big, 0.036, 8, 26).rotateX(PI / 2 + 0.12 * (i % 2 ? 1 : -1))
      lower.add3(ring.translate(0, 0.66 + i * 0.048, 0), { color: wrap, rough: 0.9 })
    }
    lower.end()
    const outward = (s * PI) / 2
    const bracer = rig.plate(lower, [1.1, 2.54, s * 2.64], 1, false, key + 'Arm')
    plate(bracer, M, forearm, { y0: 0.16, y1: 0.6, span: (t) => [outward - 1.7 + 0.25 * t, outward + 1.7 - 0.25 * t], offset: 0.085, thick: 0.04, n: 24 })
    plate(bracer, S, forearm, { y0: 0.55, y1: 0.63, span: () => [outward - 1.5, outward + 1.5], offset: 0.105, thick: 0.045, rows: 4, n: 22 })
    plate(bracer, H, forearm, { y0: 0.2, y1: 0.53, span: () => [outward - 0.42, outward + 0.42], offset: 0.105, thick: 0.03, rows: 6, n: 10 })
    plate(bracer, L, forearm, { y0: 0.25, y1: 0.48, span: () => [outward - 0.09, outward + 0.09], offset: 0.114, thick: 0.02, rows: 4, n: 4 })
    bracer.end()

    // ---- Boxing glove ----
    const fist = new Pelt(root)
    const glove = blend(
      0.14,
      egg([0.0, 0.09, 0], [0.31, 0.32, 0.325]),
      egg([0.1, 0.2, 0], [0.265, 0.235, 0.32]),
      limbShape([-0.02, -0.26, 0], [-0.01, 0, 0], 0.17, 0.24),
    )
    const leather = { color: cloth, rough: 0.27 }
    fist.cast([0, 0.05, 0], glove, leather, { rows: 40, n: 40 })
    const thumb = limbShape([0.1, -0.09, -s * 0.255], [0.24, 0.12, -s * 0.255], 0.1, 0.085)
    fist.cast([0.17, 0.015, -s * 0.255], thumb, leather, { rows: 22, n: 22 })
    // Cuff, laces and a pressed knuckle guard in the corner color
    fist.add3(new T.CylinderGeometry(0.235, 0.22, 0.17, 30, 1).translate(-0.01, -0.235, 0), { color: trim, rough: 0.5 })
    for (const y of [-0.32, -0.15])
      fist.add3(new T.TorusGeometry(0.228, 0.022, 8, 34).rotateX(PI / 2).translate(-0.01, y, 0), { color: cloth, rough: 0.35 })
    const seam = []
    for (let i = 0; i <= 14; i++) {
      const a = -1.25 + (2.5 * i) / 14
      const m = mount([0, 0.1, 0], [0.62, -0.42 + 0.25 * Math.cos(a), Math.sin(a) * 0.95], glove)
      seam.push(m.p.addScaledVector(m.n, 0.001).toArray())
    }
    fist.cord(seam, 0.011, { color: trim, rough: 0.5 })
    fist.end()

    // ---- Leg ----
    const thigh = new Pelt(root)
    const quad = blend(
      0.14,
      limbShape([0, 0.02, 0], [0, 0.78, 0], 0.235 * big, 0.165 * big),
      egg([0.05, 0.3, 0], [0.225 * big, 0.3, 0.225 * big]),
    )
    thigh.cast([0, 0.4, 0], quad, { color: limbFur(22), len: (q) => (q.y < 0.42 ? 0 : spec.len), comb: along }, { rows: tiger ? 40 : 30, n: tiger ? 28 : 22, stretch: 2.4 })
    // Flared trunks with a side stripe and hem
    const rows = 12,
      n = 40
    const leg = new T.CylinderGeometry(1, 1, 1, n, rows, true)
    const lp = leg.attributes.position
    for (let i = 0; i < lp.count; i++) {
      const t = lp.getY(i) + 0.5,
        a = Math.atan2(lp.getZ(i), lp.getX(i))
      const r = (0.275 + 0.075 * t + 0.012 * t * Math.sin(a * 7)) * big
      lp.setXYZ(i, Math.cos(a) * r, -0.06 + 0.5 * t, Math.sin(a) * r)
    }
    leg.computeVertexNormals()
    const trunk = (q) => (q.y > 0.385 || (Math.abs(q.x) < 0.075 && q.z * s > 0) ? trim : cloth).clone()
    thigh.add3(leg, { color: trunk, rough: 0.45 })
    const lining = leg.clone().scale(0.985, 1, 0.985)
    lining.setIndex(Array.from(leg.index.array).reverse())
    lining.computeVertexNormals()
    thigh.add3(lining, { color: cloth.clone().multiplyScalar(0.3), rough: 0.9 })
    thigh.end()

    const shin = new Pelt(root)
    const calf = blend(
      0.14,
      limbShape([0, 0, 0], [0, 0.78, 0], 0.17 * big, 0.125 * big),
      egg([-0.055, 0.27, 0], [0.18 * big, 0.25, 0.175 * big]),
      egg([0.05, 0.01, 0], [0.16 * big, 0.15, 0.16 * big]),
    )
    shin.cast([0, 0.38, 0], calf, { color: limbFur(24, tiger ? null : model === 2 ? pale : dark), len: wrapped(0.55), comb: along }, { rows: tiger ? 38 : 28, n: tiger ? 26 : 20, stretch: 2.4 })
    for (let i = 0; i < 3; i++)
      shin.add3(new T.TorusGeometry(0.15 * big, 0.034, 8, 26).rotateX(PI / 2 + 0.13 * (i % 2 ? 1 : -1)).translate(0, 0.62 + i * 0.047, 0), { color: wrap, rough: 0.9 })
    shin.end()
    const greave = rig.plate(shin, [2.2, 2.15, s * 1.95], 1, false, key + 'Leg')
    plate(greave, M, calf, { y0: 0.12, y1: 0.58, span: (t) => [-1.45 + 0.35 * t, 1.45 - 0.35 * t], offset: 0.085, thick: 0.04, n: 22 })
    plate(greave, S, calf, { y0: 0.05, y1: 0.17, span: () => [-0.85, 0.85], offset: 0.11, thick: 0.05, rows: 5, n: 16 })
    plate(greave, H, calf, { y0: 0.2, y1: 0.54, span: () => [-0.2, 0.2], offset: 0.105, thick: 0.03, rows: 6, n: 6 })
    greave.end()

    // ---- Paw ----
    const foot = new Pelt(root)
    const toes = [-1.5, -0.5, 0.5, 1.5]
    const paw = blend(
      0.11,
      limbShape([-0.12, -0.13, 0], [0.3, -0.16, 0], 0.15, 0.15),
      limbShape([0, 0.06, 0], [0.02, -0.12, 0], 0.13 * big, 0.17),
      egg([0.24, -0.165, 0], [0.2, 0.13, 0.25]),
      ...toes.map((i) => egg([0.43 - 0.022 * i * i, -0.185, i * 0.118], [0.125, 0.092, 0.072])),
    )
    const floor = -0.277
    const flat = (q) => Math.max(paw(q), floor - q.y)
    foot.cast(
      [0.14, -0.14, 0],
      flat,
      {
        color: (q) => {
          if (q.y < floor + 0.004) return pad.clone()
          const c = (tiger ? fur : model === 2 ? pale : dark).clone()
          return tiger ? c.lerp(pale, step(0.2, 0.42, q.x)) : c
        },
        len: (q) => (q.y < floor + 0.02 ? 0 : 0.04),
        comb: V(0.6, -0.2, 0),
      },
      { rows: 30, n: 44, stretch: 0.6 },
    )
    for (const i of toes) {
      const cone = new T.ConeGeometry(0.026, 0.11, 10).rotateZ(-PI / 2 - 0.4)
      foot.add3(cone.translate(0.575 - 0.022 * i * i, -0.2, i * 0.118), { color: claw, rough: 0.25 })
    }
    foot.end()
    // The fighter's number, stitched to the outside of the trunks
    if (s === 1) {
      const num = badge(guard, ['01', '08', '17', '24'][model], 0, 0.115, 0.405 * big, 0.26, 0.15, 1, '#f4efe2', true)
      num.rotation.x = -0.32
    }
    return { pad: shoulder, upper, lower, fist, thigh, shin, foot }
  }

  return { hips, torso, head, side, nodes }
}
