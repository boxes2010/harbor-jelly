// The paint of an ordinary box: ribs along the side and the roof, and a pale band round the better goods. A port shows hundreds
// of them, right across the picture, so next to nothing is worked out for each point: all but the last step is done at the corners.
import * as THREE from 'three/webgpu'
import { abs, attribute, mix, normalGeometry, positionGeometry, step, uniform, varying, vec4 } from 'three/tsl'
import { BOX, BOX_GEO, LIVERIES, PLAIN, WARES_FROM } from '../kit'
import { C, FINISH } from '../style'
import { front } from '../trim'
import { sharedly, steady } from '../steady'

// `tint` is as in every painted model, the square root of the colour, but its last part is whether the goods are of the better kind.
const RIBS = 8
const tint = attribute('tint', 'vec4') as unknown as THREE.Node<'vec4'>
const side = step(0.6, abs(normalGeometry.z))
const roof = step(0.6, abs(normalGeometry.y))
const coat = varying(vec4(tint.xyz.mul(tint.xyz), tint.w.mul(side)))
// Where along the ribs a point is, how deep they are there, and how high up it is.
const lie = varying(vec4(positionGeometry.x.mul((RIBS * Math.PI * 2) / BOX.l), side.mul(0.13).add(roof.mul(0.07)), positionGeometry.y, 0))
// How plain the ribs are to be seen: from far off they would only shimmer.
const ribbed = sharedly(uniform(1))
const pale = sharedly(uniform(new THREE.Color(C.cream))) as unknown as THREE.Node<'vec3'>

// `dot` is how much of the world one point of the screen takes in.
export const ribs = (dot: number): void => void (ribbed.value = Math.min(1, Math.max(0, (BOX.l / RIBS / dot - 2.5) / 2)))

export const CRATE = steady(new THREE.MeshStandardNodeMaterial({ roughness: FINISH.paint }))
CRATE.shadowSide = THREE.FrontSide
CRATE.colorNode = vec4(mix(coat.xyz.mul(lie.x.sin().mul(lie.y).mul(ribbed).add(1)), pale, step(abs(lie.z), 0.008).mul(coat.w)) as unknown as THREE.Node<'vec3'>, 1)

const byte = (value: number) => Math.round(value * 255)
// What a box of each livery has for a tint.
export const COATS = LIVERIES.slice(0, WARES_FROM).map((livery, i) => {
  const { r, g, b } = new THREE.Color(livery)
  return [byte(Math.sqrt(r)), byte(Math.sqrt(g)), byte(Math.sqrt(b)), i < PLAIN ? 0 : 255]
})

// One box painted for good, for those that are on the move.
export function crate(color: number): THREE.BufferGeometry {
  const geometry = BOX_GEO.clone()
  const corners = geometry.attributes.position.count
  geometry.setAttribute('tint', new THREE.BufferAttribute(Uint8Array.from({ length: corners * 4 }, (_, i) => COATS[color][i % 4]), 4, true))
  return geometry
}
// The same shape for `most` boxes at once, each with a tint of its own.
export function crates(most: number): { geometry: THREE.BufferGeometry; tints: THREE.InstancedBufferAttribute } {
  const geometry = new THREE.BufferGeometry()
  for (const [name, values] of Object.entries(BOX_GEO.attributes)) geometry.setAttribute(name, values)
  // They never turn round.
  geometry.setIndex(front(BOX_GEO))
  geometry.userData.whole = BOX_GEO.index
  const tints = new THREE.InstancedBufferAttribute(new Uint8Array(most * 4), 4, true)
  tints.setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('tint', tints)
  return { geometry, tints }
}
