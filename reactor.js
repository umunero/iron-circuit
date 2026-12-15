import * as T from 'three'
import { clamp } from './math.js'
const { sin, cos, PI } = Math
const tau = 2 * PI
const glow = {
  transparent: true,
  blending: T.AdditiveBlending,
  depthWrite: false,
  toneMapped: false,
  fog: false,
}

// Each ribbon is a strip with a camera-facing cross section. The shader
// expands it per eye, so both players see a bright filament at any angle.
function filaments(root, tint) {
  const geo = new T.BufferGeometry()
  const attr = (key, n) => {
    const a = new T.BufferAttribute(new Float32Array(2048 * n), n).setUsage(T.DynamicDrawUsage)
    geo.setAttribute(key, a)
    return a
  }
  const p = attr('position', 3),
    tangent = attr('ray', 3),
    width = attr('beam', 2)
  const indices = new T.BufferAttribute(new Uint16Array(6144), 1).setUsage(T.DynamicDrawUsage)
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    ...glow,
    side: T.DoubleSide,
    uniforms: { tint },
    vertexShader: `
      attribute vec3 ray;
      attribute vec2 beam;
      varying vec2 v;
      void main() {
        vec4 pt = modelViewMatrix * vec4(position, 1.);
        vec3 d = mat3(modelViewMatrix) * ray;
        vec2 side = vec2(d.y, -d.x);
        pt.xy += beam.x * side / max(.0001, length(side));
        gl_Position = projectionMatrix * pt;
        v = vec2(sign(beam.x), beam.y);
      }`,
    fragmentShader: `
      varying vec2 v;
      uniform vec3 tint;
      void main() {
        float d = abs(v.x);
        float hot = 1. - smoothstep(.03, .16, d);
        vec3 color = tint * (pow(1. - min(d,1.), 3.) + .24 * hot) + vec3(.94) * hot;
        gl_FragColor = vec4(color, v.y);
      }`,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geo, mat)
  mesh.frustumCulled = false
  root.add(mesh)
  let n = 0,
    count = 0
  const path = Array.from({ length: 97 }, () => new T.Vector3())
  function line(steps, radius, strength, loop = false) {
    for (let i = 0; i <= steps; i++) {
      const a = path[i - 1] || path[loop ? steps - 1 : 0]
      const b = path[i === steps ? (loop ? 1 : i) : i + 1]
      const pt = path[i]
      const fade = loop ? 1 : Math.min(1, i * 0.65, (steps - i) * 0.38)
      for (let side = -1; side <= 1; side += 2) {
        p.setXYZ(n, pt.x, pt.y, pt.z)
        tangent.setXYZ(n, b.x - a.x, b.y - a.y, b.z - a.z)
        width.setXY(n++, side * radius * (0.45 + 0.55 * fade), strength * fade)
      }
      if (i) {
        indices.setXYZ(count, n - 4, n - 3, n - 2)
        indices.setXYZ(count + 3, n - 3, n - 1, n - 2)
        count += 6
      }
    }
  }
  function commit() {
    geo.setDrawRange(0, count)
    for (const a of [p, tangent, width, indices]) a.needsUpdate = true
    count = n = 0
  }
  return { path, line, commit }
}

function emitter(scene, quad) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  const tint = { value: new T.Color() }
  const lines = filaments(root, tint)
  const corona = new T.Mesh(
    quad,
    new T.ShaderMaterial({
      ...glow,
      depthTest: false,
      uniforms: { tint, strength: { value: 0 }, hot: { value: 0 } },
      vertexShader: `
      varying vec2 v;
      void main() {
        v = uv * 2. - 1.;
        vec4 center = modelViewMatrix[3];
        center.xy += position.xy * length(modelViewMatrix[0].xyz);
        gl_Position = projectionMatrix * center;
      }`,
      fragmentShader: `
      uniform vec3 tint;
      uniform float strength, hot;
      varying vec2 v;
      void main() {
        float r = length(v);
        float fall = max(0., 1. - r);
        float glow = pow(fall, 3.) * .75;
        float flare = hot * fall * exp(-abs(v.y) * 94.);
        vec3 color = tint * (glow + 1.2 * flare) + hot * vec3(1.,.97,.86) * exp(-r * 11.);
        gl_FragColor = vec4(color, strength);
      }`,
    }),
  )
  corona.frustumCulled = false
  root.add(corona)
  function place(point, color) {
    root.position.copy(point)
    root.visible = true
    // The additive shaders write directly into the display color buffer.
    tint.value.set(color).convertLinearToSRGB()
  }
  function light(size, strength, hot) {
    corona.scale.setScalar(size)
    corona.material.uniforms.strength.value = strength
    corona.material.uniforms.hot.value = hot
    lines.commit()
  }
  return { root, ...lines, place, light }
}

function charge(e, t, power) {
  const { path, line } = e
  // Separate inclined paths wrap around the gauntlet and tighten as it loads.
  for (let i = 0; i < 5; i++) {
    const phase = i * 2.4 + t * (i % 2 ? 9 : -7)
    const tilt = i * 1.25 + t * 0.87
    const tick = Math.floor(t * 22 + i)
    for (let j = 0; j <= 30; j++) {
      const a = phase + j * 0.111
      const r = 0.51 + 0.15 * (1 - power) + 0.056 * sin(i * 6 + j * 23.5 + tick * 7.2)
      const y = r * sin(a)
      path[j].set(r * cos(a), y * cos(tilt), y * sin(tilt))
    }
    line(30, 0.048 + power * 0.033, power * 0.91)
  }
  for (let i = 0; i < 24; i++) {
    const u = (t * (1.75 + (i % 3) * 0.37) + i * 0.618) % 1
    const tilt = 3.97 * i
    for (let j = 0; j <= 10; j++) {
      const f = 1 - u + 0.018 * j
      const r = 0.395 + 1.05 * f * f
      const a = 1.67 * i + f * (i % 2 ? 1.9 : -2.1)
      path[j].set(r * cos(a), r * sin(a) * cos(tilt), r * sin(a) * sin(tilt))
    }
    line(10, 0.042, 0.97 * sin(u * PI) * power)
  }
  e.light(2.5 + 0.85 * power, power * (0.76 + 0.12 * sin(32 * t)), 0.45 * power)
}

function discharge(e) {
  const u = e.age / (e.strong ? 1.06 : 0.82)
  if (u >= 1) {
    e.root.visible = false
    return
  }
  const size = e.strong ? 1.44 : 1
  const { path, line } = e
  // Two pressure fronts travel in different planes through the arena.
  for (let i = 0; i < 2; i++) {
    const f = clamp((u - i * 0.055) * 1.45)
    if (f >= 1 || (i && !f)) continue
    const r = size * (0.3 + (i ? 2.1 : 2.9) * (1 - (1 - f) ** 3))
    const tilt = i ? 0.41 : 1.73
    for (let j = 0; j <= 96; j++) {
      const a = (j / 96) * tau
      const radius = r * (1 + 0.011 * sin(a * 17 + 9 * u) + 0.016 * sin(a * 9 - 17 * u))
      path[j].set(radius * cos(a), radius * sin(a) * cos(tilt), radius * sin(a) * sin(tilt))
    }
    line(96, size * (0.085 + 0.13 * (1 - f)), 0.89 * (1 - f) ** 1.8, true)
  }
  const f = clamp(u * 1.37)
  if (f < 1)
    for (let i = 0; i < (e.strong ? 19 : 12); i++) {
      const tick = Math.floor(u * 22 + 0.41 * i)
      const a = i * 2.4 + 0.21 * sin(4 * i + tick)
      const depth = 0.73 * sin(i * 7.9)
      const reach = size * (0.61 + 1.87 * Math.sqrt(f)) * (0.8 + 0.22 * sin(i * 1.8))
      for (let j = 0; j <= 19; j++) {
        const r = reach * (0.4 * f + ((1 - 0.4 * f) * j) / 19)
        const wobble = sin(j * 14.7 + i * 3 + tick * 8) * 0.08 + 0.13 * cos(j * 4.9 + i)
        path[j].set(
          r * cos(a) - wobble * sin(a),
          r * sin(a) + wobble * cos(a),
          r * depth + 0.05 * cos(j * 13),
        )
      }
      line(19, 0.076 * size, clamp(1.18 - f * 1.2) * (0.72 + 0.25 * sin(tick + i)))
    }
  e.light(size * (3.7 + u * 4), 1.8 * Math.exp(-u * 7.7), 1 - f)
}

export function reactor(scene) {
  const quad = new T.PlaneGeometry(1, 1)
  const fist = emitter(scene, quad)
  // Both fighters can lose armor on the same tick.
  const blasts = [emitter(scene, quad), emitter(scene, quad)]
  let next = 0,
    time = 0
  return {
    update(dt, point, intensity, color) {
      if (point && intensity > 0) {
        fist.place(point, color)
        time += dt
        charge(fist, time, clamp(intensity))
      } else {
        fist.root.visible = false
        time = 0
      }
      for (const e of blasts)
        if (e.root.visible && dt > 0) {
          e.age += dt
          discharge(e)
        }
    },
    burst(point, strong, color) {
      const e = blasts[next++ % blasts.length]
      e.age = 0
      e.strong = strong
      e.place(point, color)
      discharge(e)
    },
    clear() {
      for (const e of [fist, ...blasts]) e.root.visible = false
      next = time = 0
    },
  }
}
