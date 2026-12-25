import { makeOil } from './oil.js'
import { makeWreck } from './wreck.js'
import { makeImpacts } from './impact.js'
import { reactor } from './reactor.js'
import { animals } from './beast.js'
import { CONTACT, smooth } from './finisher.js'
import { defense } from './combat.js'
import * as T from 'three'
import { makeRing } from './ring.js'
import { createRobot, makeHands, solveArms, suit } from './fighter.js'
import { V, PI, clamp, mix } from './metal.js'
const rand = Math.random
export function display(container, image) {
  const canvas = document.getElementById('view'),
    overlay = document.getElementById('effects')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.setClearColor(0x0a101c)
  renderer.autoClear = false
  const scene = new T.Scene(),
    ring = makeRing(scene, renderer, image),
    fx = makeImpacts(scene),
    energy = reactor(scene),
    oil = makeOil(scene),
    wreck = makeWreck(scene, ring, oil, shower)
  const cache = new Map(),
    models = []
  const sideCamera = new T.PerspectiveCamera(35, 1, 0.06, 90)
  let turn = 0,
    follow = V(),
    zoom = 0,
    wasShared = false
  let furry = false
  function select(f, alt) {
    const key = f.model + (alt ? 4 : 0) + (furry ? 8 : 0)
    if (cache.has(key)) return cache.get(key)
    const robot = createRobot(scene, f.model, alt, furry),
      panels = suit(robot),
      hands = makeHands(scene, robot)
    const cam = new T.PerspectiveCamera(63, 1, 0.06, 85)
    const shadow = ring.shadow(3.85, 2.525, 0.75),
      feet = [ring.shadow(1.45, 1, 0.96), ring.shadow(1.45, 1, 0.96)]
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: ring.glow,
        color: f.spec.light,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        opacity: 0.51,
      }),
    )
    glow.position.set(0.407, 0.021, 0)
    glow.scale.set(0.47, 0.285, 1)
    if (!furry) robot.head.add(glow)
    const entry = { robot, panels, hands, cam, shadow, feet, glow }
    cache.set(key, entry)
    return entry
  }
  const ctx = overlay.getContext('2d')
  let W = 0,
    H = 0,
    pixel = 1,
    split = false,
    vertical = false,
    sparks = [],
    tufts = [],
    burst = 0
  function resize(duel) {
    W = container.clientWidth
    H = container.clientHeight
    split = duel
    vertical = matchMedia('(max-aspect-ratio:1/1)').matches
    pixel = Math.min(1.75, devicePixelRatio, Math.sqrt(2450000 / (W * H)))
    renderer.setPixelRatio(pixel)
    renderer.setSize(W, H, false)
    overlay.width = W * pixel
    overlay.height = H * pixel
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0)
  }
  const point = (i, part) => {
    const { robot: r } = models[i]
    const side=r.sides[part.startsWith('left')?1:0]
    return part === 'head'
      ? r.head.localToWorld(V(0.343, 0.013, 0.171 * (rand() - 0.5)))
      : part === 'body'
        ? r.torso.localToWorld(V(0.55, 1.11, 0.19 * (rand() - 0.5)))
        : part.endsWith('Leg')?side.shin.localToWorld(V(.12,.43,0)):side.lower.localToWorld(V(.1,.57,0))
  }
  function shower(p, count, power = 1, blue = false) {
    for (let i = 0; i < count; i++) {
      const v = V(rand() - 0.45, rand() - 0.46, rand() - 0.5)
        .normalize()
        .multiplyScalar(power * (1 + rand() * 5))
      sparks.push({
        p: p.clone(),
        v,
        t: 0.08 + rand() * 0.28,
        blue: blue || rand() < 0.09,
        width: 0.5 + rand() * 1.6,
      })
    }
  }
  // Loose fur drifts down where the robots would spray oil.
  function shed(p, i, count, power = 1) {
    const { fur, pale } = animals[models[i].robot.model]
    for (let n = 0; n < count; n++) {
      const v = V(rand() - 0.5, rand() - 0.3, rand() - 0.5)
        .normalize()
        .multiplyScalar(power * (0.7 + rand() * 2.1))
      tufts.push({ p: p.clone(), v, t: 0.7 + rand() * 0.8, spin: rand() * 6, size: 0.05 + rand() * 0.07, color: rand() < 0.6 ? fur : pale })
    }
  }
  const contacts = []
  function impact(...contact) {
    contacts.push(contact)
  }
  function contactEffect(fighters, i, part, guarded, broken, type, result) {
    const attacker = models[1 - i].robot
    const glove = attacker.sides[type === 'jab' ? 1 : 0].fist
    const p =
      type === 'wear'
        ? point(i, part)
        : type==='lowKick'?attacker.sides[1].foot.localToWorld(V(.56,-.08,0))
        : type==='powerKick'?attacker.sides[0].foot.localToWorld(V(.36,-.26,0))
        : glove.localToWorld(type === 'upper' ? V(0.307, 0.169, 0) : V(0.093, 0.348, 0))
    fx.trigger(p, fighters[i], part, type, guarded, broken, result)
    shower(p, guarded?28:type==='powerKick'?73:49, guarded?1.05:type==='powerKick'?1.64:1.21, guarded)
    if(type==='lowKick' && !guarded)shower(p,17,.68,true)
    if (broken) shower(p, 85, 1.78)
    if (furry && !guarded) shed(p, i, result?.finisher ? 46 : broken ? 24 : 9, result?.finisher ? 2 : 1.1)
    if (!furry && broken && part !== 'head' && !result?.finisher) oil.burst(point(i, part), V(0, 0.76, 0.37), 0.6)
    if (!furry && !fighters[i].shell && !guarded && !result?.finisher) {
      const f = fighters[i]
      oil.burst(
        point(i, 'body'),
        V(Math.cos(f.angle) * 0.86, 0.55, Math.sin(f.angle) * 0.86),
        result?.shattered ? 1.14 : 0.37,
      )
    }
    const blast = result?.shattered || result?.finisher
    if (blast) {
      const strong = !!result.finisher
      const hub = strong ? p : point(i, 'body')
      energy.burst(hub, strong, strong ? fighters[1 - i].spec.color : '#ff8736')
      shower(hub, strong ? 147 : 101, strong ? 2.81 : 2.14)
      if (!strong) fx.trigger(hub, fighters[i], 'body', 'wear', false, true)
      if (strong) shower(hub, 62, 2.2, true)
    }
    ring.impacts.position.copy(p)
    ring.impacts.position.y += 0.15
    ring.impacts.color.set(broken ? 0xff6939 : guarded ? 0x32ffe4 : 0xffa63a)
    burst = blast
      ? result.finisher
        ? 32
        : 21
      : broken
        ? 12
        : guarded
          ? 4.9
          : 7 + Math.min(4, result?.combo || 0)
    ring.impacts.intensity = burst
  }
  const trails = [[], []]
  function dashEffects(fighters, dt) {
    for (const f of fighters) {
      const points = trails[f.i]
      for (const mark of points) mark.life -= dt
      while (points.length && points[0].life <= 0) points.shift()
      if (dt > 0 && (f.dash > 0.01 || f.dodge > 0.04)) {
        const r = models[f.i].robot
        const from = r.torso.localToWorld(V(-0.45, 0.93, 0))
        points.push({
          life: 0.158,
          color: f.spec.color,
          marks: [from, r.sides[0].foot.getWorldPosition(V()), r.sides[1].foot.getWorldPosition(V())],
        })
      }
    }
  }
  function strokes(cam, width, height, player) {
    for (const [i, trail] of trails.entries()) {
      if (trail.length < 2 || player === i) continue
      for (let track = 0; track < 3; track++) {
        let last = null
        for (const sample of trail) {
          const v = sample.marks[track].clone().project(cam)
          if (last && Math.abs(v.z) < 1 && Math.abs(last.z) < 1) {
            ctx.strokeStyle = sample.color
            ctx.globalAlpha = sample.life * 2.35
            ctx.lineWidth = sample.life * height * 0.039
            ctx.beginPath()
            ctx.moveTo((last.x + 1) * width * 0.5, (1 - last.y) * height * 0.5)
            ctx.lineTo((v.x + 1) * width * 0.5, (1 - v.y) * height * 0.5)
            ctx.stroke()
          }
          last = v
        }
      }
    }
    ctx.globalAlpha = 1
  }
  function effects(f, cam, width, height, offX, offY, visor = false) {
    ctx.save()
    ctx.translate(offX, offY)
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()
    if (f.outcome?.kind === 'block' && f.outcome.life > 0.69) {
      const g = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.hypot(width, height) * 0.6,
      )
      g.addColorStop(0.37, 'rgba(8,231,218,0)')
      g.addColorStop(1, 'rgba(8,231,218,' + clamp((f.outcome.life - 0.69) * 1.92) + ')')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, width, height)
    } else if (f.recoil > 0.04 || f.hp <= 24) {
      const alpha = clamp(0.69 * f.recoil + (f.hp <= 24 ? 0.135 : 0))
      const g = ctx.createRadialGradient(
        width / 2,
        height / 2,
        0,
        width / 2,
        height / 2,
        Math.hypot(width, height) * 0.55,
      )
      g.addColorStop(0.28, 'rgba(235,25,9,0)')
      g.addColorStop(1, 'rgba(238,22,6,' + alpha + ')')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, width, height)
    }
    for (const s of tufts) {
      const a = s.p.clone().project(cam)
      if (Math.abs(a.z) > 1 || Math.abs(a.x) > 1.1 || Math.abs(a.y) > 1.1) continue
      const depth = s.p.distanceTo(cam.position) * 2 * Math.tan((cam.fov * PI) / 360)
      const r = (s.size / depth) * height
      ctx.save()
      ctx.translate((a.x + 1) * width * 0.5, (1 - a.y) * height * 0.5)
      ctx.rotate(s.spin)
      ctx.globalAlpha = clamp(s.t * 2.2) * 0.9
      ctx.strokeStyle = '#' + s.color.toString(16).padStart(6, '0')
      ctx.lineWidth = Math.max(0.7, r * 0.16)
      ctx.lineCap = 'round'
      ctx.beginPath()
      for (let k = -2; k <= 2; k++) {
        ctx.moveTo(0, r * 0.5)
        ctx.quadraticCurveTo(k * r * 0.12, 0, k * r * 0.3, -r * (0.75 - Math.abs(k) * 0.12))
      }
      ctx.stroke()
      ctx.restore()
    }
    ctx.globalCompositeOperation = 'lighter'
    strokes(cam, width, height, f.i)
    for (let s of sparks) {
      const a = s.p.clone().project(cam),
        b = s.p.clone().addScaledVector(s.v, -0.029).project(cam)
      if (Math.abs(a.z) > 1 || Math.abs(b.z) > 1 || Math.abs(a.x) > 1.1 || Math.abs(a.y) > 1.1) continue
      ctx.globalAlpha = clamp(s.t * 11)
      ctx.strokeStyle = s.blue ? '#64d4ff' : '#ffad33'
      ctx.beginPath()
      ctx.moveTo((a.x + 1) * width * 0.5, (1 - a.y) * height * 0.5)
      ctx.lineTo((b.x + 1) * width * 0.5, (1 - b.y) * height * 0.5)
      ctx.lineWidth = s.width * 2.65
      ctx.globalAlpha *= 0.255
      ctx.stroke()
      ctx.lineWidth = s.width
      ctx.globalAlpha = clamp(s.t * 12)
      ctx.stroke()
    }
    fx.paint(ctx, cam, width, height, f.i, visor)
    ctx.restore()
  }
  function render(fighters, t, dt, mode = 0, preview = 0, shot = null) {
    if (!W || !H) return
    if (shot) dt *= shot.timeScale
    ring.update?.(t,dt)
    const theatrical = shot ? 0.52 + shot.charge * 0.33 : 0.17 * preview
    ring.wall.material.color.setRGB(0.81, 0.716, 0.574).multiplyScalar(1 - theatrical)
    ring.dust.position.set(0.21 * Math.cos(t * 0.69), 0.19 * Math.sin(t * 0.27), 0.34 * Math.sin(t * 0.24))
    ring.dust.rotation.y = t * 0.044
    ring.floor.material.color.setScalar(1 - theatrical * 0.57)
    burst = Math.max(0, burst - dt * 54)
    ring.impacts.intensity = burst
    sparks = sparks.filter((s) => {
      s.t -= dt
      s.p.addScaledVector(s.v, dt)
      s.v.y -= dt * 13
      return s.t > 0
    })
    tufts = tufts.filter((s) => {
      s.t -= dt
      s.v.multiplyScalar(Math.exp(-dt * 3.2))
      s.v.y -= dt * 2.4
      s.p.addScaledVector(s.v, dt)
      s.p.y = Math.max(0.05, s.p.y)
      s.spin += dt * 2
      return s.t > 0
    })
    const dist = Math.hypot(fighters[0].x - fighters[1].x, fighters[0].z - fighters[1].z)
    // Stay in the shared view after a finisher, whether or not it leaves wreckage.
    const shared =
      mode === 0 || preview >= 1 || !!shot || wreck.active || fighters.some((f) => f.destroyed)
    for (const [idx, f] of fighters.entries()) {
      const old = models[idx],
        m = select(f, idx === 1 && f.model === fighters[0].model)
      if (old && old !== m)
        for (const child of [old.robot.base, old.hands.base, old.shadow, ...old.feet]) child.visible = false
      models[idx] = m
    }
    for (const m of models) {
      m.robot.base.visible = m.shadow.visible = true
      for (const foot of m.feet) foot.visible = true
      m.hands.base.visible = false
    }
    const width = !shared && split && !vertical ? Math.floor(W / 2) : W,
      height = !shared && split && vertical ? Math.floor(H / 2) : H
    ctx.clearRect(0, 0, W, H)
    for (let i = 0; i < 2; i++) {
      const f = fighters[i],
        { robot: r, panels, shadow, feet, glow } = models[i]
      for (const k of Object.keys(panels)) {
        panels[k].userData.wear.value = (100 - f.armor[k]) * 0.01
        const finish = panels[k].userData
        finish.guarded.value = (k.endsWith('Arm') || (k.endsWith('Leg') && f.outcome?.part===k && f.outcome.kind==='block')) && defense(f) === 'guarding' ? 1 : 0
        finish.breach.value = f.breach?.part === k ? clamp((f.breach.life - 0.48) * 1.08) : 0
        finish.pulse.value = 0.7 + 0.3 * Math.sin(t * 22 + i)
        if (!f.destroyed && f.armor[k] < 33 && rand() < dt * 0.9) shower(point(i, k), 5, 0.51, true)
      }
      glow.material.opacity = f.destroyed
        ? 0
        : (f.armor.head < 32 && Math.sin(t * 42) < -0.33 ? 0.022 : 0.16) + 0.1 * f.recoil
      r.base.position.z = f.z
      r.base.position.y = f.lift || 0
      r.base.rotation.y = -f.angle
      // The same physical limb must remain on the same side across every camera.
      r.base.scale.z = 1
      r.pose(f, t, preview)
      if (preview) {
        r.base.rotation.y = -f.angle + (i ? 0.88 : -0.49) * preview
        const widthScale = clamp(W / H / 1.9, 0.78, 1.52)
        r.base.position.x = (i ? 1 : -1) * mix(Math.abs(f.x), 2.53 * widthScale, preview)
      }
      shadow.position.set(r.base.position.x, 0.009, f.z)
      shadow.material.opacity = 0.75 / (1 + (f.lift || 0))
      shadow.rotation.set(-PI / 2, -f.angle, 0, 'YXZ')
    }
    solveArms(
      models.map((m) => m.robot),
      fighters,
      preview,
    )
    const leaks = []
    for (const f of fighters) {
      const { robot: r, shadow, feet } = models[f.i]
      for(let j=0;j<2;j++){
        const mark=feet[j]
        r.sides[j].foot.getWorldPosition(mark.position)
        mark.material.opacity=.96*clamp(1-Math.max(0,mark.position.y-.285)*1.38)
        mark.position.y=.014
        mark.rotation.set(-PI/2,-f.angle,0,'YXZ')
      }
      if (furry) {
        // The shadow belongs to the body, which may be in the air or laid out on the mat.
        const body = r.torso.localToWorld(V(0, 0.4, 0))
        shadow.position.x = mix(shadow.position.x, body.x, f.fall)
        shadow.position.z = mix(shadow.position.z, body.z, f.fall)
        shadow.material.opacity /= 1 + Math.max(0, r.root.position.y) * (1 - f.fall)
      }
      r.updateShell(f, dt)
      if (!f.shell && !f.destroyed && rand() < dt * 5) shower(point(f.i, 'body'), 5, 0.49, true)
      if (f.destroyed && shot && shot.t >= CONTACT + 0.224 && !furry && !wreck.active)
        wreck.release(r, f, fighters[1 - f.i], shot.spec)
      if (f.destroyed && wreck.active) {
        r.base.visible = shadow.visible = false
        for (const mark of feet) mark.visible = false
        continue
      }
      // Furry fighters are knocked down in one piece and never leak.
      if (furry) continue
      if (!f.shell || f.armor.body < 28) {
        const back = f.armor.body < 28 && !f.shell
        const flow = f.hp <= 38 ? 1 : 0.65
        for (const sign of back ? [1, -1] : [1]) {
          const part = r.torso.localToWorld(V(0.366, 0.9, sign * 0.48))
          const jet = V(0.57, -0.31, sign * (0.61 + 0.27 * Math.sin(8.2 * t + f.i))).transformDirection(
            r.torso.matrixWorld,
          )
          leaks.push({
            point: part,
            direction: jet.multiplyScalar(0.45 + 0.49 * flow),
            rate: f.shell ? 6 : flow * 16,
          })
        }
      }
      for(const [idx,key] of ['right','left'].entries()){
        const side=r.sides[idx]
        for (const limb of ['Arm','Leg']) {
          const hp=f.armor[key+limb]
          if(hp>22) continue
          const limbMesh=limb==='Arm'?side.lower:side.shin
          const outlet=limbMesh.localToWorld(V(.095,.2,side.s*.233))
          leaks.push({point:outlet,direction:V(.22,-.46,side.s*.42).applyQuaternion(r.base.quaternion),rate:hp<1?11:5})
        }
      }
    }
    wreck.update(dt, leaks)
    oil.update(dt, leaks)
    const hand = shot?.charge ? models[shot.who].robot.sides[0].fist.getWorldPosition(V()) : null
    const tint = shot ? fighters[shot.who].spec.color : '#ffffff'
    energy.update(dt, hand, shot?.charge || 0, tint)
    if (hand && !burst) {
      ring.impacts.color.set(tint)
      ring.impacts.intensity = shot.charge * 4
      ring.impacts.position.copy(hand)
    }
    dashEffects(fighters, dt)
    fx.update(dt, fighters, models)
    while (contacts.length) contactEffect(fighters, ...contacts.shift())
    renderer.setScissorTest(true)
    if (shared) {
      const [a, b] = fighters,
        cam = sideCamera
      const fall = Math.max(a.fall, b.fall),
        salute = Math.max(a.win, b.win)
      const aspect = W / H
      const smoothing = 1 - Math.exp(-dt * 11)
      const targetAngle = a.angle + (1 - preview) * (0.248 + Math.sin(t * 0.56) * 0.084)
      const offset = Math.atan2(Math.sin(targetAngle - turn), Math.cos(targetAngle - turn))
      turn += offset * smoothing
      const focus = V((a.x + b.x) / 2, 2.14 - preview * 0.417 + salute * 0.532, (a.z + b.z) / 2)
      const standoff = mix(9.04, 8.73, preview)
      const halfSpan = preview ? Math.max(2.1, 2.53 * clamp(aspect / 1.9, 0.78, 1.52)) : dist / 2
      const fitWidth = ((halfSpan + 1.96) * 2.31) / aspect
      const height = Math.max(5.94 + preview * 0.355 + 0.32 * fall + salute * 1.06, fitWidth)
      zoom = zoom ? mix(zoom, height, 1 - Math.exp(-dt * 12)) : height
      const heightNow = Math.max(zoom, height * 0.94)
      if (preview === 1 || !wasShared) {
        turn = targetAngle
        follow.copy(focus)
        zoom = height
      } else follow.lerp(focus, 1 - Math.exp(-dt * 15))
      wasShared = true
      const kick = Math.max(a.shake, b.shake)
      cam.position.set(
        follow.x - Math.sin(turn) * standoff,
        3.43 + 0.47 * Math.sin(turn) - 1.25 * preview,
        follow.z + Math.cos(turn) * standoff,
      )
      cam.fov = (360 / Math.PI) * Math.atan(heightNow / (2 * standoff))
      cam.aspect = aspect
      cam.lookAt(follow.x, follow.y, follow.z)
      if (shot) {
        const { who, t: time } = shot,
          attacker = fighters[who],
          defender = fighters[1 - who]
        const dolly = smooth((time - 0.1) / 0.55),
          pull = smooth((time - CONTACT - 0.02) / 1.12)
        const sweep = smooth((time - CONTACT - 0.84) / 1.53)
        const close = time < CONTACT - 0.175
        const phi = attacker.angle + who * PI
        const sign = who ? -1 : 1
        const theta = phi + sign * (close ? -0.11 - 0.63 * dolly : 0.38 - 0.66 * pull - 0.21 * sweep)
        const target = V(attacker.x, 0, attacker.z).lerp(
          V(defender.x, 0, defender.z),
          close ? mix(0.45, 0.175, dolly) : mix(0.63, 0.592, pull),
        )
        target.y = close
          ? mix(2.47, 2.77, dolly)
          : mix(shot.spec.lift > 0.66 ? 3.05 : 2.59, 1.95, pull) - 0.62 * sweep
        const radius = close ? mix(7.75, 5.45, dolly) : mix(6.86, 9, pull)
        const size = close ? mix(5.3, 3.17, dolly) : mix(3.8, 6.93, pull) - 0.58 * sweep
        const span = close ? mix(6.1, 3.72, dolly) : mix(4.9, dist + 4.39, pull)
        cam.position.set(
          target.x - Math.sin(theta) * radius,
          close ? mix(3.12, 1.85, dolly) : mix(2.17, 4.41, pull) + 1.69 * sweep,
          target.z + Math.cos(theta) * radius,
        )
        cam.fov = (360 / PI) * Math.atan(Math.max(size, span / aspect) / (2 * radius))
        cam.lookAt(target)
        cam.rotateZ(sign * (close ? -0.049 * dolly : 0.053 * (1 - pull)))
      }
      cam.rotateX((rand() - 0.5) * kick * 0.118)
      cam.rotateY((rand() - 0.5) * kick * 0.117)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      ring.reveal(cam, 0)
      renderer.setViewport(0, 0, W, H)
      renderer.setScissor(0, 0, W, H)
      renderer.clear()
      renderer.render(scene, cam)
      effects({ hp: 100, recoil: 0 }, cam, W, H, 0, 0)
      return
    }
    wasShared = false
    for (let i = 0; i < (split ? 2 : 1); i++) {
      const f = fighters[i],
        { robot: r, hands, cam } = models[i],
        o = models[1 - i]
      r.base.visible = mode === 1
      hands.base.visible = false
      o.robot.base.visible = true
      o.hands.base.visible = false
      const x = i && !vertical ? width : 0,
        y = i && vertical ? height : 0
      cam.aspect = width / height
      const narrow = clamp((1 - cam.aspect) * 2),
        close = clamp((4.15 - dist) / 1.38)
      cam.fov = 64 + close * 9 + narrow * 14 + f.recoil * 3 + f.fall * 6
      const side = f.evade * 0.28 * (f.strafe || 1) + Math.cos(f.stride) * f.walk * 0.031
      const fx = Math.cos(f.angle),
        fz = Math.sin(f.angle),
        push = 0.42 - 0.21 * close - 0.2 * f.evade - 0.48 * f.fall - 0.138 * f.recoil
      const shake = f.shake,
        dy =
          Math.sin(t * 4.25 + i) * 0.017 +
          0.036 * Math.sin(f.stride * 2) * f.walk -
          f.guard * 0.064 -
          f.dip * 0.25
      cam.position.set(f.x + fx * push - fz * side, 3.307 + dy - f.fall * 2.58, f.z + fz * push + fx * side)
      const kickView=f.attack?.type==='lowKick'?.51:f.attack?.type==='powerKick'?.12:0
      const tilt =
        0.224 + (kickView?kickView*clamp(.48*f.attack.wind+f.attack.extend):0) -
        0.093 * close +
        0.14 * fighters[1 - i].fall +
        clamp(dist - 4.3, 0, 4) * -0.022 -
        0.49 * f.fall -
        0.085 * f.recoil
      cam.rotation.set(
        -tilt + shake * (rand() - 0.5),
        -PI / 2 - f.angle + side * 0.17 + shake * (rand() - 0.5),
        -side * 0.18 + 0.338 * f.fall + f.recoil * 0.034,
        'YXZ',
      )
      if (mode === 1) {
        // Aim past the near shoulder at the opponent, always keeping both in frame.
        const axis = V(fx, 0, fz),
          right = V(-fz, 0, fx)
        const lead = clamp(dist * 0.39, 1.18, 2.94),
          back = clamp(dist * 0.45, 1.68, 3.9)
        cam.position
          .set(f.x, 4.05 + dy * 0.43, f.z)
          .addScaledVector(axis, -back)
          .addScaledVector(right, 2.62)
        const look = V(f.x, 2.29 - f.fall * 0.38 - fighters[1 - i].fall * 0.39, f.z).addScaledVector(
          axis,
          lead,
        )
        cam.lookAt(look)
        cam.fov = clamp(53 + (1.62 - cam.aspect) * 14 + Math.max(0, dist - 6) * 1.25, 50, 83)
        cam.rotateX((rand() - 0.5) * shake * 0.244)
      }
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      ring.reveal(cam, mode)
      hands.pose(cam, f, t, cam.aspect, dist)
      const rw = x ? W - x : width,
        rh = y ? H - y : height
      renderer.setViewport(x, H - y - rh, rw, rh)
      renderer.setScissor(x, H - y - rh, rw, rh)
      renderer.clear()
      renderer.render(scene, cam)
      if (mode === 2) {
        // Visor view uses an independent depth buffer for first-person arms.
        const saved = scene.children.filter((obj) => obj.visible && !obj.isLight)
        for (const obj of saved) obj.visible = false
        renderer.clearDepth()
        hands.base.visible = true
        renderer.shadowMap.autoUpdate = false
        renderer.render(scene, cam)
        renderer.shadowMap.autoUpdate = true
        hands.base.visible = false
        for (const obj of saved) obj.visible = true
      }
      effects(f, cam, rw, rh, x, y, mode === 2)
    }
  }
  return {
    cast: (on) => (furry = on),
    resize,
    render,
    impact,
    armorBreak: (i, part) => contacts.push([i, part, false, true, 'wear']),
    clear: () => {
      fx.clear()
      energy.clear()
      wreck.clear()
      oil.clear()
      for (const m of cache.values()) m.robot.resetShell()
      sparks = []
      tufts = []
      trails.forEach((a) => (a.length = 0))
      contacts.length = 0
      zoom = 0
      turn = 0
      follow.set(0, 1.84, 0)
      burst = 0
    },
  }
}
