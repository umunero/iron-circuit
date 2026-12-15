import * as T from 'three'
import { wreckPhysics } from './dynamics.js'
import { V, clamp, seeded, PI } from './metal.js'
import { sound } from './sound.js'

// Capture visible assemblies in their exact impact poses. A shared geometry and
// material reference preserves the actual paint wear and exposed joints.
function detach(node) {
  const pivot = new T.Group(),
    box = new T.Box3()
  const orientation = node.getWorldQuaternion(new T.Quaternion()).normalize()
  const pos = node.getWorldPosition(V())
  const inv = new T.Matrix4().compose(pos, orientation, V(1, 1, 1)).invert()
  node.traverseVisible((obj) => {
    if (!obj.isMesh || !obj.geometry.attributes.position?.count) return
    const part = new T.Mesh(obj.geometry, obj.material)
    part.matrixAutoUpdate = false
    part.matrix.multiplyMatrices(inv, obj.matrixWorld)
    part.castShadow = part.receiveShadow = true
    pivot.add(part)
    const geo = part.geometry
    if (!geo.boundingBox) geo.computeBoundingBox()
    box.union(geo.boundingBox.clone().applyMatrix4(part.matrix))
  })
  if (box.isEmpty()) return
  const center = box.getCenter(V())
  for (const part of pivot.children) {
    const m = part.matrix.elements
    m[12] -= center.x
    m[13] -= center.y
    m[14] -= center.z
  }
  const half = box
    .getSize(V())
    .multiplyScalar(0.484)
    .max(V(0.06, 0.06, 0.06))
  pivot.quaternion.copy(orientation)
  pivot.position.copy(center).applyQuaternion(orientation).add(pos)
  return { pivot, half }
}

// Broken lines have a narrow bronze coupling, insulated rubber and a wire end.
function cutLine(bend, scale) {
  const group = new T.Group()
  const tip = V(0.065 * bend, -0.31, 0.09).multiplyScalar(scale)
  const curve = new T.CatmullRomCurve3([
    V(),
    V(0.043, -0.12, 0.032).multiplyScalar(scale),
    V(0.099 * bend, -0.21, 0.06).multiplyScalar(scale),
    tip,
  ])
  for (const [geometry, color, y] of [
    [new T.TubeGeometry(curve, 8, 0.023 * scale, 6, false), 0x141417, 0],
    [new T.CylinderGeometry(0.052 * scale, 0.048 * scale, 0.123 * scale, 6), 0xb1844c, -0.027 * scale],
    [new T.CylinderGeometry(0.038 * scale, 0.038 * scale, 0.04 * scale, 9), 0x7f8584, -0.097 * scale],
  ]) {
    const m = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: 0.36, metalness: y ? 0.8 : 0.29 }),
    )
    m.position.y = y
    group.add(m)
  }
  group.userData.tip = tip
  return group
}

export function makeWreck(scene, ring, oil, shower) {
  const frames = []
  const marks = []
  const lines = [cutLine(1, 1.2), cutLine(-1, 0.91), cutLine(1, 0.98), cutLine(-1, 1.21), cutLine(-1, 0.99)]
  let physics = null,
    age = 0,
    lastNoise = -10,
    lastSparks = -1,
    side = 0
  function release(robot, loser, winner, spec) {
    if (physics) return
    side = loser.i
    physics = wreckPhysics(winner)
    robot.base.updateWorldMatrix(true, true)
    const random = seeded(98563 + loser.model * 31 + winner.model * 162)
    const dir = V(Math.cos(winner.angle), 0, Math.sin(winner.angle))
    const across = V(-dir.z, 0, dir.x)
    const along = (x, y, z) => V(0, y, 0).addScaledVector(dir, x).addScaledVector(across, z)
    const center = robot.torso.localToWorld(V(0.11, 1.06, 0))
    oil.burst(center, along(0.1, 1.3, 0), 1.43)
    shower(center, 82, 1.82)
    sound('tear', side)
    const massLift = spec.lift
    let count = 0
    function send(node, weight, velocity, spin, cableAt = null) {
      const part = detach(node)
      if (!part) return
      const { pivot, half } = part
      const index = frames.length
      scene.add(pivot)
      const shadow = marks[index] ?? (marks[index] = ring.shadow(1, 1, 0.67))
      const extent = half.length()
      shadow.visible = true
      shadow.scale.setScalar(extent * 2.91)
      let line = null
      if (cableAt && count < lines.length) {
        line = lines[count++]
        line.position.copy(cableAt).sub(pivot.position).applyQuaternion(pivot.quaternion.clone().invert())
        pivot.add(line)
        oil.burst(cableAt, velocity.clone().multiplyScalar(0.58), 0.52)
        shower(cableAt, 13, 0.61, true)
      }
      const axis = V(random() - 0.54, random() - 0.5, random() - 0.5)
        .normalize()
        .multiplyScalar(spin * (0.83 + random() * 0.48))
      const body = physics.add(
        pivot.position,
        pivot.quaternion,
        half,
        weight,
        velocity,
        axis,
        (collider, speed, floor) => {
          const loc = V().copy(collider.position)
          if (floor) loc.y = 0.066
          if (age - lastNoise > 0.05) {
            sound('clank', side, Math.min(1, (Math.sqrt(weight) * speed) / 38))
            lastNoise = age
          }
          if (speed > 4.5 && age - lastSparks > 0.062) {
            shower(loc, Math.ceil(7 + speed), 0.54)
            lastSparks = age
          }
          if (floor && (weight > 24 || line) && speed > 3.05) oil.burst(loc, V(0, 1.15, 0), 0.33)
        },
      )
      frames.push({ pivot, half, body, shadow, extent, line })
    }
    const lift = massLift * 1.13,
      drive = spec.push * 0.74
    send(robot.head, 14, along(0.73 + drive, 3.06 + lift, -1.47), 9.3)
    send(
      robot.torso,
      79,
      along(0.77 + drive, 0.58 + lift, 0.6),
      4.85,
      robot.torso.localToWorld(V(0.28, 0.38, 0.21)),
    )
    send(robot.hips, 33, along(-0.57, 1.18 + lift, 0.82), 6.03)
    for (const s of robot.sides) {
      const lateral = Math.sign(s.pad.getWorldPosition(V()).sub(center).dot(across)) || s.s
      const v = (x, y, z) => along(x * drive, y + lift, z * lateral)
      const socket = s.pad.getWorldPosition(V())
      send(s.pad, 9, v(1.35, 2.1, 2.78), 11.7)
      send(s.upper, 14, v(0.61, 1.8, 2.22), 7.62, socket)
      send(s.lower, 18, v(-0.56, 0.77, 3.07), 8.4, s.lower.getWorldPosition(V()))
      send(s.fist, 21, v(-1.81, 1.96, 2.06), 9.45)
      send(s.thigh, 23, v(-0.74, 0.52, 1.64), 6.7)
      send(s.shin, 19, v(1.31, 0.99, 1.08), 7.23)
      send(s.foot, 25, v(0.52, 1.17, 0.65), 4.6)
    }
  }
  return {
    release,
    get active() {
      return !!physics
    },
    update(dt, sources) {
      if (!physics) return
      age += dt
      physics.step(dt)
      for (const { body, pivot, extent, shadow, line } of frames) {
        pivot.position.copy(body.position)
        pivot.quaternion.copy(body.quaternion)
        const p = pivot.position
        shadow.position.set(p.x, 0.016, p.z)
        shadow.rotation.set(-PI / 2, 0, 0)
        shadow.material.opacity = 0.82 * clamp(1.22 - (p.y - extent * 0.73) * 0.69, 0.05, 1)
        if (line && age < 4.7) {
          const tip = line.localToWorld(line.userData.tip.clone())
          tip.y = Math.max(0.06, tip.y)
          const vel = V().copy(body.velocity).multiplyScalar(0.49)
          vel.y += 0.28
          sources.push({ point: tip, direction: vel, rate: 17 * clamp(1 - age / 4.7) })
          if (age < 1.4 && Math.random() < dt * 2.7) shower(tip, 8, 0.41, true)
        }
      }
    },
    clear() {
      for (const { pivot, line, shadow } of frames) {
        if (line) line.removeFromParent()
        pivot.removeFromParent()
        shadow.visible = false
      }
      frames.length = 0
      physics = null
      lastNoise = lastSparks = -10
      age = 0
    },
  }
}
