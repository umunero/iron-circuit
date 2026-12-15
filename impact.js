import { V, clamp, PI } from './metal.js'
import { makeDebris } from './debris.js'
const tau = PI * 2
const shield = new Path2D('M0 -25 21 -18V-2Q21 14 0 26Q-21 14 -21 -2V-18Z')
const check = new Path2D('M-10 0 -3 7 11 -9')
const fracture = new Path2D('M4 -23 -3 -6 6 -3 -5 7 1 10 -4 22')
const mixLight = (ctx, r, color) => {
  const a = ctx.createRadialGradient(0, 0, 0, 0, 0, r)
  a.addColorStop(0, '#fffeff')
  a.addColorStop(0.12, color + 'ee')
  a.addColorStop(0.42, color + '54')
  a.addColorStop(1, color + '00')
  ctx.fillStyle = a
  ctx.fillRect(-r, -r, 2 * r, 2 * r)
}
function arc(ctx, r, from, to, width, color) {
  ctx.beginPath()
  ctx.arc(0, 0, r, from, to)
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.stroke()
}
function rays(ctx, R, n, seed, p, color) {
  ctx.save()
  ctx.rotate(seed)
  for (let i = 1; i <= n; i++) {
    const far = R * (0.6 + 0.4 * Math.cos(i * 3.71 + seed) ** 2) * (0.36 + p * 1.21)
    const near = far * (0.24 + 0.72 * p)
    const w = R * 0.023 * (1 - p) * (0.7 + Math.cos(i * 7) ** 2)
    ctx.beginPath()
    ctx.moveTo(near, 0)
    ctx.lineTo(near + (far - near) * 0.24, w)
    ctx.lineTo(far, 0)
    ctx.lineTo(near + (far - near) * 0.24, -w)
    ctx.closePath()
    ctx.fillStyle = i % 3 ? color : '#fffacf'
    ctx.fill()
    ctx.rotate(tau / n + 0.12 * Math.cos(i * 3.42))
  }
  ctx.restore()
}
function shieldPulse(ctx, age, broke) {
  const fraction = clamp(age / 0.45)
  const c = broke ? '#ff795b' : '#54ffeb',
    r = 36 + 44 * (1 - (1 - fraction) ** 3)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.9 * (1 - fraction)
  arc(ctx, r, 0, tau, 1.7, c)
  arc(ctx, r - 5, 0.22 + fraction * 3, 2.64 + fraction * 3, 3.5, c)
  arc(ctx, r - 5, 3.36 + fraction * 3, 5.78 + fraction * 3, 3.5, c)
  rays(ctx, 83, 13, 4, fraction, c)
  // Keep the central shield opaque enough to read against pale enamel.
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = clamp(1.72 - fraction * 1.72)
  const size = 1.04 + 0.27 * Math.exp(-age * 17)
  ctx.scale(size, size)
  ctx.lineWidth = 2.8
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.shadowBlur = 9
  ctx.shadowColor = c
  ctx.fillStyle = broke ? '#381117' : '#022c37'
  ctx.strokeStyle = c
  ctx.fill(shield)
  ctx.stroke(shield)
  ctx.shadowBlur = 0
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = broke ? 3 : 4
  ctx.stroke(broke ? fracture : check)
}
function strike(ctx, e) {
  const p = clamp(e.age / (e.cracked ? 0.398 : 0.32))
  const boost =
    (e.type==='powerKick'?1.27:e.type === 'upper' ? 1.17 : e.type === 'cross' ? 1.08 : 1) + Math.min(0.29, (e.combo - 1) * 0.076)
  const c = e.cracked ? '#ff5a1b' : e.combo >= 4 ? '#ff791e' : '#ffc543'
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.scale(boost, boost)
  if (p < 1) {
    ctx.globalAlpha = (1 - p) ** 1.45 * 0.86
    mixLight(ctx, 57, c)
    ctx.globalAlpha = 1 - p
    rays(ctx, e.cracked ? 144 : 101, e.cracked ? 24 : 14, e.seed, p, c)
    ctx.globalAlpha = 0.71 * (1 - p)
    const r = (e.cracked ? 112 : 75) * (0.33 + 1.02 * p)
    arc(ctx, r, 0, tau, 1.65, c)
    if (e.combo > 1)
      for (let k = 0; k < 4; k++) {
        const phi = (k * PI) / 2 + p * 2.7 + e.seed
        arc(ctx, r * 0.88, phi, phi + 0.65, 3 * (1 - p), c)
      }
  }
  ctx.restore()
}
function arcs(ctx, e) {
  const q = e.age / 0.58
  if (q > 1) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.91 * (1 - q)
  ctx.shadowColor = '#61c6ff'
  ctx.shadowBlur = 7
  for (let bolt = 0; bolt < 5; bolt++) {
    ctx.rotate(1.27 + Math.cos(e.seed + bolt) * 0.4)
    ctx.beginPath()
    ctx.moveTo(12, 0)
    for (let j = 1; j <= 8; j++) {
      let x = j * (8 + q * 8) + 9
      const y = 10 * Math.sin(j * 3.39 + bolt * 7 + Math.floor(e.age * 28)) + 0.16 * x * Math.cos(j * 2.54)
      ctx.lineTo(x, y)
    }
    ctx.strokeStyle = '#328dff'
    ctx.lineWidth = 3.3
    ctx.stroke()
    ctx.strokeStyle = '#edffff'
    ctx.lineWidth = 1.35
    ctx.stroke()
  }
  ctx.restore()
}
export function makeImpacts(scene) {
  const debris = makeDebris(scene)
  let flashes = [],
    ribbons = [[], []]
  function trigger(p, f, part, type, guard, cracked, result) {
    const entry = {
      p: p.clone(),
      i: f.i,
      part,
      age: 0,
      guard,
      type,
      cracked,
      combo: result?.combo || 1,
      broke: result?.kind === 'break',
      seed: Math.random() * 6,
    }
    flashes.push(entry)
    if (cracked) debris.burst(p, f, part, V(Math.cos(f.angle), 0.12, Math.sin(f.angle)).normalize())
  }
  function update(dt, fs, models) {
    debris.update(dt)
    flashes = flashes.filter((e) => (e.age += dt) < (e.cracked ? 0.6 : e.guard ? 0.46 : 0.33))
    for (const f of fs) {
      const trail = ribbons[f.i],
        a = f.attack
      for (const pt of trail) pt.life -= dt
      while (trail.length && trail[0].life <= 0) trail.shift()
      if (!a || dt <= 0 || a.extend < 0.045 || a.hit) continue
      const side=models[f.i].robot.sides[a.type==='jab'||a.type==='lowKick'?1:0]
      const glove = a.type.endsWith('Kick')?side.foot:side.fist
      if (trail.length && trail[0].a !== a) trail.length = 0
      trail.push({
        p: glove.getWorldPosition(V()),
        a,
        color: f.combo >= 2 ? '#ffb22a' : f.spec.color,
        life: 0.136,
      })
    }
  }
  function paint(ctx, cam, w, h, owner, visor) {
    ctx.save()
    const unit = clamp(Math.min(w, h) / 610, 0.45, 1.8)
    ctx.globalCompositeOperation = 'lighter'
    ctx.lineCap = 'round'
    for (let i = 0; i < 2; i++) {
      if (visor && owner === i) continue
      const trail = ribbons[i]
      let last
      for (const pt of trail) {
        const v = pt.p.clone().project(cam)
        if (last && Math.abs(v.z) < 1 && Math.abs(last.z) < 1) {
          const a = pt.life / 0.136
          ctx.beginPath()
          ctx.moveTo(((1 + last.x) * w) / 2, ((1 - last.y) * h) / 2)
          ctx.lineTo(((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2)
          ctx.strokeStyle = pt.color
          ctx.lineWidth = a * unit * 19
          ctx.globalAlpha = a * 0.26
          ctx.stroke()
          ctx.lineWidth = a * unit * 3.25
          ctx.globalAlpha = a * 0.85
          ctx.stroke()
        }
        last = v
      }
    }
    for (const e of flashes) {
      const v = e.p.clone().project(cam)
      let x = ((1 + v.x) * w) / 2,
        y = ((1 - v.y) * h) / 2
      if (visor && owner === e.i) {
        x = w * 0.5
        y = h * (e.part.endsWith('Leg')?.816:e.part === 'body' ? 0.63 : 0.448)
      } else if (Math.abs(v.z) > 1 || Math.abs(v.x) > 1.17 || Math.abs(v.y) > 1.17) continue
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(unit, unit)
      if (!e.guard || e.cracked) strike(ctx, e)
      if (e.cracked) arcs(ctx, e)
      if (e.guard) shieldPulse(ctx, e.age, e.broke)
      ctx.restore()
    }
    ctx.restore()
  }
  function clear() {
    flashes = []
    ribbons = [[], []]
    debris.clear()
  }
  return { trigger, update, paint, clear }
}
