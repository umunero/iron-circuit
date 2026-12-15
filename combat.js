const PI = Math.PI
import { clamp, mix } from './math.js'
import { roster } from './roster.js'
export const strikes = {
  jab: {
    limb:'leftArm', fatigue:.47,
    reach: 3.62,
    wind: 0.094,
    contact: 0.186,
    duration: 0.404,
    cost: 12,
    damage: 7,
    wear: 15,
    part: 'head',
    recoil: 0.63,
    drive: 0.14,
  },
  cross: {
    limb:'rightArm', fatigue:1.2,
    reach: 3.48,
    wind: 0.173,
    contact: 0.309,
    duration: 0.612,
    cost: 20,
    damage: 12,
    wear: 23,
    part: 'body',
    recoil: 0.79,
    drive: 0.225,
  },
  upper: {
    limb:'rightArm', fatigue:1.6,
    reach: 3.26,
    wind: 0.215,
    contact: 0.37,
    duration: 0.835,
    cost: 30,
    damage: 18,
    wear: 29,
    part: 'head',
    recoil: 1,
    drive: 0.136,
  },
  lowKick:{
    limb:'leftLeg', fatigue:.84, reach:3.52, wind:.191, contact:.33, duration:.696, cost:18, damage:9, wear:29, part:'leftLeg', recoil:.46, drive:.29
  },
  powerKick:{
    limb:'rightLeg', fatigue:1.44, reach:3.62, wind:.272, contact:.43, duration:.914, cost:29, damage:16, wear:25, part:'body', recoil:1.04, drive:.378
  }
}
export const partNames={head:'Helmet',body:'Chest',leftArm:'Left arm',rightArm:'Right arm',leftLeg:'Left leg',rightLeg:'Right leg'}
export const partKeys = Object.keys(partNames)
export function targetPart(type,side){
  if(type==='lowKick') return side>0?'rightLeg':'leftLeg'
  if(type==='cross' && side) return side>0?'rightArm':'leftArm'
  return strikes[type].part
}
// Healthy joints can compensate for superficial damage. Below 75 their output
// degrades progressively. The remaining motor torque permits a last-ditch attack.
const impairment=(hp)=>clamp(1-hp/75)
export function mobility(f,side=0) {
 const l=impairment(f.armor.leftLeg),r=impairment(f.armor.rightLeg)
 return 1-.24*(l+r)-.14*(side<0?l:side>0?r:Math.max(l,r)*.4)
}
const toward = (x, y, max) => x + clamp(y - x, -max, max)
const curve = (x) => {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
const delay = (lo, hi) => mix(lo, hi, Math.random())
const fresh = () => Object.fromEntries(partKeys.map(k=>[k,100]))
export const MIN_GAP = 2.94,
  EDGE = 3.99
export function fighter(i, prev, model = prev?.model ?? i) {
  const armor = fresh()
  if (prev) for (const k in armor) armor[k] = Math.min(prev.armor[k] + 25, 100)
  return {
    i,
    model,
    spec: roster[model],
    dash: 0,
    dashCooldown: 0,
    dashRequest: '',
    dashX: 0,
    dashZ: 0,
    moveX: 0,
    moveZ: 0,
    nextHit: 0,
    recoilTime: 0,
    x: i ? 2.414 : -2.414,
    z: 0,
    angle: i ? Math.PI : 0,
    walk: 0,
    stride: 0,
    attack: null,
    guard: 0,
    guardHeld: false,
    outcome: null,
    breach: null,
    chainDamage: 0,
    impactId: 0,
    stagger: 0,
    recoil: 0,
    dip: 0,
    fall: 0,
    stun: 0,
    win: 0,
    evade: 0,
    hp: 100,
    shell: 100,
    shattered: 0,
    destroyed: false,
    armor,
    shake: 0,
    stamina: 100,
    wins: prev?.wins || 0,
    dodge: 0,
    sideHeld: false,
    dodgeCooldown: 0,
    lock: 0,
    rest: 0,
    strafe: 0,
    pushback: 0,
    target: 4.82,
    combo: 0,
    lastHit: 0,
    msg: '',
    msgTime: 0,
    pending: '',
    buffer: 0,
    ai: { think: 0.25, press: new Set(), attack: 0.56, block: 0, reaction: 0, saw: null, retreat: 0, plan: '', planTime: 0 },
  }
}
// Compare the protected inner core first. Remaining plating breaks ties at the bell.
export function roundWinner([a, b]) {
  const diff = a.hp - b.hp || a.shell - b.shell
  return diff === 0 ? -1 : diff > 0 ? 0 : 1
}
export function angle(f, o) {
  f.target = Math.hypot(o.z - f.z, o.x - f.x)
  f.angle = Math.atan2(o.z - f.z, o.x - f.x)
}
function move(f, forward, side = 0) {
  const dx = Math.cos(f.angle),
    dz = Math.sin(f.angle)
  f.x = clamp(f.x + dx * forward - dz * side, -EDGE, EDGE)
  f.z = clamp(f.z + dz * forward + dx * side, -EDGE, EDGE)
}
function message(f, text, time = 0.66) {
  if (f.msgTime > 0.69 && time < 0.8) return
  f.msg = text
  f.msgTime = time
}
function spend(f, amt) {
  f.stamina = Math.max(0, f.stamina - amt)
  f.rest = 0.33
}
// Match the HUD, IK and hit resolution to the same simulation tick.
// The guard blend remains a visual pose and never decides a hit.
export function defense(f) {
  if (f.stun > 0) return 'broken'
  if ((f.dodge > 0.065 && f.dodge < 0.31) || (f.dash > 0.058 && f.dash < 0.206 && f.dashX <= 0))
    return 'evading'
  if (!f.guardHeld) return 'open'
  if (f.attack || f.dash || f.stagger) return 'recovering'
  return 'guarding'
}
function plateFailure(f, part, events, own = false) {
  f.breach = { part, life: 1.42 }
  events.sound('armorBreak', f.i, part)
  if (own) events.armorBreak?.(f.i, part)
}
function attack(f, type, side, events) {
  if (f.stamina < strikes[type].cost) {
    message(f, 'Low stamina', 0.23)
    return
  }
  const move=strikes[type]
  const prior=f.armor[move.limb], fault=impairment(prior)
  f.attack = {
    limb:move.limb,
    targetPart:targetPart(type,side),
    force:1-.54*fault,
    rate: (1 + (f.spec.speed - 4) * 0.11)*(1-.27*fault),
    type,
    t: 0,
    extend: 0,
    wind: 0,
    target: f.target,
    hit: false,
    swing: false,
  }
  f.pending = ''
  f.buffer = 0
  spend(f, strikes[type].cost)
  f.armor[move.limb]=clamp(prior-move.fatigue,0,100)
  if(prior>0 && !f.armor[move.limb]) plateFailure(f,move.limb,events,true)
  if(!prior) message(f,partNames[move.limb]+' • Low power',.47)
  events.sound('load', f.i, type)
}
function resolve(f, o, events) {
  const a = f.attack,
    d = strikes[a.type]
  if (f.target > d.reach) {
    message(f, 'Out of range', 0.49)
    f.combo = 0
    return
  }
  const state = defense(o)
  if (state === 'evading') {
    o.outcome = { kind: 'dodge', damage: 0, life: 0.63, id: ++o.impactId }
    f.combo = 0
    return
  }
  const blocked = state === 'guarding'
  a.blocked = blocked
  // High guard meets the incoming glove on its matching side. A low kick
  // is checked on the targeted shin. A directed cross stays on the chosen arm.
  const target=a.targetPart
  const checkedArm=target.endsWith('Arm') ? target : a.type==='jab'?'rightArm':'leftArm'
  const part = blocked && a.type!=='lowKick' ? checkedArm : target
  const armor = o.armor[part],
    worn = 1 - armor / 100
  const directArm=target.endsWith('Arm')
  const raw = d.damage * (1 + 0.145 * (f.spec.power - 4))*a.force*(directArm?.72:1)
  // A breaking plate takes the whole blow. Only the next strike can damage the exposed core.
  const layer = o.shell > 0 ? 'shell' : 'hp'
  const scale = layer === 'shell' ? 1.6 - (o.spec.armor - 4) * 0.25 : 1
  const expected = Math.min(
    o[layer],
    Math.round(raw * scale * (1 + (target === 'head' ? 0.31 : 0.19) * (1 - o.armor[target] / 100))),
  )
  const damage = blocked ? Math.min(o[layer], Math.round(raw * scale * (0.085 + 0.48 * worn))) : expected
  const prevented = blocked ? Math.max(0, expected - damage) : 0
  const wear = d.wear * a.force * (directArm?1.24:1) * (blocked ? a.type==='lowKick'?.54:0.91 : 1) * (1 - 0.25 * (o.spec.armor - 4))
  const cracked = armor > 0 && armor <= wear
  o.armor[part] = Math.max(0, armor - wear)
  a.landed = true
  o[layer] -= damage
  const shattered = layer === 'shell' && !o.shell
  if (shattered) {
    o.shattered = 1.65
    events.sound('shatter', o.i)
  }
  const wasAttacking = !!o.attack
  if (blocked) {
    // Make the held guard read clearly even if it was pressed on the contact tick.
    o.guard = 1
    spend(o, d.cost * 0.62 + worn * 3)
    o.pushback = (a.type==='powerKick'?1.8:.56)*a.force
    f.combo = 0
    if (o.stamina <= 0.1) {
      o.stun = 0.786
      o.guard = 0
      o.rest = 0.15
      events.sound('guardBreak', o.i)
    }
  } else {
    f.combo = f.lastHit > 0 ? f.combo + 1 : 1
    f.chainDamage = (f.combo > 1 ? f.chainDamage : 0) + damage
    f.lastHit = 1.285
    o.combo = 0
    o.lastHit = 0
    const low=a.type==='lowKick', drive=a.type==='powerKick'
    const buckle=low && (cracked || o.attack?.limb?.endsWith('Leg'))
    o.pushback = (drive?5.84:low?.75:a.type==='upper'?2.94:a.type==='cross'?1.7:.97)*a.force
    o.lock = Math.max(o.lock, buckle?.43:drive?.33:low?.16:a.type === 'upper' ? 0.3 : a.type === 'cross' ? 0.17 : 0.09)
    if(buckle){
      o.stagger=.43
      o.dash=o.dodge=0
      message(f,'Off balance',.62)
    }
    if (buckle || drive || a.type === 'upper' || (a.type === 'cross' && o.attack && o.attack.type === 'jab')) o.attack = null
    if (f.combo > 1) events.sound('combo', f.i, f.combo)
    else if (wasAttacking) message(f, 'Counter', 0.615)
  }
  const broken = blocked && o.stun > 0
  if (cracked) plateFailure(o, part, events)
  const outcome = (o.outcome = {
    kind: broken ? 'break' : blocked ? 'block' : 'hit',
    move:a.type,
    partDamage:armor-o.armor[part],
    layer,
    shattered,
    damage,
    prevented,
    part,
    combo: f.combo,
    life: broken ? 0.786 : blocked ? 0.98 : 0.58,
    id: ++o.impactId,
  })
  o.nextHit = blocked ? 0.19 : d.recoil
  o.recoilTime = 0.062
  o.shake = shattered ? 0.23 : blocked ? 0.02 : d.recoil * 0.079
  f.shake = blocked ? 0.012 : d.recoil * 0.026
  events.impact(o.i, part, blocked, cracked, a.type, outcome)
  events.sound(blocked ? 'block' : 'hit', o.i, a.type)
  events.freeze(
    shattered
      ? 0.124
      : cracked || broken
        ? 0.092
        : blocked
          ? 0.042
          : a.type === 'upper' || a.type==='powerKick'
            ? 0.077
            : 0.047 + Math.min(0.019, f.combo * 0.003),
  )
}
export function ai(f, o, dt, level) {
  const b = f.ai,
    keys = b.press
  for (const k of ['think', 'attack', 'block', 'reaction', 'retreat', 'planTime']) b[k] -= dt
  const dist = f.target
  if (o.attack && b.saw !== o.attack) {
    b.saw = o.attack
    if (dist < 3.9 && Math.random() < [0.17, 0.465, 0.78][level]) {
      b.reaction = [0.23, 0.115, 0.058][level] + delay(0.02, 0.103)
      b.block = b.reaction + delay(0.335, 0.59)
      b.dodge = level > 0 && Math.random() < 0.29
    }
  }
  if (b.think < 0) {
    if (level > 0 && dist > 4.05 && Math.random() < 0.23 * level) f.dashRequest = 'forward'
    b.think = delay(0.14, 0.36)
    keys.clear()
    if ((f.stamina < (level === 2 ? 16 : 23) || Math.random() < 0.068) && dist < 3.35) b.retreat = delay(0.22, 0.576)
    if (dist > 3.35 || (dist > 3.015 && b.retreat <= 0)) keys.add('forward')
    else if (b.retreat > 0 || dist < 2.97) keys.add('back')
    if (Math.random() < 0.525) keys.add(Math.random() > 0.5 ? 'left' : 'right')
  }
  if (b.block > 0 && b.reaction < 0 && !f.stun) {
    keys.add('guard')
    if (b.dodge) keys.add('left')
  } else {
    keys.delete('guard')
    // A Hard pilot commits to a strike and banks stamina for it. Otherwise a short
    // attack delay keeps the bar near empty and only the cheap jab is ever affordable.
    const banks = level === 2
    // Hard pilots also avoid starting a slow strike into an incoming one, which mostly
    // loses the trade. The low kick against a raised leg is the exception: it buckles it.
    const trades = (key) =>
      banks && o.attack && key !== 'jab' && !(key === 'lowKick' && o.attack.limb.endsWith('Leg'))
    if (b.plan && (b.planTime < 0 || f.attack || f.lock || f.stun)) b.plan = ''
    if (dist < 3.62 && !f.attack && b.attack <= 0 && f.stamina > 14 && !f.lock && f.dodge <= 0) {
      let type = b.plan
      if (!type) {
      // Weight moves by distance, the condition of each actuator and the opening
      // in front of us. More experienced pilots seek worn components.
      const options=[]
      for(const [key,d] of Object.entries(strikes)){
        if(dist>d.reach || (!banks && d.cost>f.stamina) || trades(key))continue
        let weight=({jab:2.25,cross:1.65,upper:1.3,lowKick:1.32,powerKick:1.02})[key]
        // The push kick and uppercut land least often. Hard pilots use them sparingly.
        if (banks && (key === 'powerKick' || key === 'upper')) weight *= 0.6
        weight*=1-.87*impairment(f.armor[d.limb])
        if(key==='lowKick' && o.attack?.limb?.endsWith('Leg'))weight*=2.4
        if(key==='powerKick' && (dist>3.36 || o.guard>.35))weight*=1.8
        if(key==='upper' && dist>3.15)weight*=.6
        if(key==='lowKick' || key==='cross'){
          const suffix=key==='lowKick'?'Leg':'Arm'
          weight*=1+level*.34*impairment(Math.min(o.armor['left'+suffix],o.armor['right'+suffix]))
        }
        options.push({key,weight})
      }
      if(!options.length)return keys
      let roll=Math.random()*options.reduce((n,c)=>n+c.weight,0)
      type=options.find(c=>(roll-=c.weight)<=0)?.key || options[0].key
      }
      if (strikes[type].cost > f.stamina || dist > strikes[type].reach || trades(type)) {
        // Hold the plan until there is stamina, range and an opening, not a cheaper strike.
        if (!b.plan) {
          b.plan = type
          b.planTime = 0.4
        }
        return keys
      }
      b.plan = ''
      if(type==='lowKick'||(type==='cross'&&Math.random()<.33)){
        const suffix=type==='lowKick'?'Leg':'Arm'
        const left= o.armor['left'+suffix],right=o.armor['right'+suffix]
        // Hard pilots keep working the same limb until it fails.
        const focus=banks?.92:.3*level
        const dir=left!==right && Math.random()<focus?(left<right?'left':'right'):Math.random()<.5?'left':'right'
        keys.delete('left');keys.delete('right');keys.add(dir)
      }
      f.pending = type
      f.buffer = 0.16
      b.attack = strikes[type].duration + delay([0.535, 0.155, 0.028][level], [1.32, 0.635, 0.23][level])
    }
  }
  return keys
}
function animate(f, keys, dt, events) {
  const sfx = events.sound
  const wasGuarding = defense(f) === 'guarding'
  f.guardHeld = keys.has('guard')
  for (const k of ['outcome', 'breach']) if (f[k] && (f[k].life -= dt) <= 0) f[k] = null
  for (const k of [
    'dash',
    'dashCooldown',
    'recoilTime',
    'shattered',
    'stagger',
    'lock',
    'stun',
    'rest',
    'msgTime',
    'dodgeCooldown',
    'dodge',
    'lastHit',
    'buffer',
  ])
    f[k] = Math.max(0, f[k] - dt)
  f.shake = toward(f.shake, 0, dt * 0.432)
  f.recoil = f.recoilTime > 0 ? toward(f.recoil, f.nextHit, dt * 16) : toward(f.recoil, 0, dt * 3.85)
  if (f.buffer <= 0) f.pending = ''
  const forward = +keys.has('forward') - keys.has('back'),
    side = +keys.has('right') - keys.has('left')
  const feet=mobility(f,side)
  const agility = (1 + (f.spec.speed - 4) * 0.19)*feet
  const cancel = f.attack && f.attack.t > strikes[f.attack.type].duration * 0.74
  // Cut the tail of a recovery with a different strike, a guard or a quick step.
  if (
    cancel &&
    (f.dashRequest || keys.has('guard') || (f.pending && f.pending !== f.attack.type && f.attack.landed))
  )
    f.attack = null
  const dir = f.dashRequest
  f.dashRequest = ''
  if (dir && !f.attack && !f.stun && !f.lock && !f.dashCooldown && !f.dodge && f.stamina >= 13) {
    f.dash = 0.23
    f.dashCooldown = 0.61 / agility
    f.dashX = dir === 'forward' ? 1 : dir === 'back' ? -1 : 0
    f.dashZ = dir === 'left' ? -1 : dir === 'right' ? 1 : 0
    f.strafe = f.dashZ
    spend(f, 13)
    sfx('swish', f.i, 'jab')
  }
  const block = f.guardHeld && !f.stun && !f.attack && !f.dash && !f.stagger
  if (block) {
    f.pending = ''
    f.buffer = 0
  }
  const duck = block && side
  if (duck && !f.sideHeld && !f.dodgeCooldown && !f.lock && f.stamina >= 16) {
    f.dodge = 0.33
    f.dodgeCooldown = 0.674 / agility
    f.strafe = side
    spend(f, 16)
    sfx('swish', f.i, 'jab')
  }
  f.sideHeld = !!duck
  if (block && !wasGuarding && defense(f) === 'guarding') sfx('guard', f.i)
  const quick = Math.sin((PI * f.dash) / 0.23)
  f.evade = Math.sin((f.dodge / 0.33) * PI) + (f.dashX <= 0 ? 0.77 * quick : 0)
  if (!f.attack && !f.dodge && f.dash < 0.09 && !f.lock && !f.stun && !block) {
    const type = f.pending || ['powerKick','lowKick','upper', 'cross', 'jab'].find((k) => keys.has(k))
    if (type) attack(f, type, side, events)
  }
  f.guard = toward(f.guard, block ? 1 : 0, dt * 17)
  let drive = 0
  if (f.attack) {
    const a = f.attack,
      d = strikes[a.type]
    a.short = !!(f.target < 3.28 && f.attack.type !== 'jab')
    a.t += dt * a.rate
    a.target = f.target
    a.wind = curve(a.t / d.wind) * (1 - curve((a.t - d.wind) / (d.contact - d.wind)))
    a.extend =
      curve((a.t - d.wind) / (d.contact - d.wind)) *
      (1 - curve((a.t - d.contact - 0.042) / (d.duration - d.contact - 0.061)))
    if (a.t > d.wind && !a.swing) {
      sfx('swish', f.i, a.type)
      a.swing = true
    }
    if (a.t < d.contact && f.target > MIN_GAP + 0.01) drive = d.drive * a.rate * feet / d.contact
    if (a.t > d.duration) f.attack = null
  } else if (!f.rest && !f.dodge) {
    f.stamina = Math.min(
      100,
      f.stamina + dt * (18 + f.armor.body * 0.12) * (f.spec.speed === 5 ? 1.14 : 1) * (block ? 0.54 : 1),
    )
  }
  f.dip = f.evade * 0.63 + (f.attack?.type === 'upper' ? f.attack.wind * 0.68 : 0)
  const speed = (f.stun || f.stagger>0 ? 0 : f.attack ? f.attack.limb.endsWith('Leg')?.17:0.42 : block ? 0.68 : 1) * (f.lock ? 0.21 : 1) * agility
  const norm = Math.max(1, Math.hypot(forward, side))
  const adv = (forward * 2.74 * speed) / norm
  const lat = (side * 2.32 * speed) / norm
  f.moveX = toward(f.moveX, adv, dt * 30)
  f.moveZ = toward(f.moveZ, lat, dt * 28)
  let dx = f.moveX + drive - f.pushback + quick * f.dashX * 6.82 * agility
  if (dx > 0) dx = Math.min(dx, Math.max(0, ((f.target - MIN_GAP) * 0.5) / dt))
  const dz =
    f.moveZ + quick * f.dashZ * 6.13 * agility + Math.sin((PI * f.dodge) / 0.33) * f.strafe * 4.67 * agility
  move(f, dx * dt, dz * dt)
  f.pushback *= Math.exp(-7.74 * dt)
  f.walk = toward(f.walk, clamp(Math.hypot(dx, dz) * 0.43), dt * 10)
  f.stride += Math.min(5, Math.hypot(dx, dz)) * dt * 4.48
  f.dip += quick * 0.4 + .86*Math.sin(PI*f.stagger/.43)
}
export function step(fs, inputs, level, dt, events) {
  const [a, b] = fs
  angle(a, b)
  angle(b, a)
  animate(a, inputs[0], dt, events)
  animate(b, level === -1 ? inputs[1] : ai(b, a, dt, level), dt, events)
  for (let i = 0; i < 12; i++) {
    angle(a, b)
    angle(b, a)
    const overlap = MIN_GAP - a.target
    if (overlap <= 0) break
    move(a, -overlap * 0.5)
    move(b, -overlap * 0.5)
  }
  angle(a, b)
  angle(b, a)
  // Resolve the same simulation tick together, allowing trades and simultaneous KOs.
  const lands = fs
    .filter((f) => f.attack && !f.attack.hit && f.attack.t >= strikes[f.attack.type].contact)
    .map((f) => ({ f, attack: f.attack }))
  for (const { f, attack } of lands) {
    const keep = f.attack
    f.attack = attack
    attack.hit = true
    resolve(f, fs[1 - f.i], events)
    f.attack = keep
  }
}
