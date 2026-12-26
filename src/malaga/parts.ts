// The pieces that the Málaga designs are put together from. Everything stands on y = 0 and faces +z.
import * as THREE from 'three/webgpu'
import { ball, bar, bulb, chip, cone, cyl, glow, mat, pane, prism, rand, rbox, torus } from '../kit'
import { figure, outfit } from '../models/people'
import { C } from '../style'

export interface Paint { wall: string; trim: string; roof: string }
export interface Size { w: number; h: number; d: number; flat: boolean }
export type Model = THREE.Group
type Part = THREE.Object3D

export function body(size: Size, ...parts: Part[]): Model {
  const g = new THREE.Group()
  g.userData.size = size
  if (parts.length) g.add(...parts)
  return g
}
export function group(...parts: Part[]): Model {
  const g = new THREE.Group()
  if (parts.length) g.add(...parts)
  return g
}
export function at<T extends Part>(part: T, x: number, y: number, z: number, turn = 0, s = 1): T {
  part.position.set(x, y, z)
  part.rotation.y = turn
  part.scale.multiplyScalar(s)
  return part
}
let lights = 0
const glass = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh =>
  lights++ % 4 === 3 ? chip(w, h, d, C.glass, x, y, z) : pane(w, h, d, x, y, z, lights % 3 === 0)

// An outline with a round head, or a horseshoe one.
export function arch(w: number, h: number, color: string, x: number, y: number, z: number, depth = 0.008, moor = false): THREE.Mesh {
  const r = w / 2
  const points: [number, number][] = []
  const [leg, from] = moor ? [r * 0.8, -0.5] : [r, 0]
  const middle = h - r
  points.push([leg, 0])
  for (let k = 0; k <= 12; k++) {
    const turn = from + ((Math.PI - from * 2) * k) / 12
    points.push([Math.cos(turn) * r, middle + Math.sin(turn) * r])
  }
  points.push([-leg, 0])
  const mesh = prism(points, depth, color, 0.0012)
  mesh.position.set(x, y, z)
  return mesh
}
interface Win { frame?: string; shut?: string; grille?: string; box?: boolean; round?: boolean; moor?: boolean }
export function win(w: number, h: number, x: number, y: number, z: number, o: Win = {}): Model {
  const g = group()
  if (o.round || o.moor) g.add(arch(w + 0.01, h + 0.008, o.frame ?? C.white, x, y - h / 2 - 0.004, z, 0.006, o.moor), arch(w, h, C.glass, x, y - h / 2, z + 0.002, 0.007, o.moor), glass(w * 0.62, h * 0.55, 0.006, x, y - h * 0.12, z + 0.004))
  else g.add(chip(w + 0.01, h + 0.01, 0.006, o.frame ?? C.white, x, y, z), glass(w, h, 0.009, x, y, z), chip(0.0025, h, 0.011, o.frame ?? C.white, x, y, z))
  if (o.shut) for (const side of [-1, 1]) g.add(chip(w * 0.5, h + 0.004, 0.006, o.shut, x + side * (w * 0.78 + 0.004), y, z + 0.002))
  if (o.grille) {
    for (let k = 0; k < 4; k++) g.add(chip(0.002, h + 0.014, 0.002, o.grille, x + (k / 3 - 0.5) * (w + 0.006), y, z + 0.013))
    for (const dy of [-h / 2, h / 2]) g.add(chip(w + 0.012, 0.003, 0.012, o.grille, x, y + dy, z + 0.008))
  }
  if (o.box) {
    g.add(chip(w + 0.012, 0.009, 0.014, C.roofTerracotta, x, y - h / 2 - 0.008, z + 0.01))
    for (let k = 0; k < 4; k++) g.add(ball(0.0055, [C.signalRed, C.leaf, C.coral, C.leafLight][k], x + (k / 3 - 0.5) * w, y - h / 2 + 0.001, z + 0.012))
  }
  return g
}
// Rows of the same window.
export function windows(cols: number, floors: number, width: number, y0: number, rise: number, z: number, w: number, h: number, o: Win = {}, skip: (c: number, f: number) => boolean = () => false): Model {
  const g = group()
  for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) if (!skip(c, f)) g.add(win(w, h, cols < 2 ? 0 : (c / (cols - 1) - 0.5) * width, y0 + f * rise, z, o))
  return g
}
export function door(w: number, h: number, x: number, z: number, color: string, frame: string = C.cream, kind: 'plain' | 'round' | 'moor' = 'plain'): Model {
  if (kind === 'plain') return group(chip(w + 0.014, h + 0.008, 0.006, frame, x, h / 2 + 0.004, z), chip(w, h, 0.01, color, x, h / 2, z + 0.001), ball(0.0025, C.ochre, x + w * 0.3, h * 0.45, z + 0.007))
  return group(arch(w + 0.016, h + 0.01, frame, x, 0, z, 0.006, kind === 'moor'), arch(w, h, color, x, 0, z + 0.003, 0.008, kind === 'moor'), chip(0.002, h * 0.8, 0.01, frame, x, h * 0.42, z + 0.004))
}
export function balcony(w: number, x: number, y: number, z: number, color: string = C.iron, deep = 0.03): Model {
  const g = group(chip(w, 0.007, deep, C.cream, x, y, z + deep / 2), chip(w, 0.004, 0.004, color, x, y + 0.032, z + deep - 0.003))
  const n = Math.max(3, Math.round(w / 0.011))
  for (let k = 0; k <= n; k++) g.add(chip(0.002, 0.03, 0.002, color, x + (k / n - 0.5) * (w - 0.004), y + 0.018, z + deep - 0.003))
  for (const side of [-1, 1]) g.add(chip(0.003, 0.004, deep, color, x + side * (w / 2 - 0.002), y + 0.032, z + deep / 2))
  return g
}
// The glazed box balcony of Andalusia.
export function cierro(w: number, h: number, x: number, y: number, z: number, color: string, deep = 0.028): Model {
  const g = group(
    rbox(w, h, deep, color, x, y + h / 2, z + deep / 2, 0.004), chip(w + 0.01, 0.006, deep + 0.008, color, x, y + h, z + deep / 2),
    chip(w + 0.008, 0.007, deep + 0.006, C.cream, x, y, z + deep / 2),
  )
  const n = Math.max(2, Math.round(w / 0.02))
  for (let k = 0; k < n; k++) g.add(glass(w / n - 0.005, h * 0.52, 0.004, x + ((k + 0.5) / n - 0.5) * (w - 0.004), y + h * 0.6, z + deep + 0.001))
  return g
}
// Barrel tiles: a ridge along the street, or a hipped roof. The ribs are what makes them read as Spanish.
export function tiles(w: number, d: number, rise: number, color: string, y: number, over = 0.014): Model {
  const roof = prism([[-d / 2 - over, 0], [0, rise], [d / 2 + over, 0]], w + over * 1.4, color, 0.005)
  roof.rotation.y = Math.PI / 2
  const g = group(roof)
  const n = Math.round((w + over) / 0.019)
  for (let k = 0; k <= n; k++) {
    const x = (k / n - 0.5) * (w + over * 0.8)
    g.add(bar([x, rise + 0.004, 0], [x, 0.004, d / 2 + over], 0.0042, color, 5))
  }
  g.add(bar([-w / 2 - over * 0.6, rise + 0.006, 0], [w / 2 + over * 0.6, rise + 0.006, 0], 0.006, color, 6))
  g.position.y = y
  return g
}
export function hip(w: number, d: number, rise: number, color: string, y: number, top = 0.2, x = 0, z = 0): THREE.Mesh {
  const mesh = cyl(0.7071 * top, 0.7071, rise, color, 0, 0, 0, 4)
  mesh.geometry.rotateY(Math.PI / 4)
  mesh.scale.set(w, 1, d)
  mesh.position.set(x, y + rise / 2, z)
  return mesh
}
export const pyramid = (side: number, rise: number, color: string, x: number, y: number, z: number): THREE.Mesh => hip(side, side, rise, color, y, 0.02, x, z)
export function dome(r: number, color: string, x: number, y: number, z: number, tall = 0.85): Model {
  const g = group(ball(r, color, 0, 0, 0), cyl(0.002, 0.003, r * 0.5, C.ochre, 0, r * tall + r * 0.2, 0, 6), ball(r * 0.12, C.ochre, 0, r * tall + r * 0.45, 0))
  g.children[0].scale.y = tall
  return at(g, x, y, z)
}
export const band = (w: number, d: number, y: number, color: string, h = 0.01, over = 0.008): THREE.Mesh => rbox(w + over * 2, h, d + over * 2, color, 0, y, 0, 0.003)
export function merlons(w: number, x: number, y: number, z: number, color: string, turn = 0): Model {
  const g = group()
  const n = Math.max(2, Math.round(w / 0.024))
  for (let k = 0; k < n; k++) g.add(chip(0.012, 0.014, 0.012, color, ((k + 0.5) / n - 0.5) * w, 0.006, 0), hip(0.012, 0.012, 0.006, color, 0.013, 0.02, ((k + 0.5) / n - 0.5) * w, 0))
  return at(g, x, y, z, turn)
}
export function awning(w: number, x: number, y: number, z: number, a: string, b: string = C.white, deep = 0.045): Model {
  const g = group()
  const n = Math.max(3, Math.round(w / 0.018)) | 1
  for (let k = 0; k < n; k++) {
    const dx = ((k + 0.5) / n - 0.5) * w
    const strip = chip(w / n, 0.004, deep, k % 2 ? b : a, dx, -deep * 0.2, deep / 2 - 0.003)
    strip.rotation.x = 0.42
    g.add(strip, chip(w / n, 0.01, 0.003, k % 2 ? b : a, dx, -deep * 0.42 - 0.004, deep * 0.94))
  }
  return at(g, x, y, z)
}
export function pot(x: number, z: number, bloom: string = C.signalRed, s = 1, y = 0): Model {
  const g = group(cyl(0.011, 0.008, 0.016, C.roofTerracotta, 0, 0.008, 0, 10), ball(0.013, C.leaf, 0, 0.024, 0))
  for (const [a, b, c] of [[0.008, 0.031, 0.006], [-0.008, 0.028, 0.008], [0.001, 0.036, 0.002], [0.003, 0.024, 0.012]]) g.add(ball(0.0045, bloom, a, b, c))
  return at(g, x, y, z, 0, s)
}
export function palm(h: number, x = 0, z = 0, y = 0, seed = 3): Model {
  const random = rand(seed)
  const g = group()
  let px = 0
  for (let k = 0; k < 5; k++) {
    const nx = px + (random() - 0.35) * 0.007
    g.add(bar([px, (h * k) / 5, 0], [nx, (h * (k + 1)) / 5, 0], 0.0065 - k * 0.0006, k % 2 ? C.timber : C.brick, 7))
    px = nx
  }
  for (let k = 0; k < 11; k++) {
    const turn = (k / 11) * Math.PI * 2 + random() * 0.3
    const long = h * (0.3 + random() * 0.07)
    const up = k % 2 ? 0.1 : 0.32
    const mid: [number, number, number] = [px + Math.cos(turn) * long * 0.55, h + long * up, Math.sin(turn) * long * 0.55]
    const end: [number, number, number] = [px + Math.cos(turn) * long, h - long * (0.35 - up), Math.sin(turn) * long]
    for (const [a, b, r] of [[[px, h, 0], mid, 0.006], [mid, end, 0.0045]] as const) {
      const leaf = bar(a as [number, number, number], b as [number, number, number], r, k % 3 ? C.leaf : C.weed, 5)
      g.add(leaf)
    }
  }
  g.add(ball(0.009, C.ochre, px + 0.008, h - 0.006, 0.006), ball(0.008, C.ochre, px - 0.007, h - 0.008, 0.007))
  return at(g, x, y, z)
}
export function fruitTree(r: number, fruit: string, x = 0, z = 0, y = 0): Model {
  const g = group(cyl(0.005, 0.007, r * 1.3, C.timber, 0, r * 0.65, 0, 7), ball(r, C.leaf, 0, r * 1.9, 0), ball(r * 0.65, C.leafLight, r * 0.45, r * 1.6, r * 0.3), ball(r * 0.6, C.weed, -r * 0.5, r * 2.1, r * 0.1))
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4
    const b = Math.sin(k * 1.7) * 0.7
    g.add(ball(r * 0.17, fruit, Math.cos(a) * Math.cos(b) * r, r * 1.9 + Math.sin(b) * r, Math.abs(Math.sin(a)) * Math.cos(b) * r))
  }
  return at(g, x, y, z)
}
export const cypress = (h: number, x = 0, z = 0, y = 0): Model => at(group(cyl(0.004, 0.005, h * 0.14, C.timber, 0, h * 0.07, 0, 6), at(ball(1, C.moss), 0, h * 0.56, 0).translateY(0)), x, y, z)
export function fixCypress(g: Model, h: number): Model {
  g.children[1].scale.set(h * 0.13, h * 0.46, h * 0.13)
  return g
}
export const spire = (h: number, x = 0, z = 0, y = 0): Model => fixCypress(cypress(h, x, z, y), h)
export function climber(w: number, h: number, x: number, z: number, bloom: string = C.berry, seed = 5, y = 0): Model {
  const random = rand(seed)
  const g = group()
  for (let k = 0; k < 26; k++) {
    const t = random()
    const spread = w * (0.25 + t * 0.75)
    g.add(ball(0.006 + random() * 0.005, k % 4 ? bloom : C.leaf, (random() - 0.5) * spread, h * (0.12 + t * 0.88), random() * 0.012))
  }
  g.add(bar([0, 0, 0], [0.004, h * 0.6, 0], 0.003, C.timber, 5))
  return at(g, x, y, z)
}
// How big people are drawn in the design being made: smaller in one that will be enlarged more than the rest.
export const folk = { size: 1, plain: false }
export function person(x: number, z: number, color: string, y = 0): Model {
  // Who it is follows from where they stand, so that the same corner always has the same people.
  const chance = rand(1 + (Math.abs(Math.round(x * 7919 + z * 104729)) % 9973))
  const one = group(figure({ ...outfit(chance), top: color }, 0.046, (chance() - 0.5) * 0.9, folk.plain))
  one.rotation.y = (chance() - 0.5) * 2.8
  one.scale.setScalar(folk.size)
  return at(group(one), x, y, z)
}
export function table(x: number, z: number, cloth: string = C.white, seats: string = C.signalBlue, y = 0): Model {
  const g = group(cyl(0.013, 0.013, 0.003, cloth, 0, 0.022, 0, 12), cyl(0.002, 0.004, 0.022, C.iron, 0, 0.011, 0, 6), ball(0.003, C.orange, 0.004, 0.026, 0))
  for (const side of [-1, 1]) g.add(chip(0.011, 0.003, 0.011, seats, side * 0.022, 0.013, 0), chip(0.002, 0.018, 0.011, seats, side * 0.028, 0.022, 0), chip(0.009, 0.012, 0.009, C.timber, side * 0.022, 0.006, 0))
  return at(g, x, y, z)
}
export function parasol(x: number, z: number, a: string, b: string = C.white, y = 0, s = 1): Model {
  const g = group(cyl(0.002, 0.002, 0.066, C.white, 0, 0.033, 0, 6), cone(0.036, 0.019, a, 0, 0.069, 0, 10), cone(0.021, 0.012, b, 0, 0.0745, 0, 10), ball(0.003, a, 0, 0.082, 0))
  return at(g, x, y, z, 0, s)
}
export function barrel(x: number, z: number, y = 0, lying = false): Model {
  const g = group(cyl(0.0105, 0.0105, 0.026, C.timber, 0, 0, 0, 12), cyl(0.0125, 0.0125, 0.012, C.timber, 0, 0, 0, 12), cyl(0.0118, 0.0118, 0.003, C.iron, 0, 0.009, 0, 12), cyl(0.0118, 0.0118, 0.003, C.iron, 0, -0.009, 0, 12))
  if (lying) g.rotation.x = Math.PI / 2
  const holder = group(g)
  return at(holder, x, y + (lying ? 0.0125 : 0.013), z)
}
// Painted tiles in blue, white and yellow.
export function azulejos(w: number, h: number, x: number, y: number, z: number, a: string = C.signalBlue, b: string = C.white, c: string = C.ochre): Model {
  const g = group(chip(w, h, 0.004, b, x, y, z))
  const s = 0.0105
  const cols = Math.max(1, Math.round(w / s))
  const rows = Math.max(1, Math.round(h / s))
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const tile = chip(s * 0.62, s * 0.62, 0.003, (i + j) % 2 ? a : c, x + ((i + 0.5) / cols - 0.5) * w, y + ((j + 0.5) / rows - 0.5) * h, z + 0.002)
    tile.rotation.z = Math.PI / 4
    g.add(tile)
  }
  return g
}
export function string(from: [number, number, number], to: [number, number, number], n: number, colors: string[], r = 0.0045, sag = 0.02, bright = 1.3): Model {
  const g = group()
  const point = (t: number): [number, number, number] => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag, from[2] + (to[2] - from[2]) * t]
  for (let k = 0; k < n; k++) {
    const p = point((k + 0.5) / n)
    g.add(bulb(r, colors[k % colors.length], p[0], p[1] - r, p[2], bright))
    g.add(bar(point(k / n), point((k + 1) / n), 0.001, C.iron, 4))
  }
  return g
}
// Paper lanterns of the August fair.
export function farolillo(x: number, y: number, z: number, color: string, r = 0.013): Model {
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), glow(color, 0.55))
  const g = group(lamp, cyl(r * 0.45, r * 0.45, r * 0.3, C.white, 0, r * 0.95, 0, 10), cyl(r * 0.45, r * 0.45, r * 0.3, C.white, 0, -r * 0.95, 0, 10))
  return at(g, x, y, z)
}
export const disc = (r: number, thick: number, color: string, x: number, y: number, z: number, n = 20): THREE.Mesh => {
  const mesh = cyl(r, r, thick, color, 0, 0, 0, n)
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(x, y, z)
  return mesh
}
export const ring = (r: number, thick: number, color: string, x: number, y: number, z: number, flat = false): THREE.Mesh => {
  const mesh = torus(r, thick, color, x, y, z)
  if (flat) mesh.rotation.x = Math.PI / 2
  return mesh
}
export function lamplight(w: number, h: number, d: number, color: string, x: number, y: number, z: number, bright = 1.2): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow(color, bright))
  mesh.position.set(x, y, z)
  return mesh
}
// A hill that ends at the ground.
export function mound(color: string, x: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(color))
  mesh.position.set(x, 0, z)
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}
