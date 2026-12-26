import * as T from 'three'
import { clamp } from './math.js'

// Joint solving and limb state shared by the robots and the furry cast. Nothing here or
// in prowl.js needs a browser, so the tests can pose an animal without drawing one.
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const PI = Math.PI
export function segment(node, from, to, length, invert = false) {
  const d = to.clone().sub(from)
  node.position.copy(from)
  node.scale.set(invert ? -1 : 1, d.length() / length, 1)
  node.rotation.set(Math.atan2(d.z, Math.hypot(d.x, d.y)), 0, -Math.atan2(d.x, d.y), 'ZXY')
}
export function elbow(a, b, pole, lenA, lenB) {
  const d = b.clone().sub(a),
    len = Math.max(0.001, d.length())
  d.divideScalar(len)
  const proj = (len * len + lenA * lenA - lenB * lenB) / (2 * len)
  pole.addScaledVector(d, -pole.dot(d)).normalize()
  return a
    .clone()
    .addScaledVector(d, proj)
    .addScaledVector(pole, Math.sqrt(Math.max(0.0005, lenA * lenA - proj * proj)))
}
export const isKick = (a) => a?.type === 'lowKick' || a?.type === 'powerKick'
export const limb = (s, kind) => (s < 0 ? 'left' : 'right') + kind
export const fatigue = (f, s, kind) => clamp((69 - (f.armor[limb(s, kind)] ?? 100)) / 69) ** 1.35

// `segment` twists a limb that points straight out sideways. Turning the shortest way
// from a resting direction keeps the bracers and thumbs steady when arms open wide.
export function swivel(rest) {
  const node = new T.Object3D()
  segment(node, V(), rest, 1)
  const from = rest.clone().normalize(),
    q = node.quaternion.clone()
  return (target, dir) => target.quaternion.setFromUnitVectors(from, dir).multiply(q)
}
