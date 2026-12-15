import * as T from 'three'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const PI = Math.PI
export { clamp, mix } from './math.js'
export function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
}
export function paint(w, h, fn) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  fn(cv.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(cv)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
const rng = seeded(331),
  patina = paint(512, 512, (c, w, h) => {
    const im = c.createImageData(w, h)
    for (let i = 0; i < w * h * 4; i += 4) {
      const n = rng() * 100 + 100
      im.data.set([n, n, n, 255], i)
    }
    c.putImageData(im, 0, 0)
    for (let i = 0; i < 2100; i++) {
      let x = rng() * w,
        y = rng() * h
      c.strokeStyle = i % 3 ? 'rgba(65,65,65,.6)' : '#fff'
      c.lineWidth = rng() * 1.4 + 0.3
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + rng() ** 4 * 50 - 3, y + rng() ** 3 * 20 - 2)
      c.stroke()
    }
    for (let i = 0; i < 2800; i++) {
      c.fillStyle = rng() > 0.6 ? 'white' : '#111'
      c.fillRect(rng() * w, rng() * h, rng() * 2.2 + 0.3, rng() * 2 + 0.3)
    }
  })
patina.wrapS = patina.wrapT = T.RepeatWrapping
patina.colorSpace = T.NoColorSpace

// Pack casting grain, longitudinal brush marks and scoring into one mipmapped
// tile. All three follow each rigid assembly as it moves or detaches.
function toolingMap() {
  const size = 512,
    pixels = new Uint8Array(size * size * 4)
  const score = document.createElement('canvas')
  score.width = score.height = size
  const c = score.getContext('2d', { willReadFrequently: true })
  for (let n = 0; n < 186; n++) {
    const x = rng() * size,
      y = rng() * size,
      angle = (rng() - 0.5) * 2.45
    const reach = 5 + 54 * rng() ** 3,
      paths = n % 4 === 0 ? 4 : 1
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    for (let j = 0; j < paths; j++) {
      c.strokeStyle = 'rgba(255,255,255,' + (0.32 + 0.68 * rng()) + ')'
      c.lineWidth = 0.75 + 1.37 * rng()
      c.beginPath()
      c.moveTo(rng() * 4 - 4, j * 3)
      c.lineTo(reach * (0.4 + 0.6 * rng()), j * 3 + rng() * 3)
      c.stroke()
    }
    c.restore()
  }
  const strokes = c.getImageData(0, 0, size, size).data
  // Old lubricant webs downward from bolt recesses and spreads in fine runs.
  c.clearRect(0, 0, size, size)
  for (let n = 0; n < 49; n++) {
    const x = rng() * size,
      y = rng() * size
    for (let j = 0; j < 6; j++) {
      const u = x + (rng() - 0.5) * 19,
        span = 9 + Math.pow(rng(), 2) * 73
      const streak = c.createLinearGradient(u, y, u, y - span)
      streak.addColorStop(0, 'rgba(255,255,255,.39)')
      streak.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = streak
      c.fillRect(u, y - span, rng() * 5.6 + 0.7, span)
    }
  }
  const runoff = c.getImageData(0, 0, size, size).data
  const grids = [3, 7, 19, 49].map((n) => {
    const values = Float32Array.from({ length: n * n }, () => rng() - 0.5)
    return (x, y) => {
      const u = (x * n) / size,
        v = (y * n) / size,
        col = Math.floor(u),
        row = Math.floor(v)
      const f = u - col,
        g = v - row,
        tx = f * f * (3 - 2 * f),
        ty = g * g * (3 - 2 * g)
      const lerp = (a, b, t) => a + (b - a) * t
      const line = (j) => lerp(values[j * n + col], values[j * n + ((col + 1) % n)], tx)
      return lerp(line(row), line((row + 1) % n), ty)
    }
  })
  for (let y = 0; y < size; y++) {
    let brush = rng()
    for (let x = 0; x < size; x++) {
      const i = 4 * (y * size + x)
      if (rng() < 0.028) brush = rng()
      pixels[i] =
        128 +
        grids[0](x, y) * 74 +
        grids[1](x, y) * 61 +
        grids[2](x, y) * 46 +
        grids[3](x, y) * 31 +
        (rng() - 0.5) * 42
      pixels[i + 1] = brush * 194 + 61 * rng()
      pixels[i + 2] = strokes[i + 3]
      pixels[i + 3] = runoff[i + 3]
    }
  }
  const tex = new T.DataTexture(pixels, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}
const tooling = toolingMap()
export const metal = (color, m = 0.56, r = 0.33, glow = 0) => ({ color: new T.Color(color), m, r, glow })
export const black = metal(0x10151e, 0.55, 0.45),
  rubber = metal(0x090d13, 0.2, 0.56),
  steel = metal(0x444e5d, 0.82, 0.3),
  silver = metal(0xbecbda, 0.88, 0.27),
  chrome = metal(0xd7e2ed, 0.94, 0.17),
  gold = metal(0xfca320, 0.55, 0.35),
  white = metal(0xe4f0f8, 0.44, 0.29),
  graphite = metal(0x252d39, 0.68, 0.34)
const surface = new T.MeshStandardMaterial({ vertexColors: true })
const baseRoughness = 'float roughnessFactor=clamp(vFinish.y+(.55-grit)*.41,.12,.85);'
const baseMetalness = 'float metalnessFactor=vFinish.x;'

surface.onBeforeCompile = (s) => {
  s.uniforms.scar = { value: patina }
  s.vertexShader =
    'attribute vec4 finish; varying vec4 vFinish;varying vec2 faceUV;\n' +
    s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFinish=finish;faceUV=uv;')
  s.fragmentShader =
    'uniform sampler2D scar;varying vec2 faceUV;varying vec4 vFinish;\n' +
    s.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 vec2 q=abs(faceUV-.5)*2.;
 float edge=pow(max(q.x,q.y),10.);
 float grit=texture2D(scar,faceUV*vec2(.86,.65)).r;
 float worn=smoothstep(.72,.98,grit+edge*.249);
 diffuseColor.rgb*=.67+.35*grit;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.61,.69),worn*.44);
 totalEmissiveRadiance=vColor.rgb*vFinish.z;
 `,
      )
      .replace('#include <roughnessmap_fragment>', baseRoughness)
      .replace('#include <metalnessmap_fragment>', baseMetalness)
}
// Build one draw call per rigid assembly. Chamfered rings allow sloping, tapered panels.
export class Piece extends T.Group {
  constructor(parent) {
    super()
    parent?.add(this)
    this.stamp = rng()
    this.buf = { position: [], normal: [], color: [], finish: [], uv: [] }
  }
  addShape(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed()
    if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)))
    g.translate(x, y, z)
    const a = g.attributes,
      b = this.buf
    for (let i = 0; i < a.position.count; i++) {
      const shade = 0.91 + 0.09 * a.normal.getY(i)
      b.color.push(m.color.r * shade, m.color.g * shade, m.color.b * shade)
      b.finish.push(m.m, m.r, m.glow, this.stamp)
      b.uv.push(a.uv.getX(i), a.uv.getY(i))
      b.position.push(a.position.getX(i), a.position.getY(i), a.position.getZ(i))
      b.normal.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i))
    }
  }
  shell(m, rings, ...pose) {
    let p = [],
      u = []
    const ring = rings.map(([y, d, w, c = 0, x = 0, z = 0]) => {
      let a = d * 0.5,
        b = w * 0.5
      c = Math.min(c, a * 0.995, b * 0.995)
      return [
        [-a + c, -b],
        [a - c, -b],
        [a, -b + c],
        [a, b - c],
        [a - c, b],
        [-a + c, b],
        [-a, b - c],
        [-a, -b + c],
      ].map(([i, j]) => [x + i, y, z + j])
    })
    function face(a, b, c, d) {
      p.push(...a, ...b, ...c, ...a, ...c, ...d)
      u.push(0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0)
    }
    for (let j = 1; j < ring.length; j++) {
      let a = ring[j - 1],
        b = ring[j]
      for (let i = 0; i < 8; i++) {
        let k = (i + 1) % 8
        face(a[i], b[i], b[k], a[k])
      }
    }
    for (let j of [0, ring.length - 1]) {
      let a = ring[j].slice()
      if (j) a.reverse()
      const [, depth, width, , ox = 0, oz = 0] = rings[j]
      const capUV = ([x, , z]) => [
        (x - ox) / Math.max(depth, 0.001) + 0.5,
        (z - oz) / Math.max(width, 0.001) + 0.5,
      ]
      for (let i = 1; i < 7; i++) {
        p.push(...a[0], ...a[i], ...a[i + 1])
        u.push(...capUV(a[0]), ...capUV(a[i]), ...capUV(a[i + 1]))
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(u, 2))
    g.computeVertexNormals()
    // Lightly crown pressed faces and ease the bevels for a softer specular roll.
    const n = g.attributes.normal,
      centre = V(),
      axis = V(),
      radius = V()
    g.computeBoundingBox()
    g.boundingBox.getCenter(centre)
    for (let k = 0; k < n.count; k++) {
      radius.fromBufferAttribute(g.attributes.position, k).sub(centre).normalize()
      axis.fromBufferAttribute(n, k)
      const strength = Math.max(Math.abs(axis.x), Math.abs(axis.y), Math.abs(axis.z)) < 0.91 ? 0.27 : 0.09
      axis.addScaledVector(radius, strength).normalize()
      n.setXYZ(k, axis.x, axis.y, axis.z)
    }
    this.addShape(g, m, ...pose)
  }
  box(m, x, y, z, d, h, w, c = 0, rx = 0, ry = 0, rz = 0) {
    if (c <= 0.001) return this.addShape(new T.BoxGeometry(d, h, w), m, x, y, z, rx, ry, rz)
    c = Math.min(c, d * 0.48, w * 0.48)
    let e = Math.min(c * 0.52, h * 0.29)
    this.shell(
      m,
      [
        [-h / 2, d - e * 2, w - e * 2, c * 0.65],
        [-h / 2 + e, d, w, c],
        [h / 2 - e, d, w, c],
        [h / 2, d - e * 2, w - e * 2, c * 0.65],
      ],
      x,
      y,
      z,
      rx,
      ry,
      rz,
    )
  }
  cyl(m, x, y, z, r, h, axis = 'y', n = 16, rt = r, angle = 0) {
    this.addShape(
      new T.CylinderGeometry(rt, r, h, n),
      m,
      x,
      y,
      z,
      axis === 'z' ? PI / 2 : 0,
      angle,
      axis === 'x' ? -PI / 2 : 0,
    )
  }
  joint(m, x, y, z, r, sy = 1, sz = 1) {
    this.addShape(new T.SphereGeometry(r, 16, 10).scale(1, sy, sz), m, x, y, z)
  }
  rod(m, a, b, r, n = 10) {
    const p = V(...a),
      d = V(...b).sub(p)
    const g = new T.CylinderGeometry(r, r, d.length(), n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()))
    this.addShape(g, m, ...p.lerp(V(...b), 0.5).toArray())
  }
  end() {
    const g = new T.BufferGeometry()
    for (let [name, arr] of Object.entries(this.buf))
      g.setAttribute(name, new T.Float32BufferAttribute(arr, name === 'uv' ? 2 : name === 'finish' ? 4 : 3))
    const mesh = new T.Mesh(g, surface)
    mesh.castShadow = mesh.receiveShadow = true
    this.add(mesh)
    this.buf = null
    return this
  }
}
export function badge(p, txt, x, y, z, w, h, side = 1, color = '#eef5ff', slant = false) {
  const map = paint(256, 128, (c) => {
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    if (slant) c.transform(1, 0, -0.16, 1, 11, 0)
    c.font = '116px Title, Impact, sans-serif'
    c.fillText(txt, 128, 70, 242)
  })
  const m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshStandardMaterial({
      transparent: true,
      depthWrite: false,
      map,
      roughness: 0.48,
      metalness: 0.24,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  )
  m.position.set(x, y, z)
  m.scale.x = side
  p.add(m)
  return m
}
export function armorSurface() {
  const mat = surface.clone(),
    wear = { value: 0 }
  mat.userData.guarded = { value: 0 }
  mat.userData.breach = { value: 0 }
  mat.userData.online = { value: 1 }
  mat.userData.pulse = { value: 0 }
  mat.onBeforeCompile = (s) => {
    s.uniforms.guarded = mat.userData.guarded
    s.uniforms.breach = mat.userData.breach
    s.uniforms.pulse = mat.userData.pulse
    s.uniforms.online = mat.userData.online
    surface.onBeforeCompile(s)
    s.uniforms.abrasion = wear
    s.uniforms.tooling = { value: tooling }
    s.vertexShader =
      'varying vec3 vAxis;varying vec3 vLocal;\n' +
      s.vertexShader.replace('vFinish=finish;', 'vAxis=normal;vLocal=position;vFinish=finish;')
    s.fragmentShader =
      'varying vec3 vAxis;varying vec3 vLocal;uniform float abrasion, guarded, breach, pulse, online;uniform sampler2D tooling;\n' +
      s.fragmentShader.replace(
        'totalEmissiveRadiance=vColor.rgb*vFinish.z;',
        `
    vec3 norm=abs(vAxis);
    vec2 coord=norm.x>max(norm.y,norm.z)?vLocal.zy:norm.y>norm.z?vLocal.xz:vLocal.xy;
    coord+=vec2(vFinish.w,fract(vFinish.w*9.73));
    vec4 metalTex = texture2D(tooling,coord*.72);
    vec4 detail = texture2D(tooling,coord.yx*vec2(1.21,1.7)+.31);
    float enamel=(1.-smoothstep(.62,.77,vFinish.x))*smoothstep(.24,.43,vFinish.x);
    float rawSteel=smoothstep(.68,.84,vFinish.x);
    float litPart=step(.001,vFinish.z);
    float coat=(1.-litPart)*smoothstep(.24,.41,vFinish.x);
    float grain=metalTex.g-.5;
    float gritDepth=(metalTex.r-.5)*.83+(detail.r-.5)*.44;
    float polish=pow(max(q.x,q.y),20.);
    float scuff=metalTex.b+.35*detail.b;
    float distress=.318+gritDepth+edge*.292+(grit-.54)*.78+scuff*.59+abrasion*.35;
    float chip=smoothstep(.68,.79,distress)*coat;
    float dent=smoothstep(.83,.93,distress)*coat*(.24+.76*abrasion);
    float scratch=clamp(scuff*1.72,0.,1.)*coat;
    float grease=clamp(smoothstep(.032,.23,-gritDepth+.055*edge)*.86 + metalTex.a*1.18,0.,1.)*coat;
    float bare=clamp(chip+polish*.28+scratch*.58,0.,1.)*coat;
    vec3 nickel=mix(vec3(.31,.361,.42),vec3(.62,.67,.71),clamp(.43+1.18*grain+polish,0.,1.));
    vec3 layers=vColor.rgb*(.99+gritDepth*.59+grain*(.07+.37*rawSteel)+(grit-.54)*.15);
    layers*=1.-grease*(.55+.23*abrasion)-abrasion*.21;
    float oxidation=smoothstep(.55,.71,distress)*(1.-chip)*coat;
    layers=mix(layers,vec3(.086,.038,.018),oxidation*(.37+abrasion*.16));
    layers=mix(layers,nickel,bare);
    diffuseColor.rgb=mix(layers,vec3(.026,.034,.045),dent);
    if (litPart>.5) diffuseColor.rgb *= .04+.96*online;
    totalEmissiveRadiance=online*vColor.rgb*vFinish.z*(1.-.43*abrasion);
    if(abrasion>.999){
      float fissure=abs(sin(coord.x*28.+sin(coord.y*36.)*1.3+sin(coord.x*46.)*.67+metalTex.r*.65));
      float cracks=(1.-smoothstep(.028,.135,fissure))*smoothstep(.51,.76,distress);
      diffuseColor.rgb*=1.-.39*dent-.4*cracks;
      totalEmissiveRadiance+=online*vec3(1.,.165,.014)*(cracks*(.6+1.36*breach)*pulse+breach*chip*.26);
    }`,
      )
    s.fragmentShader = s.fragmentShader
      .replace(
        baseRoughness,
        `
    float brush=(.5-metalTex.g)*(.08+.22*rawSteel);
    float roughnessFactor=clamp(vFinish.y+brush+gritDepth*.23-.043*enamel
      -.1*grease+.13*oxidation+.045*abrasion+.16*dent-.047*bare,.123,.78);`,
      )
      .replace(baseMetalness, `float metalnessFactor=mix(vFinish.x,.91,bare)*(1.-.35*dent);`)
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
    // Pressed wells and score marks break up the reflected stadium lights.
    float heightField = coat * (gritDepth*.0023 -chip*.00048 -dent*.0014 -scratch*.00047);
    vec3 dx = -dFdx(vViewPosition), dy = -dFdy(vViewPosition);
    vec3 aT = cross(dy, normal), bT = cross(normal, dx);
    float jacobian = dot(dx, aT);
    vec3 slope = aT*dFdx(heightField)+bT*dFdy(heightField);
    normal=normalize(normal - sign(jacobian)*slope/max(abs(jacobian),.000001));`,
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
      outgoingLight+=guarded*vec3(.008,.91,.81)*(.045+.77*pow(grazing,2.)+.15*edge);
      #include <opaque_fragment>`,
    )
  }
  mat.customProgramCacheKey = () => 'wear'
  mat.userData.wear = wear
  return mat
}
