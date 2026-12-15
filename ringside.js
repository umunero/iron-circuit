import * as T from 'three'
import { Piece, V, PI, metal, silver, black, graphite, steel, rubber, seeded } from './metal.js'

// Separate thread wear from the printed logo so worn paint and dirt collect
// in the same creases. Bake once into the existing arena texture.
export function canvasWear(c, w, h) {
  const rnd = seeded(36812)
  c.save()
  c.globalAlpha = 1
  // Steel soles leave incomplete, overlapping tread marks.
  for (let j = 0; j < 65; j++) {
    c.save()
    c.translate((rnd() - 0.5) * 1650, (rnd() - 0.5) * 1650)
    c.rotate(rnd() * 2 * PI)
    c.fillStyle = rnd() > 0.3 ? '#110e0d' : '#decaa9'
    c.globalAlpha = 0.034 + rnd() * 0.109
    const fade = rnd() > 0.5
    for (let tread = 0; tread < 6; tread++) {
      const x = tread * 10.4
      const s = fade ? tread / 5 : 1 - tread / 5
      c.fillRect(x, 0, 5.2, rnd() * 15 + s * 45)
      c.fillRect(x, -4, 5.2, -rnd() * 17 - s * 28)
    }
    c.restore()
  }
  // The seams run all the way around the platform.
  c.setLineDash([])
  for (let edge = 0; edge < 4; edge++) {
    c.fillStyle = '#14192096'
    c.fillRect(-959, 952, 1918, 6)
    c.fillStyle = '#a8a09a63'
    for (let j = -944; j < 944; j += 12) c.fillRect(j, 950, 7, 1.6)
    for (let j = -924; j <= 924; j += 88) {
      for (const [radius, dy, color] of [
        [9, 0, '#13171980'],
        [7, 0, '#818883b0'],
        [4.6, 0, '#0f151d'],
        [3, 1, '#11161c'],
      ]) {
        c.fillStyle = color
        c.beginPath()
        c.arc(j, 974 + dy, radius, 0, 2 * PI)
        c.fill()
      }
    }
    c.rotate(PI / 2)
  }
  c.restore()
  // A repeatable low-frequency field for wax, dried stains and peeled ink.
  const grain = document.createElement('canvas')
  grain.width = grain.height = 256
  const gc = grain.getContext('2d'),
    tile = gc.createImageData(256, 256)
  for (let i = 0; i < tile.data.length; i += 4) {
    const n = rnd() * 255
    tile.data[i] = tile.data[i + 1] = tile.data[i + 2] = n
    tile.data[i + 3] = 255
  }
  gc.putImageData(tile, 0, 0)
  c.save()
  c.globalCompositeOperation = 'overlay'
  c.imageSmoothingEnabled = true
  for (const [span, opacity] of [
    [14, 0.057],
    [63, 0.067],
    [255, 0.088],
  ]) {
    c.globalAlpha = opacity
    c.drawImage(grain, 0, 0, span, span, -w / 2, -h / 2, w, h)
  }
  c.restore()
  const image = c.getImageData(0, 0, w, h),
    px = image.data
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k += 4) {
      const thread = ((x & 3) < 2 ? 1 : -1) * ((y & 3) < 2 ? 1 : -1)
      const n = (rnd() - 0.5) * 31 + thread * 7
      if (px[k + 2] > 95 && rnd() < 0.104) {
        px[k] = 69
        px[k + 1] = 72
        px[k + 2] = 73
      }
      px[k] += n
      px[k + 1] += n
      px[k + 2] += n
    }
  c.putImageData(image, 0, 0)
}

// Padded ropes bow slightly between retainers. Each section is batched with
// its corner fittings; the cutaway camera still hides one complete side.
export function rigRopes(mesh, p, a, materials) {
  const { hot, cool, foam } = materials
  const clamp = metal(0x67625a, 0.8, 0.34),
    band = metal(0x968f7d, 0.51, 0.47)
  const heights = [0.56, 1.204, 1.848, 2.492]
  for (const [i, h] of heights.entries()) {
    const getY = (x) => h - (0.065 + 0.008 * (i % 2)) * (1 - (x / 5.59) ** 2)
    const m = i === 3 || i === 0 ? graphite : foam
    const points = Array.from({ length: 7 }, (_, j) => {
      const x = (j / 3 - 1) * 5.5
      return V(...p(x, getY(x)))
    })
    mesh.addShape(new T.TubeGeometry(new T.CatmullRomCurve3(points), 8, 0.058, 9, false), m)
    for (const s of [-1, 1]) {
      const team = p(s * 4, h)[0] > 0 ? hot : cool
      function cuff(finish, from, to, r, n = 8) {
        // Open sleeves fit over the cord. No cap discs inside the rope.
        const first = V(...p(s * from, getY(from))),
          last = V(...p(s * to, getY(to)))
        const axis = last.clone().sub(first)
        const sleeve = new T.CylinderGeometry(r, r, axis.length(), n, 1, true)
        sleeve.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), axis.normalize()))
        mesh.addShape(sleeve, finish, ...first.lerp(last, 0.5).toArray())
      }
      cuff(team, 3.79, 5.06, 0.067, 12)
      cuff(band, 3.72, 3.79, 0.069)
      cuff(rubber, 3.695, 3.72, 0.064)
      cuff(black, 2.85, 3.07, 0.07)
      cuff(clamp, 1.125, 1.175, 0.061)
      cuff(rubber, 4.95, 5.025, 0.079)
      cuff(clamp, 5.025, 5.102, 0.086, 6)
      cuff(silver, 5.102, 5.32, 0.047)
      cuff(steel, 5.304, 5.37, 0.068, 6)
      cuff(graphite, 5.36, 5.65, 0.098)
      for (const x of [3.842, 4.041, 4.24, 4.44, 4.64, 4.84]) cuff(m, x, x + 0.009, 0.068, 9)
    }
  }
  // The ties surround each rope, with a washer on the ring-facing side.
  for (const s of [-1, 1]) {
    mesh.box(foam, ...p(s * 2.96, 1.47), 0.162, 2.135, 0.128, 0.027, 0, -a)
    for (const h of heights) {
      const y = h - 0.051
      mesh.addShape(new T.BoxGeometry(0.177, 0.16, 0.17), graphite, ...p(s * 2.96, y), 0, -a)
      mesh.rod(clamp, p(s * 2.96, y, 5.544), p(s * 2.96, y, 5.53), 0.042, 10)
      mesh.rod(black, p(s * 2.96, y, 5.526), p(s * 2.96, y, 5.515), 0.021, 6)
    }
  }
}

export function postFittings(group, x, z, s, d, a) {
  const face = (l, y, q) => [x + d * l * 0.707 - s * q * 0.707, y, z - s * l * 0.707 - d * q * 0.707]
  const collar = metal(0x867b6e, 0.71, 0.42)
  group.cyl(graphite, x, 0.08, z, 0.314, 0.15, 'y', 14)
  group.cyl(steel, x, 0.154, z, 0.263, 0.07, 'y', 16)
  for (let j = 0; j < 6; j++) {
    const phi = (j * PI) / 3
    group.cyl(collar, x + 0.25 * Math.cos(phi), 0.155, z + 0.25 * Math.sin(phi), 0.036, 0.039, 'y', 6)
  }
  const cord = metal(0x443d36, 0.28, 0.63)
  for (const sign of [-1, 1]) {
    // Piped padded side edges follow the height of the corner pad.
    group.rod(cord, face(sign * 0.307, 0.465, 0.536), face(sign * 0.307, 2.87, 0.536), 0.018, 8)
    for (const h of [0.56, 1.204, 1.848, 2.492]) {
      group.addShape(new T.BoxGeometry(0.055, 0.131, 0.323), black, ...face(sign * 0.348, h, 0.33), 0, a)
      group.rod(collar, face(sign * 0.377, h, 0.36), face(sign * 0.39, h, 0.36), 0.041, 8)
    }
  }
  group.cyl(graphite, x, 3.157, z, 0.128, 0.078, 'y', 12)
  group.cyl(silver, x, 3.192, z, 0.078, 0.039, 'y', 6)
}

// In elevated shots the canvas now drops away into a recessed truss, cable
// loom and dim ringside service deck. One draw for the entire lower structure.
export function underDeck(scene) {
  const p = new Piece(scene),
    shadow = metal(0x111822, 0.18, 0.92)
  const edge = metal(0x272b30, 0.48, 0.46),
    frame = metal(0x363531, 0.7, 0.45)
  const lamp = metal(0xb5763c, 0.17, 0.43, 0.68)
  for (let n = 0; n < 4; n++) {
    const a = (n * PI) / 2
    const at = (x, y, r) => [Math.cos(a) * x - Math.sin(a) * r, y, Math.sin(a) * x + Math.cos(a) * r]
    const panel = (m, x, y, z, w, h, d) => p.addShape(new T.BoxGeometry(w, h, d), m, ...at(x, y, z), 0, -a)
    panel(black, 0, -0.44, 6.106, 12.34, 0.84, 0.15)
    p.rod(graphite, at(-6.2, -0.037, 6.195), at(6.2, -0.037, 6.195), 0.035, 8)
    panel(edge, 0, -0.71, 6.178, 12.39, 0.078, 0.061)
    panel(shadow, 0, -1.22, 6.07, 12.15, 0.76, 0.1)
    p.rod(frame, at(-7.74, -0.69, 8.86), at(7.74, -0.69, 8.86), 0.042, 8)
    for (let j = -4; j <= 4; j++) {
      const x = j * 1.45
      panel(edge, x, -0.96, 8.86, 1.407, 0.44, 0.12)
      p.rod(steel, at(x, -0.68, 8.86), at(x, -1.49, 8.86), 0.046, 8)
      panel(frame, x, -0.94, 6.2, 0.108, 1.14, 0.12)
      p.rod(graphite, at(x - 0.59, -1.44, 6.21), at(x, -0.72, 6.21), 0.038, 6)
      if (j % 2 === 0) panel(lamp, x, -0.076, 6.24, 0.137, 0.039, 0.024)
    }
    for (let k = 0; k < 3; k++) {
      const path = Array.from({ length: 6 }, (_, j) =>
        V(...at((j - 2.5) * 2.2, -1.45, 6.66 + k * 0.098 + 0.22 * Math.sin(k + 2 * j))),
      )
      p.addShape(
        new T.TubeGeometry(new T.CatmullRomCurve3(path), 13, 0.034, 5, false),
        k === 0 ? edge : graphite,
      )
    }
  }
  p.addShape(new T.PlaneGeometry(20, 20), shadow, 0, -1.47, 0, -PI / 2)
  p.end()
  // The deck stays matte below the spotlights, without the polished
  // highlights used on the steel fittings inside the ring.
  const deck = p.children[0]
  deck.castShadow = false
  deck.material = new T.MeshStandardMaterial({
    color: 0xb4bdc5,
    vertexColors: true,
    metalness: 0.36,
    roughness: 0.81,
    envMapIntensity: 0.31,
  })
}

// Small practical light leaks and an occasional pinprick in the stands.
// Keep these in the panorama shader, occluded by the fighters and the ropes.
export function crowd(wall) {
  const random = seeded(337)
  const blink = { value: new T.Vector3(0.5, 0.34, 0) }
  const sweep = { value: 0 }
  wall.material.onBeforeCompile = (shader) => {
    shader.uniforms.blink = blink
    shader.uniforms.haze = sweep
    shader.fragmentShader =
      'uniform vec3 blink;uniform float haze;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 at = vec2(1. - abs(mod(vMapUv.x,2.)-1.),vMapUv.y);
      float height=.623-at.y;
      vec2 light=vec2((abs(at.x-.5)-.305)*2.,height);
      float lamp=exp(-dot(light,light)*140.);
      float beamWidth=.075+max(height,0.)*.32;
      float offset=(light.x+height*(.38+.074*haze))/beamWidth;
      float shafts=exp(-offset*offset)*smoothstep(-.05,.02,height)*(1.-smoothstep(.05,.55,height));
      outgoingLight+=diffuseColor.rgb * (lamp*.48+shafts*.12);
      outgoingLight+=vec3(.013,.022,.035)*shafts;
      if(blink.z>.001){
        vec2 dist=(at-blink.xy)*vec2(2.,1.);
        float r=dot(dist,dist);
        float glow=.115*exp(-r*1100.)+.36*exp(-r*13700.)+1.5*exp(-r*135000.);
        float streak=exp(-abs(dist.y)*795.-abs(dist.x)*31.);
        outgoingLight+=vec3(.66,.83,1.)*blink.z*(glow+.39*streak);
      }
      #include <opaque_fragment>`,
      )
  }
  let period = 1.37
  return function update(t, dt) {
    sweep.value = Math.sin(t * 0.545)
    period -= dt
    if (period <= 0) {
      blink.value.set(
        0.132 + random() * 0.736,
        (random() > 0.39 ? 0.332 : 0.213) + random() * 0.063,
        0.73 + random() * 0.38,
      )
      period = 0.87 + random() * 1.51
    } else blink.value.z *= Math.exp(-dt * 21)
  }
}
