// Rigid body solver is allocated only for the short teardown sequence.
import { World, Body, Plane, Box, Vec3, Cylinder } from 'cannon-es'
const vec = ({ x, y, z }) => new Vec3(x, y, z)
export function wreckPhysics(attacker) {
  const world = new World({ gravity: new Vec3(0, -14.5, 0), allowSleep: true })
  Object.assign(world.defaultContactMaterial, {
    friction: 0.56,
    restitution: 0.23,
    contactEquationStiffness: 2e6,
    contactEquationRelaxation: 4,
  })
  world.solver.iterations = 13
  const statics = (shape, x, y, z) => {
    const obj = new Body({ mass: 0, shape, position: new Vec3(x, y, z), collisionFilterGroup: 1 })
    world.addBody(obj)
    return obj
  }
  const floor = statics(new Plane(), 0, 0, 0)
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0)
  // The ring perimeter and the winner deflect thrown parts.
  for (const s of [-1, 1]) {
    statics(new Box(new Vec3(0.12, 3, 5.7)), 5.53 * s, 2.95, 0)
    statics(new Box(new Vec3(5.7, 3, 0.12)), 0, 2.95, 5.53 * s)
  }
  statics(new Cylinder(0.91, 0.7, 3.56, 12), attacker.x, 1.77, attacker.z)
  // A broken joint may share space with its socket at release. Start testing
  // each pair only after those two boxes have cleared one another. Using one
  // bit per body avoids a spurious impulse when a bushing starts inside a hub.
  const bodies = [],
    linked = []
  const delta = new Vec3(),
    local = new Vec3()
  const extent = (body) => {
    body.vectorToLocalFrame(delta, local)
    const h = body.shapes[0].halfExtents
    return Math.abs(local.x) * h.x + Math.abs(local.y) * h.y + Math.abs(local.z) * h.z
  }
  function separate() {
    for (let i = linked.length - 1; i >= 0; i--) {
      const [a, b] = linked[i]
      a.position.vsub(b.position, delta)
      const dist = delta.normalize()
      if (dist <= extent(a) + extent(b)) continue
      a.collisionFilterMask |= b.collisionFilterGroup
      b.collisionFilterMask |= a.collisionFilterGroup
      linked.splice(i, 1)
    }
  }
  let time = 0,
    carry = 0
  return {
    add(position, rotation, half, mass, v, spin, strike) {
      const b = new Body({
        mass,
        shape: new Box(vec(half)),
        position: vec(position),
        velocity: vec(v),
        angularVelocity: vec(spin),
        collisionFilterGroup: 1 << (bodies.length + 1),
        collisionFilterMask: 1,
        angularDamping: 0.31,
        linearDamping: 0.105,
        sleepSpeedLimit: 0.17,
        sleepTimeLimit: 0.28,
      })
      b.quaternion.copy(rotation)
      b.updateInertiaWorld(true)
      if (strike)
        b.addEventListener('collide', ({ contact, body }) => {
          const speed = Math.abs(contact.getImpactVelocityAlongNormal())
          if (time > 0.04 && speed > 2.1 && body.mass === 0) strike(b, speed, body === floor)
        })
      world.addBody(b)
      for (const other of bodies) linked.push([other, b])
      bodies.push(b)
      return b
    },
    step(dt) {
      const interval = 1 / 120
      carry += Math.min(dt, 0.1)
      while (carry >= interval) {
        if (linked.length) separate()
        world.step(interval)
        time += interval
        carry -= interval
      }
    },
  }
}
