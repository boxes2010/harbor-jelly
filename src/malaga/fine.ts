// Finer shapes than the kit's: turned, swept, pierced and curved pieces, for the designs that are meant to be grand.
import * as THREE from 'three/webgpu'
import { mat, pane, rand } from '../kit'
import { C } from '../style'
import { at, group, type Model } from './parts'

export type P3 = [number, number, number]
export type P2 = [number, number]
const TAU = Math.PI * 2
// From across the harbour most of this is smaller than a pixel. `light` makes the same shapes from far fewer triangles.
export const detail = { light: false }
const few = (n: number, least: number, share = 0.55): number => (detail.light ? Math.max(least, Math.round(n * share)) : n)
export const made = (geo: THREE.BufferGeometry, color: string): THREE.Mesh => {
  const mesh = new THREE.Mesh(geo, mat(color))
  geo.computeBoundingSphere()
  // What is a pixel or two across throws no shadow anyone could see.
  mesh.castShadow = geo.boundingSphere!.radius > 0.0032
  mesh.receiveShadow = true
  return mesh
}
// A detail a pixel or two across.
export const bit = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, turn = 0): THREE.Mesh => at(made(new THREE.BoxGeometry(w, h, d), color), x, y, z, turn)
export const bead = (r: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh => at(made(detail.light ? drop(r * 1.16) : new THREE.SphereGeometry(r, 7, 5), color), x, y, z)
// Eight faces shaded as if they were round, which is all that can be told of a ball two pixels across.
function drop(r: number): THREE.BufferGeometry {
  const geo = new THREE.OctahedronGeometry(r, 0)
  const normal = (geo.getAttribute('position').array as Float32Array).slice().map((v) => v / r)
  return geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
}
// Something laid flat on the ground: from afar only its top.
export const tile = (w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, turn = 0): THREE.Mesh =>
  detail.light ? at(made(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(0, h / 2, 0), color), x, y, z, turn) : bit(w, h, d, color, x, y, z, turn)
// Turned on a lathe from an outline of [radius, height].
export const lathe = (outline: P2[], color: string, x = 0, y = 0, z = 0, sides = 16): THREE.Mesh => at(made(new THREE.LatheGeometry(outline.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.00001), h)), sides < 9 ? few(sides, 4, 0.7) : few(sides, 7)), color), x, y, z)
export const tube = (points: P3[], r: number, color: string, steps = points.length * 4, sides = 6, closed = false): THREE.Mesh =>
  made(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed), steps < 4 ? steps : few(steps, 4, 0.5), r, few(sides, 3), closed), color)
// Any curved sheet, seen from both sides.
export function sheet(f: (u: number, v: number) => P3, nu: number, nv: number, color: string, both = true, flip = false): THREE.Mesh {
  if (nu * nv < 1500) [nu, nv] = [nu < 5 ? nu : few(nu, 4), nv < 3 ? nv : few(nv, 2)]
  const place: number[] = []
  const index: number[] = []
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) place.push(...f(i / nu, j / nv))
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * (nv + 1) + j
    const [b, c, d] = [a + 1, a + nv + 1, a + nv + 2]
    index.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  if (both) {
    const n = place.length / 3
    const normal = [...geo.getAttribute('normal').array]
    geo.setAttribute('position', new THREE.Float32BufferAttribute([...place, ...place], 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([...normal, ...normal.map((v) => -v)], 3))
    for (let k = 0, m = index.length; k < m; k += 3) index.push(index[k] + n, index[k + 2] + n, index[k + 1] + n)
    geo.setIndex(index)
  }
  return made(geo, color)
}
// The outline of an opening: round, horseshoe, scalloped, square or a circle. Its foot is at 0.
export type Hole = 'round' | 'moor' | 'lobed' | 'flat' | 'eye'
export function opening(w: number, h: number, kind: Hole = 'round'): P2[] {
  const r = w / 2
  if (kind === 'flat') return [[-r, 0], [r, 0], [r, h], [-r, h]]
  if (kind === 'eye') return [...Array(20)].map((_, k): P2 => [Math.cos((k / 20) * TAU) * r, r + Math.sin((k / 20) * TAU) * r])
  const moor = kind === 'moor'
  const [leg, from] = moor ? [r * 0.78, -0.55] : [r, 0]
  const out: P2[] = [[-leg, 0], [leg, 0]]
  const n = kind === 'lobed' ? 28 : 14
  for (let k = 0; k <= n; k++) {
    const a = from + ((Math.PI - from * 2) * k) / n
    const s = kind === 'lobed' ? r * (0.86 + 0.14 * Math.abs(Math.sin(a * 3.5))) : r
    out.push([Math.cos(a) * s, h - r + Math.sin(a) * s])
  }
  return out
}
export interface Gap { x: number; y?: number; w: number; h: number; kind?: Hole }
// A wall with real openings in it. It stands on y = 0, centred, with its face at z = depth / 2.
export function pierced(w: number, h: number, depth: number, color: string, gaps: Gap[], outline?: P2[]): THREE.Mesh {
  const shape = new THREE.Shape((outline ?? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]]).map(([x, y]) => new THREE.Vector2(x, y)))
  for (const { x, y = 0, w: gw, h: gh, kind } of gaps) shape.holes.push(new THREE.Path(opening(gw, gh, kind).map(([a, b]) => new THREE.Vector2(x + a, Math.max(0.0012, y) + b))))
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 })
  geo.translate(0, 0, -depth / 2)
  return made(geo, color)
}
// The moulding round an opening.
export const trimmed = (gap: Gap, thick: number, color: string, z: number, depth = 0.004): THREE.Mesh => {
  const big = opening(gap.w + thick * 2, gap.h + thick, gap.kind)
  const mesh = pierced(0, 0, depth, color, [{ ...gap, x: 0, y: 0 }], big)
  mesh.position.set(gap.x, gap.y ?? 0, z)
  return mesh
}
export const column = (h: number, r: number, color: string, x: number, y: number, z: number, sides = 10): Model => at(group(
  lathe([[0, 0], [r * 1.7, 0], [r * 1.7, r * 0.7], [r * 1.25, r * 1.2], [r, r * 1.6], [r * 0.86, h - r * 2.4], [r * 1.1, h - r * 2.2], [r * 0.95, h - r * 1.9], [r * 1.6, h - r * 0.6], [r * 1.6, h - r * 0.5]], color, 0, 0, 0, sides),
  bit(r * 3.5, r * 0.6, r * 3.5, color, 0, h - r * 0.3, 0),
), x, y, z)
export function arcade(n: number, pitch: number, h: number, color: string, o: { kind?: Hole; back?: string; columns?: string; trim?: string; depth?: number; open?: number; top?: number } = {}): Model {
  const { depth = 0.012, open = 0.72, top = 0.16 } = o
  const gaps: Gap[] = [...Array(n)].map((_, k) => ({ x: (k - (n - 1) / 2) * pitch, w: pitch * open, h: h * (1 - top), kind: o.kind ?? 'round' }))
  const g = group(pierced(n * pitch + pitch * 0.24, h, depth, color, gaps))
  if (o.back) g.add(bit(n * pitch, h * 0.97, 0.003, o.back, 0, h * 0.485, -depth / 2 - 0.003))
  for (const gap of gaps) if (o.trim) g.add(trimmed(gap, pitch * 0.055, o.trim, depth / 2 + 0.0008, 0.003))
  if (o.columns) for (let k = 0; k <= n; k++) g.add(column(h * (1 - top) - pitch * open * 0.42, pitch * 0.062, o.columns, (k - n / 2) * pitch, 0, depth / 2 + 0.003, 8))
  return g
}
export function balustrade(long: number, x: number, y: number, z: number, color: string, turn = 0, h = 0.018): Model {
  const g = group(bit(long, h * 0.14, 0.007, color, 0, h * 0.07, 0), bit(long, h * 0.16, 0.0075, color, 0, h * 0.94, 0))
  const n = Math.max(2, Math.round(long / 0.0085))
  for (let k = 1; k < n; k++) g.add(lathe([[0.0011, 0], [0.0024, h * 0.26], [0.0011, h * 0.52], [0.0019, h * 0.74]], color, (k / n - 0.5) * long, h * 0.14, 0, 6))
  for (const side of [-1, 1]) g.add(bit(0.0075, h * 1.1, 0.0085, color, (side * long) / 2, h * 0.55, 0), bead(0.0042, color, (side * long) / 2, h * 1.28, 0))
  return at(g, x, y, z, turn)
}
// Mouldings round the top of a block, with a row of teeth under them.
export function cornice(w: number, d: number, y: number, color: string, s = 1): Model {
  const g = group(bit(w + 0.006 * s, 0.003 * s, d + 0.006 * s, color, 0, y, 0), bit(w + 0.013 * s, 0.0035 * s, d + 0.013 * s, color, 0, y + 0.0066 * s, 0), bit(w + 0.018 * s, 0.0025 * s, d + 0.018 * s, color, 0, y + 0.0096 * s, 0))
  for (const [long, deep, turn] of [[w, d, 0], [d, w, Math.PI / 2]] as const) {
    const n = Math.round(long / (0.0085 * s))
    for (let k = 0; k <= n; k++) for (const side of [-1, 1]) {
      const [a, b] = [(k / n - 0.5) * long, side * (deep / 2 + 0.0035 * s)]
      g.add(bit(0.0036 * s, 0.0036 * s, 0.0036 * s, color, turn ? b : a, y + 0.0033 * s, turn ? a : b))
    }
  }
  return g
}
// A slab, a wall or a pool with a freely curved outline, given as points on the ground.
export const curve = (points: P2[], n = 48): P2[] => new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), true).getSpacedPoints(n).slice(0, n).map((v): P2 => [v.x, v.z])
export function plate(outline: P2[], h: number, color: string, y = 0, bevel = Math.min(0.002, h * 0.3)): THREE.Mesh {
  const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)))
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.0004, h - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 })
  geo.rotateX(-Math.PI / 2)
  return at(made(geo, color), 0, y + bevel, 0)
}
// The same, standing up and facing the viewer: a flat figure drawn in x and y.
export const figure = (outline: P2[], thick: number, color: string, z = 0, bevel = Math.min(0.002, thick * 0.3)): THREE.Mesh => {
  const mesh = plate(outline.map(([x, y]): P2 => [x, -y]), thick, color, 0, bevel)
  mesh.geometry.translate(0, bevel, 0).rotateX(Math.PI / 2)
  return at(mesh, 0, 0, z)
}
// A rail that follows such an outline: uprights close together under a handrail.
export function rail(line: P2[], y: number, h: number, color: string, closed = true, every = 1, thick = 0.0011, bars = 1): Model {
  const g = group()
  const points = line.map(([x, z]): P3 => [x, 0, z])
  for (let k = 1; k <= bars; k++) g.add(at(tube(points, thick * 1.25, color, line.length * 2, 5, closed), 0, y + (h * k) / bars, 0))
  for (let k = 0; k < line.length; k += every) g.add(bit(thick * 1.5, h, thick * 1.5, color, line[k][0], y + h / 2, line[k][1]))
  return g
}
export const inset = (line: P2[], by: number): P2[] => {
  const cx = line.reduce((s, [x]) => s + x, 0) / line.length
  const cz = line.reduce((s, [, z]) => s + z, 0) / line.length
  return line.map(([x, z]) => {
    const far = Math.hypot(x - cx, z - cz)
    return [cx + ((x - cx) * (far - by)) / far, cz + ((z - cz) * (far - by)) / far]
  })
}
export const oval = (rx: number, rz: number, x = 0, z = 0, n = 32): P2[] => [...Array(n)].map((_, k): P2 => [x + Math.cos((k / n) * TAU) * rx, z + Math.sin((k / n) * TAU) * rz])
export const glassy = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0, late = false): THREE.Mesh => at(pane(w, h, d, 0, 0, 0, late), x, y, z, turn)
// Iron curled into a spiral.
export function scroll(r: number, color: string, x: number, y: number, z: number, flip = 1, thick = 0.0011, turns = 1.6): THREE.Mesh {
  const points: P3[] = []
  for (let k = 0; k <= 16; k++) {
    const t = k / 16
    const a = t * turns * TAU
    points.push([flip * Math.cos(a) * r * (1 - t * 0.8), Math.sin(a) * r * (1 - t * 0.8), 0])
  }
  return at(tube(points, thick, color, 26, 5), x, y, z)
}
// ------------------------------------------------------------------ green things
// A crown of many small tufts, lighter at the top.
export function crown(r: number, x: number, y: number, z: number, colors: string[], seed = 5, n = 46, flat = 0.8, tuft = 0.26): Model {
  const random = rand(seed)
  // From afar fewer, fatter tufts fill the same crown.
  if (detail.light && n > 12) [n, tuft] = [Math.round(n * 0.55), tuft * 1.3]
  const g = group(at(made(detail.light ? new THREE.IcosahedronGeometry(r * 0.82, 1) : new THREE.SphereGeometry(r * 0.78, 10, 8), colors[0]), 0, 0, 0))
  g.children[0].scale.y = flat
  for (let k = 0; k < n; k++) {
    const up = 1 - ((k + 0.5) / n) * 1.75
    const a = k * 2.39996 + random() * 0.5
    const s = Math.sqrt(Math.max(0, 1 - up * up)) * r * (0.82 + random() * 0.24)
    const size = r * tuft * (0.7 + random() * 0.6)
    const part = bead(size, colors[up > 0.35 ? colors.length - 1 - (k % 2) : up > -0.2 ? (k % colors.length) : k % 2], Math.cos(a) * s, up * r * flat * (0.9 + random() * 0.15), Math.sin(a) * s)
    part.scale.set(1, 0.78, 1)
    g.add(part)
  }
  return at(g, x, y, z)
}
// A trunk that forks into boughs, each with its own crown. `fruit` hangs in the leaves.
export function tree(h: number, spread: number, x: number, z: number, y: number, leaves: string[], o: { bark?: string; seed?: number; boughs?: number; fruit?: string; lean?: number; size?: number; tufts?: number } = {}): Model {
  const { bark = C.timber, seed = 3, boughs = 5, lean = 0.1, size = 0.5, tufts = 34 } = o
  const random = rand(seed)
  const g = group()
  const fork: P3 = [h * lean, h * 0.42, 0]
  g.add(tube([[0, 0, 0], [h * lean * 0.2, h * 0.2, 0], fork], h * 0.042, bark, 8, 7), lathe([[h * 0.085, 0], [h * 0.052, h * 0.05], [h * 0.042, h * 0.12]], bark, 0, 0, 0, 8))
  for (let k = 0; k < boughs; k++) {
    const last = k === boughs - 1
    const a = (k / (boughs - 1)) * TAU + random() * 0.5
    const far = last ? 0.1 : 0.62 + random() * 0.28
    const end: P3 = [fork[0] + Math.cos(a) * spread * far, h * (last ? 0.9 : 0.68 + random() * 0.14), Math.sin(a) * spread * far * 0.85]
    g.add(tube([fork, [(fork[0] + end[0]) / 2 + (random() - 0.5) * h * 0.06, (fork[1] + end[1]) / 2 - h * 0.03, end[2] * 0.4], end], h * 0.021, bark, 8, 5))
    const r = spread * size * (0.85 + random() * 0.3)
    g.add(crown(r, end[0], end[1] + r * 0.2, end[2], leaves, seed * 7 + k, tufts, 0.74))
    if (o.fruit) for (let j = 0; j < 7; j++) {
      const b = random() * TAU
      const c = random() * 1.2 - 0.5
      g.add(bead(h * 0.024, o.fruit, end[0] + Math.cos(b) * Math.cos(c) * r * 1.02, end[1] + r * 0.2 + Math.sin(c) * r * 0.8, end[2] + Math.abs(Math.sin(b)) * Math.cos(c) * r * 1.02))
    }
  }
  return at(g, x, y, z)
}
export const cypress = (h: number, x: number, z: number, y = 0): Model => {
  const outline: P2[] = [[0, h * 0.06]]
  for (let k = 0; k <= 14; k++) {
    const t = k / 14
    outline.push([h * 0.115 * Math.sin(Math.PI * (0.12 + t * 0.88)) ** 0.7 * (1 - t * 0.35) * (k % 2 ? 1 : 0.82), h * (0.07 + t * 0.93)])
  }
  return at(group(lathe(outline, C.moss, 0, 0, 0, 9), bar3(0.004, h * 0.09, C.timber)), x, y, z)
}
const bar3 = (r: number, h: number, color: string): THREE.Mesh => lathe([[r, 0], [r * 0.8, h]], color, 0, 0, 0, 6)
// The umbrella pine of the Mediterranean.
export const pine = (h: number, x: number, z: number, y = 0, seed = 4): Model => at(group(tube([[0, 0, 0], [h * 0.05, h * 0.4, 0], [0, h * 0.78, 0]], h * 0.03, C.timber, 8, 6), crown(h * 0.36, 0, h * 0.84, 0, [C.moss, C.weed, C.leaf], seed, 30, 0.42, 0.3)), x, y, z)
// A palm with feathered leaves.
export function feather(h: number, x: number, z: number, y = 0, seed = 3, bark: string = C.timber): Model {
  const random = rand(seed)
  const g = group()
  const bend = (random() - 0.5) * h * 0.14
  const top: P3 = [bend, h, 0]
  g.add(tube([[0, 0, 0], [bend * 0.15, h * 0.4, 0], [bend * 0.6, h * 0.75, 0], top], h * 0.026, bark, 14, 7))
  for (let k = 1; k < 13; k++) {
    const t = k / 13
    g.add(at(made(new THREE.TorusGeometry(h * 0.027, h * 0.0045, 4, 9).rotateX(Math.PI / 2), C.timberDark), bend * t * t, h * t, 0))
  }
  g.add(crown(h * 0.045, bend, h * 0.985, 0, [C.ochre, C.brick], seed, 10, 1, 0.4))
  for (let k = 0; k < 15; k++) {
    const a = (k / 15) * TAU * 2 + random() * 0.25
    const high = k < 8
    const long = h * (high ? 0.46 : 0.42)
    const drop = high ? 0.16 : 0.62
    const rib = (t: number): P3 => [bend + Math.cos(a) * long * t, h + long * ((high ? 0.75 : 0.32) * t - (drop + (high ? 0.6 : 0.1)) * t * t), Math.sin(a) * long * t]
    g.add(sheet((u, v) => {
      const [px, py, pz] = rib(u)
      const wide = long * 0.17 * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.08)) * (0.72 + 0.28 * Math.abs(Math.sin(u * 28)))
      const s = (v - 0.5) * 2
      return [px - Math.sin(a) * wide * s, py - Math.abs(s) * wide * 0.55, pz + Math.cos(a) * wide * s]
    }, 16, 2, k % 3 ? C.leaf : k % 2 ? C.weed : C.leafLight))
  }
  return at(g, x, y, z)
}
// Hanging blossom, thick at the top and one bead at the tip.
export function raceme(x: number, y: number, z: number, long: number, color: string, light: string, r = 0.004): Model {
  const g = group()
  if (detail.light) {
    // From afar it is one drop, with its pale top.
    const drop = bead(r * 0.95, color, 0, -long * 0.45, 0)
    drop.scale.set(1, (long * 0.62) / r, 1)
    return at(g.add(drop, bead(r * 0.95, light, 0, 0, 0)), x, y, z)
  }
  const rows = Math.max(3, Math.round(long / (r * 1.1)))
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1)
    const n = t > 0.75 ? 1 : t > 0.4 ? 3 : 4
    for (let k = 0; k < n; k++) g.add(bead(r * (0.62 - t * 0.2), j < 2 ? light : color, Math.cos(k * (TAU / n) + j) * r * (n > 1 ? 0.75 - t * 0.35 : 0), -j * (long / rows), Math.sin(k * (TAU / n) + j) * r * (n > 1 ? 0.75 - t * 0.35 : 0)))
  }
  return at(g, x, y, z)
}
export const hedge = (long: number, h: number, d: number, x: number, y: number, z: number, turn = 0, seed = 2): Model => {
  const random = rand(seed)
  const g = group(bit(long, h * 0.86, d * 0.86, C.moss, 0, h * 0.43, 0))
  const n = Math.round(long / 0.006)
  for (let k = 0; k < n; k++) for (let j = 0; j < 3; j++) g.add(bead(d * 0.3 + random() * d * 0.08, [C.leaf, C.weed, C.moss][Math.floor(random() * 3)], ((k + 0.5) / n - 0.5) * long, h * (0.35 + random() * 0.6), (j - 1) * d * 0.34))
  return at(g, x, y, z, turn)
}
export function blooms(points: P2[], y: number, colors: string[], r = 0.0034): Model {
  const g = group()
  points.forEach(([x, z], k) => g.add(bead(r * 1.3, C.leaf, x, y, z), bead(r * 0.8, colors[k % colors.length], x + r * 0.2, y + r * 1.25, z + r * 0.4)))
  return g
}
// ------------------------------------------------------------------ people's things
export function flag(x: number, y: number, z: number, h: number, w: number, color: string, stripe?: string, pole: string = C.white): Model {
  const cloth = (from: number, to: number, c: string) => sheet((u, v) => [u * w, h - 0.002 - (from + (to - from) * v) * w * 0.62, Math.sin(u * 6) * w * 0.09 * u], 8, 1, c)
  const g = group(lathe([[0.0013, 0], [0.0009, h]], pole, 0, 0, 0, 5), bead(0.0021, C.ochre, 0, h + 0.001, 0))
  if (stripe) g.add(cloth(0, 0.28, color), cloth(0.28, 0.72, stripe), cloth(0.72, 1, color))
  else g.add(cloth(0, 1, color))
  return at(g, x, y, z)
}
export const urn = (h: number, color: string, x: number, y: number, z: number, bloom?: string): Model => {
  const g = group(lathe([[0, 0], [h * 0.26, 0], [h * 0.26, h * 0.1], [h * 0.1, h * 0.2], [h * 0.12, h * 0.28], [h * 0.34, h * 0.55], [h * 0.36, h * 0.72], [h * 0.26, h * 0.84], [h * 0.36, h * 0.94], [h * 0.3, h], [0, h]], color, 0, 0, 0, 10))
  if (bloom) g.add(crown(h * 0.42, 0, h * 1.2, 0, [C.weed, C.leaf, bloom], 3, 16, 0.8, 0.34))
  return at(g, x, y, z)
}
export const statue = (h: number, color: string, x: number, y: number, z: number): Model => at(group(
  lathe([[0, 0], [h * 0.2, 0], [h * 0.17, h * 0.3], [h * 0.11, h * 0.5], [h * 0.17, h * 0.72], [h * 0.06, h * 0.82], [0, h * 0.82]], color, 0, 0, 0, 8), bead(h * 0.09, color, 0, h * 0.9, 0),
  tube([[h * 0.13, h * 0.7, 0], [h * 0.24, h * 0.62, h * 0.06], [h * 0.18, h * 0.82, h * 0.12]], h * 0.035, color, 6, 5), tube([[-h * 0.13, h * 0.7, 0], [-h * 0.2, h * 0.5, h * 0.06], [-h * 0.1, h * 0.44, h * 0.12]], h * 0.035, color, 6, 5),
), x, y, z)
export function steps(w: number, n: number, rise: number, deep: number, color: string, x: number, y: number, z: number, turn = 0): Model {
  const g = group()
  for (let k = 0; k < n; k++) g.add(bit(w, rise * (n - k), deep, color, 0, (rise * (n - k)) / 2, k * deep))
  return at(g, x, y, z, turn)
}
// A dome with ribs, on a drum with windows, under a little lantern.
export function cupola(r: number, color: string, rib: string, x: number, y: number, z: number, o: { tall?: number; drum?: number; wall?: string; ribs?: number } = {}): Model {
  const { tall = 1, drum = 0, wall = C.white, ribs = 10 } = o
  const g = group()
  if (drum) {
    g.add(lathe([[r * 1.02, 0], [r * 1.02, drum]], wall, 0, 0, 0, 24), lathe([[r * 1.02, drum - 0.002], [r * 1.14, drum], [r * 1.14, drum + 0.003], [r, drum + 0.004]], rib, 0, 0, 0, 24))
    for (let k = 0; k < ribs; k++) {
      const a = ((k + 0.5) / ribs) * TAU
      g.add(glassy(r * 0.26, drum * 0.55, 0.003, Math.sin(a) * r * 1.02, drum * 0.48, Math.cos(a) * r * 1.02, a), bit(r * 0.09, drum, 0.004, rib, Math.sin(a + Math.PI / ribs) * r * 1.03, drum / 2, Math.cos(a + Math.PI / ribs) * r * 1.03, a + Math.PI / ribs))
    }
  }
  const arc = [...Array(9)].map((_, k): P2 => [r * Math.cos((k / 8) * 1.45), drum + r * tall * Math.sin((k / 8) * 1.45)])
  g.add(lathe(arc, color, 0, 0, 0, 28))
  for (let k = 0; k < ribs; k++) {
    const a = (k / ribs) * TAU
    g.add(tube(arc.map(([s, h]): P3 => [Math.sin(a) * s * 1.01, h, Math.cos(a) * s * 1.01]), r * 0.028, rib, 10, 5))
  }
  const top = drum + r * tall
  return at(g.add(lathe([[r * 0.17, 0], [r * 0.17, r * 0.05], [r * 0.12, r * 0.07], [r * 0.12, r * 0.26], [r * 0.18, r * 0.28], [r * 0.12, r * 0.4], [r * 0.02, r * 0.5], [r * 0.015, r * 0.74], [0, r * 0.76]], rib, 0, top - r * 0.02, 0, 10), bead(r * 0.06, C.ochre, 0, top + r * 0.66, 0)) as Model, x, y, z)
}
// Barrel tiles laid row by row on a slope from (x0, y0, z) down to z1: the finest Spanish roof.
export function slope(w: number, y0: number, z0: number, y1: number, z1: number, color: string, dark: string, gap = 0.0095): Model {
  const g = group(sheet((u, v) => [(u - 0.5) * w, y0 + (y1 - y0) * v - 0.0012, z0 + (z1 - z0) * v], 1, 1, dark, true))
  const n = Math.round(w / gap)
  for (let k = 0; k <= n; k++) g.add(tube([[(k / n - 0.5) * w, y0, z0], [(k / n - 0.5) * w, y1, z1]], gap * 0.3, k % 5 === 2 ? dark : color, 1, 6))
  return g
}
export function gable(w: number, d: number, rise: number, y: number, color: string, dark: string, over = 0.01): Model {
  return at(group(slope(w + over, rise, 0, -0.002, d / 2 + over, color, dark), slope(w + over, rise, 0, -0.002, -d / 2 - over, color, dark), tube([[-w / 2 - over / 2, rise + 0.001, 0], [w / 2 + over / 2, rise + 0.001, 0]], 0.0042, color, 2, 7),
    ...[-1, 1].map((side) => sheet((u, v) => [(side * w) / 2, rise * (1 - Math.abs(u * 2 - 1)) * v, (u - 0.5) * d], 2, 1, C.white))), 0, y, 0)
}
// Ground that rises and falls, cut into facets.
export const land = (w: number, d: number, high: (x: number, z: number) => number, color: string, nx = 40, nz = 24): THREE.Mesh => {
  const mesh = sheet((u, v) => [(u - 0.5) * w, high((u - 0.5) * w, (v - 0.5) * d), (v - 0.5) * d], nx, nz, color, false)
  const loose = mesh.geometry.toNonIndexed()
  // Whatever lies flat at the foot is left off, so the hill keeps its own outline.
  const all = loose.getAttribute('position')
  const kept: number[] = []
  for (let k = 0; k < all.count; k += 3) if (Math.max(all.getY(k), all.getY(k + 1), all.getY(k + 2)) > 0.0006) for (let j = k; j < k + 3; j++) kept.push(all.getX(j), all.getY(j), all.getZ(j))
  loose.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3))
  loose.deleteAttribute('normal')
  loose.computeVertexNormals()
  mesh.geometry = loose
  return mesh
}
// A tall lantern with glazed sides, for the grandest lamps. `glow` is what it burns with.
export function lanternOf(h: number, metal: string, gold: string, light: (x: number, y: number, z: number) => THREE.Mesh, sides = 6): Model {
  const r = h * 0.3
  const g = group(lathe([[0, 0], [r * 0.35, 0], [r * 0.75, h * 0.1], [r * 0.7, h * 0.13]], metal, 0, 0, 0, sides), lathe([[r * 1.25, h * 0.66], [r * 1.05, h * 0.72], [r * 0.45, h * 0.86], [r * 0.5, h * 0.9], [r * 0.12, h * 0.97], [0, h]], metal, 0, 0, 0, sides), bead(h * 0.045, gold, 0, h * 1.02, 0), light(0, h * 0.4, 0))
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * TAU
    g.add(tube([[Math.sin(a) * r * 0.72, h * 0.12, Math.cos(a) * r * 0.72], [Math.sin(a) * r * 1.08, h * 0.67, Math.cos(a) * r * 1.08]], h * 0.018, metal, 1, 4), bead(h * 0.03, gold, Math.sin(a) * r * 1.2, h * 0.7, Math.cos(a) * r * 1.2))
  }
  return g
}
