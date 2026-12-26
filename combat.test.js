import test from 'node:test'
import assert from 'node:assert/strict'
import { canFinish, choreography, CONTACT, instincts, LENGTH, signatures } from './finisher.js'
import { fighter, step, defense, roundWinner, strikes } from './combat.js'

const zones = ['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg']

function seededRandom(seed) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}

function arena(range = 2.9, level = -1) {
  const bot = [fighter(0), fighter(1, null, 0)]
  bot[0].x = -range / 2
  bot[1].x = range / 2
  const events = { sound() {}, impact() {}, freeze() {} }
  function simulate(ticks, p1 = [], p2 = []) {
    const inputs = [new Set(p1), new Set(p2)]
    for (let i = 0; i < ticks; i++) step(bot, inputs, level, 0.01, events)
  }
  return { a: bot[0], b: bot[1], simulate }
}

// The target side is always the defender's own left/right, including for player 2.
const matchups = [
  // inputs, striking limb, exposed zone, guarding zone
  [['jab'], 'leftArm', 'head', 'rightArm'],
  [['cross'], 'rightArm', 'body', 'leftArm'],
  [['cross', 'left'], 'rightArm', 'leftArm', 'leftArm'],
  [['cross', 'right'], 'rightArm', 'rightArm', 'rightArm'],
  [['upper'], 'rightArm', 'head', 'leftArm'],
  [['lowKick'], 'leftLeg', 'leftLeg', 'leftLeg'],
  [['lowKick', 'left'], 'leftLeg', 'leftLeg', 'leftLeg'],
  [['lowKick', 'right'], 'leftLeg', 'rightLeg', 'rightLeg'],
  [['powerKick'], 'rightLeg', 'body', 'leftArm'],
]

function checkWear(f, zone) {
  assert.ok(f.armor[zone] < 100, zone)
  for (const other of zones) if (other !== zone) assert.equal(f.armor[other], 100, other)
}

for (const [keys, limb, exposed, checked] of matchups) {
  const type = keys[0]
  test(keys.join(' + ') + ' targets one zone and spends only the striking limb on either player', () => {
    for (const reverse of [false, true]) {
      const damage = []
      for (const guard of [false, true]) {
        const { a, b, simulate } = arena()
        const [striker, target] = reverse ? [b, a] : [a, b]
        const defenseKeys = guard ? ['guard'] : []
        const play = (ticks, attack) =>
          reverse ? simulate(ticks, defenseKeys, attack) : simulate(ticks, attack, defenseKeys)
        play(1, keys)
        assert.equal(striker.attack.limb, limb)
        assert.equal(striker.attack.targetPart, exposed)
        // Changing strafe during the swing must not redirect the hit.
        play(Math.ceil(strikes[type].contact * 100), [keys.includes('right') ? 'left' : 'right'])
        checkWear(striker, limb)
        assert.equal(striker.stamina, 100 - strikes[type].cost)
        const zone = guard ? checked : exposed
        checkWear(target, zone)
        const hit = target.outcome
        assert.equal(hit.kind, guard ? 'block' : 'hit')
        assert.equal(hit.move, type)
        assert.equal(hit.part, zone)
        assert.equal(hit.partDamage, 100 - target.armor[zone])
        assert.equal(hit.damage, 100 - target.shell)
        assert.equal(target.hp, 100)
        assert.equal(striker.attack.blocked, guard)
        if (guard) {
          assert.ok(target.stamina < 100)
          assert.ok(hit.damage < damage[0])
          assert.equal(hit.prevented, damage[0] - hit.damage)
        }
        damage.push(hit.damage)
      }
    }
  })
}

test('Worn helmets increase head damage and worn arms weaken blocks', () => {
  for (const guarding of [true, false]) {
    const full = arena(),
      worn = arena()
    worn.b.armor[guarding ? 'leftArm' : 'head'] = 0
    for (const bout of [full, worn]) bout.simulate(44, ['upper'], guarding ? ['guard'] : [])
    assert.ok(worn.b.shell < full.b.shell)
    if (guarding) {
      assert.ok(full.b.armor.leftArm < 100)
      assert.equal(full.b.armor.head, 100)
    }
  }
})

test('Chest damage slows stamina regeneration', () => {
  const { a, b, simulate } = arena()
  a.stamina = b.stamina = 10
  a.armor.body = 0
  simulate(100)
  assert.ok(a.stamina < b.stamina)
})

test('A miss still costs stamina and a timed dodge avoids the jab', () => {
  const far = arena(4.8)
  far.simulate(44, ['upper'])
  assert.equal(far.b.hp, 100)
  assert.equal(far.b.shell, 100)
  assert.ok(far.a.stamina < 100)
  const near = arena()
  near.simulate(25, ['jab'], ['guard', 'left'])
  assert.equal(near.b.hp, 100)
  assert.equal(near.b.shell, 100)
  assert.equal(near.b.armor.rightArm, 100)
  assert.ok(near.b.stamina < 100)
})

test('Two players can land punches on the same tick', () => {
  const { a, b, simulate } = arena()
  a.shell = b.shell = 0
  simulate(24, ['jab'], ['jab'])
  assert.equal(a.hp, 93)
  assert.equal(b.hp, 93)
})

test('Partial repairs carry damage and match score to the next round', () => {
  const old = fighter(1)
  old.wins = 1
  old.shell = old.hp = 0
  old.destroyed = true
  old.armor = { head: 0, body: 94, leftArm: 50, rightArm: 18, leftLeg: 13, rightLeg: 100 }
  const next = fighter(1, old)
  assert.deepEqual(next.armor, { head: 25, body: 100, leftArm: 75, rightArm: 43, leftLeg: 38, rightLeg: 100 })
  assert.equal(next.wins, 1)
  assert.equal(next.hp, 100)
  assert.equal(next.stamina, 100)
  assert.equal(next.shell, 100)
  assert.equal(next.destroyed, false)
})

test('Quick steps move the fighter, spend stamina, and enforce a cooldown', () => {
  const { a, simulate } = arena(5.2)
  const start = a.x
  a.dashRequest = 'forward'
  simulate(24)
  assert.ok(a.x > start + 0.76)
  assert.equal(a.stamina, 87)
  a.dashRequest = 'back'
  simulate(1)
  assert.equal(a.dash, 0)
  assert.equal(a.stamina, 87)
})
test('Differences in speed, armor and punching power are active in the simulation', () => {
  function bout(p, q) {
    const a = fighter(0, null, p),
      b = fighter(1, null, q),
      signals = { impact() {}, sound() {}, freeze() {} }
    a.x = -1.67
    b.x = 1.67
    const controls = [new Set(['jab']), new Set()]
    for (let i = 0; i < 26; i++) step([a, b], controls, -1, 0.01, signals)
    return { shell: b.shell, armor: b.armor.head, advance: a.attack.t }
  }
  assert.ok(bout(2, 0).advance > bout(0, 0).advance)
  assert.ok(bout(1, 0).shell < bout(0, 0).shell)
  assert.ok(bout(0, 3).armor > bout(0, 0).armor)
})
test('Simultaneous dashes, dodges and strikes keep both fighters in the ring and apart', () => {
  const signals = { impact() {}, sound() {}, freeze() {} }
  const rng = seededRandom(323)
  const moves = ['guard', 'cross', 'jab', 'upper', 'lowKick', 'powerKick', 'right', 'forward']
  const direction = ['forward', 'forward', 'left', 'right', 'back']
  for (let model = 0; model < 4; model++) {
    const fs = [fighter(0, null, model), fighter(1, null, 3 - model)]
    fs[0].x = 0.96
    fs[1].x = 3.96
    fs[0].z = fs[1].z = 3.97
    let input
    for (let tick = 0; tick < 7000; tick++) {
      if (tick % 24 === 0) {
        input = fs.map((f) => {
          const d = tick === 0 ? 'forward' : direction[Math.floor(rng() * direction.length)]
          if (tick === 0 || rng() > 0.64) f.dashRequest = d
          return new Set([d, moves[Math.floor(rng() * moves.length)]])
        })
      }
      step(fs, input, -1, 0.01, signals)
      for (const f of fs) {
        assert.ok(Math.abs(f.x) <= 3.99 && Math.abs(f.z) <= 3.99)
        assert.ok(f.target >= 2.939, 'body spacing ' + f.target)
        assert.ok(f.stamina >= 0 && f.stamina <= 100)
        assert.ok(f.shell >= 0 && f.shell <= 100 && f.hp >= 0 && f.hp <= 100)
        for (const zone of zones) assert.ok(f.armor[zone] >= 0 && f.armor[zone] <= 100, zone)
        if (f.shell > 0) assert.equal(f.hp, 100)
        if (!f.hp) f.hp = f.shell = 100
      }
    }
  }
})

test('Guard on the contact tick works, and a released key never gets a residual block', () => {
  const early = arena(),
    released = arena()
  early.b.shell = released.b.shell = 0
  early.simulate(18, ['jab'])
  early.simulate(1, ['jab'], ['guard'])
  assert.equal(defense(early.b), 'guarding')
  assert.equal(early.b.outcome.kind, 'block')
  assert.equal(early.b.outcome.prevented, 6)
  assert.equal(early.b.outcome.damage, 1)
  assert.equal(early.b.hp, 99)
  released.simulate(18, ['jab'], ['guard'])
  released.simulate(1, ['jab'], [])
  assert.equal(defense(released.b), 'open')
  assert.equal(released.b.outcome.kind, 'hit')
  assert.equal(released.b.hp, 93)
  assert.equal(released.b.outcome.prevented, 0)
})

test('Recovery and forward dash are not guards. A held guard activates after recovery', () => {
  const { a, simulate } = arena()
  simulate(1, ['upper'])
  simulate(22, ['guard'])
  assert.equal(defense(a), 'recovering')
  simulate(46, ['guard'])
  assert.equal(defense(a), 'guarding')
  a.dashRequest = 'forward'
  simulate(3, ['guard'])
  assert.equal(defense(a), 'recovering')
  simulate(28, ['guard'])
  assert.equal(defense(a), 'guarding')
})

test('An evade is distinguished from a block', () => {
  const { b, simulate } = arena()
  simulate(21, ['jab'], ['guard', 'left'])
  assert.equal(b.outcome.kind, 'dodge')
  assert.equal(b.outcome.damage, 0)
  assert.equal(defense(b), 'evading')
  assert.equal(b.armor.rightArm, 100)
})

test('Armor depletion and stamina stun have separate indicators and timers', () => {
  const { b, simulate } = arena()
  b.armor.rightArm = 1
  b.rest = 0.8
  b.stamina = 3
  simulate(20, ['jab'], ['guard'])
  assert.equal(b.outcome.kind, 'break')
  assert.equal(defense(b), 'broken')
  assert.equal(b.breach.part, 'rightArm')
  assert.equal(b.armor.rightArm, 0)
  simulate(82, [], ['guard'])
  assert.equal(defense(b), 'guarding')
  assert.equal(b.outcome, null)
  assert.ok(b.breach.life > 0)
  simulate(70, [], ['guard'])
  assert.equal(b.breach, null)
})

test('The displayed damage saved is based on the exposed target, even with a cracked helmet', () => {
  const full = arena(),
    guarded = arena()
  for (const { b } of [full, guarded]) {
    b.armor.head = 0
    b.shell = 0
  }
  full.simulate(38, ['upper'])
  guarded.simulate(38, ['upper'], ['guard'])
  assert.equal(guarded.b.outcome.prevented, guarded.b.hp - full.b.hp)
  assert.equal(guarded.b.outcome.damage, 100 - guarded.b.hp)
})

test('Combo totals count only damage actually taken and stop on a block', () => {
  const { a, b, simulate } = arena()
  simulate(68, ['jab'])
  assert.equal(a.combo, 2)
  assert.equal(a.chainDamage, 100 - b.shell)
  simulate(36, ['jab'], ['guard'])
  assert.equal(b.outcome.kind, 'block')
  assert.equal(a.combo, 0)
  simulate(42, ['jab'])
  assert.equal(a.combo, 1)
  assert.equal(a.chainDamage, b.outcome.damage)
})

test('Breaking armor fires one cue even on repeated hits to the same section', () => {
  const sounds = [],
    fs = [fighter(0), fighter(1)]
  fs[0].x = -1.5
  fs[1].x = 1.5
  fs[1].armor.head = 6
  for (let i = 0; i < 90; i++)
    step(fs, [new Set(['jab']), new Set()], -1, 0.01, {
      sound: (n) => sounds.push(n),
      impact() {},
      freeze() {},
    })
  assert.equal(sounds.filter((n) => n === 'armorBreak').length, 1)
  assert.equal(sounds.filter((n) => n === 'hit').length, 2)
  assert.equal(sounds.filter((n) => n === 'combo').length, 1)
  assert.equal(fs[1].breach.part, 'head')
})

test('A final point of plating absorbs the entire hit. The next punch hits the core.', () => {
  const { a, b, simulate } = arena()
  b.shell = 1
  simulate(24, ['jab'])
  assert.equal(b.outcome.layer, 'shell')
  assert.equal(b.outcome.damage, 1)
  assert(b.outcome.shattered && b.shattered > 0)
  assert.equal(b.hp, 100)
  assert.equal(b.shell, 0)
  simulate(42, ['jab'])
  assert.equal(b.outcome.layer, 'hp')
  assert(!b.outcome.shattered)
  assert.equal(a.chainDamage, 1 + 100 - b.hp)
  assert(b.hp < 100)
  assert.equal(canFinish([a, b]), -1)
})
test('Armor absorbs chip damage. Blocking and a shell burst can coincide.', () => {
  const { a, b, simulate } = arena()
  b.shell = 1
  simulate(24, ['jab'], ['guard'])
  assert.equal(b.outcome.kind, 'block')
  assert.equal(b.outcome.shattered, true)
  assert.equal(b.hp, 100)
  assert.equal(a.combo, 0)
  assert.equal(b.armor.head, 100)
  assert(b.armor.rightArm < 100)
})
test('At the bell, core leads and armor breaks a tie. Only a single knockout opens a finisher.', () => {
  const { a, b } = arena()
  const fs = [a, b]
  assert.equal(roundWinner(fs), -1)
  b.shell = 77
  assert.equal(roundWinner(fs), 0)
  assert.equal(canFinish(fs), -1)
  a.shell = b.shell = 0
  a.hp = 45
  assert.equal(roundWinner(fs), 1)
  assert.equal(canFinish(fs), -1)
  a.hp = 0
  assert.equal(canFinish(fs), 1)
  b.hp = 0
  assert.equal(canFinish(fs), -1)
  assert.equal(roundWinner(fs), -1)
})
test('One shatter sound per fighter even on a simultaneous armor burst', () => {
  const { a, b } = arena()
  const fs = [a, b],
    presses = [new Set(['jab']), new Set(['jab'])]
  a.shell = b.shell = 4
  let n = 0
  for (let i = 0; i < 101; i++)
    step(fs, presses, -1, 0.01, {
      impact() {},
      freeze() {},
      sound(key) {
        if (key === 'shatter') n++
      },
    })
  assert.equal(n, 2)
  assert.equal(a.hp, b.hp)
  assert(a.hp < 100)
})
test('Every special, robot or animal, lands once from either side without moving through a corner or reviving the target', () => {
  for (const set of [signatures, instincts])
    for (let n = 0; n < 8; n++) {
      const model = n % 4,
        side = n >> 2
      const fs = [fighter(0, null, model), fighter(1, null, model)]
      const a = fs[side],
        b = fs[1 - side]
      a.x = 0.53
      a.z = b.z = 3.97
      b.x = 3.94
      b.hp = b.shell = 0
      const impacts = [],
        sound = []
      const seq = choreography(fs, side, {
        sound: (code) => sound.push(code),
        impact: (...args) => impacts.push(args),
      }, set)
      for (let n = 0; n < 150; n++) {
        const t = (n * LENGTH) / 149
        seq.play(t)
        assert.equal(b.destroyed, t >= CONTACT)
        assert(!a.destroyed)
        assert.equal(b.hp, 0)
        assert(b.lift >= 0 && b.target >= 2.939)
        assert([a.x, a.z, b.x, b.z].every((x) => Math.abs(x) <= 3.99))
      }
      assert.equal(b.fall, 1)
      assert.equal(a.attack, null)
      assert.equal(impacts.length, set[model].beats.length)
      assert.equal(impacts.filter((x) => x[5].finisher).length, 1)
      assert.equal(sound.filter((x) => x === 'overload').length, 1)
    }
})
test('A Hard CPU saves stamina for kicks and aimed strikes instead of spamming jabs', () => {
  const real = Math.random
  Math.random = seededRandom(4242)
  try {
    let limbHits = 0,
      total = 0
    const starts = {}
    const signals = {
      sound() {},
      freeze() {},
      impact(i, part, blocked) {
        if (i === 0 && !blocked && part !== 'head' && part !== 'body') limbHits++
      },
    }
    for (let round = 0; round < 12; round++) {
      const fs = [fighter(0, null, round % 4), fighter(1, null, (round + 1) % 4)]
      let last = null
      for (let tick = 0; tick < 3000 && fs[0].hp > 0; tick++) {
        step(fs, [new Set(), new Set()], 2, 0.01, signals)
        const a = fs[1].attack
        if (a && a !== last) {
          starts[a.type] = (starts[a.type] || 0) + 1
          total++
        }
        last = a
      }
    }
    const share = (k) => (starts[k] || 0) / total
    assert.ok(share('jab') < 0.65, 'jab share ' + share('jab').toFixed(2))
    assert.ok(share('lowKick') + share('powerKick') > 0.15, 'kick share ' + (share('lowKick') + share('powerKick')).toFixed(2))
    assert.ok(limbHits > 36, 'clean arm and leg hits ' + limbHits)
  } finally {
    Math.random = real
  }
})
