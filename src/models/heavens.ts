// What hangs in the sky, as solid as anything on the quay: the sun, the moon, clouds, stars and fireworks. One unit is
// the height of the strip. `sky.ts` lights them and moves them.
import * as THREE from 'three/webgpu'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { ball, bar, mat } from '../kit'
import { C } from '../style'

type Lump = [x: number, y: number, z: number, r: number]
type Field = (x: number, y: number, z: number) => number

// How far a point is outside a heap of balls that have run together, softly over `k`, and been set down on a flat floor.
const heap = (lumps: Lump[], k: number, floor = -Infinity): Field => (x, y, z) => {
  let sum = 0
  for (const [a, b, c, r] of lumps) sum += Math.exp((r - Math.hypot(x - a, y - b, z - c)) / k)
  const d = -k * Math.log(sum)
  return floor === -Infinity ? d : k * Math.log(Math.exp(d / k) + Math.exp((floor - y) / k))
}

// Draws a field as a solid: every ball in it is laid on the surface, so where two meet they share one smooth skin.
function melt(lumps: Lump[], field: Field, sides = 18): THREE.BufferGeometry {
  const step = 1e-4
  return mergeGeometries(lumps.map(([a, b, c, r]) => {
    const part = new THREE.SphereGeometry(r, sides, Math.round(sides * 0.7)).translate(a, b, c)
    part.deleteAttribute('uv')
    const at = part.attributes.position as THREE.BufferAttribute
    const normal = part.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < at.count; i++) {
      let [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
      let slope = [0, 0, 1]
      for (let turn = 0; turn < 5; turn++) {
        const d = field(x, y, z)
        slope = [(field(x + step, y, z) - d) / step, (field(x, y + step, z) - d) / step, (field(x, y, z + step) - d) / step]
        const steep = Math.max(0.2, slope[0] ** 2 + slope[1] ** 2 + slope[2] ** 2)
        x -= (slope[0] * d) / steep
        y -= (slope[1] * d) / steep
        z -= (slope[2] * d) / steep
      }
      const length = Math.hypot(...slope) || 1
      at.setXYZ(i, x, y, z)
      normal.setXYZ(i, slope[0] / length, slope[1] / length, slope[2] / length)
    }
    return part
  }))
}

// A long heap as one skin, wound round a spine along x: a heap this shape has no creases to hide.
function sheath(field: Field, reach: number, y0: number, slices = 52, sides = 26): THREE.BufferGeometry {
  const inside = (x: number) => field(x, y0, 0) < 0
  const end = (way: number): number => {
    let [out, within] = [way * reach, 0]
    for (let k = 0; k < 400 && !inside(out); k++) out -= way * (reach / 200)
    within = out
    out += way * (reach / 200)
    for (let k = 0; k < 14; k++) inside((out + within) / 2) ? (within = (out + within) / 2) : (out = (out + within) / 2)
    return within
  }
  const [from, to] = [end(-1), end(1)]
  const place: number[] = []
  const normal: number[] = []
  const index: number[] = []
  const step = 1e-4
  for (let i = 0; i <= slices; i++) {
    // The slices crowd together at the round ends.
    const x = from + (to - from) * (0.5 - 0.5 * Math.cos((i / slices) * Math.PI))
    for (let k = 0; k <= sides; k++) {
      const turn = (k / sides) * Math.PI * 2
      const [dy, dz] = [Math.cos(turn), Math.sin(turn)]
      let [low, high] = [0, 0.004]
      while (high < 0.12 && field(x, y0 + dy * high, dz * high) < 0) high += 0.004
      for (let n = 0; n < 9; n++) field(x, y0 + dy * (low + high) / 2, dz * (low + high) / 2) < 0 ? (low = (low + high) / 2) : (high = (low + high) / 2)
      const [y, z] = [y0 + dy * low, dz * low]
      const d = field(x, y, z)
      const slope = [(field(x + step, y, z) - d) / step, (field(x, y + step, z) - d) / step, (field(x, y, z + step) - d) / step]
      const length = Math.hypot(...slope) || 1
      place.push(x, y, z)
      normal.push(slope[0] / length, slope[1] / length, slope[2] / length)
      const a = i * (sides + 1) + k
      if (i < slices && k < sides) index.push(a, a + 1, a + sides + 1, a + 1, a + sides + 2, a + sides + 1)
    }
  }
  const skin = new THREE.BufferGeometry()
  skin.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  skin.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  skin.setIndex(index)
  return skin
}

// A cloud of soft clay: a row of puffs, tallest in the middle, that have run together over a flat underside.
export function cloud(random: () => number): THREE.BufferGeometry {
  const lumps: Lump[] = []
  const n = 4 + Math.floor(random() * 3)
  const w = 0.04 * n
  const peak = 0.3 + random() * 0.4
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const tall = Math.exp(-(((t - peak) / 0.34) ** 2))
    const r = 0.023 + 0.019 * tall + random() * 0.006
    lumps.push([(t - 0.5) * w, r * 0.62 + 0.012 * tall, (random() - 0.5) * 0.012, r])
    if (random() < 0.6) lumps.push([(t - 0.5) * w + (random() - 0.5) * 0.03, r * 0.42, 0.02, r * 0.7])
  }
  return sheath(heap(lumps, 0.005, 0), w, 0.013)
}

// Every part of a model as one mesh coloured by its vertices. `air` says how much of the sky lies in front of a part and
// whether it is a window that lights up after dark; `sky.ts` paints by it.
export interface Air { depth?: number; lit?: boolean }
export function bake(source: THREE.Object3D): THREE.BufferGeometry {
  source.updateMatrixWorld(true)
  const color = new THREE.Color()
  const parts: THREE.BufferGeometry[] = []
  source.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    const part = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
    const count = part.attributes.position.count
    if (!part.index) part.setIndex([...Array(count).keys()])
    for (const name of Object.keys(part.attributes)) if (!['position', 'normal', 'color'].includes(name)) part.deleteAttribute(name)
    if (!part.attributes.color) {
      color.copy((mesh.material as THREE.MeshStandardMaterial).color)
      part.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).map((_, i) => [color.r, color.g, color.b][i % 3]), 3))
    }
    let air: Air = {}
    for (let up: THREE.Object3D | null = object; up; up = up.parent) air = { ...(up.userData.air as Air | undefined), ...air }
    part.setAttribute('air', new THREE.BufferAttribute(new Float32Array(count * 2).map((_, i) => (i % 2 ? Number(air.lit ?? false) : air.depth ?? 0)), 2))
    parts.push(part)
  })
  return mergeGeometries(parts)
}

const solid = (geometry: THREE.BufferGeometry, color: string): THREE.Mesh => new THREE.Mesh(geometry, mat(color))

// A box with soft corners in few faces, for the hundreds of houses in the distance.
let corners: THREE.BufferGeometry | null = null
export function soft(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, round = 0.2): THREE.Mesh {
  if (!corners) {
    corners = new RoundedBoxGeometry(2, 2, 2, 1, 0.5)
    corners.deleteAttribute('uv')
    corners = mergeVertices(corners, 1e-3)
  }
  const part = corners.clone()
  const at = part.attributes.position as THREE.BufferAttribute
  const r = Math.min(w, h, d) * round
  // The corners keep their size, and what is between them is stretched.
  const place = (v: number, size: number) => Math.sign(v) * (size / 2 - r) + (v - Math.sign(v) * 0.5) * 2 * r
  for (let i = 0; i < at.count; i++) at.setXYZ(i, place(at.getX(i), w), place(at.getY(i), h), place(at.getZ(i), d))
  part.translate(x, y, z)
  return solid(part, color)
}

// The sun as a sweet: a fat drop of jelly with a collar of smaller ones, in turn in each of the colours given.
export function sunOf(heart: string, body: string, collar: string[], petals: number): THREE.Group {
  const g = new THREE.Group()
  const r = 0.056
  const size = ((r * Math.PI) / petals) * 1.12
  for (let k = 0; k < petals; k++) {
    const turn = (k / petals) * Math.PI * 2
    const petal = ball(size, collar[k % collar.length], Math.cos(turn) * r, Math.sin(turn) * r, -0.012)
    petal.rotation.z = turn
    petal.scale.set(1.25, 1, 0.9)
    g.add(petal)
  }
  const drop = solid(new THREE.SphereGeometry(0.05, 40, 28), body)
  drop.scale.z = 0.62
  const middle = solid(new THREE.SphereGeometry(0.034, 36, 24), heart)
  middle.scale.z = 0.5
  middle.position.z = 0.018
  g.add(drop, middle)
  return g
}

// The moon as a ball of clay with thumbprints in it, and a collar if the port's moon wears one.
export function moonOf(face: string, prints: string, collar?: string): THREE.Group {
  const g = new THREE.Group()
  const r = 0.05
  const dents: Lump[] = [[-0.019, 0.017, 0.044, 0.0125], [0.017, -0.017, 0.045, 0.0165], [0.022, 0.017, 0.043, 0.0085], [-0.017, -0.016, 0.0455, 0.008], [0.002, 0.034, 0.0385, 0.007]]
  const round: Field = heap([[0, 0, 0, r]], 0.001)
  const pressed: Field = (x, y, z) => {
    let d = round(x, y, z)
    for (const [a, b, c, s] of dents) d = 0.003 * Math.log(Math.exp(d / 0.003) + Math.exp((s - Math.hypot(x - a, y - b, z - c)) / 0.003))
    return d
  }
  const body = melt([[0, 0, 0, r]], pressed, 90)
  // The clay is a little darker where it was pressed.
  const [plain, deep, now] = [new THREE.Color(face), new THREE.Color(prints), new THREE.Color()]
  const at = body.attributes.position
  const colors = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) {
    const low = Math.min(1, Math.max(0, (r - Math.hypot(at.getX(i), at.getY(i), at.getZ(i))) / 0.0045))
    now.copy(plain).lerp(deep, low).toArray(colors, i * 3)
  }
  body.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.add(solid(body, face))
  if (collar) for (let k = 0; k < 14; k++) {
    const turn = (k / 14) * Math.PI * 2
    g.add(ball(0.0135, collar, Math.cos(turn) * 0.052, Math.sin(turn) * 0.052, -0.01))
  }
  return g
}

// A star with fat rounded points, for the few big ones among the specks.
export function starShape(): THREE.BufferGeometry {
  const lumps: Lump[] = [[0, 0, 0, 0.5]]
  for (let k = 0; k < 5; k++) for (const [far, r] of [[0.42, 0.3], [0.78, 0.17]]) {
    const turn = Math.PI / 2 + (k / 5) * Math.PI * 2
    lumps.push([Math.cos(turn) * far, Math.sin(turn) * far, 0, r])
  }
  return melt(lumps, heap(lumps, 0.07), 10)
}

// A firework as a dandelion head of sugar beads, one unit across to each side: big beads at the tips and small ones behind them.
export function burst(colors: [string, string]): THREE.Group {
  const g = new THREE.Group()
  const rays = 34
  for (let k = 0; k < rays; k++) {
    const up = 1 - ((k + 0.5) / rays) * 2
    const turn = k * 2.39996
    const flat = Math.sqrt(1 - up * up)
    const at = (far: number): [number, number, number] => [Math.cos(turn) * flat * far, up * far, Math.sin(turn) * flat * far]
    g.add(bar(at(0.4), at(0.86), 0.015, colors[k % 2], 4))
    const bead = solid(new THREE.SphereGeometry(0.07, 8, 6), k % 3 ? colors[k % 2] : C.lampWarm)
    bead.position.set(...at(1))
    g.add(bead)
  }
  return g
}
// The spark that climbs to where it goes off, with its tail below it.
export function rocket(color: string): THREE.Group {
  const g = new THREE.Group()
  g.add(solid(new THREE.SphereGeometry(0.0055, 10, 8), C.lampWarm))
  for (let k = 1; k < 6; k++) {
    const bead = solid(new THREE.SphereGeometry(0.0045 - k * 0.0006, 8, 6), color)
    bead.position.y = -k * 0.011
    g.add(bead)
  }
  return g
}
