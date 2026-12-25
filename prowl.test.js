import test from 'node:test'
import assert from 'node:assert/strict'
import { Object3D, Vector3, Vector4 } from 'three'
import { angle, fighter, step, strikes } from './combat.js'
import { choreography, instincts, LENGTH, CONTACT } from './finisher.js'
import { isKick } from './joints.js'
import { prowl } from './prowl.js'
import { roar } from './voice.js'

const names = ['wolf', 'tiger', 'fox', 'bear']
const quiet = { sound() {}, impact() {}, armorBreak() {}, freeze() {} }
// The joints of an animal without its body.
function skeleton(model) {
  const node = () => new Object3D()
  const root = node(),
    parts = { hips: node(), torso: node(), head: node(), jaw: node(), tail: node() }
  const sides = [1, -1].map((s) => {
    const side = { pad: node(), upper: node(), lower: node(), fist: node(), thigh: node(), shin: node(), foot: node() }
    root.add(...Object.values(side))
    return { s, ...side }
  })
  root.add(parts.hips, parts.torso, parts.head)
  const ears = [1, -1].map((s) => ({ s, lean: 0.2, node: node() }))
  const motion = prowl(model, { root, sides, ears, lids: [node(), node()], bend: { value: new Vector4() }, ...parts })
  return { root, sides, ...parts, ...motion }
}
function pair(model, foe = 1) {
  const fs = [fighter(0, null, model), fighter(1, null, foe)]
  fs[0].x = -1.7
  fs[1].x = 1.7
  angle(fs[0], fs[1])
  angle(fs[1], fs[0])
  return fs
}
// Every joint in the ring's own coordinates.
function placed(body, f) {
  const c = Math.cos(f.angle),
    s = Math.sin(f.angle)
  body.root.updateMatrixWorld(true)
  const at = (node) => {
    const p = node.getWorldPosition(new Vector3())
    return new Vector3(f.x + c * p.x - s * p.z, p.y + (f.lift || 0), f.z + s * p.x + c * p.z)
  }
  return {
    head: at(body.head),
    hips: at(body.hips),
    fists: body.sides.map((x) => at(x.fist)),
    feet: body.sides.map((x) => at(x.foot)),
  }
}

test('Animals keep their paws on the mat and their limbs in one piece through a whole fight', () => {
  for (let model = 0; model < 4; model++) {
    const fs = pair(model),
      body = skeleton(model)
    const moves = Object.keys(strikes)
    for (let n = 0; n < 900; n++) {
      if (n % 45 === 0) {
        fs[0].pending = moves[(n / 45) % 5]
        fs[0].buffer = 0.3
      }
      const keys = new Set(n % 200 > 150 ? ['guard'] : n % 200 > 90 ? ['right'] : ['up'])
      if (n % 260 === 130) fs[0].dashRequest = 'forward'
      step(fs, [keys, new Set()], 2, 1 / 60, quiet)
      for (const f of fs) f.hp = Math.max(f.hp, 30)
      body.pose(fs[0], n / 60)
      body.connect()
      const { attack } = fs[0]
      for (const { s, fist, foot, thigh, shin, anchor } of body.sides) {
        for (const x of [...fist.position, ...foot.position]) assert(Number.isFinite(x), names[model])
        assert(foot.position.y > 0.284, names[model] + ' paw at ' + foot.position.y)
        assert(fist.position.distanceTo(anchor) < 1.92, names[model] + ' arm stretched')
        // solveArms places a kicking leg on its target, so only the standing one is final here.
        if (isKick(attack) && s === (attack.type === 'lowKick' ? -1 : 1)) continue
        const leg = (thigh.scale.y + shin.scale.y) * 0.774
        assert(leg < 1.6, names[model] + ' leg stretched to ' + leg)
      }
    }
  }
})
test('Every animal has its own stance', () => {
  const stances = names.map((_, model) => {
    const body = skeleton(model)
    body.pose(pair(model)[0], 1)
    return [body.head, ...body.sides.flatMap((s) => [s.fist, s.foot])].map((n) => n.position)
  })
  for (let a = 0; a < 4; a++)
    for (let b = 0; b < a; b++) {
      const apart = stances[a].reduce((sum, p, i) => sum + p.distanceTo(stances[b][i]), 0)
      assert(apart > 0.9, names[a] + ' and ' + names[b] + ' are ' + apart.toFixed(2) + ' apart')
    }
})
test('A strike takes its own path but always ends on the shared contact point', () => {
  for (let model = 0; model < 4; model++) {
    const { swing } = skeleton(model)
    for (const type in strikes) {
      const at = (extend, hit) => swing({ type, extend, hit }, 1).length()
      assert(at(0.5, false) > 0.05, names[model] + ' ' + type + ' is a straight line')
      for (const hit of [false, true]) assert(at(0, hit) < 1e-9 && at(1, hit) < 1e-9)
    }
  }
})
test('A knocked-out animal lies on the mat inside the ropes, wherever it falls', () => {
  for (let model = 0; model < 4; model++)
    for (const destroyed of [false, true])
      for (const [x, z, ox, oz] of [
        [0, 0, 3, 0],
        [-3.99, 0, -1, 0],
        [-3.99, 3.99, -1.9, 1.9],
        [3.99, 3.99, 3.99, 1],
      ]) {
        const fs = pair(model)
        Object.assign(fs[0], { x, z, destroyed, hp: 0 })
        Object.assign(fs[1], { x: ox, z: oz })
        angle(fs[0], fs[1])
        const body = skeleton(model)
        for (let n = 0; n < 120; n++) {
          fs[0].fall = Math.min(1, n / 30)
          body.pose(fs[0], n / 60)
          body.connect()
        }
        const { head, hips, fists, feet } = placed(body, fs[0])
        for (const p of [head, hips, ...fists, ...feet]) {
          assert(p.y > 0.15, names[model] + ' sinks to ' + p.y)
          assert(Math.max(Math.abs(p.x), Math.abs(p.z)) < 5.6, names[model] + ' is through the ropes')
        }
        // The bear sits. Everyone else goes down flat.
        assert(head.y < (model === 3 && !destroyed ? 2.6 : 1.3), names[model] + ' is still up')
      }
})
test('Each animal builds up to its finisher and comes back to its feet', () => {
  for (let model = 0; model < 4; model++) {
    const fs = pair(model),
      body = skeleton(model)
    fs[1].hp = fs[1].shell = 0
    const cues = []
    const seq = choreography(fs, 0, { sound: (...cue) => cues.push(cue), impact() {} }, instincts)
    assert.equal(seq.shot.spec, instincts[model])
    let peak = 0
    for (let t = 0; t <= LENGTH; t += 1 / 60) {
      seq.play(t)
      body.pose(fs[0], t)
      body.connect()
      if (t < CONTACT) peak = Math.max(peak, -body.jaw.rotation.z)
      for (const { fist, foot } of body.sides) assert([...fist.position, ...foot.position].every(Number.isFinite))
    }
    assert(peak > 0.3, names[model] + ' never opens its mouth')
    assert(Math.abs(body.root.rotation.y) < 1e-6 && Math.abs(body.root.position.y) < 0.12)
    // The last strike is announced once, like the rest.
    const [, last] = instincts[model].beats.at(-1)
    assert.equal(cues.filter(([name, who, type]) => name === 'swish' && who === 0 && type === last).length, instincts[model].beats.filter(([, type]) => type === last).length)
  }
})
test('Animals voice every cue except the ones their armor and the ring make', () => {
  let stops = []
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} })
  const unit = () => ({ gain: param(), frequency: param(), Q: param(), connect: (x) => x, start() {}, stop: (t) => stops.push(t) })
  const ac = new Proxy({}, { get: () => unit })
  let notes = 0
  const kit = { ac, buffer: {}, now: 0, synth: () => notes++, near: () => ({}), middle: {} }
  const play = (who, name, type) => roar(kit, name, who, [model, 3 - model], type)
  let model = 0
  for (; model < 4; model++) {
    for (const name of ['guard', 'guardBreak', 'ready', 'charge', 'overload', 'victory']) {
      notes = 0
      assert.equal(play(0, name), true, name)
      assert(notes > 1, name + ' is silent')
    }
    for (const type in strikes) for (const name of ['load', 'swish', 'block', 'hit']) assert.equal(play(0, name, type), true)
    assert.equal(play(0, 'foot', { force: 1, drag: 0.6, mass: 4 }), true)
    for (const name of ['armorBreak', 'shatter', 'combo', 'cheer', 'tap']) assert.equal(play(0, name), false, name)
    // Nobody cries at the opening bell or after a draw, and a winner is done before the next round.
    stops = []
    play(undefined, 'bell')
    play(-1, 'bell')
    assert.equal(stops.length, 0)
    assert.equal(play(0, 'bell'), false)
    assert(stops.length > 2 && Math.max(...stops) < 2.825, names[model] + ' cries until ' + Math.max(...stops))
  }
})
