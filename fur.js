import * as T from 'three'
import { Piece, V, PI } from './metal.js'

// Soft surfaces for the furry cast. A pelt is drawn as a skin mesh plus a stack
// of instanced shells, each cut into strands by the fragment shader. Geometry
// with zero fur length (cloth, leather, noses, eyes) uses the same material.
// Phones and tablets draw fewer layers.
export const SHELLS = matchMedia('(pointer: coarse)').matches ? 8 : 12
const DEPTH = SHELLS.toFixed(1)

const surface = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0 })
// Tails flex in the vertex shader. Every point turns with its distance from the root:
// xy hold the sideways and upward curl, z and w a wave that travels to the tip.
const CURL = `uniform vec4 bend;
vec3 curl(vec3 v, float s) {
  float a = s * (bend.x + bend.z * sin(3.6 * s - bend.w)), b = s * bend.y;
  v = vec3(cos(a) * v.x + sin(a) * v.z, v.y, cos(a) * v.z - sin(a) * v.x);
  return vec3(cos(b) * v.x - sin(b) * v.y, sin(b) * v.x + cos(b) * v.y, v.z);
}
`
const flex = (s, bend) => {
  s.uniforms.bend = bend
  s.vertexShader =
    CURL +
    s.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  objectNormal = curl(objectNormal, length(position));')
      .replace('#include <project_vertex>', 'transformed = curl(transformed, length(position));\n#include <project_vertex>')
}
export function flexShadow(bend) {
  const mat = new T.MeshDepthMaterial()
  mat.onBeforeCompile = (s) => flex(s, bend)
  mat.customProgramCacheKey = () => 'tail shadow'
  return mat
}
export function furSurface(data, bend) {
  const mat = surface.clone()
  // Strand edges resolve through multisampling. Leave the canvas alpha opaque.
  mat.alphaToCoverage = true
  mat.blending = T.CustomBlending
  mat.blendSrc = T.OneFactor
  mat.blendDst = T.ZeroFactor
  mat.blendSrcAlpha = T.ZeroFactor
  mat.blendDstAlpha = T.OneFactor
  mat.onBeforeCompile = (s) => {
    s.uniforms.wear = data.wear
    s.uniforms.guarded = data.guarded
    s.vertexShader =
      `attribute vec2 pelt; attribute vec3 comb;
varying vec2 vPelt; varying vec3 vRoot; varying vec3 vAxis; varying float vLayer;\n` +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  vLayer = float(gl_InstanceID) / ${DEPTH};
  vPelt = pelt; vRoot = position; vAxis = normal;
  transformed += (normal * vLayer + comb * vLayer * vLayer) * pelt.x;`,
      )
    s.fragmentShader =
      `uniform float wear, guarded;
varying vec2 vPelt; varying vec3 vRoot; varying vec3 vAxis; varying float vLayer;
float hash3(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
}\n` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  // Turn and warp the lattice so that no rows line up with a flat surface.
  vec3 root = mat3(.36,.48,-.8, -.8,.6,0., .48,.64,.6) * vRoot * 46.;
  root += .9 * sin(root.yzx * .83 + 1.7 * sin(root.zxy * .37)) + 200.;
  // Average the strands once they are narrower than a pixel.
  float footprint = length(fwidth(root)), distant = smoothstep(.7, 1.9, footprint);
  float strand = mix(hash3(floor(root)), .55, distant);
  float cover = 1.;
  float furry = smoothstep(.002, .02, vPelt.x);
  if (vLayer > 0.) {
    if (vPelt.x < .004) discard;
    float tuft = noise3(vRoot * 13. + 40.);
    float tall = (.5 + .5 * strand) * (.52 + .72 * tuft) * (1. - .3 * wear);
    vec3 q = fract(root) - .5, n = normalize(vAxis);
    q -= n * dot(q, n);
    float reach = .16 + .56 * (1. - vLayer / tall);
    if (vLayer > tall) discard;
    cover = clamp((reach - length(q)) / max(footprint, .08) + .5, 0., 1.);
    cover = mix(cover, clamp(2.4 * reach * reach + .1, 0., 1.), distant);
    if (cover < .1) discard;
  }
  diffuseColor.a = cover;
  float mottled = noise3(vRoot * 5. + 20.);
  float light = mix(1., mix(.42, 1.16, pow(vLayer, .7)) * (.82 + .3 * strand) * (.88 + .22 * mottled), furry);
  diffuseColor.rgb *= light;
  float scuffs = smoothstep(.44, .72, noise3(vRoot * 8. + 90.));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.052, .043, .036), wear * (.18 + .42 * scuffs));`,
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPelt.y;')
        .replace(
          '#include <opaque_fragment>',
          `float grazing = 1. - abs(dot(normal, normalize(vViewPosition)));
  outgoingLight += furry * diffuseColor.rgb * .55 * pow(grazing, 2.5);
  outgoingLight += guarded * vec3(.008, .91, .81) * (.03 + .6 * pow(grazing, 2.));
  #include <opaque_fragment>`,
        )
  }
  if (bend) {
    const soft = mat.onBeforeCompile
    mat.onBeforeCompile = (s) => {
      soft(s)
      flex(s, bend)
    }
  }
  mat.customProgramCacheKey = () => (bend ? 'tail' : 'fur')
  return mat
}

const ZERO = V()
// Extends the machined part builder, so soft and armored geometry share a pivot.
export class Pelt extends Piece {
  constructor(parent) {
    super(parent)
    this.soft = { position: [], normal: [], color: [], pelt: [], comb: [], index: [] }
  }
  // color, len and comb may be constants or functions of the local position and normal.
  add3(g, { color, len = 0, rough = 0.85, comb = ZERO }) {
    const b = this.soft,
      base = b.position.length / 3
    const pos = g.attributes.position,
      nor = g.attributes.normal
    const get = (v, p, n) => (typeof v === 'function' ? v(p, n) : v)
    for (let i = 0; i < pos.count; i++) {
      const p = V().fromBufferAttribute(pos, i),
        n = V().fromBufferAttribute(nor, i)
      const c = get(color, p, n),
        d = get(comb, p, n)
      b.position.push(p.x, p.y, p.z)
      b.normal.push(n.x, n.y, n.z)
      b.color.push(c.r, c.g, c.b)
      b.pelt.push(get(len, p, n), rough)
      b.comb.push(d.x, d.y, d.z)
    }
    if (g.index) for (const i of g.index.array) b.index.push(base + i)
    else for (let i = 0; i < pos.count; i++) b.index.push(base + i)
  }
  ball(at, r, spec, rot = [0, 0, 0], n = 24) {
    const g = new T.SphereGeometry(1, n, Math.ceil(n * 0.7))
    const m = new T.Matrix4().compose(
      V(...at),
      rot.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...rot)),
      V(...r),
    )
    this.add3(g.applyMatrix4(m), spec)
  }
  // A swept tube with a varying radius. The path must stay in the local XY plane.
  sweep(points, radius, spec, n = 20, steps = 40) {
    const curve = new T.CatmullRomCurve3(points.map((p) => V(...p)))
    this.add3(
      grid(steps, n, (t, a) => {
        const c = curve.getPoint(t),
          d = curve.getTangent(t),
          r = radius(t)
        const side = V(-d.y, d.x, 0).normalize()
        return c.addScaledVector(side, Math.cos(a) * r).add(V(0, 0, Math.sin(a) * r))
      }),
      spec,
    )
  }
  cord(points, r, spec) {
    this.add3(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), 16, r, 7), spec)
  }
  cast(center, sdf, spec, options) {
    this.add3(cast(center, sdf, options), spec)
  }
  end() {
    super.end()
    const { index, ...arrays } = this.soft
    this.soft = null
    if (!index.length) return this
    const attrs = {}
    for (const [name, arr] of Object.entries(arrays))
      attrs[name] = new T.Float32BufferAttribute(arr, name === 'pelt' ? 2 : 3)
    const skin = new T.BufferGeometry(),
      coat = new T.InstancedBufferGeometry()
    for (const name of Object.keys(attrs)) {
      skin.setAttribute(name, attrs[name])
      coat.setAttribute(name, attrs[name])
    }
    skin.setIndex(index)
    // Bare triangles never need shells.
    const hairy = []
    for (let i = 0; i < index.length; i += 3) {
      const tri = [index[i], index[i + 1], index[i + 2]]
      if (tri.some((k) => arrays.pelt[k * 2] > 0.004)) hairy.push(...tri)
    }
    const mesh = new T.Mesh(skin, surface)
    mesh.castShadow = mesh.receiveShadow = true
    this.add(mesh)
    if (hairy.length) {
      coat.setIndex(hairy)
      coat.instanceCount = SHELLS
      const shells = new T.Mesh(coat, surface)
      shells.receiveShadow = true
      this.add(shells)
    }
    return this
  }
}

// Closed rings between two poles, with smooth normals across the seam.
function grid(rows, n, at) {
  const pos = [],
    ix = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i < n; i++) pos.push(...at(j / rows, (i * 2 * PI) / n).toArray())
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const a = j * n + i,
        b = j * n + ((i + 1) % n)
      ix.push(a, a + n, b, b, a + n, b + n)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setIndex(ix)
  g.computeVertexNormals()
  // Make sure that the winding faces outward whichever way the path runs.
  const c = V(),
    mid = Math.floor(rows / 2) * n
  for (let i = 0; i < n; i++) c.add(V().fromArray(pos, (mid + i) * 3))
  c.divideScalar(n)
  const probe = V().fromArray(pos, mid * 3).sub(c)
  if (probe.dot(V().fromBufferAttribute(g.attributes.normal, mid)) < 0) {
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]
    g.setIndex(ix)
    g.computeVertexNormals()
  }
  return g
}

// ---- Distance fields. Blending simple volumes gives one continuous anatomy. ----
export const egg = (c, r) => (p) => {
  const x = (p.x - c[0]) / r[0],
    y = (p.y - c[1]) / r[1],
    z = (p.z - c[2]) / r[2]
  const k = Math.hypot(x, y, z)
  return k < 1e-5 ? -Math.min(...r) : (k * (k - 1)) / Math.hypot(x / r[0], y / r[1], z / r[2])
}
export const limbShape = (a, b, ra, rb) => {
  const A = V(...a),
    d = V(...b).sub(A),
    len = d.lengthSq()
  return (p) => {
    const q = p.clone().sub(A),
      t = Math.min(1, Math.max(0, q.dot(d) / len))
    return q.addScaledVector(d, -t).length() - (ra + (rb - ra) * t)
  }
}
export const blend =
  (k, ...shapes) =>
  (p) => {
    let d = shapes[0](p)
    for (let i = 1; i < shapes.length; i++) {
      const e = shapes[i](p),
        h = Math.max(0, k - Math.abs(d - e)) / k
      d = Math.min(d, e) - h * h * k * 0.25
    }
    return d
  }
export const mirror = (make) => [make(1), make(-1)]

function hit(center, dir, sdf, far, offset = 0) {
  let t = far
  for (let i = 0; i < 70; i++) {
    const d = sdf(center.clone().addScaledVector(dir, t)) - offset
    if (Math.abs(d) < 0.0006) break
    t = Math.max(0.005, t - d * 0.85)
  }
  return center.clone().addScaledVector(dir, t)
}
export function gradient(sdf, p) {
  const e = 0.004,
    f = (x, y, z) => sdf(V(p.x + x, p.y + y, p.z + z))
  return V(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)).normalize()
}
// Find the skin along a direction, for anything mounted on it.
export function mount(center, dir, sdf) {
  const p = hit(V(...center), V(...dir).normalize(), sdf, 1.4)
  return { p, n: gradient(sdf, p) }
}
export function cast(center, sdf, { axis = 'y', rows = 40, n = 40, far = 1.4, stretch = 1 } = {}) {
  const c = V(...center)
  const g = grid(rows, n, (t, a) => {
    const v = t * PI,
      y = Math.cos(v) * stretch,
      r = Math.sin(v)
    const d = axis === 'x' ? V(y, r * Math.sin(a), r * Math.cos(a)) : V(r * Math.cos(a), y, r * Math.sin(a))
    return hit(c, d.normalize(), sdf, far)
  })
  const { position, normal } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const k = gradient(sdf, V().fromBufferAttribute(position, i))
    normal.setXYZ(i, k.x, k.y, k.z)
  }
  return g
}

// An armor plate pressed to the body underneath: an outer face, a rolled rim and
// a shadowed lining. `span(t)` gives the azimuth range for each height.
export function plateGeometry(sdf, { y0, y1, span, x = 0, z = 0, offset = 0.07, thick = 0.035, rows = 10, n = 16 }) {
  const pos = [],
    uv = [],
    ix = []
  const layer = (off) => {
    const first = pos.length / 3
    for (let j = 0; j <= rows; j++) {
      const t = j / rows,
        y = y0 + (y1 - y0) * t,
        [a0, a1] = span(t)
      for (let i = 0; i <= n; i++) {
        const s = i / n,
          a = a0 + (a1 - a0) * s
        const edge = Math.min(1, Math.min(t, 1 - t) * rows, Math.min(s, 1 - s) * n)
        const p = hit(V(x, y, z), V(Math.cos(a), 0, Math.sin(a)), sdf, 1.4, off - (1 - edge) * 0.012)
        pos.push(p.x, p.y, p.z)
        uv.push(s, t)
      }
    }
    return first
  }
  const top = layer(offset),
    low = layer(offset - thick),
    w = n + 1
  const quad = (a, b, c, d, flip) => (flip ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < n; i++) {
      const k = j * w + i
      quad(top + k, top + k + w, top + k + 1, top + k + w + 1, false)
      quad(low + k, low + k + w, low + k + 1, low + k + w + 1, true)
    }
  for (let i = 0; i < n; i++) {
    quad(top + i, top + i + 1, low + i, low + i + 1, false)
    const k = rows * w + i
    quad(top + k, top + k + 1, low + k, low + k + 1, true)
  }
  for (let j = 0; j < rows; j++) {
    const k = j * w
    quad(top + k, top + k + w, low + k, low + k + w, true)
    quad(top + k + n, top + k + n + w, low + k + n, low + k + n + w, false)
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(ix)
  g.computeVertexNormals()
  // Spans may run in either direction. Keep the outer face outward.
  const m = Math.floor(rows / 2) * w + Math.floor(n / 2)
  const out = V().fromBufferAttribute(g.attributes.position, m).sub(V(x, 0, z)).setY(0)
  if (out.dot(V().fromBufferAttribute(g.attributes.normal, m)) < 0) {
    for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]
    g.setIndex(ix)
    g.computeVertexNormals()
  }
  return g
}
