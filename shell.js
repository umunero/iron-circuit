import * as T from 'three'
import { Piece, V, clamp, seeded, metal, steel, silver, graphite, black, rubber, PI } from './metal.js'

const molten = metal(0xff4207, 0.16, 0.33, 4.5)
const whiteHot = metal(0xffbf53, 0.08, 0.32, 4.8)

// Hidden until the two breastplates separate. Preserve the hydraulics and
// run the reactor vents around both sides so the damage also reads from behind.
export function reactor(rig, torso) {
  const cage = rig.inside(torso)
  const lens = rig.plate(torso, [-2.8, 4.8, 2.9], 2, true)
  for (const [x, r, m] of [
    [0.413, 0.314, steel],
    [0.43, 0.28, rubber],
    [0.45, 0.211, graphite],
    [0.478, 0.185, black],
  ]) {
    cage.cyl(m, x, 1.105, 0, r, 0.068, 'x', 12)
  }
  for (const [x, r, m] of [
    [0.478, 0.216, molten],
    [0.493, 0.179, steel],
    [0.509, 0.144, black],
    [0.521, 0.118, molten],
    [0.53, 0.072, whiteHot],
  ]) {
    lens.cyl(m, x, 1.105, 0, r, 0.045, 'x', 16)
  }
  for (let i = 0; i < 8; i++) {
    const a = (PI * (i + 0.5)) / 4
    cage.box(
      i % 2 ? steel : silver,
      0.477,
      1.105 + 0.25 * Math.cos(a),
      0.25 * Math.sin(a),
      0.059,
      0.083,
      0.043,
      0.011,
      a,
    )
  }
  for (const s of [-1, 1]) {
    cage.rod(silver, [0.304, 0.798, 0.389 * s], [0.336, 1.37, 0.492 * s], 0.042)
    cage.rod(steel, [-0.324, 0.792, 0.413 * s], [-0.301, 1.389, 0.503 * s], 0.059)
    cage.box(graphite, 0.311, 1.109, 0.454 * s, 0.271, 0.427, 0.195, 0.052, 0, s * 0.52)
    for (let i = 0; i < 4; i++) {
      cage.box(steel, 0.382, 0.958 + i * 0.086, 0.482 * s, 0.126, 0.057, 0.195, 0.02, 0, s * 0.52)
      cage.box(molten, 0.436, 0.967 + i * 0.086, 0.529 * s, 0.037, 0.024, 0.163, 0.007, 0, s * 0.52)
      cage.box(molten, -0.146, 0.852 + i * 0.076, 0.635 * s, 0.305, 0.024, 0.052, 0.006, 0.19 * s)
    }
    cage.box(steel, -0.421, 1.127, 0.282 * s, 0.186, 0.563, 0.215, 0.048)
    for (let i = 0; i < 6; i++)
      cage.box(
        i === 2 ? whiteHot : molten,
        -0.524,
        0.928 + i * 0.077,
        0.282 * s,
        0.032,
        0.039,
        0.143,
        0.009,
      )
    cage.rod(silver, [-0.459, 0.824, 0.057 * s], [-0.469, 1.384, 0.131 * s], 0.034)
  }
  cage.end()
  lens.end()
}

export function shoulderJoint(rig, mount, s) {
  const cage = rig.inside(mount)
  for (const [r, z, m] of [
    [0.306, 0.298, graphite],
    [0.269, 0.331, steel],
    [0.232, 0.355, black],
    [0.19, 0.381, molten],
    [0.147, 0.389, graphite],
    [0.079, 0.399, silver],
  ]) {
    cage.cyl(m, 0, 0.024, z * s, r, 0.037, 'z', 12)
  }
  for (let i = 0; i < 8; i++) {
    const a = (PI * i) / 4
    cage.box(
      steel,
      0.25 * Math.cos(a),
      0.024 + 0.25 * Math.sin(a),
      0.377 * s,
      0.082,
      0.061,
      0.066,
      0.011,
      0,
      0,
      a,
    )
  }
  cage.end()
}

// Each detachable piece is the actual original geometry and material. At release
// transfer it to an independent world-space pivot at its own center of mass.
export function makeShell(scene, base) {
  const pieces = [],
    internals = []
  const random = seeded(381)
  let stage = 0
  function plate(parent, velocity, tier = 1, concealed = false, key = null) {
    const part = new Piece(parent)
    if (key) part.userData.limbKey = key
    pieces.push({
      key,
      part,
      parent,
      tier,
      concealed,
      velocity: V(...velocity),
      pivot: new T.Group(),
      age: 0,
      axis: V(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
    })
    return part
  }
  function inside(parent) {
    const part = new Piece(parent)
    part.visible = false
    internals.push(part)
    return part
  }
  function release(p) {
    const { part, pivot } = p
    part.updateWorldMatrix(true, false)
    const geo = part.children.find((c) => c.geometry?.attributes.finish).geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    const center = geo.boundingBox.getCenter(V())
    p.half = geo.boundingBox.getSize(V()).multiplyScalar(0.5)
    part.matrixWorld.decompose(pivot.position, pivot.quaternion, pivot.scale)
    pivot.position.copy(center).applyMatrix4(part.matrixWorld)
    part.position.copy(center).negate()
    pivot.add(part)
    scene.add(pivot)
    p.scale = pivot.scale.clone()
    p.v = p.velocity.clone().applyMatrix3(new T.Matrix3().setFromMatrix4(base.matrixWorld))
    p.spin = 7 + random() * 5
    p.age = 0
  }
  function fly(p, dt) {
    const { pivot, v } = p
    p.age += dt
    if (p.age >= 2) {
      pivot.removeFromParent()
      return
    }
    pivot.scale.copy(p.scale).multiplyScalar(clamp((2 - p.age) * 3.4))
    pivot.rotateOnAxis(p.axis, p.spin * dt)
    v.y -= 16 * dt
    pivot.position.addScaledVector(v, dt)
    pivot.updateMatrix()
    const e = pivot.matrix.elements,
      h = p.half
    const bottom = Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z
    if (pivot.position.y < bottom) {
      pivot.position.y = bottom
      v.y = Math.max(0, -v.y * 0.29)
      v.x *= 0.67
      v.z *= 0.67
      p.spin *= 0.62
    }
    for (const k of ['x', 'z']) {
      if (Math.abs(pivot.position[k]) > 4.42) {
        pivot.position[k] = Math.sign(pivot.position[k]) * 4.42
        v[k] *= -0.41
      }
    }
  }
  function power(on) {
    base.traverse((node) => {
      const online = node.material?.userData?.online
      if (online) online.value = on ? 1 : 0
    })
  }
  function resetShell() {
    if (stage === 2) power(true)
    for (const p of pieces) {
      p.pivot.removeFromParent()
      if (p.part.parent !== p.parent) {
        p.parent.add(p.part)
        p.part.position.set(0, 0, 0)
      }
      p.part.visible = !p.concealed
    }
    for (const part of internals) part.visible = false
    stage = 0
  }
  function updateShell(f, dt) {
    const next = f.destroyed ? 2 : f.shell === 0 ? 1 : 0
    if (next < stage) resetShell()
    if (next > stage) {
      for (const part of internals) part.visible = true
      for (const p of pieces) {
        if (p.key) continue
        if (p.tier === 2) p.part.visible = true
        if (stage < p.tier && p.tier <= next) release(p)
      }
      if (next === 2) power(false)
      stage = next
    }
    for (const p of pieces) {
      // The four limb covers can separate before or after the torso opens.
      if (p.key && f.armor[p.key] === 0 && p.part.parent === p.parent) release(p)
      if (p.pivot.parent) fly(p, dt)
      else if (p.part.parent === p.parent) {
        for (const c of p.part.children) if (c.material?.map) c.scale.x = base.scale.z
      }
    }
  }
  return { plate, inside, updateShell, resetShell }
}
