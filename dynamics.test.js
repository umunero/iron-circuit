import test from 'node:test'
import assert from 'node:assert/strict'
import { wreckPhysics } from './dynamics.js'

const v = (x = 0, y = 0, z = 0) => ({ x, y, z })
const identity = { x: 0, y: 0, z: 0, w: 1 }
test('A nested joint separates from its housing before making solid contact', () => {
  const world = wreckPhysics(v(-3))
  const part = (x, mass, vx) => world.add(v(x, 2, 0), identity, v(0.3, 0.22, 0.28), mass, v(vx), v())
  const heavy = part(1, 78, -0.27),
    light = part(1.05, 9, 1.82)
  world.step(0.1)
  assert.equal(heavy.collisionFilterMask & light.collisionFilterGroup, 0)
  assert.ok(Math.abs(heavy.velocity.x) < 0.28)
  for (let i = 0; i < 3; i++) world.step(0.1)
  assert.ok(heavy.collisionFilterMask & light.collisionFilterGroup)
  assert.ok(light.collisionFilterMask & heavy.collisionFilterGroup)
  assert.ok(heavy.position.y < 2 && Math.abs(heavy.velocity.x) < 0.28)
})
test('Spinning metal hits the mat, makes contact sounds, and stops above the floor', () => {
  const world = wreckPhysics(v(-2))
  let impacts = 0
  const chunk = world.add(
    v(0.74, 3, 0),
    identity,
    v(0.22, 0.22, 0.22),
    17,
    v(1.3, 1, -0.6),
    v(2, 3, 4),
    (_, speed, floor) => {
      if (floor && speed > 2) impacts++
    },
  )
  for (let i = 0; i < 240; i++) world.step(1 / 60)
  assert(impacts >= 1)
  assert(Math.abs(chunk.position.y - 0.22) < 0.012)
  assert(chunk.velocity.length() < 0.02)
})
test('Seventeen assemblies stay inside all four corners at different frame rates', () => {
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const world = wreckPhysics(v(x, 0, 3.95 * z))
      const bodies = Array.from({ length: 17 }, (_, i) => {
        const height = 0.51 + Math.floor(i / 4) * 0.71
        const offset = ((i % 4) - 1.5) * 0.45
        return world.add(
          v(x * 3.94, height, z * (3.94 + offset)),
          identity,
          v(0.27, 0.23, 0.31),
          9 + 3 * i,
          v(x * (1.7 - 2.8 * Math.sin(i * 2)), 1 + 0.11 * i, z * offset * 4.5),
          v(6 * Math.cos(i), 5, -3),
        )
      })
      for (let j = 0; j < 190; j++) {
        world.step(j % 3 === 0 ? 1 / 30 : 1 / 60)
        for (const b of bodies) {
          const p = b.position
          assert(Math.abs(p.x) < 5.55 && Math.abs(p.z) < 5.55)
          assert(p.y > 0.11 && p.y < 5.6)
          assert(Number.isFinite(b.quaternion.w))
        }
      }
    }
})
test('A paused clock freezes both rotation and travel', () => {
  const world = wreckPhysics(v(-3))
  const part = world.add(v(1, 2, 0), identity, v(0.25, 0.4, 0.35), 15, v(1, 1, -1), v(5, 7, 3))
  world.step(0.02)
  const p = part.position.clone(),
    q = part.quaternion.clone()
  for (let i = 0; i < 60; i++) world.step(0)
  assert.deepEqual(part.position, p)
  assert.deepEqual(part.quaternion, q)
})
