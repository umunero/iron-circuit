import * as T from 'three'

const random = (a, b) => a + Math.random() * (b - a)
const tau = 2 * Math.PI
const up = new T.Vector3(0, 1, 0)
const down = new T.Vector3(0, -1, 0)

// An enamel plate with a chipped corner, exposed steel bevel and dark backing.
// Separate faces keep the torn edges neutral when tinting each panel.
function fragments() {
  function surface() {
    const positions = [],
      colors = []
    function tri(a, b, c, color = 0xffffff) {
      positions.push(...a, ...b, ...c)
      const rgb = new T.Color(color)
      for (let j = 0; j < 3; j++) colors.push(rgb.r, rgb.g, rgb.b)
    }
    function geometry() {
      const mesh = new T.BufferGeometry()
      mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
      mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      mesh.computeVertexNormals()
      return mesh
    }
    return { tri, geometry }
  }
  const paint = surface(),
    edge = surface(),
    shard = surface()
  const shape = [
    [-0.52, -0.23],
    [-0.25, -0.42],
    [0.42, -0.3],
    [0.5, 0.17],
    [-0.08, 0.43],
    [-0.43, 0.29],
  ]
  const ring = (r, z) => shape.map(([x, y]) => [x * r, y * r, z])
  const top = ring(0.84, 0.1),
    rim = ring(1, 0.027),
    bottom = ring(0.96, -0.1)
  for (let i = 0; i < shape.length; i++) {
    const j = (i + 1) % shape.length
    paint.tri([0, 0, 0.1], top[i], top[j])
    edge.tri([0, 0, -0.1], bottom[j], bottom[i], 0x323d4a)
    edge.tri(rim[i], rim[j], top[i], 0xdde6ee)
    edge.tri(top[i], rim[j], top[j], 0xc2ccd5)
    edge.tri(bottom[i], bottom[j], rim[i], 0x465262)
    edge.tri(rim[i], bottom[j], rim[j], 0x93a2b4)
  }
  const points = [
    [-0.54, -0.17, 0],
    [0.47, -0.33, 0.01],
    [0.25, 0.44, 0],
    [-0.29, 0.23, 0.11],
  ]
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length
    shard.tri(points[i], points[j], [0.08, -0.1, 0.27], i === 2 ? 0xadb9c1 : 0x343e4e)
    shard.tri(points[j], points[i], [-0.1, 0.03, -0.19], i === 0 ? 0x798592 : 0x171d29)
  }
  return [paint.geometry(), edge.geometry(), shard.geometry()]
}

export function makeDebris(scene) {
  const [enamel, rim, chip] = fragments()
  const obj = new T.Object3D(),
    turn = new T.Quaternion(),
    align = new T.Quaternion(),
    normal = new T.Vector3()
  const group = new T.Group()
  scene.add(group)

  // Dense instance buffers keep all active armor breaks to three draw calls.
  function pool(geometry, capacity, panel) {
    const batch = (geo, metalness, roughness) => {
      const mat = new T.MeshStandardMaterial({ metalness, roughness, vertexColors: true })
      const mesh = new T.InstancedMesh(geo, mat, capacity)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.count = 0
      mesh.frustumCulled = false
      group.add(mesh)
      return mesh
    }
    const hull = batch(geometry, panel ? 0.47 : 0.7, panel ? 0.29 : 0.42)
    const trim = panel ? batch(rim, 0.82, 0.26) : null
    const entries = Array.from({ length: capacity }, () => ({
      p: new T.Vector3(),
      v: new T.Vector3(),
      axis: new T.Vector3(),
      q: new T.Quaternion(),
      scale: new T.Vector3(),
      color: new T.Color(),
      life: 0,
      spin: 0,
      bounces: 0,
    }))
    let cursor = 0
    function launch(at, fighter, part, outward) {
      const count = panel ? (part === 'body' ? 8 : 6) : 15
      const azimuth = Math.atan2(outward.z, outward.x)
      for (let i = 0; i < count; i++) {
        const e = entries[cursor]
        cursor = (cursor + 1) % capacity
        const angle = azimuth + ((i + random(0.08, 0.92)) / count - 0.5) * 4.6
        const speed = panel ? random(1.7, 4.05) : random(2.8, 6.4)
        const size = panel
          ? random(0.135, 0.235) * (part === 'body' ? 1.18 : part === 'head' ? 0.82 : 1)
          : random(0.051, 0.113)
        e.scale.set(size, size * random(0.61, 1.13), size * random(0.79, 1.12))
        e.p.copy(at).addScaledVector(outward, 0.05)
        e.v.set(Math.cos(angle) * speed, random(-1.1, 4.55), Math.sin(angle) * speed)
        e.p.addScaledVector(e.v, random(0.011, 0.042))
        e.axis.set(random(-1, 1), random(-1, 1), random(-1, 1)).normalize()
        e.q.setFromAxisAngle(e.axis, random(0, tau))
        e.color.set(fighter.spec.color).multiplyScalar(random(0.75, 1.24))
        e.spin = panel ? random(9, 20) : random(14, 33)
        e.bounces = 0
        e.life = panel ? random(1.69, 2.12) : random(1.13, 1.76)
      }
    }
    function advance(dt) {
      let count = 0
      const drag = Math.exp(-dt * (panel ? 0.47 : 0.85))
      for (const e of entries) {
        if (e.life <= 0) continue
        e.life -= dt
        if (e.life <= 0) continue
        const { p, v, q } = e
        if (dt > 0) {
          v.multiplyScalar(drag)
          v.y -= dt * 16.5
          p.addScaledVector(v, dt)
          q.multiply(turn.setFromAxisAngle(e.axis, e.spin * dt))
          for (const k of ['x', 'z']) {
            if (Math.abs(p[k]) > 5.6) {
              p[k] = Math.sign(p[k]) * 5.6
              v[k] *= -0.38
            }
          }
          if (e.bounces > 1) {
            normal.set(0, 0, 1).applyQuaternion(q)
            align.setFromUnitVectors(normal, normal.y > 0 ? up : down)
            turn.copy(q).premultiply(align)
            q.slerp(turn, 1 - Math.exp(-dt * 24))
          }
        }
        const t = Math.min(1, e.life / 0.44)
        obj.scale.copy(e.scale).multiplyScalar(t * t * (3 - 2 * t))
        // Estimate contact height from the tilted panel's support along world up.
        normal.copy(up).applyQuaternion(turn.copy(q).conjugate()).multiply(obj.scale)
        const floor =
          0.003 +
          Math.abs(normal.x) * 0.49 +
          Math.abs(normal.y) * 0.38 +
          Math.abs(normal.z) * (panel ? 0.1 : 0.23)
        if (p.y < floor && v.y < 0) {
          p.y = floor
          v.y = v.y < -1.05 ? -v.y * 0.33 : 0
          v.x *= 0.62
          v.z *= 0.62
          e.spin *= 0.48
          e.bounces++
        }
        obj.position.copy(p)
        obj.quaternion.copy(q)
        obj.updateMatrix()
        hull.setMatrixAt(count, obj.matrix)
        if (panel) {
          trim.setMatrixAt(count, obj.matrix)
          hull.setColorAt(count, e.color)
        }
        count++
      }
      hull.count = count
      if (trim) trim.count = count
      if (count) {
        hull.instanceMatrix.needsUpdate = true
        if (trim) {
          trim.instanceMatrix.needsUpdate = true
          hull.instanceColor.needsUpdate = true
        }
      }
      return count
    }
    function reset() {
      for (const e of entries) e.life = 0
      cursor = 0
      hull.count = 0
      if (trim) trim.count = 0
    }
    return { launch, advance, reset }
  }
  const plates = pool(enamel, 32, true),
    chips = pool(chip, 60, false)
  group.visible = false
  return {
    burst(position, fighter, part, outward) {
      plates.launch(position, fighter, part, outward)
      chips.launch(position, fighter, part, outward)
      group.visible = true
      plates.advance(0)
      chips.advance(0)
    },
    update(dt) {
      if (!group.visible || dt <= 0) return
      const count = plates.advance(dt) + chips.advance(dt)
      group.visible = count > 0
    },
    clear() {
      plates.reset()
      chips.reset()
      group.visible = false
    },
  }
}
