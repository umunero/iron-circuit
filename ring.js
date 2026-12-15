import { canvasWear, rigRopes, postFittings, underDeck, crowd } from './ringside.js'
import * as T from 'three'
import { Piece, metal, black, steel, graphite, silver, PI, seeded, paint } from './metal.js'
const random = seeded(71)
function studio(scene, renderer) {
  // A high dynamic range reflection rig for the enamel and machined edges.
  const w = 512,
    h = 256,
    data = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h
      let l = (v > 0.55 ? 0.061 : 0.013) + Math.sin(v * PI) * 0.1
      if (v > 0.72 && v < 0.89 && (u * 8) % 1 < 0.57) l += 7.34
      if (v > 0.55 && v < 0.62 && (u * 12) % 1 < 0.35) l += 4.98
      if (v > 0.42 && v < 0.444) l += 0.76
      if (v < 0.27) l += 0.18
      if (v > 0.96) l += 0.84
      data.set([l * (u > 0.48 ? 1 : 0.64), l * 0.858, l * (u > 0.48 ? 0.705 : 1), 1], 4 * (j * w + i))
    }
  const t = new T.DataTexture(data, w, h, T.RGBAFormat, T.FloatType)
  t.mapping = T.EquirectangularReflectionMapping
  t.needsUpdate = true
  const bake = new T.PMREMGenerator(renderer)
  scene.environment = bake.fromEquirectangular(t).texture
  scene.environmentIntensity = 0.79
  t.dispose()
  bake.dispose()
}
function flooring() {
  return paint(2048, 2048, (c, w, h) => {
    c.fillStyle = '#444847'
    c.fillRect(0, 0, w, h)
    c.translate(1024, 1024)
    c.strokeStyle = '#313435'
    c.lineWidth = 1
    for (let i = -1024; i <= 1024; i += 256) {
      c.beginPath()
      c.moveTo(i, -1024)
      c.lineTo(i, 1024)
      c.moveTo(-1024, i)
      c.lineTo(1024, i)
      c.stroke()
    }
    c.strokeStyle = '#73818b'
    c.lineWidth = 6
    c.strokeRect(-883, -883, 1766, 1766)
    c.lineWidth = 2
    c.strokeRect(-897, -897, 1794, 1794)
    for (let s = 0; s < 4; s++) {
      const blueSide = s % 2 === 0
      c.fillStyle = blueSide ? '#125782' : '#883937'
      c.fillRect(-935, 912, 1870, 24)
      c.save()
      c.translate(0, 850)
      c.font = '58px Title'
      c.textAlign = 'center'
      c.fillStyle = '#8393a0'
      c.fillText('I R O N    C I R C U I T', 0, -14)
      c.restore()
      for (let k = -7; k <= 7; k++) if (Math.abs(k) > 2) c.fillRect(k * 105, 837, 76, 9)
      c.rotate(PI / 2)
    }
    for (let i = 0; i < 2; i++) {
      c.rotate(PI)
      c.strokeStyle = i ? '#426478' : '#9b5445'
      for (let [r, q, e] of [
        [486, 14, 0],
        [468, 3, 0],
        [448, 9, 1],
        [411, 3, 0],
      ]) {
        c.lineWidth = q
        c.setLineDash(e ? [3, 21] : [])
        c.beginPath()
        c.arc(0, 0, r, -1.49, 1.49)
        c.stroke()
      }
      c.save()
      c.rotate(-PI / 2)
      c.textAlign = 'center'
      c.fillStyle = '#8998a7'
      c.font = '57px Title'
      c.transform(1, 0, -0.12, 1, 0, 0)
      c.fillText('IRON  CIRCUIT', 0, 342)
      c.restore()
    }
    c.save()
    c.rotate(PI / 2)
    c.scale(11, 11)
    c.translate(-22, -18)
    c.fillStyle = '#73818e'
    c.fill(new Path2D('M1 17 12 2h29l-5 7H16l-6 8 6 9h10l4-6H17l5-7h21L30 33H12z'))
    c.restore()
    for (let i = 0; i < 10000; i++) {
      const x = random() * 2048 - 1024,
        y = random() * 2048 - 1024
      c.globalAlpha = random() * 0.27
      c.strokeStyle = random() > 0.5 ? '#10181b' : '#a4b2b9'
      c.lineWidth = random() ** 4 * 4 + 0.45
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + random() ** 2 * 72 - 24, y + random() ** 3 * 72 - 24)
      c.stroke()
    }
    // Scuffed canvas, with a broad overhead pool of light and a worn center.
    for (let j = 0; j < 220; j++) {
      const x = (random() - 0.5) * 1850,
        y = (random() - 0.5) * 1850
      c.save()
      c.globalAlpha = 0.034 + random() * 0.143
      c.translate(x, y)
      c.rotate(random() * 6.28)
      c.strokeStyle = j % 3 ? '#151714' : '#d2c5ac'
      const end = 0.24 + random() * 1.42
      for (let z = 0; z < 18; z++) {
        c.beginPath()
        c.lineWidth = random() * 3
        c.arc(0, 0, 48 + random() * 38, 0.06 + random() * 0.13, end * (0.51 + random() * 0.49))
        c.stroke()
      }
      c.restore()
    }
    c.globalAlpha = 1
    const wash = c.createRadialGradient(22, -20, 88, 22, -20, 1180)
    wash.addColorStop(0, '#b3af9c09')
    wash.addColorStop(0.59, '#14191a43')
    wash.addColorStop(1, '#0b0f14d9')
    c.fillStyle = wash
    c.fillRect(-1024, -1024, 2048, 2048)
    canvasWear(c, w, h)
  })
}
export function makeRing(scene, renderer, image) {
  studio(scene, renderer)
  const back = paint(2048, 1024, (c, w, h) => {
    c.fillStyle = '#0a101c'
    c.fillRect(0, 0, w, h)
    c.drawImage(image, 0, 198, w, h - 198)
    const g = c.createLinearGradient(0, 198, 0, 282)
    g.addColorStop(0, '#0a101c')
    g.addColorStop(1, '#0a101c00')
    c.fillStyle = g
    c.fillRect(0, 196, w, 90)
  })
  back.colorSpace = T.SRGBColorSpace
  back.wrapS = T.MirroredRepeatWrapping
  back.repeat.set(4, 1)
  back.needsUpdate = true
  const wall = new T.Mesh(
    new T.CylinderGeometry(32, 32, 28.5, 96, 1, true),
    new T.MeshBasicMaterial({ map: back, side: T.BackSide, toneMapped: false }),
  )
  wall.position.y = 3.75
  wall.scale.x = -1
  wall.rotation.y = -PI / 2
  scene.add(wall)
  const update = crowd(wall)
  underDeck(scene)
  const floorMap = flooring()
  const floor = new T.Mesh(
    new T.PlaneGeometry(12.4, 12.4),
    new T.MeshStandardMaterial({
      map: floorMap,
      bumpMap: floorMap,
      bumpScale: 0.026,
      metalness: 0.16,
      roughness: 0.62,
      envMapIntensity: 0.56,
    }),
  )
  floor.rotation.x = -PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const rails = []
  const cool = metal(0x254b61, 0.33, 0.4),
    hot = metal(0x7c2c22, 0.33, 0.4),
    ledBlue = metal(0x578fa6, 0.15, 0.2, 0.49),
    ledRed = metal(0xde633b, 0.15, 0.2, 0.48)
  const foam = metal(0x101722, 0.17, 0.51)
  const logo = paint(128, 512, (c) => {
    c.translate(64, 256)
    c.rotate(PI / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#edeeee'
    c.font = '69px Title'
    c.fillText('IRON CIRCUIT', 0, 0)
    c.strokeStyle = '#c1b9a5a0'
    c.setLineDash([6, 5])
    c.strokeRect(-247, -56, 494, 112)
    const random = seeded(980)
    c.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 620; i++) {
      c.globalAlpha = random() * 0.91
      c.fillRect(random() * 510 - 255, random() * 104 - 52, random() * 5.5, random() * 3)
    }
  })
  const postLogo = new T.MeshBasicMaterial({ map: logo, transparent: true })
  for (let s of [-1, 1])
    for (let d of [-1, 1]) {
      const strips = new Piece(scene)
      const x = s * 5.71,
        z = d * 5.71,
        m = s > 0 ? hot : cool,
        e = s > 0 ? ledRed : ledBlue
      strips.cyl(black, x, 1.56, z, 0.185, 3.12)
      strips.cyl(silver, x, 3.095, z, 0.193, 0.077)
      strips.cyl(m, x, 2.975, z, 0.19, 0.174)
      let a = Math.atan2(-s, -d)
      strips.box(m, x * 0.955, 1.675, z * 0.955, 0.724, 2.623, 0.351, 0.085, 0, a)
      strips.box(foam, x * 0.933, 1.664, z * 0.933, 0.57, 2.34, 0.151, 0.048, 0, a)
      const tag = new T.Mesh(new T.PlaneGeometry(0.5, 1.916), postLogo)
      tag.position.set(x * 0.922, 1.681, z * 0.922)
      tag.rotation.y = a
      strips.add(tag)
      for (let y of [2.896, 0.429]) strips.box(e, x * 0.929, y, z * 0.929, 0.59, 0.039, 0.053, 0.012, 0, a)
      postFittings(strips, x, z, s, d, a)
      strips.end()
      rails.push({ group: strips, x: s, z: d, corner: true })
    }
  for (let n = 0; n < 4; n++) {
    const strips = new Piece(scene)
    const a = (n * PI) / 2,
      p = (v, y, q = 5.63) => [Math.cos(a) * v - Math.sin(a) * q, y, Math.sin(a) * v + Math.cos(a) * q]
    rigRopes(strips, p, a, { hot, cool, foam })
    for (let s of [-1, 1]) {
      const red = p(2 * s, 0)[0] > 0
      strips.box(red ? ledRed : ledBlue, ...p(2.78 * s, 0.092), 5.482, 0.042, 0.109, 0, 0, -a)
      strips.box(black, ...p(2.78 * s, 0.048, 5.69), 5.5, 0.207, 0.083, 0, 0, -a)
    }
    strips.end()
    rails.push({ group: strips, x: -Math.sin(a), z: Math.cos(a), corner: false })
  }
  function reveal(cam, mode) {
    // Cut away only the camera-side ropes and corner posts.
    for (const { group, x, z, corner } of rails) {
      const p = cam.position
      group.visible = corner ? x * p.x < 4.66 || z * p.z < 4.66 : x * p.x + z * p.z < 5.36
    }
    wall.position.y = mode === 0 ? 2.25 : mode === 1 ? 4.94 : 3.75
    wall.rotation.y = mode === 0 ? Math.PI * 0.25 : -Math.PI * 0.75
    wall.scale.y = mode === 0 ? Math.max(1, 1.15 / cam.aspect) : 1
  }
  const sun = new T.DirectionalLight(0xffe1ba, 2.85)
  sun.position.set(-3.55, 8, 3.16)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { top: 7, bottom: -7, left: -7, right: 7, near: 0.24, far: 20 })
  sun.shadow.normalBias = 0.019
  sun.shadow.bias = -0.00035
  sun.shadow.radius = 2.16
  scene.add(sun, new T.HemisphereLight(0xcde0ff, 0x80685a, 0.41))
  const rim = (x, y, z, color, power) => {
    const a = new T.DirectionalLight(color, power)
    a.position.set(x, y, z)
    scene.add(a)
  }
  rim(3, 4, -3, 0xc5e5fe, 3.18)
  rim(-6, 1, -3, 0x79adcf, 2.05)
  rim(6, 1, 3, 0xff9b60, 0.94)
  const glow = paint(256, 256, (c) => {
    let g = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    g.addColorStop(0, 'white')
    g.addColorStop(0.17, 'rgba(255,255,255,.78)')
    g.addColorStop(0.56, 'rgba(255,255,255,.19)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 256, 256)
  })
  const impacts = new T.PointLight(0xffa230, 0, 5, 1.9)
  scene.add(impacts)
  function shadow(w, h, o) {
    const plane = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: glow,
        color: 0x02050c,
        transparent: true,
        depthWrite: false,
        opacity: o,
      }),
    )
    plane.rotation.x = -PI / 2
    scene.add(plane)
    return plane
  }
  // Dust caught in the overhead lamps is in world space, behind or in front of metal.
  const flecks = new T.BufferGeometry(),
    particles = []
  for (let i = 0; i < 380; i++) particles.push((random() - 0.5) * 18, random() * 6.7, (random() - 0.5) * 16)
  flecks.setAttribute('position', new T.Float32BufferAttribute(particles, 3))
  const dust = new T.Points(
    flecks,
    new T.PointsMaterial({
      size: 0.035,
      color: 0xffdec3,
      map: glow,
      blending: T.AdditiveBlending,
      opacity: 0.36,
      depthWrite: false,
      transparent: true,
    }),
  )
  scene.add(dust)
  return { impacts, shadow, glow, reveal, wall, floor, dust, update }
}
