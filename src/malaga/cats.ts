// The cats. One soft body, sculpted once, in a coat of its own.
import * as THREE from 'three/webgpu'
import { attribute, transformNormalToView, uniform } from 'three/tsl'
import { PAINT, fuse, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import { bead, bit, column, curve, detail, figure, lathe, made, pierced, sheet, tube, type P2, type P3 } from './fine'
import { bent } from '../models/people'
import { at, body, group, type Model, type Paint } from './parts'
import { Soft, type Lump } from './soft'

const pair = (make: (side: number) => Lump): Lump[] => [make(-1), make(1)]
const TAIL: P3[] = [[5, 6, -12], [14, 4.6, -13], [22.5, 7, -9], [26.5, 14.5, -6], [26, 23.5, -5], [22, 31, -5], [22.6, 38, -4.4], [27, 42.5, -3.6]]
// Once finely, for the page of its own, and once in a quarter of the faces for the street.
const sculpted: Record<'fine' | 'light', Soft | null> = { fine: null, light: null }
// In thousandths, sitting on y = 0 and looking along z.
const cat = (): Soft => (sculpted[detail.light ? 'light' : 'fine'] ??= new Soft([
  { a: [0, 14, -4.5], s: [14.6, 13.4, 14] },
  { a: [0, 25, -0.5], s: [11, 15, 10.2], k: 8 },
  { a: [0, 28.5, 4.6], s: [8.6, 9, 6.6], k: 6 },
  ...pair((s) => ({ a: [s * 10.6, 10.4, 1], s: [6.4, 9.4, 10.4], k: 3 })),
  ...pair((s) => ({ a: [s * 11.6, 3.1, 11], s: [4.5, 3.2, 6.2], k: 2.4 })),
  ...pair((s) => ({ a: [s * 5, 25, 5.6], b: [s * 4.7, 5, 10.6], r: 4.5, r2: 3.5, k: 3.4 })),
  ...pair((s) => ({ a: [s * 4.8, 3.2, 13], s: [4.2, 3.3, 5.2], k: 2 })),
  { a: [0, 33, 1], b: [0, 42, 3], r: 8, k: 5 },
  { a: [0, 51, 3.2], s: [17.4, 14.2, 13.4], k: 4 },
  ...pair((s) => ({ a: [s * 8.4, 46.4, 7], s: [8.8, 6.8, 7.4], k: 4 })),
  ...pair((s) => ({ a: [s * 14, 47, 4.6], b: [s * 22.4, 43.6, 2.6], r: 3.8, r2: 0.5, k: 3 })),
  ...pair((s) => ({ a: [s * 2.7, 45.4, 15.2], s: [3.9, 3, 3.5], k: 1.8 })),
  { a: [0, 42.9, 13.2], s: [3.2, 2.3, 2.8], k: 1.6 },
  { a: [0, 50, 14.2], s: [2.8, 4.4, 2.6], k: 4 },
  ...pair((s) => ({ a: [s * 9, 58, 2], b: [s * 12.6, 74, 0.8], r: 7, r2: 0.35, s: [1, 1, 0.52], k: 2.4 })),
  ...TAIL.slice(1).map((b, k): Lump => ({ a: TAIL[k], b, r: 3.7 - k * 0.08, r2: 3.62 - k * 0.08, k: k ? 1.4 : 5 })),
], [-25, -2, -21], [33, 76, 22], detail.light ? 2.9 : 1.25))

// On its feet: the same head on a long low body. The head is moved as a whole by `HEAD`, so that whatever a cat wears about its
// head and neck goes with it.
const HEAD: P3 = [0, -8, 17]
const UPRIGHT: P3[] = [[0, 27, -24], [1, 36, -30], [2, 46, -31.5], [2.4, 55, -29], [1.6, 62, -31], [-1, 66, -34.5]]
const LEGS: P2[] = [[-6.8, 11], [6.8, 11], [-7, -17], [7, -17]]
let onFoot: Soft | null = null
const walker = (): Soft => (onFoot ??= new Soft([
  { a: [0, 22, 9], s: [11, 10.6, 11.5] },
  { a: [0, 22.4, -4], s: [10.6, 9.8, 15], k: 6 },
  { a: [0, 23, -16], s: [11.4, 11.2, 11.5], k: 6 },
  ...LEGS.flatMap(([x, z], k): Lump[] => [{ a: [x, 19, z], b: [x, 4.5, z + (k < 2 ? 0.5 : -1)], r: k < 2 ? 5 : 5.6, r2: 3.9, k: 3 }, { a: [x, 3.2, z + 2.4], s: [4.4, 3.3, 5.6], k: 2 }]),
  { a: [0, 25, 13], b: [0, 34, 20], r: 8.4, k: 5 },
  { a: [0, 43, 20.2], s: [17.4, 14.2, 13.4], k: 4 },
  ...pair((s) => ({ a: [s * 8.4, 38.4, 24], s: [8.8, 6.8, 7.4], k: 4 })),
  ...pair((s) => ({ a: [s * 14, 39, 21.6], b: [s * 22.4, 35.6, 19.6], r: 3.8, r2: 0.5, k: 3 })),
  ...pair((s) => ({ a: [s * 2.7, 37.4, 32.2], s: [3.9, 3, 3.5], k: 1.8 })),
  { a: [0, 42, 31.2], s: [2.8, 4.4, 2.6], k: 4 },
  ...pair((s) => ({ a: [s * 9, 50, 19], b: [s * 12.6, 66, 17.8], r: 7, r2: 0.35, s: [1, 1, 0.52], k: 2.4 })),
  ...UPRIGHT.slice(1).map((b, k): Lump => ({ a: UPRIGHT[k], b, r: 3.7 - k * 0.1, r2: 3.6 - k * 0.1, k: k ? 1.4 : 5 })),
], [-25, -2, -42], [25, 71, 39], 3.1))
let walking = false
// Where a point of the walking cat is on the sitting one, which is the one that its coat is drawn for.
const seated = ([x, y, z]: P3, [nx, ny, nz]: P3): [P3, P3] => {
  if (z < -21 && y > 26) {
    const t = Math.min(0.999, Math.max(0, (y - 27) / 39)) * (TAIL.length - 1)
    const [a, b] = [TAIL[Math.floor(t)], TAIL[Math.floor(t) + 1]]
    return [[a[0] + (b[0] - a[0]) * (t % 1), a[1] + (b[1] - a[1]) * (t % 1), a[2] + (b[2] - a[2]) * (t % 1)], [nx, ny, nz]]
  }
  if (y - z * 0.25 > 26.5 && z > 5) return [[x, y - HEAD[1], z - HEAD[2]], [nx, ny, nz]]
  if (y < 13) return [[x, y, y < 6.8 ? 8 : 1], [nx, ny, nz]]
  return [[x, 10 + Math.min(1, Math.max(0, (z + 27) / 47)) * 27, (22 - y) * 0.95], [nx, nz, -ny]]
}

const fur = (wall: string, trim: string, roof: string = C.green): Paint => ({ wall, trim, roof })
interface Coat {
  eyes?: string; ears?: string; belly?: string; muzzle?: string; socks?: string; tip?: string; nose?: string
  stripes?: string; patches?: [string, string]; points?: string; shirt?: (y: number) => string | null; bare?: boolean
}
const along = (x: number, y: number, z: number): [number, number] => {
  let best: [number, number] = [99, 0]
  for (let k = 1; k < TAIL.length; k++) {
    const [a, b] = [TAIL[k - 1], TAIL[k]]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const t = Math.min(1, Math.max(0, ((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)))
    const far = Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t)
    if (far < best[0]) best = [far, (k - 1 + t) / (TAIL.length - 1)]
  }
  return best
}
const coated = (p: Paint, o: Coat) => ([x, y, z]: P3, [, , nz]: P3): string => {
  const w = Math.abs(x)
  const [far, t] = along(x, y, z)
  if (far < 4.4 && x > 12) {
    if (t > 0.86) return o.tip ?? p.trim
    if (o.points) return t > 0.3 ? o.points : p.wall
    if (o.stripes) return Math.sin(t * 46) > 0.35 ? o.stripes : p.wall
    if (o.patches) return t > 0.45 && t < 0.68 ? o.patches[1] : p.wall
    return p.wall
  }
  const worn = y < 35.5 && o.shirt?.(y - Math.max(0, z) * 0.06)
  if (worn && !(y < 9 && z > 6)) return worn
  if (y > 41 && Math.hypot(w - 2.4, (y - 45) * 1.15) < 5.2 && z > 10) return o.points ?? o.muzzle ?? p.trim
  if (o.points && (y > 62.5 || (y > 40 && Math.hypot(x * 0.85, y - 48) < 10.6 && z > 6))) return o.points
  if (y < 6.8 && z > 5.5) return o.points ?? o.socks ?? p.trim
  if (o.muzzle && y > 46 && w < 1.5 + (56 - y) * 0.16 && z > 8 && y < 57) return o.muzzle
  if (y > 9 && y < 40 && z > 4.6 && Math.hypot(x / 7, (y - 25) / 15.5) < 1 && nz > 0.1) return o.belly ?? p.trim
  if (o.stripes) {
    if (y > 42) {
      if (y > 55.5 && nz > -0.9 && (w < 1.2 || Math.abs(w - 4.7) < 1.1) && y < 66) return o.stripes
      if (w > 12 && y < 53 && Math.sin(y * 1.5 + w * 0.35) > 0.35) return o.stripes
      if (z < 0 && Math.sin(y * 0.9) > 0.5) return o.stripes
    } else if ((w > 5.5 || z < 2) && Math.sin(y * 0.98 + w * 0.3 + Math.max(0, z) * 0.18) > 0.42) return o.stripes
  }
  if (o.patches) {
    const blotch = Math.sin(x * 0.17 + 1.1) + Math.sin(y * 0.15 + x * 0.09 + 0.6) + Math.sin(z * 0.2 + y * 0.07)
    if (blotch > 1.25) return o.patches[0]
    if (blotch < -1.05) return o.patches[1]
    if (y > 52 && x < -2.5) return o.patches[1]
    if (y > 50 && x > 4) return o.patches[0]
  }
  return p.wall
}
const oval3 = (r: P3, color: string, [x, y, z]: P3, roll = 0): THREE.Mesh => {
  const mesh = made(new THREE.SphereGeometry(1, detail.light ? 9 : 18, detail.light ? 6 : 12), color)
  mesh.scale.set(...r)
  mesh.rotation.z = roll
  mesh.position.set(x, y, z)
  return mesh
}
function dressed(p: Paint, o: Coat = {}, ...things: Parameters<typeof group>): Model {
  const soft = cat()
  const coat = coated(p, { muzzle: o.points ? undefined : o.belly ?? p.trim, ...o })
  const g = group(...(walking ? [] : [soft.mesh(coat)]))
  const dark = p.wall === C.rubber || p.wall === C.iron
  for (const s of [-1, 1]) {
    // Eyes: a rim, a bright iris, a wide pupil and two lights.
    const [ex, ey, ez] = soft.front(s * 7.5, 51.2)
    g.add(oval3([3.9, 4.3, 1.9], dark ? C.slate : C.rubber, [ex, ey, ez - 0.5], s * -0.16), oval3([3.35, 3.8, 1.9], o.eyes ?? C.leafLight, [ex, ey, ez], s * -0.16), oval3([2.15, 3.15, 1.4], C.rubber, [ex - s * 0.35, ey, ez + 1], s * -0.05), oval3([1, 1.1, 0.5], C.white, [ex + 0.9, ey + 1.4, ez + 2.1]), oval3([0.5, 0.5, 0.4], C.white, [ex - 0.8, ey - 1.3, ez + 2.1]))
    // Inside the ears.
    g.add(sheet((u, v) => {
      const [x, y] = [s * (9.7 + u * 2.6 + (v - 0.5) * 6.4 * (1 - u) ** 0.85), 60.6 + u * 9.4 + Math.sin(v * Math.PI) * -1.2 * (1 - u)]
      return soft.front(x, y, 0.12)
    }, 6, 8, C.pink))
    // The rest is finer than a hair from across the harbour.
    if (detail.light) continue
    // Mouth and whiskers.
    g.add(tube([[0, 45.9], [s * 0.9, 44.6], [s * 2.5, 44], [s * 4, 44.8]].map(([x, y]) => soft.front(x, y, 0.05)), 0.3, dark ? C.slate : C.timberDark, 12, 5))
    for (const [k, [y, lift]] of ([[46.9, 1.8], [45.7, 0], [44.7, -1.8]] as P2[]).entries()) {
      const root = soft.front(s * 4.8, y)
      g.add(tube([root, [s * 13, y + lift * 0.55, root[2] + 1.6], [s * (23.5 - Math.abs(k - 1)), y + lift * 1.7 - 0.8, root[2] - 2]], 0.2, C.white, 8, 4), bead(0.32, C.brick, s * 3.4, y - 0.3, soft.front(s * 3.4, y - 0.3)[2]))
    }
    // Toes.
    for (const [x, y] of [[4.8, 4], [11.6, 3.8]]) for (const d of [-1.3, 1.3]) {
      const z = soft.front(s * x + d, 2)[2]
      g.add(tube([[s * x + d, 1.5, soft.front(s * x + d, 1.5)[2]], [s * x + d, 2.6, z], [s * x + d * 0.9, y - 0.2, soft.front(s * x + d * 0.9, y - 0.2)[2]]], 0.17, dark && p.trim !== C.white ? C.slate : C.stone, 6, 4))
    }
  }
  const nose = soft.front(0, 47.6)
  g.add(oval3([1.9, 1.3, 1.1], o.nose ?? C.coral, nose), oval3([0.6, 0.3, 0.3], C.white, [nose[0] - 0.5, nose[1] + 0.6, nose[2] + 0.9]))
  if (walking) {
    // What is worn below the neck, or stands beside the cat, stays at home.
    g.add(...things.filter((one) => new THREE.Box3().setFromObject(one).min.y > 27))
    g.position.set(...HEAD).multiplyScalar(0.001)
    g.scale.setScalar(0.001)
    const all = group(walker().mesh((at, way) => coat(...seated(at, way))))
    all.scale.setScalar(0.001)
    return group(all, g)
  }
  if (things.length) g.add(...things)
  g.scale.setScalar(0.001)
  return body({ w: 0.05, h: 0.074, d: 0.05, flat: true }, g)
}
const collar = (color: string, tag: 'bell' | 'none' = 'bell'): Model => {
  const line = cat().girdle(38, 2, 0.5, 24, 1.6)
  const g = group(tube(line, 1.35, color, 60, 7, true))
  const low = line[0]
  if (tag === 'bell') g.add(bead(2.2, C.ochre, 0, low[1] - 2.3, low[2] + 1.6), at(made(new THREE.TorusGeometry(2.2, 0.35, 4, 12).rotateX(Math.PI / 2), C.coinEdge), 0, low[1] - 2.3, low[2] + 1.6), bit(0.5, 1.6, 0.6, C.iron, 0, low[1] - 3.6, low[2] + 3.5))
  return g
}
const bow = (color: string, x: number, y: number, z: number, s = 1): Model => {
  const g = group(oval3([1.6, 1.9, 1.5], color, [0, 0, 0.4]))
  for (const side of [-1, 1]) g.add(sheet((u, v) => [side * u * 7.4, (v - 0.5) * (2.2 + u * 6.6 - u ** 6 * 1.4), Math.sin(v * 9.4) * 0.5 + u * 0.4 + Math.sin(u * 3.1) * 0.9], 8, 8, color))
  return at(g, x, y, z, 0, s)
}
const hang = (g: Model, x: number, y: number, z: number, roll: number): Model => {
  g.position.set(x, y, z)
  g.rotation.z = roll
  return g
}
const fish = (): Model => {
  const g = group(oval3([12.5, 3.6, 2.4], C.herring, [0, 0, 0]), oval3([11.6, 2.2, 2.1], C.mackerel, [0.2, 1.4, 0]), sheet((u, v) => [-11 - u * 6, (v - 0.5) * (1.4 + u * 8.4) * (1 - 0.3 * (1 - Math.abs(v * 2 - 1)) * u), 0], 4, 6, C.mackerel), oval3([1.1, 1.1, 0.6], C.white, [8.6, 0.7, 2]), oval3([0.6, 0.6, 0.5], C.rubber, [8.7, 0.7, 2.4]), sheet((u, v) => [-2 + u * 6, 3 + v * 2.4 * (1 - u), 0], 3, 1, C.mackerel))
  for (let k = 0; k < 5; k++) g.add(tube([[5 - k * 2.6, 1.8, 1.9], [4.2 - k * 2.6, 0, 2.5], [5 - k * 2.6, -1.8, 1.9]], 0.18, C.steel, 6, 4))
  return g
}
const guitar = (wood: string): Model => {
  const side: P2[] = [[0, -11.6], [5, -10.9], [8, -7], [7.2, -2.6], [4.9, 0.6], [5.4, 4], [5.2, 7], [2.6, 9], [0, 9.2]]
  const line = curve([...side, ...side.slice(1, -1).reverse().map(([x, y]): P2 => [-x, y])], 44)
  const back = figure(line, 3.6, C.timberDark, 0, 0.4)
  const top = figure(line.map(([x, y]): P2 => [x * 0.95, y * 0.96]), 0.6, wood, 3.5, 0.2)
  const flat = group(back, top)
  const g = group(flat, at(made(new THREE.CylinderGeometry(2.5, 2.5, 0.4, 20).rotateX(Math.PI / 2), C.rubber), 0, 1, 4.2), at(made(new THREE.TorusGeometry(2.7, 0.35, 5, 22), C.ochre), 0, 1, 4.3), bit(6, 1, 0.9, C.timberDark, 0, -6.4, 4.4), bit(2.2, 17, 1.1, C.timberDark, 0, 16, 4.2), bit(3.4, 5.4, 1.3, C.timberDark, 0, 26.6, 3.9))
  for (let k = 0; k < 7; k++) g.add(bit(2.3, 0.25, 0.3, C.ochre, 0, 10 + k * 2.1, 4.8))
  for (let k = 0; k < 4; k++) g.add(bit(0.16, 31, 0.16, C.white, (k - 1.5) * 0.52, 8.6, 5))
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) g.add(bead(0.7, C.white, s * 2.2, 25 + k * 1.6, 3.9))
  return g
}

export const CATS: Design[] = [
  { id: 'naranja', name: 'Marmalade', from: 1, note: 'Orange, and in charge.', paint: fur(C.orange, C.cream), build: (p) => dressed(p, { stripes: p.wall === C.orange ? C.antifoul : C.timberDark, eyes: C.leafLight }, collar(p.roof)) },
  { id: 'negro', name: 'Carbón', from: 1, note: 'You will only see the eyes at night.', paint: fur(C.rubber, C.iron, C.signalRed), build: (p) => dressed(p, { eyes: C.signalYellow, muzzle: C.iron, belly: C.iron, nose: C.slate }, collar(p.roof)) },
  { id: 'calico', name: 'Lunares', from: 1, note: 'White with orange and black patches.', paint: fur(C.white, C.white, C.signalBlue), build: (p) => dressed(p, { patches: [C.orange, C.iron], eyes: C.ochre }, collar(p.roof)) },
  { id: 'gris', name: 'Ceniza', from: 2, note: 'A grey tabby who sleeps on warm engines.', paint: fur(C.steel, C.white, C.signalYellow), build: (p) => dressed(p, { stripes: C.slate, tip: C.slate, eyes: C.signalYellow }, collar(p.roof)) },
  { id: 'siames', name: 'Princesa', from: 2, note: 'Siamese. Does not take calls.', paint: fur(C.cream, C.timberDark, C.violet), build: (p) => dressed(p, { points: p.trim, belly: C.white, eyes: C.teal, nose: C.pink }, collar(p.roof, 'none'), ...cat().girdle(36.4, 2, 1.3, 22, 1.6).map(([x, y, z]) => bead(1.05, C.white, x, y, z)), oval3([1.7, 2.3, 1.2], C.signalBlue, cat().front(0, 32.6, 0.8))) },
  { id: 'esmoquin', name: 'Don Félix', from: 2, note: 'Black tie at all hours.', paint: fur(C.iron, C.white, C.signalRed), build: (p) => {
    const [, y, z] = cat().front(0, 36, 1.6)
    const [ex, ey, ez] = cat().front(7.5, 51.2)
    return dressed(p, { eyes: C.signalYellow }, collar(C.white, 'none'), bow(p.roof, 0, y, z), at(made(new THREE.TorusGeometry(5, 0.45, 6, 28), C.ochre), ex, ey, ez + 2), tube([[ex + 4.6, ey - 2, ez + 2], [14, 42, 13], [9.5, 32, 12]], 0.22, C.ochre, 12, 4), ...[27, 22].map((h) => bead(0.9, C.iron, 0, h, cat().front(0, h)[2])))
  } },
  { id: 'sardina', name: 'Sardine thief', from: 3, note: 'Banned from three beach bars.', paint: fur(C.ochre, C.cream), build: (p) => {
    const [, , z] = cat().front(0, 43.4)
    return dressed(p, { stripes: C.timber, eyes: C.leafLight, tip: C.timber }, hang(fish(), 0, 42.6, z + 2.1, 0.08))
  } },
  { id: 'marinero', name: 'Ship’s cat', from: 3, note: 'Knows every captain by name.', paint: fur(C.white, C.herring, C.signalBlue), build: (p) => {
    const [, y, z] = cat().front(0, 34, 1.4)
    const cap = group(lathe([[0, 0], [8.6, 0], [9.2, 1.4], [9, 3.6], [11.4, 5.6], [11, 7], [7, 8.2], [0, 8.6]], C.white, 0, 0, 0, 26), lathe([[9.35, 1], [9.35, 3.2]], p.roof, 0, 0, 0, 26), bead(1.7, C.signalRed, 0, 9.2, 0), tube([[8, 2, -5], [11, -2, -7], [10, -7, -8]], 0.6, p.roof, 8, 4), tube([[7, 2, -6], [9, -3, -9], [7, -8, -9]], 0.6, p.roof, 8, 4))
    const anchor = group(tube([[0, 3, 0], [0, -3.2, 0]], 0.5, C.ochre, 2, 5), tube([[-2.6, -1.4, 0], [-1.6, -3, 0], [0, -3.5, 0], [1.6, -3, 0], [2.6, -1.4, 0]], 0.5, C.ochre, 12, 5), bit(2.8, 0.7, 0.7, C.ochre, 0, 1.8, 0), at(made(new THREE.TorusGeometry(0.9, 0.3, 4, 10), C.ochre), 0, 3.8, 0))
    const g = dressed(p, { ears: C.herring, belly: C.white, muzzle: C.white, eyes: C.signalBlue, tip: C.herring, patches: [C.herring, C.white] }, hang(cap, 0, 62.4, 1.5, 0.09), collar(p.roof, 'none'), bow(p.roof, 0, y - 1, z, 0.82), at(anchor, 0, 25.5, cat().front(0, 25.5)[2] + 1))
    return g
  } },
  { id: 'pintor', name: 'The painter', from: 3, note: 'Striped shirt, strong opinions.', paint: fur(C.clay, C.cream, C.signalBlue), build: (p) => {
    const beret = group(lathe([[0, 0], [8.4, 0], [9, 1], [13, 2.6], [13.4, 4], [10, 6.2], [4, 7.2], [0, 7.3]], C.iron, 0, 0, 0, 26), lathe([[8.7, -0.6], [9.1, 0.8]], C.signalRed, 0, 0, 0, 26), tube([[0, 7, 0], [0.6, 9.4, 0.3]], 0.6, C.iron, 3, 5))
    const brush = group(tube([[0, 0, 0], [0, 19, 0]], 0.7, C.timber, 2, 6), lathe([[0.9, 0], [1.1, 2.4]], C.steel, 0, 19, 0, 8), lathe([[1.1, 0], [1.6, 1.6], [0.9, 3.6], [0, 5]], C.signalYellow, 0, 21.4, 0, 8))
    const palette = figure(curve([[-7, -1], [-5, -5], [1, -6], [6.5, -3.6], [7, 1.4], [3.4, 2.4], [2, 5], [-3, 5.4]], 36), 1.1, C.timber, 0, 0.3)
    palette.rotation.x = -0.25
    const dabs = ([[-4.6, -1.6], [-2.6, 2.4], [1, 3.6], [4.4, 1.8], [4.6, -1.4]] as P2[]).map(([x, y], k) => bead(1.15, [C.signalRed, C.signalBlue, C.signalYellow, C.white, C.green][k], x, y, 1.4 - y * 0.25))
    return dressed(p, { belly: C.white, muzzle: C.cream, eyes: C.teal, shirt: (y) => (Math.sin(y * 1.15) > 0 ? p.roof : C.white) }, hang(beret, -1.8, 61.6, 1.4, 0.16), hang(brush, 14.6, 6, 14.5, -0.16), at(group(palette, ...dabs), -12, 13, 15))
  } },
  { id: 'flamenca', name: 'La Bailaora', from: 4, note: 'Red ruffles, a comb and a flower.', paint: fur(C.timberDark, C.cream, C.signalRed), build: (p) => {
    const tier = (y0: number, r0: number, y1: number, r1: number, folds: number, color: string) => sheet((u, v) => {
      const a = u * Math.PI * 2
      const r = r0 + (r1 - r0) * v ** 0.8 + Math.sin(a * folds) * 1.35 * v * v
      return [Math.sin(a) * r, y0 + (y1 - y0) * v + Math.cos(a * folds) * 0.5 * v, -0.6 + Math.cos(a) * r * 0.98]
    }, folds * 6, 6, color, true, true)
    const g = group(tier(24, 11.8, 14.6, 20.5, 12, p.roof), tier(17, 17, 7.4, 25, 14, p.roof), tier(10, 21, 0.8, 30, 16, p.roof))
    for (const [y, r, n] of [[14.4, 20.6, 12], [7.2, 25.1, 14], [0.7, 30.1, 16]]) g.add(tube([...Array(n * 4)].map((_, k): P3 => {
      const a = (k / (n * 4)) * Math.PI * 2
      const s = r + Math.sin(a * n) * 1.35
      return [Math.sin(a) * s, y + Math.cos(a * n) * 0.5, -0.6 + Math.cos(a) * s * 0.98]
    }), 0.55, C.white, n * 8, 4, true))
    for (const [y, r, n] of [[19, 17.6, 14], [11.6, 22.8, 18], [5, 27.4, 22]]) for (let k = 0; k < n; k++) g.add(bead(0.95, C.white, Math.sin((k / n) * 6.283) * r, y, -0.6 + Math.cos((k / n) * 6.283) * r * 0.98))
    const rose = group(bead(2.2, p.roof, 0, 0, 0))
    for (let k = 0; k < 9; k++) rose.add(oval3([1.9, 1.9, 0.9], k % 2 ? p.roof : C.berry, [Math.cos(k * 0.7) * 2.5, Math.sin(k * 0.7) * 2.5, 0.6 - (k % 2) * 0.6]))
    const comb = pierced(0, 0, 1, C.ochre, [{ x: 0, y: 6, w: 3.4, h: 3.4, kind: 'eye' }, { x: -4.4, y: 5.4, w: 2.4, h: 2.4, kind: 'eye' }, { x: 4.4, y: 5.4, w: 2.4, h: 2.4, kind: 'eye' }, { x: 0, y: 1.6, w: 2.4, h: 2.4, kind: 'eye' }], [[-5, 0], [5, 0], [8.6, 7], [6.6, 10.6], [3.4, 11], [0, 13], [-3.4, 11], [-6.6, 10.6], [-8.6, 7]])
    const fan = group()
    for (let k = 0; k < 9; k++) fan.add(sheet((u, v) => {
      const a = -1.15 + ((k + v) / 9) * 2.3
      return [Math.sin(a) * (2 + u * 9), Math.cos(a) * (2 + u * 9), Math.abs(v - 0.5) * 1.2 * u]
    }, 3, 2, k % 2 ? C.white : p.roof))
    const [ex, ey, ez] = cat().front(13.4, 57.6)
    return dressed(p, { eyes: C.leafLight, shirt: (y) => (y > 20 ? p.roof : null) }, g, at(comb, 0, 61.4, -4), at(rose, ex, ey + 2, ez + 1.4, 0.5), hang(fan, -14.5, 21, 15, 0.5), ...cat().girdle(36.6, 2, 0.7, 20, 1.6).map(([x, y, z]) => bead(1.1, C.coral, x, y, z)))
  } },
  { id: 'guitarra', name: 'El Tocaor', from: 4, note: 'Plays for fish.', paint: fur(C.rubber, C.white, C.orange), build: (p) => {
    const hat = group(lathe([[0, 0], [19.6, 0.6], [20.2, 1.4], [19.6, 2], [9.6, 1.6], [9.2, 9.6], [8.4, 10.6], [0, 10.8]], C.iron, 0, 0, 0, 32), lathe([[9.75, 1.8], [9.7, 4]], C.signalRed, 0, 0, 0, 32))
    return dressed(p, { eyes: C.ochre }, hang(hat, 0, 61.4, 0.6, 0.07), hang(guitar(p.roof), 3.4, 17, 14.6, 1.02), collar(C.signalRed, 'none'))
  } },
  { id: 'rey', name: 'The king', from: 4, note: 'Rules the Alcazaba. A crown, a cape and a cushion.', paint: fur(C.gullGrey, C.white, C.violet), build: (p) => {
    const crown = group(lathe([[8.2, 0], [8.8, 0.4], [8.8, 3.6], [8.2, 4], [7.8, 3.6], [7.8, 0.4]], C.ochre, 0, 0, 0, 28), lathe([[7.6, 3], [6, 7], [0, 8.6]], C.maroon, 0, 0, 0, 20))
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      crown.add(at(made(new THREE.ConeGeometry(2, 6, 4), C.ochre), Math.sin(a) * 8.3, 6.4, Math.cos(a) * 8.3, a), bead(1.05, C.white, Math.sin(a) * 8.4, 9.8, Math.cos(a) * 8.4), bead(1.05, k % 2 ? C.signalRed : C.signalBlue, Math.sin(a) * 9, 2, Math.cos(a) * 9))
    }
    crown.add(tube([[0, 4, 8], [0, 9.6, 5], [0, 11, 0], [0, 9.6, -5], [0, 4, -8]], 0.7, C.ochre, 16, 5), tube([[8, 4, 0], [5, 9.6, 0], [0, 11, 0], [-5, 9.6, 0], [-8, 4, 0]], 0.7, C.ochre, 16, 5), bead(1.8, C.ochre, 0, 12.4, 0), bit(0.7, 3.4, 0.7, C.ochre, 0, 15, 0), bit(2.2, 0.7, 0.7, C.ochre, 0, 15.4, 0))
    const cape = sheet((u, v) => {
      const a = 0.75 + u * (Math.PI * 2 - 1.5)
      const r = 9.8 + v ** 0.75 * 12.5 + Math.sin(a * 7) * 0.8 * v
      return [Math.sin(a) * r, 37.4 - v * 36.6, -0.4 + Math.cos(a) * r * (1 + v * 0.1)]
    }, 40, 10, p.roof)
    const hem = [...Array(30)].map((_, k): P3 => {
      const a = 0.75 + (k / 29) * (Math.PI * 2 - 1.5)
      return [Math.sin(a) * (22.4 + Math.sin(a * 7) * 0.8), 1.4, -0.4 + Math.cos(a) * 24.6]
    })
    const ermine = cat().girdle(36, 1, 1.4, 24, 1.8)
    const cushion = group(rbox(56, 11, 50, C.maroon, 0, -5.5, -1, 5))
    for (const [x, z] of [[-26, -24], [26, -24], [-26, 22], [26, 22]]) cushion.add(bead(2.1, C.ochre, x, -5, z), lathe([[0.7, 0], [2.4, -6.4], [0, -6.4]], C.ochre, x * 1.03, -5, z * 1.03, 8))
    cushion.add(tube([[-26, -5.5, 24.2], [0, -5.5, 24.4], [26, -5.5, 24.2]], 0.7, C.ochre, 4, 5))
    const sceptre = group(column(30, 0.9, C.ochre, 0, 0, 0, 8), bead(2.6, C.ochre, 0, 32, 0), bead(1.5, C.signalRed, 0, 35.4, 0))
    const g = dressed(p, { eyes: C.signalBlue }, cushion, cape, tube(hem, 1.7, C.white, 60, 6), tube(ermine, 2.8, C.white, 60, 7, true), ...ermine.filter((_, k) => k % 2 === 0).map(([x, y, z]) => bead(0.7, C.rubber, x * 1.2, y + 0.6, (z - 1) * 1.2 + 1)), hang(crown, 0, 61.8, 1, 0.06), hang(sceptre, -13.5, 3, 15.5, 0.12))
    return at(group(g), 0, 0.011, 0)
  } },
]

// A walking cat steps by itself: `userData.gait` says where it is in its stride, how far it steps out and how it leans in a leap.
const STEPPING = PAINT.clone()
{
  const gait = uniform(new THREE.Vector4(0, 0, 0, 1)).onObjectUpdate(({ object }, self) => {
    const now = object?.userData.gait as THREE.Vector4 | undefined
    if (now) self.value.copy(now)
  })
  const { place, face } = bent(attribute('joint', 'vec4') as unknown as THREE.Node<'vec4'>, gait as unknown as THREE.Node<'vec4'>, 0.0012, null)
  STEPPING.positionNode = place
  STEPPING.normalNode = transformNormalToView(face)
}
// A cat sitting up, for a town that has only its cats from here.
export function sitting(style: string): THREE.Group {
  const design = CATS.find(({ id }) => id === style)!
  detail.light = true
  try {
    return fuse(design.build(design.paint))
  } finally {
    detail.light = false
  }
}
// The same cat, in the same coat, on its feet and looking along +z.
export function stroller(style: string, paint: Paint = CATS.find(({ id }) => id === style)!.paint): { model: THREE.Group; gait: THREE.Vector4 } {
  const design = CATS.find(({ id }) => id === style)!
  ;[walking, detail.light] = [true, true]
  let model: THREE.Group
  try {
    model = fuse(design.build(paint))
  } finally {
    ;[walking, detail.light] = [false, false]
  }
  const gait = new THREE.Vector4(0, 0, 0, 1)
  for (const mesh of model.children as THREE.Mesh[]) {
    const at = mesh.geometry.attributes.position
    const joint = new Float32Array(at.count * 4)
    for (let k = 0; k < at.count; k++) {
      const [x, y, z] = [at.getX(k) * 1000, at.getY(k) * 1000, at.getZ(k) * 1000]
      if (y < 20 && z < 22) {
        // The two legs at opposite corners go together. A leg bends into the body over a short way, so that the skin never tears.
        const fore = z > -3
        joint.set([0.018, (fore ? 11 : -17) / 1000, 0.62 * Math.min(1, Math.max(0, (20 - y) / 9)) * ((x < 0) === fore ? 1 : -1), 0], k * 4)
      } else if (z < -24 && y > 26) joint.set([0.027, -0.024, 0.1 * Math.min(1, (y - 26) / 30), 1.2], k * 4)
    }
    mesh.geometry.setAttribute('joint', new THREE.BufferAttribute(joint, 4))
    mesh.material = STEPPING
    mesh.userData.gait = gait
  }
  return { model, gait }
}
