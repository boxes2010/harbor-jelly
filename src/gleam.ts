// What light does after dark beyond the lamp itself: a soft halo round it, a pool of light on the ground below, streaks on
// the water, and the beam of a lighthouse. None of it lights anything: it is laid over the picture, and fades in with the dusk.
import { sharedly } from './steady'
import * as THREE from 'three/webgpu'
import { attribute, float, normalView, positionViewDirection, uniform, uv, vertexColor } from 'three/tsl'
import { C } from './style'

// Things with no body (the backdrop, rain, glows) are drawn on this layer, which contact shading and the pointer leave out.
export const AIR = 1
// Small things that throw no shadow (panes, lamps, trimmings). Contact shading leaves them out too.
export const SMALL = 3
// How dark it is, from 0 to 1.
export const dark = sharedly(uniform(0))
// By day the glows are nothing at all, and are not drawn either.
export function darken(how: number): void {
  dark.value = how
  if (soft) soft.visible = how > 0.002
}

// A lamp as `fuse()` notes it down: where it is, how big, and its colour.
export type Lamp = [x: number, y: number, z: number, r: number, color: string]

// The camera always looks the same way, so a glow can simply be a sheet that faces it.
const TILT = THREE.MathUtils.degToRad(24)
const UP = new THREE.Vector3(0, Math.cos(TILT), -Math.sin(TILT))
const NEARER = new THREE.Vector3(0, Math.sin(TILT), Math.cos(TILT))

const veil = (): THREE.MeshBasicNodeMaterial => {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  material.fog = false
  return material
}
let soft: THREE.MeshBasicNodeMaterial | null = null
const softly = (): THREE.MeshBasicNodeMaterial => {
  if (soft) return soft
  soft = veil()
  const off = uv().sub(0.5).length().mul(2).clamp(0, 1)
  const fall = float(1).sub(off).pow(2.2)
  soft.colorNode = (vertexColor() as unknown as THREE.Node<'vec3'>).mul(fall).mul(attribute('power', 'float') as unknown as THREE.Node<'float'>).mul(dark)
  return soft
}

interface Glow { at: THREE.Vector3; right: THREE.Vector3; up: THREE.Vector3; color: string; power: number }
function sheets(glows: Glow[]): THREE.Mesh {
  const place: number[] = []
  const map: number[] = []
  const tint: number[] = []
  const power: number[] = []
  const index: number[] = []
  const color = new THREE.Color()
  const v = new THREE.Vector3()
  glows.forEach((glow, k) => {
    color.set(glow.color)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.copy(glow.at).addScaledVector(glow.right, a).addScaledVector(glow.up, b)
      place.push(v.x, v.y, v.z)
      map.push((a + 1) / 2, (b + 1) / 2)
      tint.push(color.r, color.g, color.b)
      power.push(glow.power)
    }
    index.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(map, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  geometry.setAttribute('power', new THREE.Float32BufferAttribute(power, 1))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, softly())
  mesh.layers.set(AIR)
  mesh.renderOrder = 3
  mesh.userData.gleam = true
  return mesh
}

const flat = (x: number, y: number, z: number, rx: number, rz: number, color: string, power: number): Glow =>
  ({ at: new THREE.Vector3(x, y, z), right: new THREE.Vector3(rx, 0, 0), up: new THREE.Vector3(0, 0, -rz), color, power })

// The glow of every lamp in a fused model, as one mesh to be added to it; null if it has none. `scale` is how much the
// model is enlarged when it is set down. With a `floor`, tall white lamps throw a pool of light on it.
export function gleam(model: THREE.Object3D, { scale = 1, floor, extra = [] }: { scale?: number; floor?: number; extra?: Glow[] } = {}): THREE.Mesh | null {
  const glows: Glow[] = [...extra]
  const lit = new Set<string>()
  const lamps = model.children.flatMap(({ userData }) => (userData.lamps ?? []) as Lamp[])
  // Many lamps close together share their light out, or a string of them would burn white.
  const crowd = new Map<string, number>()
  const cell = (x: number, y: number) => `${Math.round((x * scale) / 0.1)}|${Math.round((y * scale) / 0.1)}`
  for (const [x, y] of lamps) crowd.set(cell(x, y), (crowd.get(cell(x, y)) ?? 0) + 1)
  // A big halo reaches over its neighbours' too.
  const near = (x: number, y: number, reach: number) => {
    let n = 0
    const steps = Math.round(reach / 0.12)
    for (let k = -steps; k <= steps; k++) n += crowd.get(cell(x + (k * 0.1) / scale, y)) ?? 0
    return Math.max(1, n)
  }
  for (const [x, y, z, r, color] of lamps) {
    const real = r * scale
    if (real < 0.0018) continue
    // Fairy lights only shimmer; a real lamp has a halo some way round it.
    const reach = Math.min(0.24, 0.016 + real * 11) / scale
    glows.push({
      at: new THREE.Vector3(x, y, z).addScaledVector(NEARER, r * 1.6), right: new THREE.Vector3(reach, 0, 0), up: UP.clone().multiplyScalar(reach),
      color, power: Math.min(1.25, 0.4 + real * 80) / near(x, y, reach * scale) ** 0.75,
    })
    const high = floor === undefined ? 0 : y - floor
    if (high * scale < 0.1 || real < 0.005 || (color !== C.lampWarm && color !== C.lampWhite && color !== C.lampAmber)) continue
    // Lamps side by side on one mast share a pool.
    const spot = `${Math.round((x * scale) / 0.16)}|${Math.round((z * scale) / 0.3)}`
    if (lit.has(spot)) continue
    lit.add(spot)
    const wide = Math.min(0.75 / scale, high * 1.15)
    glows.push(flat(x, floor! + 0.008 / scale, z, wide, wide * 0.8, color, 0.8))
  }
  return glows.length ? sheets(glows) : null
}

// Lights along a ship's side, drawn out over the water below them.
export const streaks = (xs: number[], z: number, color: string): Glow[] => xs.map((x, k) => flat(x, 0.016, z + 0.12 + (k % 2) * 0.03, 0.05, 0.15 + (k % 3) * 0.03, color, 1.3))

// The beam of a lighthouse: a long soft cone each way, turning with the lamp, and a flare when it comes round to the viewer.
export class Beam {
  readonly group = new THREE.Group()
  private flare: THREE.Mesh
  private turning = new THREE.Group()

  constructor(length = 5) {
    const material = veil()
    const across = normalView.normalize().dot(positionViewDirection).abs()
    const along = uv().y
    material.colorNode = (vertexColor() as unknown as THREE.Node<'vec3'>).mul(across.pow(2.2)).mul(along.pow(1.8)).mul(dark).mul(0.62)
    const cone = new THREE.CylinderGeometry(0.03, 0.42, length, 40, 12, true).translate(0, -length / 2, 0).rotateZ(Math.PI / 2)
    const tone = new THREE.Color(C.lampWarm)
    cone.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: cone.attributes.position.count }, () => [tone.r, tone.g, tone.b]).flat(), 3))
    for (const turn of [0, Math.PI]) {
      const ray = new THREE.Mesh(cone, material)
      ray.rotation.y = turn
      ray.layers.set(AIR)
      ray.renderOrder = 3
      ray.frustumCulled = false
      this.turning.add(ray)
    }
    this.flare = sheets([{ at: NEARER.clone().multiplyScalar(0.08), right: new THREE.Vector3(1, 0, 0), up: UP.clone(), color: C.lampWarm, power: 1.8 }])
    this.group.add(this.turning, this.flare)
  }

  update(dt: number): void {
    this.group.visible = dark.value > 0.01
    this.turning.rotation.y += dt * 0.55
    // Brightest as either end of the beam points this way.
    this.flare.scale.setScalar(0.2 + 0.32 * Math.abs(Math.sin(this.turning.rotation.y)) ** 10)
  }
}
