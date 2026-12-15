import * as T from 'three'

// Deposits share one thickness field. Overlapping drops therefore merge and
// reflect the arena as one continuous slick, without stacking decal meshes.
const width = 11.2,
  size = 576,
  cells = 16,
  ppm = size / width
const roll = (a, b) => a + (b - a) * Math.random()
const up = new T.Vector3(0, 1, 0)

function slick(scene) {
  const pixels = new Uint8Array(size * size)
  const map = new T.DataTexture(pixels, size, size, T.RedFormat)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const material = new T.ShaderMaterial({
    transparent: true,
    uniforms: { density: { value: map }, pitch: { value: 1 / size }, span: { value: width } },
    vertexShader: `
      varying vec3 pos;
      void main(){
        pos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D density;
      uniform float pitch, span;
      varying vec3 pos;
      void main(){
        vec2 uv=pos.xz/span+.5;
        float d=texture2D(density,uv).r;
        if(d<.12)discard;
        vec2 s=vec2(pitch,0.);
        vec2 slope=vec2(
          texture2D(density,uv+s.xy).r-texture2D(density,uv-s.xy).r,
          texture2D(density,uv+s.yx).r-texture2D(density,uv-s.yx).r);
        vec2 wave=sin(pos.xz*28.+sin(pos.zx*17.));
        vec3 n=normalize(vec3(-slope.x*.45+wave.x*.014,1.,-slope.y*.45+wave.y*.014));
        vec3 eye=normalize(cameraPosition-pos);
        vec3 ray=reflect(-eye,n);
        float edge=1.-smoothstep(.16,.72,d);
        float fresnel=pow(1.-max(0.,dot(eye,n)),3.);
        // A thin amber/blue film over the graphite layer, strongest at the meniscus.
        float film=wave.x*.55+wave.y*.52+d*6.+pos.x*3.+pos.z*5.+eye.y*7.;
        vec3 color=vec3(.002,.003,.0045)+
          (.5+.5*cos(vec3(film,film+2.2,film+3.8)))*vec3(.013,.012,.019)*(.27+edge);
        // Broken reflection of the bright strips over the ring.
        float glint=pow(max(0.,cos(atan(ray.x,ray.z)*12.)),15.);
        float strip=exp(-pow(abs(ray.y-.37)*15.,2.));
        color+=vec3(.52,.71,.97)*(.024*fresnel+(.011+.20*glint)*strip);
        color+=vec3(.42,.61,.75)*.22*edge*max(0.,dot(slope,vec2(-.6,.8)));
        gl_FragColor=vec4(color,smoothstep(.12,.29,d));
        #include <colorspace_fragment>
      }`,
  })
  // Only submit tiles actually touched by oil.
  const side = width / cells,
    tile = new T.PlaneGeometry(side, side).rotateX(-Math.PI / 2)
  const mesh = new T.InstancedMesh(tile, material, cells * cells)
  const wet = new Uint8Array(cells * cells),
    matrix = new T.Matrix4()
  mesh.frustumCulled = false
  mesh.renderOrder = -2
  mesh.count = 0
  scene.add(mesh)
  const pending = []
  let elapsed = 0,
    dirty = false

  function mark(x, y, r) {
    const tileAt = (v) => Math.min(cells - 1, Math.max(0, Math.floor((v * cells) / size)))
    for (let j = tileAt(y - r); j <= tileAt(y + r); j++)
      for (let i = tileAt(x - r); i <= tileAt(x + r); i++) {
        if (wet[j * cells + i]) continue
        wet[j * cells + i] = 1
        matrix.makeTranslation((i + 0.5) * side - width / 2, 0.018, (j + 0.5) * side - width / 2)
        mesh.setMatrixAt(mesh.count++, matrix)
        mesh.instanceMatrix.needsUpdate = true
      }
  }
  function stain(x, y, r, h) {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    const r2 = r * r,
      endX = Math.min(size - 1, x + r),
      endY = Math.min(size - 1, y + r)
    mark(x, y, r + 2)
    for (let j = Math.max(0, Math.ceil(y - r)); j <= endY; j++) {
      const dy = (j - y) ** 2
      for (let i = Math.max(0, Math.ceil(x - r)); i <= endX; i++) {
        const w = 1 - ((i - x) ** 2 + dy) / r2
        const at = j * size + i
        if (w > 0) pixels[at] = Math.min(255, pixels[at] + h * w)
      }
    }
    dirty = true
  }
  function land(p, r) {
    let x = (p.x + width / 2) * ppm,
      y = (p.z + width / 2) * ppm
    if (x < 0 || y < 0 || x >= size || y >= size) return
    const radius = Math.max(1.6, r * ppm * 4.45)
    // Feed the edge of a growing pool after the center saturates.
    const phi = roll(0, Math.PI * 2)
    for (let j = 0; j < 4 && pixels[Math.floor(y) * size + Math.floor(x)] > 223; j++) {
      x += Math.cos(phi) * radius * 0.62
      y += Math.sin(phi) * radius * 0.62
      if (x < 0 || y < 0 || x >= size || y >= size) return
    }
    stain(x, y, Math.max(1.45, radius * 0.63), 165)
    if (radius > 4 && pending.length < 300) {
      pending.push({ x, y, radius, age: 0 })
      for (let j = 0; j < 2; j++) {
        const a = roll(0, Math.PI * 2),
          l = radius * roll(1.07, 1.95)
        stain(x + Math.sin(a) * l, y + Math.cos(a) * l, roll(1.35, 2.2), 173)
      }
    }
  }
  function update(dt) {
    elapsed += dt
    if (elapsed < 0.042) return
    for (let i = pending.length - 1; i >= 0; i--) {
      const e = pending[i]
      e.age += elapsed
      stain(e.x, e.y, e.radius * (0.61 + 0.41 * Math.min(1, e.age / 0.28)), Math.ceil(380 * elapsed))
      if (e.age >= 0.4) pending.splice(i, 1)
    }
    if (dirty) map.needsUpdate = true
    elapsed = 0
    dirty = false
  }
  return {
    land,
    update,
    clear() {
      pixels.fill(0)
      wet.fill(0)
      pending.length = 0
      mesh.count = 0
      map.needsUpdate = true
      elapsed = 0
      dirty = false
    },
  }
}

export function makeOil(scene) {
  const pools = slick(scene),
    capacity = 256
  // The rounded front beads up; the rear narrows to a dark filament.
  const geo = new T.SphereGeometry(1, 9, 7),
    xyz = geo.attributes.position
  for (let i = 0; i < xyz.count; i++) {
    const y = xyz.getY(i),
      profile = 0.77 + 0.52 * y
    xyz.setXYZ(i, xyz.getX(i) * profile, y, xyz.getZ(i) * profile)
  }
  geo.computeVertexNormals()
  const drops = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({
      color: 0x15130f,
      metalness: 0.32,
      roughness: 0.125,
      envMapIntensity: 1.45,
    }),
    capacity,
  )
  // Long drops are often only a few pixels across. Widen the reflected
  // light strip so motion doesn't alias it in and out from frame to frame.
  drops.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 reflected = reflect(-normalize(vViewPosition),normal);
       float strip = pow(max(0.,dot(reflected,vec3(-.78,.48,.4))),8.);
       outgoingLight += vec3(.51,.72,.93)*strip*.57;
       #include <opaque_fragment>`,
    )
  }
  drops.count = 0
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(drops)
  const entries = Array.from({ length: capacity }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    r: 0,
  }))
  const obj = new T.Object3D(),
    unit = new T.Vector3()
  let cursor = 0
  function emit(p, v, r) {
    const e = entries[cursor]
    cursor = (cursor + 1) % capacity
    e.p.copy(p)
    e.v.copy(v)
    e.r = r
    return e
  }
  function burst(point, direction, strength = 1) {
    const force = Math.max(0, Math.min(strength, 2))
    const count = Math.round(32 * force)
    for (let n = 0; n < count; n++) {
      const e = emit(point, direction, 0.013 + 0.035 * Math.random() ** 2)
      const angle = roll(0, Math.PI * 2),
        spread = roll(0.6, 3.6) * Math.sqrt(force)
      e.v.x += Math.cos(angle) * spread
      e.v.y += roll(-2, 3.1)
      e.v.z += Math.sin(angle) * spread
      e.p.addScaledVector(e.v, roll(0.007, 0.047))
    }
  }
  function update(dt, sources = []) {
    if (dt <= 0) return
    for (const { point, direction, rate } of sources) {
      for (let n = Math.floor(dt * rate + Math.random()); n > 0; n--) {
        const e = emit(point, direction, roll(0.022, 0.043))
        e.v.multiplyScalar(roll(0.78, 1.28))
        e.v.x += roll(-0.16, 0.16)
        e.v.y += roll(-0.21, 0.21)
        e.v.z += roll(-0.16, 0.16)
        e.p.addScaledVector(e.v, -Math.random() * dt)
      }
    }
    let count = 0
    const drag = Math.exp(-dt * 0.56)
    for (const e of entries) {
      if (!e.r) continue
      const { p, v, r } = e
      p.addScaledVector(v, dt)
      p.y -= 7.5 * dt * dt
      v.y -= 15 * dt
      v.multiplyScalar(drag)
      if (p.y <= 0.018 + r) {
        pools.land(p, r)
        e.r = 0
        continue
      }
      const length = Math.min(0.18, r + v.length() * 0.018)
      unit.copy(v).normalize()
      obj.position.copy(p).addScaledVector(unit, r - length)
      obj.quaternion.setFromUnitVectors(up, unit)
      obj.scale.set(r, length, r)
      obj.updateMatrix()
      drops.setMatrixAt(count++, obj.matrix)
    }
    drops.count = count
    if (count) drops.instanceMatrix.needsUpdate = true
    pools.update(dt)
  }
  return {
    burst,
    update,
    clear() {
      pools.clear()
      drops.count = 0
      for (const e of entries) e.r = 0
      cursor = 0
    },
  }
}
