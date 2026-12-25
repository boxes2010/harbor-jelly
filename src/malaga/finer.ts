// The homes and cafés drawn again in more detail, under the ids they already had.
import * as THREE from 'three/webgpu'
import { ball, bar, bulb, chip, cyl, glow, rand, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import {
  arcade, balustrade, bead, bit, blooms, column, cornice, crown, cupola, curve, cypress, feather, figure, flag, gable, glassy, hedge, inset, lathe, made, opening, oval, pierced, plate, rail, scroll, sheet, statue, steps, tree, trimmed, tube, urn,
  type P2, type P3,
} from './fine'
import { arch, at, awning, azulejos, balcony, body, disc, door, farolillo, group, lamplight, parasol, person, pot, string, table, win, type Model, type Paint } from './parts'

type Redone = Partial<Omit<Design, 'build'>> & { build: (p: Paint) => Model }
const TAU = Math.PI * 2
const D = 0.17
const F = D / 2
// Upright slats, panes or posts that follow a curved wall.
const round = (line: P2[], make: (k: number) => THREE.Object3D, every = 1): Model => {
  const g = group()
  for (let k = 0; k < line.length; k += every) {
    const [a, b] = [line[(k + line.length - 1) % line.length], line[(k + 1) % line.length]]
    g.add(at(group(make(k)), line[k][0], 0, line[k][1], Math.atan2(-(b[1] - a[1]), b[0] - a[0])))
  }
  return g
}
const spin = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => {
  o.rotation.set(x, y, z)
  return o
}
// A six-sided block with a top that may be smaller, twisted or pushed aside: the cut stone of the cubist house.
const shard = (w: number, d: number, h: number, color: string, o: { sx?: number; sz?: number; dx?: number; dz?: number; twist?: number; dy?: number } = {}): THREE.Mesh => {
  const { sx = 1, sz = 1, dx = 0, dz = 0, twist = 0, dy = 0 } = o
  const low = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3((a * w) / 2, 0, (b * d) / 2))
  const top = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector3((a * w * sx) / 2, h + a * dy, (b * d * sz) / 2).applyAxisAngle(THREE.Object3D.DEFAULT_UP, twist).add(new THREE.Vector3(dx, 0, dz)))
  const p: number[] = []
  const face = (...v: THREE.Vector3[]) => { for (const k of [0, 1, 2, 0, 2, 3]) p.push(...v[k].toArray()) }
  face(top[3], top[2], top[1], top[0])
  for (let k = 0; k < 4; k++) face(low[(k + 1) % 4], low[k], top[k], top[(k + 1) % 4])
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  geo.computeVertexNormals()
  const mesh = made(geo, color)
  return mesh
}

const homes: Record<string, Redone> = {
  // ------------------------------------------------------------------ level 7
  relax: {
    note: 'A tower of waves on slanting legs: the Costa del Sol ‘relax’ style, pool and all.',
    build: (p) => {
      const g = body({ w: 0.24, h: 0.34, d: D, flat: true })
      const wave = (f: number, grow = 0): P2[] => curve([...Array(14)].map((_, k): P2 => {
        const a = (k / 14) * TAU
        const r = 1 + 0.13 * Math.sin(a * 3 + f * 1.05) + 0.05 * Math.sin(a * 5 - f)
        return [Math.cos(a) * (0.086 + grow) * r - 0.012, Math.sin(a) * (0.056 + grow) * r - 0.008]
      }), 56)
      // Legs in a V, a glazed hall behind them, and the pool in front.
      g.add(plate(oval(0.115, 0.082, 0, 0.004), 0.005, C.cream), plate(wave(0, -0.03), 0.054, C.glass, 0.005))
      for (const x of [-0.072, -0.024, 0.026, 0.07]) for (const s of [-1, 1]) g.add(bar([x, 0.004, 0.03], [x + s * 0.014, 0.062, 0.034], 0.0034, C.white, 7))
      g.add(plate(curve([[0.028, 0.056], [0.066, 0.05], [0.094, 0.062], [0.086, 0.08], [0.056, 0.078], [0.034, 0.084], [0.018, 0.072]], 40), 0.0035, C.white, 0.005), plate(curve([[0.031, 0.059], [0.066, 0.054], [0.089, 0.063], [0.082, 0.077], [0.056, 0.074], [0.036, 0.08], [0.022, 0.071]], 40), 0.0026, C.waterBody, 0.0066))
      for (let f = 0; f < 6; f++) {
        const y = 0.058 + f * 0.044
        const edge = wave(f)
        const front = edge.filter(([, z]) => z > -0.02).sort((a, b) => a[0] - b[0])
        const tint = [p.trim, p.roof, C.signalYellow][f % 3]
        g.add(plate(edge, 0.006, p.wall, y), plate(wave(f, -0.018), 0.04, p.wall, y + 0.003), rail(edge, y + 0.006, 0.013, tint, true, 1, 0.0013))
        g.add(round(inset(edge, 0.0165).filter(([, z]) => z > -0.02), (k) => (k % 3 ? glassy(0.0078, 0.026, 0.003, 0, y + 0.021, 0, 0, k % 2 === 0) : bit(0.0035, 0.032, 0.004, p.wall, 0, y + 0.021, 0))))
        for (let k = 0; k < 3; k++) g.add(at(crown(0.0052, 0, 0, 0, [C.leaf, C.leafLight, k % 2 ? C.berry : C.leaf], f * 3 + k, 9, 0.8, 0.4), front[Math.floor(front.length * (0.2 + k * 0.27))][0] * 0.95, y + 0.012, front[Math.floor(front.length * (0.2 + k * 0.27))][1] * 0.9))
      }
      // The stair tower, with a screen of cast rings.
      const rings = pierced(0.034, 0.3, 0.006, p.trim, [...Array(26)].map((_, k) => ({ x: (k % 2 ? 0.0076 : -0.0076), y: 0.012 + Math.floor(k / 2) * 0.0218, w: 0.0118, h: 0.0118, kind: 'eye' as const })))
      g.add(rbox(0.036, 0.318, 0.05, p.wall, 0.088, 0.159, -0.034, 0.004), at(rings, 0.088, 0.004, -0.007), bit(0.028, 0.29, 0.002, C.lampWarm, 0.088, 0.152, -0.0095))
      // A butterfly roof, a sun deck and the hotel's sign.
      const top = 0.324
      g.add(plate(wave(6, 0.004), 0.007, p.wall, top - 0.002), rail(wave(6), top + 0.005, 0.012, p.roof, true, 1, 0.0011))
      for (const s of [-1, 1]) g.add(sheet((u, v) => [-0.034 + s * u * 0.042, top + 0.032 + u * u * 0.018, -0.034 + (v - 0.5) * 0.056], 6, 1, p.roof), bar([-0.034 + s * 0.026, top, -0.024], [-0.034 + s * 0.026, top + 0.038, -0.024], 0.0016, C.white, 5))
      g.add(chip(0.036, 0.016, 0.018, C.timber, -0.034, top + 0.013, -0.036), parasol(0.03, 0.012, p.trim, C.white, top + 0.004, 0.7), chip(0.02, 0.003, 0.008, C.signalYellow, 0.012, top + 0.01, 0.018), chip(0.02, 0.003, 0.008, p.roof, -0.014, top + 0.01, 0.022))
      ;[...'RELAX'].forEach((_, k) => g.add(lamplight(0.0085, 0.0085, 0.003, k % 2 ? C.lampRed : C.lampWarm, 0.099, 0.29 - k * 0.0125, -0.005, 1.1)))
      return g.add(feather(0.13, -0.108, 0.05, 0, 6), feather(0.1, 0.116, 0.034, 0, 3), parasol(-0.04, 0.072, C.signalYellow, C.white, 0, 0.8), chip(0.022, 0.003, 0.009, p.trim, -0.012, 0.009, 0.074), person(-0.07, 0.074, C.signalBlue)) as Model
    },
  },
  streamline: {
    note: 'A 1930s house built like a liner: promenade decks, lifeboats and two raked funnels.',
    build: (p) => {
      const g = body({ w: 0.27, h: 0.27, d: D, flat: true })
      const deckOf = (l: number, b: number, x: number): P2[] => {
        const side: P2[] = []
        for (let k = 0; k <= 22; k++) {
          const t = k / 22
          side.push([x - l / 2 + t * l, (b / 2) * (t < 0.12 ? 0.72 + 0.28 * Math.sin((t / 0.12) * 1.57) : t > 0.55 ? Math.cos(((t - 0.55) / 0.45) * 1.52) ** 0.72 : 1)])
        }
        return [...side, ...side.slice(1).reverse().map(([a, b]): P2 => [a, -b])]
      }
      // The hull, raked at the bow, standing in a bed of agaves and spray.
      g.add(plate(oval(0.14, 0.076), 0.004, C.sand), sheet((u, v) => {
        const line = deckOf(0.236 + v * 0.026, 0.108 + v * 0.012, v * 0.012)
        const k = Math.min(line.length - 1, Math.round(u * line.length)) % line.length
        return [line[k][0], v * 0.056, line[k][1]]
      }, 45, 4, p.wall, true), sheet((u, v) => {
        const line = deckOf(0.238 + v * 0.007, 0.11 + v * 0.003, v * 0.003)
        const k = Math.round(u * line.length) % line.length
        return [line[k][0], v * 0.014 + 0.001, line[k][1] * 1.01]
      }, 45, 1, p.roof, true))
      const levels: [number, number, number, number][] = [[0.26, 0.12, 0.012, 0.056], [0.2, 0.1, -0.012, 0.1], [0.146, 0.084, -0.026, 0.142], [0.086, 0.066, -0.026, 0.182]]
      levels.forEach(([l, b, x, y], f) => {
        const edge = deckOf(l, b, x)
        g.add(plate(edge, 0.005, C.timber, y - 0.001), plate(deckOf(l + 0.003, b + 0.003, x), 0.0028, p.trim, y - 0.004), rail(edge, y + 0.004, 0.013, C.white, true, 1, 0.0008, 3))
        if (f === 3) return
        const [nl, nb, nx] = levels[f + 1]
        const wall = deckOf(nl - 0.018, nb - 0.02, nx)
        g.add(plate(wall, levels[f + 1][3] - y - 0.004, p.wall, y + 0.003))
        g.add(round(wall.filter(([wx]) => wx > nx + nl * 0.12), (k) => group(glassy(0.0096, 0.02, 0.003, 0, y + 0.024, 0, 0, k % 2 === 0), bit(0.0018, 0.022, 0.004, p.trim, 0.0052, y + 0.024, 0))))
        for (let k = 0; k < 6 - f; k++) for (const s of [-1, 1]) g.add(disc(0.0062, 0.003, p.trim, nx - nl * 0.36 + k * 0.017, y + 0.025, s * (nb / 2 - 0.0095)), disc(0.0044, 0.0044, C.glass, nx - nl * 0.36 + k * 0.017, y + 0.025, s * (nb / 2 - 0.0095)))
      })
      for (let k = 0; k < 11; k++) g.add(disc(0.0058, 0.003, p.trim, -0.09 + k * 0.0165, 0.037, 0.0588 + (k > 7 ? -(k - 7) * 0.0042 : 0)), disc(0.004, 0.0044, C.glass, -0.09 + k * 0.0165, 0.037, 0.059 + (k > 7 ? -(k - 7) * 0.0042 : 0)))
      // The bridge, with wings; lifeboats on davits; two funnels leaning back.
      g.add(plate(deckOf(0.05, 0.05, -0.012), 0.026, p.wall, 0.186), plate(deckOf(0.058, 0.074, -0.012), 0.0035, p.trim, 0.211), round(deckOf(0.052, 0.052, -0.012).filter(([x]) => x > -0.022), (k) => glassy(0.0056, 0.012, 0.003, 0, 0.202, 0, 0, k % 2 === 0)))
      for (const [x, s] of [[-0.052, 1], [-0.09, 0.82]] as const) {
        const funnel = group(lathe([[0.0125, 0], [0.0125, 0.02]], p.roof, 0, 0, 0, 20), lathe([[0.0125, 0.02], [0.0125, 0.034]], C.white, 0, 0, 0, 20), lathe([[0.0125, 0.034], [0.013, 0.05], [0.011, 0.05], [0.0105, 0.044]], p.roof, 0, 0, 0, 20), lathe([[0.013, 0.0185], [0.0134, 0.0205], [0.013, 0.0225]], C.ochre, 0, 0, 0, 20))
        funnel.scale.set(1.25 * s, 1.1 * s, 0.9 * s)
        g.add(at(spin(funnel, 0, 0, 0.16), x, 0.184, 0))
      }
      for (const x of [-0.06, -0.022]) for (const s of [-1, 1]) {
        const boat = plate(curve([[-0.016, 0], [-0.008, 0.0058], [0.008, 0.0058], [0.017, 0], [0.008, -0.0058], [-0.008, -0.0058]], 22), 0.006, C.white)
        g.add(at(group(boat, plate(curve([[-0.014, 0], [0, 0.0045], [0.014, 0], [0, -0.0045]], 18), 0.0022, C.orange, 0.006)), x, 0.156, s * 0.048), tube([[x - 0.011, 0.146, s * 0.04], [x - 0.011, 0.168, s * 0.041], [x - 0.011, 0.171, s * 0.048]], 0.0011, C.steel, 8, 5), tube([[x + 0.011, 0.146, s * 0.04], [x + 0.011, 0.168, s * 0.041], [x + 0.011, 0.171, s * 0.048]], 0.0011, C.steel, 8, 5))
      }
      g.add(bar([0.014, 0.186, 0], [0.008, 0.286, 0], 0.0018, C.white, 6), bar([-0.004, 0.256, 0], [0.024, 0.258, 0], 0.001, C.white, 5), bar([0.008, 0.284, 0], [0.13, 0.062, 0], 0.0006, C.iron, 4), bar([0.008, 0.284, 0], [-0.112, 0.19, 0], 0.0006, C.iron, 4))
      for (let k = 0; k < 13; k++) {
        const t = (k + 0.5) / 13
        g.add(bit(0.006, 0.0058, 0.001, [C.signalRed, C.signalYellow, C.signalBlue, C.white][k % 4], t < 0.5 ? 0.008 - 0.12 * (1 - t * 2) : 0.008 + 0.122 * (t * 2 - 1), t < 0.5 ? 0.187 + 0.094 * t * 2 : 0.281 - 0.222 * (t * 2 - 1), 0))
      }
      // The way in is a gangway, and an anchor hangs at the bow.
      const way = group(bit(0.052, 0.002, 0.016, C.timber), bit(0.052, 0.001, 0.001, C.white, 0, 0.012, 0.0078), bit(0.052, 0.001, 0.001, C.white, 0, 0.012, -0.0078))
      for (let k = 0; k < 6; k++) way.add(bit(0.001, 0.012, 0.001, C.white, -0.024 + k * 0.0096, 0.006, 0.0078), bit(0.002, 0.0014, 0.015, C.rope, -0.024 + k * 0.0096, 0.0016, 0))
      g.add(at(spin(way, 0, 0, -0.62), -0.062, 0.03, 0.072), tube([[0.112, 0.036, 0.026], [0.112, 0.022, 0.0275]], 0.0013, C.iron, 2, 5), tube([[0.106, 0.024, 0.029], [0.109, 0.02, 0.0285], [0.112, 0.0195, 0.028], [0.115, 0.02, 0.027], [0.118, 0.024, 0.0255]], 0.0013, C.iron, 8, 5))
      return g.add(blooms([[0.07, 0.062], [0.085, 0.056], [0.1, 0.048], [0.115, 0.038], [0.128, 0.024], [-0.115, 0.056], [-0.1, 0.062]], 0.007, [C.white, C.coral, C.signalYellow], 0.0052), person(-0.03, 0.074, C.navy), person(0.06, 0.045, C.white, 0.06), lathe([[0.004, 0], [0.004, 0.003]], p.trim, -0.02, 0.215, 0, 10)) as Model
    },
  },
  mural: {
    note: 'An artists’ block in Soho: a painting five floors high, sawtooth studios and a garden on the roof.',
    build: (p) => {
      const g = body({ w: 0.25, h: 0.33, d: D, flat: true })
      // The painted block, with a cornice; the lower wing of studios with a sawtooth roof.
      g.add(rbox(0.15, 0.286, 0.14, p.wall, -0.046, 0.143, -0.014, 0.003), at(cornice(0.15, 0.14, 0, C.steel), -0.046, 0.286, -0.014), rbox(0.096, 0.13, 0.13, C.faluRed, 0.077, 0.065, -0.018, 0.003))
      for (let k = 0; k < 3; k++) g.add(at(sheet((u, v) => [(u - 0.5) * 0.031, u * 0.026, (v - 0.5) * 0.128], 1, 1, C.slate), 0.046 + k * 0.031, 0.131, -0.018), glassy(0.0022, 0.022, 0.12, 0.0608 + k * 0.031, 0.143, -0.018, 0, k % 2 === 0), at(sheet((u, v) => [(u - 0.5) * 0.031, u * v * 0.026, 0], 1, 1, C.faluRed), 0.046 + k * 0.031, 0.131, 0.046))
      for (let f = 0; f < 6; f++) for (let k = 0; k < 8; k++) g.add(bit(0.0106, 0.0013, 0.002, C.antifoul, 0.0345 + k * 0.0122 + (f % 2) * 0.004, 0.066 + f * 0.0105, 0.0475))
      for (const x of [0.052, 0.077, 0.102]) g.add(win(0.017, 0.032, x, 0.09, 0.048, { frame: C.iron }), bit(0.017, 0.001, 0.012, C.iron, x, 0.09, 0.0485), bit(0.017, 0.001, 0.012, C.iron, x, 0.099, 0.0485))
      // The painting: a woman with jasmine in hair that turns into the sea.
      const wall = 0.0565
      const paint = group()
      paint.add(bit(0.142, 0.222, 0.002, p.roof, -0.046, 0.172, wall))
      const flat = (points: P2[], color: string, z: number, n = 40) => {
        paint.add(at(group(figure(n ? curve(points, n) : points, 0.0016, color, 0, 0)), -0.046, 0, wall + z))
      }
      const moon = oval(0.03, 0.03, 0.036, 0.25)
      flat(moon, C.signalYellow, 0.001, 0)
      flat(oval(0.024, 0.024, 0.036, 0.25), C.lampAmber, 0.0016, 0)
      const locks = [p.trim, C.violet, C.signalYellow, C.white, C.teal, C.coral, C.navy, C.orange, C.pink, C.violet, C.teal, p.trim, C.signalYellow, C.navy, C.white, C.coral]
      locks.forEach((color, k) => {
        const t = k / (locks.length - 1)
        const points: P3[] = [[-0.05 + 0.028 * Math.cos(2.7 - t * 2.4), 0.212 + 0.036 * Math.sin(2.7 - t * 2.4), 0], [-0.082 - t * 0.018 + (t > 0.5 ? (t - 0.5) * 0.17 : 0), 0.2 - t * 0.03, 0], [-0.112 + t * 0.09, 0.15 - Math.sin(t * 5) * 0.01, 0], [-0.098 + t * 0.075, 0.112, 0], [-0.116 + t * 0.12, 0.088, 0], [-0.1 + t * 0.108, 0.066, 0]]
        const lock = tube(points, 0.0031, color, 34, 6)
        lock.scale.z = 0.45
        paint.add(at(lock, 0, 0, wall + 0.0022))
      })
      flat([[-0.012, 0.236], [0.006, 0.24], [0.02, 0.232], [0.024, 0.216], [0.0225, 0.208], [0.033, 0.193], [0.0275, 0.19], [0.0285, 0.183], [0.0255, 0.18], [0.027, 0.174], [0.021, 0.164], [0.008, 0.16], [0.0, 0.148], [-0.004, 0.126], [-0.026, 0.126], [-0.024, 0.16], [-0.026, 0.19], [-0.026, 0.222]], C.clay, 0.004, 70)
      flat([[-0.024, 0.18], [-0.006, 0.17], [0.006, 0.161], [-0.001, 0.148], [-0.005, 0.127], [-0.025, 0.127]], C.coral, 0.0052, 36)
      flat(oval(0.0068, 0.0032, 0.013, 0.209), C.white, 0.0055, 0)
      flat(oval(0.0028, 0.003, 0.0155, 0.209), C.iron, 0.0062, 0)
      flat([[0.019, 0.183], [0.029, 0.1855], [0.0265, 0.181], [0.027, 0.1765], [0.02, 0.1775]], C.signalRed, 0.0056, 24)
      flat(oval(0.0062, 0.0062, 0.007, 0.19), p.trim, 0.0052, 0)
      paint.add(tube([[-0.042, 0.216, wall + 0.0065], [-0.033, 0.2205, wall + 0.0065], [-0.024, 0.2165, wall + 0.0065]], 0.0012, C.iron, 8, 5))
      for (const [x, y, s] of [[-0.066, 0.216, 1], [-0.058, 0.236, 0.85], [-0.074, 0.196, 0.75], [-0.044, 0.247, 0.7]] as const) {
        for (let k = 0; k < 7; k++) paint.add(at(spin(bit(0.0105 * s, 0.0036 * s, 0.0016, C.white), 0, 0, (k / 7) * TAU), x + Math.cos((k / 7) * TAU) * 0.006 * s, y + Math.sin((k / 7) * TAU) * 0.006 * s, wall + 0.0066))
        paint.add(bead(0.0024 * s, C.signalYellow, x, y, wall + 0.0074))
      }
      for (const [x, y] of [[-0.004, 0.22], [0.016, 0.176], [-0.106, 0.262], [0.008, 0.106]]) for (const s of [-1, 1]) paint.add(tube([[x, y, wall + 0.0036], [x + s * 0.005, y + 0.0042, wall + 0.0036], [x + s * 0.0105, y + 0.0014, wall + 0.0036]], 0.0011, C.white, 8, 4))
      for (let r = 0; r < 3; r++) paint.add(tube([...Array(15)].map((_, k): P3 => [-0.114 + k * 0.0097, 0.073 + r * 0.008 + Math.sin(k * 1.3 + r) * 0.0028, wall + 0.0052]), 0.0016, [C.white, C.teal, C.paleBlue][r], 50, 5))
      g.add(paint)
      // Street level: a gallery, a shutter with a tag on it, a lamp over each.
      g.add(bit(0.148, 0.052, 0.003, C.iron, -0.046, 0.028, 0.0565), glassy(0.05, 0.036, 0.004, -0.09, 0.03, 0.058), bit(0.0016, 0.036, 0.006, C.iron, -0.09, 0.03, 0.058), door(0.022, 0.042, -0.046, 0.0575, C.signalYellow, C.iron), awning(0.058, -0.09, 0.056, 0.058, p.trim, C.white, 0.026))
      for (let k = 0; k < 9; k++) g.add(bit(0.044, 0.0032, 0.003, k % 2 ? C.steel : C.gullGrey, -0.003, 0.008 + k * 0.0042, 0.0585))
      g.add(tube([[-0.02, 0.016, 0.061], [-0.013, 0.034, 0.061], [-0.006, 0.016, 0.061], [0, 0.034, 0.061], [0.006, 0.02, 0.061], [0.013, 0.032, 0.061]], 0.0015, C.coral, 26, 5), tube([[-0.018, 0.012, 0.061], [0.014, 0.013, 0.061]], 0.0012, C.teal, 4, 5))
      g.add(rbox(0.094, 0.004, 0.022, C.iron, 0.077, 0.056, 0.056, 0.001), glassy(0.036, 0.04, 0.004, 0.06, 0.025, 0.048), door(0.024, 0.044, 0.1, 0.0475, p.roof, C.white))
      // An iron stair zigzags down the side, and the roof has a tank, a trellis and beds.
      for (let f = 0; f < 4; f++) {
        const y = 0.158 + f * 0.034
        const s = f % 2 ? -1 : 1
        g.add(bit(0.028, 0.0018, 0.05, C.iron, 0.045, y, -0.012), at(spin(bit(0.012, 0.0018, 0.056, C.iron), s * 0.68), 0.045, y - 0.017, -0.012))
        for (const z of [-0.036, -0.012, 0.012]) g.add(bit(0.001, 0.014, 0.001, C.iron, 0.0585, y + 0.007, z))
        g.add(bit(0.001, 0.001, 0.05, C.iron, 0.0585, y + 0.014, -0.012))
      }
      const roof = 0.297
      g.add(lathe([[0.0165, 0], [0.0172, 0.014], [0.0165, 0.03]], C.timber, -0.088, roof + 0.018, -0.044, 14), lathe([[0.0195, 0], [0, 0.015]], C.timberDark, -0.088, roof + 0.048, -0.044, 14))
      for (const y of [0.006, 0.022]) g.add(at(made(new THREE.TorusGeometry(0.0173, 0.0008, 4, 18).rotateX(Math.PI / 2), C.iron), -0.088, roof + 0.018 + y, -0.044))
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(bar([-0.088 + a * 0.013, roof - 0.002, -0.044 + b * 0.013], [-0.088 + a * 0.01, roof + 0.02, -0.044 + b * 0.01], 0.0016, C.iron, 5))
      g.add(hedge(0.056, 0.012, 0.012, -0.01, roof, 0.046, 0, 4), hedge(0.046, 0.012, 0.012, -0.088, roof, 0.046, 0, 7), tree(0.05, 0.022, -0.004, -0.03, roof, [C.weed, C.leaf, C.leafLight], { boughs: 4, tufts: 18 }), string([-0.115, roof + 0.034, 0.05], [0.024, roof + 0.034, 0.05], 11, [C.lampWarm], 0.0024, 0.01))
      for (const x of [-0.115, 0.024]) g.add(bar([x, roof, 0.05], [x, roof + 0.036, 0.05], 0.0012, C.iron, 5))
      return g.add(person(-0.066, 0.078, C.violet), person(0.036, 0.074, C.signalYellow), pot(0.122, 0.064, C.coral)) as Model
    },
  },
  // ------------------------------------------------------------------ level 8
  jardines: {
    note: 'Turning white terraces, a tree on every floor and water falling all the way down.',
    build: (p) => {
      const g = body({ w: 0.25, h: 0.37, d: D, flat: true })
      const FLOORS = 8
      const floor = (f: number, grow = 0): P2[] => curve([...Array(10)].map((_, k): P2 => {
        const a = (k / 10) * TAU
        const r = 1 + 0.17 * Math.cos(2 * a - f * 0.62) + 0.06 * Math.sin(3 * a + f)
        const s = 1 - f * 0.035
        return [Math.cos(a) * (0.092 * s + grow) * r, Math.sin(a) * (0.064 * s + grow) * r - 0.006]
      }), 52)
      g.add(plate(oval(0.122, 0.084), 0.005, C.grass), plate(oval(0.052, 0.02, 0.036, 0.062), 0.0036, C.white, 0.004), plate(oval(0.048, 0.017, 0.036, 0.062), 0.0024, C.waterBody, 0.006))
      for (let f = 0; f < FLOORS; f++) {
        const y = 0.006 + f * 0.0425
        const [edge, core] = [floor(f + 1), floor(f, -0.026)]
        g.add(plate(core, 0.04, C.glass, y), round(core, (k) => (k % 2 ? glassy(0.007, 0.03, 0.003, 0, y + 0.02, 0, 0, k % 4 === 1) : bit(0.0017, 0.038, 0.004, p.trim, 0, y + 0.02, 0))))
        g.add(plate(edge, 0.0072, p.wall, y + 0.0345, 0.0028), plate(inset(edge, 0.005), 0.0032, C.timberDark, y + 0.0402, 0))
        if (f === FLOORS - 1) continue
        // What grows over the edge.
        const random = rand(20 + f)
        const bed = inset(edge, 0.0045)
        bed.forEach(([x, z], k) => {
          if (z < -0.045 || random() < 0.12) return
          const part = bead(0.0046 + random() * 0.0034, [C.leaf, C.weed, C.leafLight, p.roof][Math.floor(random() * 4)], x, y + 0.0455, z)
          part.scale.y = 0.82
          g.add(part)
          if (random() < 0.3) g.add(bead(0.0024, [C.berry, C.white, C.coral, C.signalYellow][k % 4], x * 1.02, y + 0.0515, z * 1.03))
          if (random() < 0.34) {
            const long = 0.008 + random() * 0.018
            for (let j = 0; j < long / 0.0036; j++) g.add(bead(0.0026 - j * 0.0002, j % 2 ? C.leaf : C.weed, x * 1.045, y + 0.041 - j * 0.0036, z * 1.05))
          }
        })
        const [tx, tz] = bed[(f * 19 + 9) % 26]
        if (f % 2 === 0) g.add(tree(0.034, 0.014, tx * 0.9, Math.max(tz, 0.012) * 0.94, y + 0.043, [C.weed, C.leaf, C.leafLight], { seed: f + 3, boughs: 4, tufts: 14, size: 0.55 }))
        g.add(rail(inset(edge, 0.0015).filter(([, z]) => z > 0.02).sort((a, b) => a[0] - b[0]), y + 0.041, 0.01, C.white, false, 2, 0.0006))
      }
      // White ribs that wind round it from the ground to the top.
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) {
        const line: P3[] = []
        for (let j = 0; j <= 12; j++) {
          const f = (j / 12) * FLOORS
          const a = (k / 7) * TAU + s * j * 0.115
          const n = floor(f, 0.002)
          const [x, z] = n[Math.round((((a % TAU) + TAU) % TAU) / TAU * 52) % 52]
          line.push([x, 0.004 + f * 0.0425, z])
        }
        if (line[6][2] > -0.03) g.add(tube(line, 0.0015, p.wall, 40, 5))
      }
      // The fall, from floor to floor into the pool.
      for (let f = 0; f < FLOORS - 1; f++) {
        const x = 0.034 + Math.sin(f) * 0.004
        for (let j = 0; j < 4; j++) g.add(bar([x + (j - 1.5) * 0.0032, 0.05 + f * 0.0425, 0.0585 - f * 0.0022], [x + (j - 1.5) * 0.0035, 0.008 + f * 0.0425, 0.0615 - f * 0.0022], 0.0013, j % 2 ? C.white : C.paleBlue, 5))
      }
      const top = 0.348
      g.add(feather(0.052, 0.018, 0.004, top, 9), tree(0.046, 0.022, -0.032, 0, top, [C.weed, C.leaf, C.leafLight], { seed: 5, tufts: 20, fruit: C.orange }), hedge(0.05, 0.008, 0.009, -0.004, top, 0.034, 0.1), arcade(3, 0.014, 0.03, C.white, { kind: 'round', depth: 0.004 }).translateY(top).translateX(0.044).translateZ(-0.02))
      return g.add(steps(0.034, 2, 0.003, 0.007, C.white, -0.03, 0.004, 0.062), door(0.022, 0.032, -0.028, 0.049, p.trim, C.white), tree(0.07, 0.03, -0.1, 0.05, 0.004, [C.weed, C.leaf, C.leafLight], { seed: 8, tufts: 20 }), person(-0.052, 0.078, C.coral), person(0.098, 0.068, C.signalBlue), blooms([[0.088, 0.044], [0.1, 0.05], [0.106, 0.038], [-0.075, 0.066]], 0.008, [C.coral, C.white], 0.005)) as Model
    },
  },
  picasso: {
    note: 'Tilted planes, a guitar, two eyes and a harlequin wall, for Málaga’s most famous painter.',
    build: (p) => {
      const g = body({ w: 0.26, h: 0.34, d: D, flat: true })
      const slabs = (w: number, d: number, h: number, color: string, x: number, y: number, z: number, turn: number, o = {}) => {
        const m = at(group(shard(w, d, h, color, o)), x, y, z, turn)
        g.add(m)
        return m
      }
      slabs(0.25, 0.15, 0.006, C.cream, 0, 0, 0, 0.03, { sx: 0.98, sz: 0.98 })
      const left = slabs(0.1, 0.1, 0.13, p.wall, -0.058, 0.004, -0.006, 0.2, { sx: 0.86, sz: 0.9, dx: -0.008, dy: 0.008 })
      const right = slabs(0.098, 0.1, 0.112, p.trim, 0.052, 0.004, 0, -0.22, { sx: 1.1, sz: 0.92, dx: 0.008, dy: -0.01 })
      const middle = slabs(0.07, 0.096, 0.17, C.white, -0.003, 0.004, 0.01, 0.06, { sx: 0.82, sz: 0.9, twist: 0.16 })
      const upper = slabs(0.09, 0.088, 0.092, C.violet, -0.05, 0.13, -0.012, -0.12, { sx: 0.7, sz: 0.8, dx: 0.016, dy: 0.012 })
      const crownPiece = slabs(0.086, 0.084, 0.088, p.roof, 0.05, 0.108, -0.01, 0.24, { sx: 0.74, sz: 0.76, dx: -0.014, dy: -0.014 })
      const head = slabs(0.066, 0.07, 0.094, C.signalYellow, 0.0, 0.17, -0.006, -0.2, { sx: 0.72, sz: 0.7, twist: -0.24, dy: 0.01 })
      slabs(0.034, 0.04, 0.07, C.tealDeep, -0.054, 0.216, -0.016, 0.5, { sx: 0.34, sz: 0.4, dx: 0.004, dy: 0.006 })
      slabs(0.036, 0.038, 0.06, p.wall, 0.044, 0.19, -0.014, -0.4, { sx: 0.3, sz: 0.4, dx: 0.01 })
      // Wedges that lean out between them, each with a shaded side.
      slabs(0.024, 0.05, 0.11, C.navy, -0.102, 0.004, 0.022, 0.5, { sx: 0.2, sz: 0.5, dx: 0.02 })
      slabs(0.028, 0.05, 0.094, C.signalRed, 0.102, 0.004, 0.018, -0.5, { sx: 0.25, sz: 0.5, dx: -0.02 })
      slabs(0.026, 0.03, 0.05, C.orange, 0.018, 0.004, 0.056, 0.5, { sx: 0.4, sz: 0.4, dx: -0.004, dz: -0.01 })
      // Harlequin diamonds on the left, newsprint on the right.
      for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2 === 0) left.add(at(spin(bit(0.0106, 0.0106, 0.002, [C.white, C.signalYellow, C.coral][(i + j * 2) % 3]), -0.04, 0, Math.PI / 4), (i - 2) * 0.0145 - j * 0.0012, 0.022 + j * 0.0165, 0.0507 - j * 0.00078))
      for (let k = 0; k < 7; k++) right.add(spin(bit(0.05 - (k % 3) * 0.012, 0.0016, 0.0022, C.iron, 0.012 - (k % 3) * 0.005, 0.066 + k * 0.0056, 0.0486), -0.036))
      // The guitar on the middle block: half of it seen from the side.
      const bout = curve([[0, -0.03], [0.014, -0.028], [0.0185, -0.016], [0.0135, -0.004], [0.012, 0.004], [0.015, 0.014], [0.009, 0.024], [0, 0.025]], 40)
      const half = figure(bout, 0.007, C.timber, 0, 0.001)
      const other = figure(bout.map(([x, y]): P2 => [-x * 0.82, y * 1.08 + 0.003]), 0.0045, C.ochre, 0, 0.001)
      const guitar = group(half, other)
      const neck = group(guitar, bit(0.0052, 0.052, 0.004, C.timberDark, 0, 0.05, 0.007), bit(0.0088, 0.013, 0.004, C.iron, 0.001, 0.081, 0.007), disc(0.0062, 0.002, C.iron, 0.0005, 0.004, 0.0078), bit(0.014, 0.0024, 0.003, C.iron, 0, -0.017, 0.008))
      for (let k = 0; k < 4; k++) neck.add(bit(0.0006, 0.094, 0.0006, C.white, (k - 1.5) * 0.0012, 0.03, 0.0097))
      middle.add(at(spin(neck, -0.03, 0, 0.2), 0.004, 0.066, 0.0475))
      // Two eyes that disagree, a nose, windows cut on the slant.
      const eyeOf = (r: number, iris: string, look: number) => {
        const g2 = group(at(made(new THREE.SphereGeometry(r, 16, 10), C.white), 0, 0, 0), disc(r * 0.52, 0.004, iris, look, 0, r * 0.38), disc(r * 0.26, 0.005, C.iron, look, 0, r * 0.4))
        g2.children[0].scale.set(1.5, 0.82, 0.42)
        for (const s of [-1, 1]) g2.add(tube([[-r * 1.55, 0, 0], [0, s * r * 0.98, r * 0.18], [r * 1.55, 0, 0]], r * 0.1, C.iron, 14, 5))
        return g2
      }
      head.add(at(spin(eyeOf(0.0125, C.signalBlue, 0.004), -0.14, 0, 0.2), 0.006, 0.058, 0.0305))
      upper.add(at(spin(eyeOf(0.0105, p.trim, -0.003), -0.1, 0, -0.3), 0.004, 0.056, 0.039))
      for (const [m, x, y, z, w, h, roll, c] of [[left, 0.022, 0.028, 0.0506, 0.02, 0.032, -0.1, C.signalYellow], [upper, 0.02, 0.022, 0.0428, 0.018, 0.026, 0.14, C.white], [upper, -0.02, 0.024, 0.0428, 0.013, 0.026, -0.1, C.signalYellow], [crownPiece, 0.016, 0.03, 0.0395, 0.019, 0.03, -0.18, C.white], [crownPiece, -0.017, 0.034, 0.0395, 0.014, 0.024, 0.12, C.signalYellow], [right, -0.03, 0.082, 0.0482, 0.015, 0.022, 0.08, C.white]] as const) m.add(at(spin(win(w, h, 0, 0, 0, { frame: c }), -0.06, 0, roll), x, y, z))
      right.add(at(door(0.026, 0.05, 0, 0, C.iron, C.white), 0.012, 0, 0.051), steps(0.036, 2, 0.003, 0.006, C.white, 0.012, 0, 0.052))
      // A dove on the highest point.
      const dove = group(ball(0.0075, C.white, 0, 0, 0), bead(0.0046, C.white, 0.0085, 0.0056, 0), bit(0.004, 0.0015, 0.0015, C.orange, 0.0136, 0.0052, 0))
      dove.children[0].scale.set(1.5, 0.8, 0.8)
      for (const s of [-1, 1]) dove.add(sheet((u, v) => [-0.004 + v * 0.0105 - u * 0.006, 0.003 + Math.sin(u * 1.5) * 0.012, s * u * 0.019], 6, 2, C.white))
      dove.add(sheet((u, v) => [-0.009 - u * 0.011, 0.001 + u * 0.002, (v - 0.5) * 0.013 * (0.3 + u)], 3, 2, C.white))
      return g.add(bar([0.002, 0.255, -0.004], [0.004, 0.292, -0.004], 0.0014, C.iron, 5), at(dove, 0.004, 0.298, -0.004, -0.4), person(0.088, 0.074, C.white), at(tree(0.07, 0.026, 0, 0, 0, [C.tealDeep, C.green, C.leaf], { seed: 4, tufts: 18 }), -0.112, 0.004, 0.058), pot(-0.03, 0.074, C.signalYellow)) as Model
    },
  },
  palacio: {
    note: 'Twin belfries, a ribbed blue dome, a loggia on marble columns and a double staircase.',
    build: (p) => {
      const g = body({ w: 0.29, h: 0.3, d: D, flat: true })
      const [B, Z] = [0.016, 0.034]
      g.add(rbox(0.29, B, 0.13, C.stone, 0, B / 2, -0.026, 0.002), rbox(0.24, 0.146, 0.1, p.wall, 0, B + 0.073, -0.036, 0.002), at(cornice(0.24, 0.1, 0, p.trim), 0, B + 0.142, -0.036), bit(0.243, 0.0045, 0.104, p.trim, 0, B + 0.07, -0.036))
      for (const s of [-1, 1]) g.add(balustrade(0.052, s * 0.058, B + 0.153, 0.012, p.wall, 0, 0.015))
      // The middle: a loggia below, a balcony and tall windows above, a pediment with the family's arms.
      g.add(rbox(0.1, 0.156, 0.03, p.wall, 0, B + 0.078, 0.016, 0.002), at(arcade(3, 0.031, 0.066, p.wall, { back: C.timberDark, columns: C.white, trim: p.trim, depth: 0.01 }), 0, B, Z + 0.008), bit(0.106, 0.004, 0.028, p.trim, 0, B + 0.069, Z + 0.002), balustrade(0.1, 0, B + 0.071, Z + 0.012, p.wall, 0, 0.014))
      for (const x of [-0.031, 0, 0.031]) g.add(arch(0.019, 0.046, C.glass, x, B + 0.076, 0.0315, 0.004), trimmed({ x, y: B + 0.076, w: 0.019, h: 0.046 }, 0.0028, p.trim, 0.0325), bit(0.0014, 0.044, 0.003, p.trim, x, B + 0.098, 0.0335))
      for (const x of [-0.0465, -0.0155, 0.0155, 0.0465]) g.add(column(0.07, 0.0026, C.white, x, B + 0.074, 0.036, 8))
      g.add(at(cornice(0.1, 0.03, 0, p.trim), 0, B + 0.15, 0.018), at(pierced(0, 0, 0.012, p.wall, [], [[-0.05, 0], [0.05, 0], [0.034, 0.012], [0.022, 0.014], [0.012, 0.028], [0, 0.034], [-0.012, 0.028], [-0.022, 0.014], [-0.034, 0.012]]), 0, B + 0.161, 0.028), tube([[-0.05, 0.001, 0], [-0.034, 0.013, 0], [-0.022, 0.015, 0], [-0.012, 0.029, 0], [0, 0.035, 0], [0.012, 0.029, 0], [0.022, 0.015, 0], [0.034, 0.013, 0], [0.05, 0.001, 0]], 0.0018, p.trim, 40, 5).translateY(B + 0.161).translateZ(0.034))
      g.add(disc(0.0092, 0.004, p.roof, 0, B + 0.176, 0.035), at(made(new THREE.TorusGeometry(0.0096, 0.0014, 5, 20), C.ochre), 0, B + 0.176, 0.036), bit(0.008, 0.0015, 0.0015, C.ochre, 0, B + 0.176, 0.0375), bit(0.0015, 0.009, 0.0015, C.ochre, 0, B + 0.176, 0.0375), scroll(0.0052, p.trim, -0.019, B + 0.17, 0.0345, 1, 0.001), scroll(0.0052, p.trim, 0.019, B + 0.17, 0.0345, -1, 0.001))
      for (const [x, y] of [[-0.05, 0.164], [0.05, 0.164], [0, 0.197]]) g.add(urn(0.013, p.trim, x, B + y, 0.028))
      // Wings: tall windows with little gables, and iron balconies.
      for (const x of [-0.071]) for (const s of [1, -1]) for (const [y, h] of [[0.02, 0.034], [0.084, 0.042]] as const) g.add(win(0.017, h, s * x, B + y + h / 2, 0.0145, { frame: p.trim, grille: y < 0.05 ? C.iron : undefined }), at(pierced(0, 0, 0.004, p.trim, [], [[-0.0125, 0], [0.0125, 0], [0, 0.0072]]), s * x, B + y + h + 0.006, 0.0165))
      for (const s of [-1, 1]) g.add(balcony(0.028, s * 0.071, B + 0.08, 0.014, C.iron, 0.014))
      // Towers with a clock, a belfry open on all sides and a tiled dome.
      for (const s of [-1, 1]) {
        const x = s * 0.112
        g.add(rbox(0.046, 0.184, 0.054, p.wall, x, B + 0.092, -0.006, 0.002), at(cornice(0.046, 0.054, 0, p.trim, 0.9), x, B + 0.182, -0.006), bit(0.0485, 0.004, 0.0565, p.trim, x, B + 0.07, -0.006))
        for (const [dx, c] of [[-0.0205, p.trim], [0.0205, p.trim]] as const) for (let k = 0; k < 14; k++) g.add(bit(k % 2 ? 0.0062 : 0.0044, 0.0088, 0.0024, c, x + dx, B + 0.008 + k * 0.0128, 0.0218))
        g.add(win(0.016, 0.032, x, B + 0.038, 0.0215, { frame: p.trim, grille: C.iron }), arch(0.016, 0.042, C.glass, x, B + 0.086, 0.022, 0.003), trimmed({ x, y: B + 0.086, w: 0.016, h: 0.042 }, 0.0026, p.trim, 0.0225), balcony(0.026, x, B + 0.082, 0.022, C.iron, 0.011), disc(0.0088, 0.003, C.white, x, B + 0.156, 0.022), at(made(new THREE.TorusGeometry(0.0092, 0.0012, 5, 20), C.ochre), x, B + 0.156, 0.0232), bit(0.0009, 0.006, 0.001, C.iron, x, B + 0.159, 0.0242), bit(0.0045, 0.0009, 0.001, C.iron, x + 0.002, B + 0.156, 0.0242))
        const belfry = group(bit(0.026, 0.034, 0.026, C.timberDark, 0, 0.017, 0))
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2
          belfry.add(at(pierced(0.038, 0.038, 0.005, p.wall, [{ x: 0, y: 0.005, w: 0.017, h: 0.028 }]), Math.sin(a) * 0.0165, 0, Math.cos(a) * 0.0165, a), at(trimmed({ x: 0, y: 0.005, w: 0.017, h: 0.028 }, 0.0022, p.trim, 0), Math.sin(a) * 0.0195, 0.005, Math.cos(a) * 0.0195, a), column(0.036, 0.0022, C.white, Math.sin(a + 0.785) * 0.0275, 0, Math.cos(a + 0.785) * 0.0275, 7))
        }
        g.add(at(belfry, x, B + 0.193, -0.006), lathe([[0, 0], [0.007, 0], [0.0052, 0.004], [0.0036, 0.009], [0, 0.011]], C.ochre, x, B + 0.204, 0.0075, 10), at(cornice(0.038, 0.038, 0, p.trim, 0.8), x, B + 0.23, -0.006), cupola(0.0205, p.roof, p.trim, x, B + 0.239, -0.006, { tall: 1.15, ribs: 8 }))
      }
      // The great dome in the middle.
      g.add(rbox(0.07, 0.016, 0.07, p.wall, 0, B + 0.16, -0.036, 0.002), cupola(0.033, p.roof, p.trim, 0, B + 0.167, -0.036, { tall: 1.06, drum: 0.026, wall: p.wall, ribs: 12 }))
      // Two flights of steps meet at the door, over a small fountain, between clipped box and lemons.
      for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
        const a = 0.2 + k * 0.28
        g.add(at(bit(0.012, B - k * 0.0031, 0.026, k % 2 ? C.white : C.cream), s * (0.012 + Math.sin(a) * 0.036), (B - k * 0.0031) / 2, Z + 0.03 + (1 - Math.cos(a)) * 0.022, s * a * 0.7))
      }
      g.add(bit(0.03, B, 0.02, C.white, 0, B / 2, Z + 0.026), balustrade(0.03, 0, B, Z + 0.037, p.wall, 0, 0.011), lathe([[0.012, 0], [0.013, 0.005], [0.011, 0.006]], C.stone, 0, 0, F + 0.004, 14), lathe([[0.0115, 0.0046], [0, 0.0048]], C.waterBody, 0, 0, F + 0.004, 14), bead(0.003, C.ochre, 0, 0.011, F - 0.006))
      for (const s of [-1, 1]) g.add(hedge(0.05, 0.009, 0.009, s * 0.1, 0, F - 0.004, 0, 3), hedge(0.03, 0.009, 0.009, s * 0.126, 0, F - 0.024, Math.PI / 2, 5), cypress(0.07, s * 0.09, 0.056), urn(0.016, C.white, s * 0.066, 0, F - 0.006, C.signalRed), statue(0.022, C.white, s * 0.0465, B + 0.0, Z + 0.024))
      return g.add(azulejos(0.05, 0.0105, -0.09, B + 0.008, 0.0145, p.roof), azulejos(0.05, 0.0105, 0.09, B + 0.008, 0.0145, p.roof), bulb(0.003, C.lampWarm, -0.05, B + 0.05, Z + 0.016), bulb(0.003, C.lampWarm, 0.05, B + 0.05, Z + 0.016)) as Model
    },
  },
}

const cafes: Record<string, Redone> = {
  azotea: {
    note: 'A rounded corner house with three terraces, a pool on the edge and the port lights below.',
    build: (p) => {
      const g = body({ w: 0.25, h: 0.27, d: 0.15, flat: true })
      const shape = (w: number, d: number, x: number, r = 0.044): P2[] => {
        const out: P2[] = [[x - w / 2, -d / 2], [x + w / 2, -d / 2], [x + w / 2, d / 2 - r]]
        for (let k = 1; k < 12; k++) out.push([x + w / 2 - r + Math.cos((k / 12) * 1.5708) * r, d / 2 - r + Math.sin((k / 12) * 1.5708) * r])
        out.push([x + w / 2 - r, d / 2])
        for (let k = 1; k < 10; k++) out.push([x + w / 2 - r - (k / 10) * (w - r), d / 2])
        return [...out, [x - w / 2, d / 2]]
      }
      const faced = (w: number, d: number, x: number, y: number, h: number, floors: number) => {
        const wall = shape(w, d, x)
        g.add(plate(wall, h, p.wall, y, 0.001))
        const face = wall.slice(3)
        for (let f = 0; f < floors; f++) {
          const m = y + (h / floors) * (f + 0.5)
          g.add(round(face, (k) => (k % 2 ? group(glassy(0.0098, (h / floors) * 0.6, 0.004, 0, m, 0, 0, (k + f) % 3 === 0), bit(0.0118, 0.0018, 0.005, p.trim, 0, m + (h / floors) * 0.32, 0), bit(0.0118, 0.0018, 0.005, p.trim, 0, m - (h / floors) * 0.32, 0)) : bit(0.0032, h / floors, 0.007, p.trim, 0, m, 0))))
          g.add(plate(shape(w + 0.007, d + 0.007, x), 0.0036, p.wall, y + (h / floors) * (f + 1) - 0.002, 0.001))
        }
        g.add(rail(shape(w - 0.002, d - 0.002, x), y + h, 0.012, C.paleBlue, true, 1, 0.0008), plate(shape(w - 0.006, d - 0.006, x), 0.0018, C.timber, y + h + 0.0006, 0))
      }
      faced(0.22, 0.14, 0, 0.05, 0.088, 2)
      faced(0.15, 0.112, -0.034, 0.139, 0.044, 1)
      faced(0.082, 0.084, -0.066, 0.184, 0.034, 1)
      // Shops under arches, and the way up.
      g.add(plate(shape(0.21, 0.13, 0), 0.05, C.timberDark, 0, 0), at(arcade(5, 0.036, 0.05, p.wall, { back: C.glass, trim: p.trim, columns: C.cream, depth: 0.008 }), -0.02, 0, 0.069), at(arcade(2, 0.036, 0.05, p.wall, { back: C.glass, trim: p.trim, depth: 0.008 }), 0.108, 0, 0.002, Math.PI / 2), column(0.05, 0.0035, C.cream, 0.099, 0, 0.056))
      for (const x of [-0.092, -0.056, -0.02, 0.016, 0.052]) g.add(bulb(0.0026, C.lampWarm, x, 0.046, 0.078), pot(x + 0.018, 0.086, C.coral, 0.6))
      // First terrace: a pool that runs over its edge, sunbeds, a bar.
      const t1 = 0.14
      g.add(plate(curve([[0.05, 0.012], [0.082, 0.006], [0.1, 0.024], [0.092, 0.048], [0.066, 0.06], [0.05, 0.046]], 36), 0.006, p.wall, t1), plate(curve([[0.054, 0.016], [0.081, 0.01], [0.097, 0.026], [0.089, 0.046], [0.066, 0.056], [0.054, 0.044]], 36), 0.0036, C.waterBody, t1 + 0.004), person(0.074, 0.03, C.coral, t1 - 0.012), chip(0.018, 0.003, 0.008, p.roof, 0.026, t1 + 0.008, 0.06), chip(0.018, 0.003, 0.008, p.roof, 0.0, t1 + 0.008, 0.06), parasol(0.013, 0.057, p.roof, C.white, t1, 0.62), feather(0.055, 0.094, -0.03, t1, 7))
      // Second terrace: tables under a pergola with a vine.
      const t2 = 0.185
      for (const x of [-0.018, 0.034]) for (const z of [-0.036, 0.044]) g.add(bar([x, t2, z], [x, t2 + 0.036, z], 0.0016, p.trim, 6))
      for (let k = 0; k < 10; k++) g.add(bit(0.0024, 0.003, 0.092, p.trim, -0.022 + k * 0.0066, t2 + 0.038, 0.004))
      const random = rand(6)
      for (let k = 0; k < 44; k++) g.add(bead(0.003 + random() * 0.0024, [C.leaf, C.weed, C.berry, C.leafLight][k % 4], -0.024 + random() * 0.064, t2 + 0.0405 + random() * 0.002, -0.036 + random() * 0.084))
      g.add(at(table(0, 0, C.white, p.roof), 0.008, t2, 0.024, 0, 0.7), at(table(0, 0, C.white, p.roof), 0.008, t2, -0.012, 0, 0.7), person(0.03, 0.012, C.white, t2), farolillo(-0.005, t2 + 0.029, 0.034, C.lampAmber, 0.0045), farolillo(0.022, t2 + 0.029, 0.034, C.lampRed, 0.0045))
      // The top: the bar itself, its shelves lit from behind, and the sign.
      const t3 = 0.219
      g.add(rbox(0.05, 0.012, 0.012, C.timberDark, -0.068, t3 + 0.006, 0.012, 0.002), bit(0.052, 0.0016, 0.014, C.white, -0.068, t3 + 0.0125, 0.012), rbox(0.056, 0.032, 0.006, p.trim, -0.068, t3 + 0.016, -0.026, 0.001), lamplight(0.05, 0.022, 0.002, C.lampAmber, -0.068, t3 + 0.017, -0.0225, 0.8), person(-0.074, -0.008, C.white, t3), person(-0.052, 0.028, p.roof, t3), sheet((u, v) => [-0.068 + (u - 0.5) * 0.078, t3 + 0.044 + Math.sin(u * Math.PI) * 0.006, -0.008 + (v - 0.5) * 0.056], 10, 1, p.roof))
      for (let k = 0; k < 13; k++) g.add(lathe([[0.0011, 0], [0.0011, 0.004], [0.0005, 0.0065]], [C.green, C.signalRed, C.white, C.orange][k % 4], -0.091 + k * 0.0038, t3 + 0.008 + (k % 2) * 0.0095, -0.02, 5))
      for (const x of [-0.104, -0.032]) g.add(bar([x, t3, -0.03], [x, t3 + 0.044, -0.03], 0.0014, C.iron, 5), bar([x, t3, 0.016], [x, t3 + 0.044, 0.016], 0.0014, C.iron, 5))
      for (let k = 0; k < 7; k++) g.add(lamplight(0.0068, k % 3 ? 0.0085 : 0.0105, 0.0024, k % 2 ? C.lampRed : C.lampWarm, -0.095 + k * 0.0095, t3 + 0.056, 0.02, 1.2))
      g.add(bit(0.068, 0.0012, 0.0012, C.iron, -0.067, t3 + 0.049, 0.019), string([-0.03, t3 + 0.04, 0.03], [0.104, t1 + 0.052, 0.05], 13, [C.lampWarm], 0.0025, 0.016), bar([0.104, t1, 0.03], [0.104, t1 + 0.052, 0.05], 0.0012, C.iron, 5))
      return g.add(person(0.02, 0.096, C.violet), person(-0.07, 0.098, C.signalYellow), at(table(0, 0, C.white, p.roof), -0.036, 0, 0.1, 0, 0.85), at(table(0, 0, C.white, p.roof), 0.064, 0, 0.098, 0, 0.85)) as Model
    },
  },
  muelle: {
    note: 'White sails stretched from masts over a glass hall, like the ones on Muelle Uno.',
    build: (p) => {
      const g = body({ w: 0.27, h: 0.17, d: 0.15, flat: true })
      // A deck of boards on piles, with a glass rail and steps to the water.
      g.add(bit(0.26, 0.006, 0.19, C.timberDark, 0, 0.007, 0.012))
      for (let k = 0; k < 30; k++) g.add(bit(0.0076, 0.0022, 0.19, k % 4 ? C.timber : C.brick, -0.1257 + k * 0.00867, 0.0108, 0.012))
      for (let k = 0; k < 7; k++) g.add(lathe([[0.004, 0], [0.004, 0.008]], C.iron, -0.12 + k * 0.04, 0, 0.1, 7))
      const line: P2[] = [[-0.128, -0.03], [-0.128, 0.106], [-0.03, 0.106]]
      for (const [a, b] of [[line[0], line[1]], [line[1], line[2]], [[0.03, 0.106], [0.128, 0.106]], [[0.128, 0.106], [0.128, -0.03]]] as P2[][]) for (let k = 0; k <= 6; k++) {
        const [x, z] = [a[0] + ((b[0] - a[0]) * k) / 6, a[1] + ((b[1] - a[1]) * k) / 6]
        g.add(bit(0.0015, 0.016, 0.0015, p.trim, x, 0.02, z))
        if (k < 6) g.add(at(bit(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6 - 0.003, 0.0105, 0.001, C.paleBlue), x + (b[0] - a[0]) / 12, 0.0195, z + (b[1] - a[1]) / 12, a[0] === b[0] ? Math.PI / 2 : 0))
      }
      g.add(steps(0.052, 3, 0.0035, 0.007, C.timber, 0, 0, 0.104))
      // The hall: curved in plan, slim mullions, tables lit inside, a planted roof.
      const hall = curve([[-0.108, -0.066], [0, -0.072], [0.108, -0.066], [0.112, -0.01], [0.06, 0.018], [0, 0.026], [-0.06, 0.018], [-0.112, -0.01]], 60)
      g.add(plate(inset(hall, 0.006), 0.062, C.timberDark, 0.012, 0), round(hall, (k) => group(glassy(0.0082, 0.052, 0.002, 0, 0.04, 0, 0, k % 3 === 0), bit(0.0014, 0.062, 0.0036, p.trim, 0.0052, 0.043, 0), bit(0.0095, 0.0014, 0.0034, p.trim, 0, 0.048, 0))), plate(hall.map(([x, z]): P2 => [x * 1.05, z * 1.09 + 0.003]), 0.0062, p.wall, 0.074), plate(inset(hall, 0.005), 0.002, C.grass, 0.0795, 0))
      for (let k = 0; k < 7; k++) g.add(lathe([[0, 0], [0.0048, 0], [0.0018, 0.006], [0, 0.007]], C.lampAmber, -0.078 + k * 0.026, 0.058, 0.0235 - Math.abs(k - 3) * 0.0032, 8), lamplight(0.012, 0.009, 0.0014, C.lampWarm, -0.078 + k * 0.026, 0.05, 0.0215 - Math.abs(k - 3) * 0.0034, 0.9))
      // Three sails: each a sheet pulled tight between two high corners and two low ones.
      const sail = (x: number, w: number, d: number, low: number, high: number, turn: number, color: string) => {
        const corner: P3[] = [[-w / 2, high, -d * 0.4], [w / 2, low, -d * 0.52], [w / 2 + 0.008, high * 0.86, d * 0.5], [-w / 2 - 0.006, low, d * 0.56]]
        const at4 = (u: number, v: number): P3 => {
          const [a, b, c, e] = corner
          const pull = 0.13 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)
          const side = (q: number) => 0.16 * Math.sin(Math.PI * q)
          const us = u + (0.5 - u) * side(v)
          const vs = v + (0.5 - v) * side(u)
          return [0, 1, 2].map((i) => (a[i] * (1 - us) + b[i] * us) * (1 - vs) + (e[i] * (1 - us) + c[i] * us) * vs - (i === 1 ? pull * 0.04 : 0)) as P3
        }
        const s = group(sheet(at4, 14, 14, color))
        for (const edge of [(t: number) => at4(t, 0), (t: number) => at4(1, t), (t: number) => at4(t, 1), (t: number) => at4(0, t)]) s.add(tube([...Array(9)].map((_, k) => edge(k / 8)), 0.0013, p.trim, 16, 5))
        for (const k of [0, 2]) {
          const [cx, cy, cz] = corner[k]
          s.add(bar([cx * 0.96, 0, cz], [cx * 1.12, cy + 0.03, cz * 1.05], 0.0024, C.white, 7), bar([cx * 1.12, cy + 0.03, cz * 1.05], [cx, cy, cz], 0.0008, C.iron, 4), bead(0.0032, p.roof, cx * 1.12, cy + 0.032, cz * 1.05), bar([cx * 1.12, cy + 0.03, cz * 1.05], [cx * 1.5, 0, cz * 1.2], 0.0007, C.iron, 4))
        }
        for (let k = 1; k < 5; k++) s.add(tube([...Array(7)].map((_, j): P3 => {
          const [a, b, c] = at4(k / 5, j / 6)
          return [a, b + 0.0006, c]
        }), 0.0006, C.gullGrey, 12, 4))
        g.add(at(s, x, 0.012, 0.044, turn))
      }
      sail(-0.078, 0.086, 0.094, 0.062, 0.118, 0.12, p.wall)
      sail(0.004, 0.092, 0.098, 0.078, 0.146, -0.04, p.wall)
      sail(0.084, 0.082, 0.094, 0.06, 0.122, -0.14, p.wall)
      // Dinner outside.
      for (const [x, z] of [[-0.098, 0.052], [-0.054, 0.066], [0.052, 0.066], [0.098, 0.05], [-0.082, 0.088], [0.08, 0.088]]) g.add(at(table(0, 0, C.white, p.roof), x, 0.012, z, 0.3, 0.85))
      return g.add(person(-0.03, 0.06, C.iron, 0.012), person(0.03, 0.084, C.berry, 0.012), person(-0.066, 0.07, C.white, 0.012), person(0.112, 0.068, C.signalYellow, 0.012), pot(-0.034, 0.1, C.white, 0.9, 0.012), pot(0.034, 0.1, C.white, 0.9, 0.012), at(hedge(0.07, 0.007, 0.012, 0, 0, 0), 0, 0.081, -0.046), feather(0.11, -0.12, -0.036, 0.01, 5), feather(0.095, 0.12, -0.04, 0.01, 8)) as Model
    },
  },
  balneario: {
    note: 'Domed pavilions, a pergola of white columns and striped cabins, after the Baños del Carmen.',
    build: (p) => {
      const g = body({ w: 0.29, h: 0.2, d: 0.15, flat: false })
      g.add(rbox(0.29, 0.009, 0.2, C.stone, 0, 0.0045, 0.012, 0.002))
      for (let i = 0; i < 17; i++) for (let j = 0; j < 5; j++) g.add(bit(0.0156, 0.0012, 0.0156, (i + j) % 2 ? C.white : p.trim, (i - 8) * 0.0166, 0.0095, 0.03 + j * 0.0166))
      const Y = 0.009
      // Two long wings behind arcades, under real tiles.
      for (const s of [-1, 1]) {
        g.add(rbox(0.086, 0.062, 0.06, p.wall, s * 0.082, Y + 0.031, -0.044, 0.002), at(arcade(4, 0.0205, 0.056, p.wall, { back: C.tealDeep, columns: C.white, trim: p.trim, depth: 0.007 }), s * 0.081, Y, -0.006), bit(0.092, 0.0035, 0.022, p.wall, s * 0.081, Y + 0.058, -0.008), at(gable(0.086, 0.068, 0.022, 0, p.roof, C.roofTile, 0.006), s * 0.082, Y + 0.0615, -0.042))
        for (let k = 0; k < 4; k++) g.add(door(0.0105, 0.034, s * 0.081 + (k - 1.5) * 0.0205, -0.0135, k % 2 ? p.trim : C.coral, C.white))
        // A round pavilion at each end.
        const x = s * 0.128
        g.add(lathe([[0.024, 0], [0.024, 0.004]], C.white, x, Y, 0.012, 20), cupola(0.0205, p.trim, C.white, x, Y + 0.056, 0.012, { tall: 0.92, ribs: 8 }), lathe([[0.02, 0], [0.0245, 0.002], [0.0245, 0.006], [0.021, 0.008]], C.white, x, Y + 0.049, 0.012, 24))
        for (let k = 0; k < 8; k++) g.add(column(0.046, 0.0021, C.white, x + Math.cos((k / 8) * TAU) * 0.0195, Y + 0.004, 0.012 + Math.sin((k / 8) * TAU) * 0.0195, 7))
        g.add(statue(0.026, C.gullGrey, x, Y + 0.004, 0.012))
      }
      // The main hall: a great arch with a fan of glass, a clock, a dome with a lantern.
      g.add(rbox(0.076, 0.094, 0.078, p.wall, 0, Y + 0.047, -0.032, 0.002), at(pierced(0.078, 0.096, 0.008, p.wall, [{ x: 0, y: 0, w: 0.042, h: 0.074 }]), 0, Y, 0.01), bit(0.05, 0.08, 0.002, C.glass, 0, Y + 0.04, 0.005), trimmed({ x: 0, y: Y, w: 0.042, h: 0.074 }, 0.0036, p.trim, 0.0145))
      for (let k = 0; k <= 6; k++) {
        const a = (k / 6) * Math.PI
        g.add(bar([Math.cos(a) * 0.006, Y + 0.053 + Math.sin(a) * 0.006, 0.0085], [Math.cos(a) * 0.0205, Y + 0.053 + Math.sin(a) * 0.0205, 0.0085], 0.0009, C.white, 5))
      }
      g.add(tube([...Array(9)].map((_, k): P3 => [Math.cos((k / 8) * Math.PI) * 0.0125, Y + 0.053 + Math.sin((k / 8) * Math.PI) * 0.0125, 0.0088]), 0.0009, C.white, 16, 5), bit(0.042, 0.0022, 0.003, C.white, 0, Y + 0.052, 0.0088), door(0.024, 0.046, 0, 0.0075, p.trim, C.white))
      for (const s of [-1, 1]) g.add(column(0.088, 0.0036, C.white, s * 0.0285, Y, 0.017), column(0.088, 0.0036, C.white, s * 0.0365, Y, 0.017), urn(0.013, p.trim, s * 0.034, Y + 0.106, 0.008), scroll(0.0068, p.trim, s * 0.025, Y + 0.113, 0.0125, s, 0.0012))
      g.add(at(cornice(0.078, 0.08, 0, C.white), 0, Y + 0.093, -0.03), at(pierced(0, 0, 0.008, p.wall, [], [[-0.026, 0], [0.026, 0], [0.02, 0.012], [0.012, 0.015], [0.009, 0.024], [0, 0.028], [-0.009, 0.024], [-0.012, 0.015], [-0.02, 0.012]]), 0, Y + 0.103, 0.008), disc(0.0078, 0.003, C.white, 0, Y + 0.117, 0.013), at(made(new THREE.TorusGeometry(0.0082, 0.0012, 5, 18), p.trim), 0, Y + 0.117, 0.0142), bit(0.0009, 0.0056, 0.001, C.iron, 0, Y + 0.1195, 0.0152), bit(0.0046, 0.0009, 0.001, C.iron, 0.002, Y + 0.117, 0.0152), cupola(0.029, p.trim, C.white, 0, Y + 0.103, -0.034, { tall: 0.95, drum: 0.018, wall: p.wall, ribs: 12 }))
      // The pergola by the water, and a row of striped cabins.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) g.add(column(0.036, 0.0024, C.white, s * (0.044 + k * 0.026), Y, 0.044, 8), column(0.036, 0.0024, C.white, s * (0.044 + k * 0.026), Y, 0.07, 8))
        g.add(bit(0.086, 0.003, 0.004, C.white, s * 0.083, Y + 0.0375, 0.044), bit(0.086, 0.003, 0.004, C.white, s * 0.083, Y + 0.0375, 0.07))
        for (let k = 0; k < 12; k++) g.add(bit(0.0026, 0.003, 0.038, C.timber, s * (0.044 + k * 0.0072), Y + 0.0405, 0.057))
        const random = rand(s + 4)
        for (let k = 0; k < 26; k++) g.add(bead(0.0028 + random() * 0.002, [C.leaf, C.berry, C.weed, C.coral][k % 4], s * (0.044 + random() * 0.08), Y + 0.0425, 0.042 + random() * 0.03))
        for (const x of [0.057, 0.1]) g.add(at(table(0, 0, C.white, p.trim), s * x, Y, 0.057, 0, 0.8))
        for (let k = 0; k < 3; k++) {
          const x = s * (0.096 + k * 0.0175)
          for (let j = 0; j < 5; j++) g.add(bit(0.003, 0.026, 0.014, j % 2 ? C.white : [C.coral, p.trim, C.signalYellow][k], x + (j - 2) * 0.003, Y + 0.013, 0.094))
          g.add(lathe([[0.0115, 0], [0, 0.011]], [C.coral, p.trim, C.signalYellow][k], x, Y + 0.026, 0.094, 4), bead(0.0016, C.ochre, x, Y + 0.0375, 0.094))
        }
      }
      g.add(balustrade(0.056, -0.05, Y, 0.108, C.white, 0, 0.012), balustrade(0.056, 0.05, Y, 0.108, C.white, 0, 0.012), steps(0.036, 3, 0.003, 0.006, C.white, 0, 0, 0.11), flag(-0.034, Y + 0.12, -0.034, 0.05, 0.02, C.signalRed, C.signalYellow), flag(0.034, Y + 0.12, -0.034, 0.05, 0.02, C.white, C.green))
      return g.add(feather(0.12, -0.142, -0.03, 0, 4), feather(0.13, 0.144, -0.03, 0, 9), person(0.012, 0.06, C.signalYellow, Y), person(-0.02, 0.09, C.coral, Y), person(0.03, 0.094, p.trim, Y)) as Model
    },
  },
}
export const FINER: Record<string, Record<string, Redone & { id?: string }>> = { homes, cafes }
void [cyl, glow, opening, tree]
