// The eight great sights of Málaga, drawn again: each still grows through three stages.
import * as THREE from 'three/webgpu'
import { ball, bar, bulb, rand, rbox } from '../kit'
import { C } from '../style'
import {
  arcade, balustrade, bead, bit, blooms, column, cornice, crown, cupola, curve, cypress, feather, figure, flag, gable, glassy, hedge, land, lathe, made, opening, oval, pierced, pine, plate, rail, sheet, slope, statue, steps, tree, trimmed, tube, urn,
  type P2, type P3,
} from './fine'
import { at, azulejos, body, group, lamplight, person, string, type Model, type Paint } from './parts'

type Redone = { note?: string; build: (p: Paint, stage?: number) => Model }
const TAU = Math.PI * 2
const smooth = (t: number): number => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }
const folk = (x: number, z: number, color: string, y = 0, s = 0.72): Model => at(person(0, 0, color), x, y, z, 0, s)
const GREENS = [C.weed, C.leaf, C.leafLight]
const tilt = <T extends THREE.Object3D>(o: T, x: number, y = 0, z = 0): T => { o.rotation.set(x, y, z); return o }

// A window with a moulded frame, a sill and glazing bars; it hangs on a wall whose face is at z.
const window_ = (w: number, h: number, x: number, y: number, z: number, frame: string, kind: 'round' | 'flat' | 'moor' = 'flat', late = false): Model => at(group(
  figure(opening(w, h, kind), 0.0012, late ? C.lampAmber : C.glass, 0.0002, 0), trimmed({ x: 0, w, h, kind }, w * 0.16, frame, 0.0008, 0.0024), bit(w * 1.5, h * 0.06, 0.0045, frame, 0, -h * 0.02, 0.0012), bit(w * 0.08, h * 0.94, 0.0012, frame, 0, h * 0.47, 0.001), bit(w * 0.92, h * 0.035, 0.0012, frame, 0, h * 0.52, 0.001),
), x, y, z)
const portal = (w: number, h: number, x: number, y: number, z: number, wood: string, frame: string, kind: 'round' | 'moor' = 'round'): Model => {
  const g = group(figure(opening(w, h, kind), 0.0016, wood, 0.0002, 0), trimmed({ x: 0, w, h, kind }, w * 0.12, frame, 0.0012, 0.0036), trimmed({ x: 0, w: w * 1.26, h: h * 1.06, kind }, w * 0.07, frame, 0.0006, 0.0024), bit(w * 0.03, h * 0.9, 0.0018, C.iron, 0, h * 0.45, 0.0008))
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.add(bead(w * 0.03, C.ochre, s * w * 0.2, h * (0.14 + k * 0.16), 0.0014))
  return at(g, x, y, z)
}
// A tiled roof of four slopes, meeting at a point.
const tent = (w: number, d: number, rise: number, x: number, y: number, z: number, color: string, dark: string, gap = 0.0085): Model => {
  const g = group()
  for (const [long, deep, turn] of [[w, d, 0], [d, w, Math.PI / 2], [w, d, Math.PI], [d, w, -Math.PI / 2]] as const) {
    const side = group(sheet((u, v) => [(u - 0.5) * long * (1 - v), rise * v - 0.001, (deep / 2) * (1 - v)], 1, 1, dark))
    const n = Math.max(3, Math.round(long / gap))
    for (let k = 0; k <= n; k++) {
      const t = k / n - 0.5
      const up = Math.max(0.02, 1 - Math.abs(t) * 2)
      side.add(tube([[t * long, 0, deep / 2], [t * long, rise * up, (deep / 2) * (1 - up)]], gap * 0.3, k % 5 === 2 ? dark : color, 1, 5))
    }
    g.add(at(side, 0, 0, 0, turn))
  }
  return at(g.add(bead(gap * 0.5, color, 0, rise + 0.001, 0), lathe([[0.0012, 0], [0.0004, gap * 1.6]], C.iron, 0, rise, 0, 5)) as Model, x, y, z)
}
// Battlements along a wall top, each with its little cap.
const teeth = (long: number, y: number, z: number, color: string, cap: string, s = 1): Model => {
  const g = group()
  const n = Math.max(2, Math.round(long / (0.0125 * s)))
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n - 0.5) * long
    g.add(bit(0.0068 * s, 0.0085 * s, 0.0052 * s, color, x, y + 0.0042 * s, z), at(made(new THREE.ConeGeometry(0.0052 * s, 0.0042 * s, 4).rotateY(Math.PI / 4), cap), x, y + 0.0105 * s, z))
  }
  return g
}
const stonework = (w: number, h: number, z: number, tone: string, seed: number, much = 1): Model => {
  const color = tone === C.clay ? C.stone : tone
  const random = rand(seed)
  const g = group()
  for (let k = 0; k < Math.min(60, w * h * 5200 * much); k++) g.add(bit(0.005 + random() * 0.005, 0.0028, 0.0012, color, (random() - 0.5) * (w - 0.012), 0.004 + Math.floor((random() * (h - 0.008)) / 0.0044) * 0.0044, z))
  return g
}
const rampart = (a: P3, b: P3, h: number, color: string, mark: string, seed = 1, thick = 0.013): Model => {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2])
  const parts = Math.max(1, Math.round(Math.abs(b[1] - a[1]) / 0.009))
  const g = group()
  for (let k = 0; k < parts; k++) {
    const y = a[1] + ((b[1] - a[1]) * (k + 0.5)) / parts
    const piece = group(bit(long / parts + 0.0008, h + Math.min(0.03, y), thick, color, 0, (h - Math.min(0.03, y)) / 2, 0), bit(long / parts, 0.0026, thick + 0.0028, mark, 0, h - 0.0038, 0), teeth(long / parts, h, thick / 2 - 0.0028, color, mark, 0.9), stonework(long / parts, h - 0.008, thick / 2 + 0.0002, mark, seed + k))
    const t = (k + 0.5) / parts
    g.add(at(piece, a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t, -Math.atan2(b[2] - a[2], b[0] - a[0])))
  }
  return g
}
const keep = (w: number, h: number, x: number, y: number, z: number, color: string, mark: string, o: { turn?: number; seed?: number; slits?: boolean; d?: number } = {}): Model => {
  const { turn = 0, seed = 3, slits = true, d = w } = o
  const g = group(bit(w, h + Math.min(0.03, y), d, color, 0, (h - Math.min(0.03, y)) / 2, 0), bit(w + 0.0036, 0.003, d + 0.0036, mark, 0, h - 0.004, 0), bit(w + 0.002, 0.0022, d + 0.002, mark, 0, h * 0.6, 0), stonework(w, h * 0.96, d / 2 + 0.0002, mark, seed, 0.8), at(stonework(d, h * 0.96, w / 2 + 0.0002, mark, seed + 9, 0.8), 0, 0, 0, Math.PI / 2))
  for (let k = 0; k < 4; k++) g.add(at(teeth(k % 2 ? d : w, h, (k % 2 ? w : d) / 2 - 0.0026, color, mark, 0.9), 0, 0, 0, (k * Math.PI) / 2))
  for (const [sx, sz] of [[-1, 1], [1, 1], [1, -1]]) for (let k = 0; k < Math.floor(h / 0.009); k++) g.add(bit(k % 2 ? 0.0066 : 0.0045, 0.0052, k % 2 ? 0.0045 : 0.0066, mark, sx * (w / 2 - 0.0016), 0.004 + k * 0.009, sz * (d / 2 - 0.0016)))
  if (slits) g.add(figure(opening(0.0056, 0.0135, 'moor'), 0.001, C.iron, 0, 0), trimmed({ x: 0, w: 0.0056, h: 0.0135, kind: 'moor' }, 0.0014, mark, 0.0006, 0.002)), g.children.slice(-2).forEach((m) => { m.position.y = h * 0.7; m.position.z += d / 2 })
  return at(g, x, y, z, turn)
}
const torch = (x: number, y: number, z: number, r = 0.0032): Model => group(bar([x, y - 0.008, z], [x, y - 0.001, z + 0.001], 0.001, C.iron, 4), bulb(r, C.lampAmber, x, y + 0.001, z + 0.001, 1.7))
const lampPost = (x: number, z: number, y = 0, h = 0.036): Model => at(group(lathe([[0.003, 0], [0.0022, 0.004], [0.0009, 0.007], [0.0008, h]], C.iron, 0, 0, 0, 7), bulb(0.0036, C.lampWarm, 0, h + 0.003, 0, 1.4), lathe([[0.0042, 0], [0, 0.004]], C.iron, 0, h + 0.0055, 0, 7)), x, y, z)

export const SIGHTS2: Record<string, Redone> = {
  farola: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.26, h: 0.42, d: 0.2, flat: true })
      const random = rand(6)
      // The mole: dressed stone over tumbled rocks.
      const mole = curve([[-0.125, -0.07], [0.1, -0.075], [0.135, 0], [0.11, 0.075], [0, 0.092], [-0.115, 0.076], [-0.135, 0]], 60)
      g.add(plate(mole, 0.013, C.stone))
      mole.forEach(([x, z], k) => { if (z > -0.05) g.add(at(tilt(made(new THREE.DodecahedronGeometry(0.007 + random() * 0.0045), k % 3 ? C.rock : C.gullGrey), random() * 3, random() * 3), x * 1.015, 0.0035, z * 1.015)) })
      const Y = 0.013
      for (let i = 0; i < 17; i++) for (let j = 0; j < 5; j++) if (Math.abs(i - 8) < 8 - j * 0.3) g.add(bit(0.0135, 0.0008, 0.0056, (i + j) % 2 ? C.cream : C.herring, (i - 8 + (j % 2) * 0.5) * 0.0145, Y + 0.0002, 0.052 + j * 0.0066))
      // The keepers' house: two floors, with wings, pilasters, shutters and a balustraded terrace.
      const block = (w: number, h: number, d: number, x: number, z: number) => g.add(at(group(bit(w, h, d, p.wall, 0, h / 2, 0), bit(w + 0.005, 0.006, d + 0.005, C.stone, 0, 0.003, 0), cornice(w, d, h - 0.007, p.trim, 0.7), balustrade(w + 0.006, 0, h + 0.001, d / 2 + 0.002, p.wall, 0, 0.012), ...[-1, 1].map((s) => balustrade(d, (s * (w + 0.004)) / 2, h + 0.001, 0, p.wall, Math.PI / 2, 0.012))), x, Y, z))
      block(0.19, 0.046, 0.094, 0, -0.012)
      block(0.1, 0.082, 0.082, 0, -0.012)
      const shutters = (x: number, y: number, z: number, h: number) => {
        g.add(window_(0.0105, h, x, y, z, p.trim))
        for (const s of [-1, 1]) {
          g.add(bit(0.0058, h * 1.02, 0.0016, p.roof, x + s * 0.0105, y + h / 2, z + 0.001))
          for (let k = 0; k < 6; k++) g.add(bit(0.0046, 0.0007, 0.0022, C.navy, x + s * 0.0105, y + h * (0.12 + k * 0.15), z + 0.001))
        }
      }
      for (const x of [-0.078, -0.05, 0.05, 0.078]) shutters(x, Y + 0.0145, 0.0352, 0.021)
      for (const x of [-0.027, 0, 0.027]) shutters(x, Y + 0.0555, 0.0292, 0.0165)
      for (const x of [-0.0935, -0.064, -0.036, 0.036, 0.064, 0.0935]) g.add(bit(0.0046, 0.04, 0.0036, p.trim, x, Y + 0.022, 0.0355), bit(0.0066, 0.003, 0.005, p.trim, x, Y + 0.0385, 0.0355))
      g.add(portal(0.0165, 0.032, 0, Y + 0.004, 0.0352, p.roof, p.trim), ...[-1, 1].map((s) => column(0.034, 0.0022, p.wall, s * 0.0155, Y + 0.004, 0.041)), bit(0.04, 0.0036, 0.011, p.trim, 0, Y + 0.0398, 0.04), steps(0.036, 3, 0.0016, 0.005, C.cream, 0, Y, 0.047), at(figure([[-0.018, 0], [0.018, 0], [0, 0.0085]], 0.004, p.trim), 0, Y + 0.0415, 0.041))
      // The tower: a flared foot, tapering drums, mouldings, a spiral of windows, two galleries.
      const T = Y + 0.083
      g.add(lathe([[0.0385, 0], [0.0385, 0.005], [0.0355, 0.008], [0.0335, 0.014], [0.0305, 0.062], [0.0325, 0.064], [0.0325, 0.067], [0.0298, 0.069], [0.0275, 0.128], [0.0295, 0.131], [0.0345, 0.141], [0.037, 0.143], [0.037, 0.147], [0.0205, 0.147], [0.0198, 0.176], [0.0265, 0.182], [0.0265, 0.185], [0, 0.185]], p.wall, 0, T, -0.012, 36))
      for (const [y, r] of [[0.0655, 0.0329], [0.145, 0.0374], [0.1835, 0.0269]]) g.add(lathe([[r, -0.0012], [r + 0.0009, 0], [r, 0.0012]], p.roof, 0, T + y, -0.012, 36))
      for (let k = 0; k < 20; k++) {
        const a = (k / 20) * TAU
        g.add(at(figure([[0, 0], [0.0062, 0.011], [0, 0.011]], 0.0024, p.trim), Math.sin(a) * 0.0282, T + 0.13, -0.012 + Math.cos(a) * 0.0282, a - Math.PI / 2))
      }
      for (let k = 0; k < 7; k++) {
        const a = -1.05 + k * 0.42
        const y = 0.02 + k * 0.0155
        const r = 0.0333 - k * 0.00092
        g.add(at(window_(0.0062, 0.0115, 0, 0, 0, p.trim, 'round', stage > 2), Math.sin(a) * r, T + y, -0.012 + Math.cos(a) * r, a))
      }
      const railing = (r: number, y: number, h: number) => g.add(rail(oval(r, r, 0, -0.012, 26), T + y, h, C.iron, true, 1, 0.0008, 2))
      railing(0.0355, 0.147, 0.0125)
      railing(0.0252, 0.185, 0.0105)
      g.add(at(portal(0.0085, 0.0185, 0, 0, 0, C.navy, p.trim), 0, T + 0.148, 0.0082))
      // The lantern: a great cut lens behind lozenge glazing, under a ribbed cap.
      const L = T + 0.185
      g.add(lathe([[0.0165, 0], [0.0165, 0.006], [0.015, 0.007]], p.wall, 0, L, -0.012, 12), bulb(0.0062, C.lampWarm, 0, L + 0.021, -0.012, 2.2))
      for (let k = 0; k < 9; k++) g.add(at(made(new THREE.TorusGeometry(0.0104 - Math.abs(k - 4) * 0.0009, 0.0011, 5, 20).rotateX(Math.PI / 2), k % 2 ? C.paleBlue : C.mint), 0, L + 0.0115 + k * 0.0025, -0.012))
      for (let k = 0; k < 12; k++) {
        const [a, b] = [(k / 12) * TAU, ((k + 1) / 12) * TAU]
        const on = (t: number, y: number): P3 => [Math.sin(t) * 0.0152, L + y, -0.012 + Math.cos(t) * 0.0152]
        g.add(bar(on(a, 0.006), on(b, 0.034), 0.0005, C.iron, 4), bar(on(b, 0.006), on(a, 0.034), 0.0005, C.iron, 4))
      }
      g.add(cupola(0.0178, p.roof, p.trim, 0, L + 0.034, -0.012, { tall: 0.72, ribs: 12 }), bar([0, L + 0.06, -0.012], [0, L + 0.084, -0.012], 0.0006, C.iron, 4), bit(0.013, 0.001, 0.001, C.ochre, 0, L + 0.074, -0.012), bit(0.001, 0.001, 0.013, C.ochre, 0, L + 0.074, -0.012), at(figure([[-0.008, -0.0012], [0.004, -0.0012], [0.004, -0.0034], [0.0095, 0], [0.004, 0.0034], [0.004, 0.0012], [-0.008, 0.0012]], 0.001, C.ochre), 0, L + 0.0815, -0.012))
      if (stage > 1) {
        g.add(feather(0.115, -0.108, 0.035, Y, 5), feather(0.095, 0.112, 0.04, Y, 8), feather(0.08, 0.108, -0.045, Y, 2), hedge(0.05, 0.009, 0.008, -0.062, Y, 0.044), hedge(0.05, 0.009, 0.008, 0.062, Y, 0.044, 0, 5), urn(0.0155, p.trim, -0.03, Y, 0.053, C.coral), urn(0.0155, p.trim, 0.03, Y, 0.053, C.coral), rail(mole.filter(([, z]) => z > 0.02).sort((a, b) => a[0] - b[0]).map(([x, z]): P2 => [x * 0.94, z * 0.94]), Y, 0.0105, C.white, false, 1, 0.0008, 2))
        for (const [x, z] of [[-0.05, 0.079], [0.05, 0.079]]) g.add(lampPost(x, z, Y))
      }
      if (stage > 2) {
        for (let k = 0; k < 18; k++) g.add(bulb(0.0021, C.lampWarm, Math.sin((k / 18) * TAU) * 0.0382, T + 0.1425, -0.012 + Math.cos((k / 18) * TAU) * 0.0382, 1.5))
        for (let k = 0; k < 13; k++) g.add(bulb(0.0018, C.lampWarm, (k / 12 - 0.5) * 0.19, Y + 0.043, 0.0425, 1.4))
        g.add(flag(-0.09, Y + 0.047, 0.026, 0.04, 0.022, C.signalRed, C.signalYellow), folk(-0.018, 0.076, C.berry, Y), folk(0.012, 0.07, C.navy, Y), folk(0.078, 0.066, C.signalYellow, Y), folk(0.006, 0.0125, C.white, T + 0.148, 0.5))
      }
      return g
    },
  },
  atarazanas: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.44, h: 0.17, d: 0.22, flat: false }, bit(0.46, 0.005, 0.27, C.stone, 0, 0.0025, 0.012))
      const Y = 0.005
      const F = 0.1
      // Three iron naves with ridges running back, the middle one tallest.
      const naves: [number, number, number, number][] = [[-0.146, 0.136, 0.078, 0.034], [0, 0.156, 0.1, 0.05], [0.146, 0.136, 0.078, 0.034]]
      for (const [n, [x, w, h, rise]] of naves.entries()) {
        g.add(bit(w, h, 0.2, p.wall, x, Y + h / 2, 0), at(group(gable(0.2, w, rise, h, C.slate, C.gullGrey, 0.012)), x, Y, 0, Math.PI / 2))
        g.add(at(group(gable(0.15, w * 0.32, rise * 0.3, h + rise * 0.94, C.slate, C.gullGrey, 0.006)), x, Y, -0.01, Math.PI / 2), bit(w * 0.28, rise * 0.26, 0.148, p.trim, x, Y + h + rise * 0.86, -0.01))
        // The gable end: a fan of coloured glass between iron bars.
        const cols = n === 1 ? 15 : 13
        const hues = [C.signalBlue, C.lampAmber, C.signalRed, C.green, C.teal, C.lampWarm]
        for (let k = 0; k < cols; k++) {
          const u = (k + 0.5) / cols - 0.5
          const tall = rise * (1 - Math.abs(u) * 2) * 0.94
          const rows = Math.max(1, Math.round(tall / 0.0085))
          for (let r = 0; r < rows; r++) {
            const y = Y + h + ((r + 0.5) / rows) * tall
            const [pw, ph] = [(w / cols) * 0.8, (tall / rows) * 0.84]
            const color = hues[(Math.abs(k - (cols - 1) / 2) + r * 2) % 6]
            g.add(stage > 1 ? lamplight(pw, ph, 0.003, color, x + u * w, y, F + 0.0008, 0.62) : bit(pw, ph, 0.003, (k + r) % 3 ? C.glass : color, x + u * w, y, F + 0.0008))
          }
          g.add(bit(0.0013, tall, 0.004, p.trim, x + u * w - w / cols / 2, Y + h + tall / 2, F + 0.001))
        }
        for (const s of [-1, 1]) g.add(tube([[x + (s * w) / 2, Y + h, F + 0.003], [x, Y + h + rise + 0.001, F + 0.003]], 0.0026, p.trim, 2, 6))
        for (let k = 1; k < 12; k++) for (const s of [-1, 1]) {
          const t = k / 12
          g.add(at(figure([[-0.003, 0], [0.003, 0], [0.0018, -0.0052], [0, -0.0074], [-0.0018, -0.0052]], 0.0014, p.trim), x + s * (w / 2) * (1 - t), Y + h + rise * t - 0.0008, F + 0.0055))
        }
        g.add(lathe([[0.0028, 0], [0.0036, 0.003], [0.0014, 0.006], [0.0026, 0.0095], [0, 0.017]], p.trim, x, Y + h + rise + 0.002, F + 0.002, 8))
      }
      // Slatted screens between slender iron columns, with lace in the arches.
      const bays = [-0.196, -0.163, -0.13, -0.097, -0.0635, 0.0635, 0.097, 0.13, 0.163, 0.196]
      for (const x of bays) {
        g.add(bit(0.029, 0.066, 0.002, C.iron, x, Y + 0.036, F + 0.0006))
        for (let k = 0; k < 9; k++) g.add(tilt(bit(0.0265, 0.0044, 0.0011, k % 4 === 3 ? C.white : p.trim, x, Y + 0.0165 + k * 0.0046, F + 0.0032), 0.55))
        g.add(bit(0.0285, 0.0125, 0.0036, C.brick, x, Y + 0.0062, F + 0.0016), at(pierced(0.0325, 0.0185, 0.003, p.trim, [{ x: 0, y: -0.006, w: 0.0265, h: 0.0195 }]), x, Y + 0.0565, F + 0.0036))
        for (const s of [-1, 1]) g.add(at(made(new THREE.TorusGeometry(0.0026, 0.0006, 4, 12), C.ochre), x + s * 0.0118, Y + 0.0698, F + 0.0056))
      }
      for (const x of [-0.2125, -0.1795, -0.1465, -0.1135, -0.08, -0.047, 0.047, 0.08, 0.1135, 0.1465, 0.1795, 0.2125]) g.add(column(0.0705, 0.0021, p.trim, x, Y, F + 0.0062, 8), bead(0.002, C.ochre, x, Y + 0.0775, F + 0.0062))
      for (const s of [-1, 1]) g.add(bit(0.175, 0.0042, 0.0085, p.trim, s * 0.13, Y + 0.0768, F + 0.005))
      // Down the east side the same bays go on.
      for (let k = 0; k < 6; k++) {
        const z = -0.082 + k * 0.0325
        g.add(bit(0.002, 0.066, 0.028, C.iron, 0.2145, Y + 0.036, z), column(0.0705, 0.0021, p.trim, 0.2175, Y, z - 0.0163, 8))
        for (let j = 0; j < 12; j++) g.add(tilt(bit(0.0011, 0.0042, 0.026, j % 4 === 3 ? C.white : p.trim, 0.2172, Y + 0.0165 + j * 0.0046, z), 0, 0, -0.55))
      }
      // The old Moorish gate: marble, a double horseshoe, shields and carved borders.
      const gate = group(pierced(0.082, 0.112, 0.026, C.white, [{ x: 0, w: 0.043, h: 0.082, kind: 'moor' }]), bit(0.09, 0.006, 0.032, C.cream, 0, 0.003, 0), bit(0.088, 0.004, 0.031, C.cream, 0, 0.1125, 0), bit(0.043, 0.082, 0.002, C.timberDark, 0, 0.041, -0.01), teeth(0.084, 0.1145, 0.0095, C.white, C.cream, 1), trimmed({ x: 0, w: 0.043, h: 0.082, kind: 'moor' }, 0.0032, C.cream, 0.0138, 0.003), trimmed({ x: 0, w: 0.0525, h: 0.0868, kind: 'moor' }, 0.0014, C.ochre, 0.0138, 0.002))
      for (let k = 0; k < 15; k++) {
        const a = -0.5 + ((Math.PI + 1) * k) / 14
        gate.add(tilt(bit(0.0062, 0.0034, 0.0016, k % 2 ? C.brick : C.cream, Math.cos(a) * 0.0243, 0.0605 + Math.sin(a) * 0.0243, 0.0148), 0, 0, a))
      }
      for (const s of [-1, 1]) {
        gate.add(at(figure([[-0.0046, 0.0055], [0.0046, 0.0055], [0.0046, -0.001], [0, -0.0062], [-0.0046, -0.001]], 0.0022, C.ochre), s * 0.0285, 0.0955, 0.0138), at(figure([[-0.003, 0.0038], [0.003, 0.0038], [0.003, -0.0006], [0, -0.004], [-0.003, -0.0006]], 0.003, C.signalBlue), s * 0.0285, 0.0955, 0.0138), column(0.058, 0.0026, C.cream, s * 0.0245, 0.006, 0.0155))
        for (let k = 0; k < 16; k++) gate.add(tilt(bit(0.0028, 0.0028, 0.0014, k % 2 ? C.ochre : C.cream, s * 0.0378, 0.012 + k * 0.0059, 0.0136), 0, 0, Math.PI / 4))
      }
      for (let k = 0; k < 13; k++) gate.add(tilt(bit(0.0028, 0.0028, 0.0014, k % 2 ? C.ochre : C.cream, (k - 6) * 0.0058, 0.1062, 0.0136), 0, 0, Math.PI / 4))
      g.add(at(gate, 0, Y, F + 0.008))
      if (stage > 1) {
        // Awnings and stalls on the pavement.
        for (const [n, x] of [-0.18, -0.1135, 0.1135, 0.18].entries()) {
          for (let k = 0; k < 8; k++) g.add(sheet((u, v) => [x - 0.0265 + ((k + u) / 8) * 0.053, Y + 0.047 - v * 0.0125 - v * v * 0.003, F + 0.009 + v * 0.03], 1, 4, k % 2 ? C.white : [C.signalRed, C.green, C.signalBlue, C.orange][n]))
          g.add(rbox(0.049, 0.0125, 0.018, C.timber, x, Y + 0.0063, F + 0.031, 0.001))
          for (let k = 0; k < 4; k++) {
            g.add(tilt(rbox(0.0106, 0.0042, 0.0155, C.timberDark, x + (k - 1.5) * 0.0118, Y + 0.0152, F + 0.0318, 0.0006), 0.3))
            for (let j = 0; j < 9; j++) g.add(bead(0.0021, [C.orange, C.signalRed, C.leaf, C.signalYellow, C.violet, C.coral, C.white][(k * 2 + n) % 7], x + (k - 1.5) * 0.0118 + ((j % 3) - 1) * 0.0031, Y + 0.0195 - Math.floor(j / 3) * 0.0012 + 0.0002, F + 0.0278 + Math.floor(j / 3) * 0.0038))
          }
          for (const s of [-1, 1]) g.add(bar([x + s * 0.0255, Y, F + 0.039], [x + s * 0.0255, Y + 0.0315, F + 0.039], 0.0008, C.iron, 5))
        }
      }
      if (stage > 2) {
        g.add(string([-0.215, Y + 0.082, F + 0.014], [-0.044, Y + 0.108, F + 0.026], 12, [C.lampWarm], 0.0022, 0.012), string([0.215, Y + 0.082, F + 0.014], [0.044, Y + 0.108, F + 0.026], 12, [C.lampWarm], 0.0022, 0.012))
        for (const s of [-1, 1]) g.add(at(group(bar([0, 0, 0], [0, 0.0008, 0.006], 0.0008, C.iron, 4), bulb(0.0036, C.lampAmber, 0, 0.0008, 0.0085, 1.6)), s * 0.0345, Y + 0.07, F + 0.0215), urn(0.018, C.roofTerracotta, s * 0.052, Y, F + 0.034, C.coral), tree(0.082, 0.026, s * 0.222, 0.128, Y, GREENS, { seed: 5 + s, fruit: C.orange, tufts: 20 }))
        for (const [x, z, c] of [[-0.142, 0.142, C.berry], [-0.074, 0.146, C.white], [-0.012, 0.142, C.signalBlue], [0.012, 0.135, C.ochre], [0.075, 0.142, C.teal], [0.147, 0.145, C.coral], [-0.2, 0.144, C.navy]] as const) g.add(folk(x, z, c, Y))
      }
      return g
    },
  },
  teatro: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.4, h: 0.12, d: 0.27, flat: true })
      const random = rand(12)
      const Z = 0.045
      // The slope it is cut into.
      const high = (x: number, z: number) => 0.1 * smooth((Math.hypot(x, Math.min(0, z - Z)) - 0.147) / 0.022) * smooth((0.2 - Math.abs(x)) / 0.03) * smooth((z + 0.138) / 0.02) * smooth((Z - 0.004 - z) / 0.02)
      g.add(plate(curve([[-0.2, -0.13], [0.2, -0.13], [0.205, 0.1], [0, 0.126], [-0.205, 0.1]], 40), 0.003, C.sand), land(0.4, 0.27, high, C.moss, 56, 38))
      // Thirteen rows of marble in five wedges, with stairs between and a walk halfway up.
      const arcs = (r0: number, r1: number, y0: number, y1: number, a0: number, a1: number, color: string) => {
        const n = Math.max(2, Math.round((a1 - a0) * 9))
        g.add(sheet((u, v) => {
          const a = a0 + (a1 - a0) * u
          const [r, y] = v < 0.34 ? [r0, y0] : v < 0.67 ? [r0, y1] : [r1, y1]
          return [Math.cos(a) * r, y, Z - Math.sin(a) * r]
        }, n, 3, color, true))
      }
      for (let row = 0; row < 13; row++) {
        const walk = row === 7
        const r = 0.052 + row * 0.0072 + (row > 7 ? 0.003 : 0)
        const y = 0.006 + row * 0.0066
        for (let w = 0; w < 5; w++) {
          const span = (Math.PI * 0.96) / 5
          const from = Math.PI * 0.02 + w * span + 0.032
          for (let k = 0; k < 4; k++) {
            const lost = stage < 2 && random() < 0.1 + row * 0.022
            const a0 = from + ((span - 0.064) * k) / 4
            const sunk = lost ? 0.0045 : stage < 2 ? random() * 0.0016 : 0
            arcs(r, r + 0.0072 + (walk ? 0.003 : 0), 0, y - sunk, a0 + 0.002, a0 + (span - 0.064) / 4 - 0.002, lost ? C.moss : walk ? C.cream : (k + row + w) % 4 === 0 ? p.trim : (k + row) % 5 === 1 ? C.white : p.wall)
          }
          if (w) for (let s = 0; s < 2; s++) arcs(r + s * 0.0036, r + (s + 1) * 0.0036, 0, y - 0.0033 + s * 0.0033, from - 0.056, from - 0.008, C.cream)
        }
      }
      // The orchestra: coloured marbles in a fan, and seats of honour.
      g.add(lathe([[0.049, 0], [0, 0.0002]], C.white, 0, 0.0046, Z, 40))
      for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) if ((k + r) % 2) arcs(0.006 + r * 0.0104, 0.0155 + r * 0.0104, 0.0046, 0.0052, (k / 12) * Math.PI, ((k + 1) / 12) * Math.PI, [C.brick, C.tealDeep, C.ochre, C.clay][r])
      for (let k = 0; k < 9; k++) {
        const a = Math.PI * (0.14 + k * 0.09)
        g.add(at(group(rbox(0.0062, 0.005, 0.0062, C.white, 0, 0.0025, 0, 0.0006), bit(0.0062, 0.0085, 0.0016, C.white, 0, 0.006, -0.0028)), Math.cos(a) * 0.045, 0.0048, Z - Math.sin(a) * 0.045, Math.PI / 2 - a + Math.PI * 0))
      }
      // The stage: a carved front with niches, a timber floor, and wings two storeys high.
      const S = Z + 0.026
      g.add(rbox(0.23, 0.012, 0.04, p.roof, 0, 0.009, S + 0.014, 0.0008), bit(0.234, 0.0024, 0.043, C.white, 0, 0.0152, S + 0.014), bit(0.21, 0.001, 0.034, C.timber, 0, 0.0166, S + 0.014))
      for (let k = 0; k < 25; k++) g.add(bit(0.0007, 0.0012, 0.034, C.timberDark, (k - 12) * 0.0086, 0.0168, S + 0.014))
      for (let k = 0; k < 13; k++) g.add(at(figure(opening(0.0105, 0.0085), 0.001, k % 2 ? C.maroon : C.sand, 0, 0), (k - 6) * 0.017, 0.0036, S + 0.0342), column(0.0115, 0.0011, C.white, (k - 6) * 0.017 + 0.0085, 0.003, S + 0.0352, 6))
      const B = 0.0165
      for (const side of [-1, 1]) {
        const xs = [0.06, 0.077, 0.094, 0.111]
        const full = stage > 1
        for (const [k, x] of xs.entries()) for (const z of [S + 0.004, S + 0.024]) {
          const tall = full ? 0.041 : 0.012 + random() * 0.026
          if (!full && random() < 0.25) continue
          g.add(full ? column(tall, 0.0025, k % 2 ? C.white : C.pink, side * x, B, z) : lathe([[0.0042, 0], [0.0042, 0.002], [0.0026, 0.004], [0.0024, tall], [0, tall]], C.white, side * x, B, z, 9))
          if (full) g.add(column(0.029, 0.0019, C.white, side * x, B + 0.0495, z, 8))
        }
        if (full) {
          g.add(bit(0.062, 0.0042, 0.03, C.white, side * 0.0855, B + 0.0432, S + 0.014), at(cornice(0.06, 0.027, 0, C.cream, 0.42), side * 0.0855, B + 0.0452, S + 0.014), bit(0.06, 0.0036, 0.028, C.white, side * 0.0855, B + 0.0803, S + 0.014), at(gable(0.058, 0.028, 0.0085, 0, C.roofTerracotta, C.roofTile, 0.005), side * 0.0855, B + 0.0822, S + 0.014), statue(0.027, C.cream, side * 0.0855, B + 0.0495, S + 0.014), statue(0.033, C.white, side * 0.0855, B, S + 0.014))
          g.add(bit(0.055, 0.074, 0.0022, p.wall, side * 0.0855, B + 0.037, S + 0.0005), at(figure(opening(0.0145, 0.034), 0.0014, C.maroon, 0, 0), side * 0.0855, B, S + 0.002))
        }
      }
      if (stage > 1) {
        // The way in, two round arches at the sides; the glass over the old fish-sauce vats.
        for (const s of [-1, 1]) g.add(at(group(pierced(0.034, 0.036, 0.03, p.wall, [{ x: 0, w: 0.019, h: 0.026 }]), trimmed({ x: 0, w: 0.019, h: 0.026 }, 0.003, C.white, 0.0155, 0.003), bit(0.037, 0.003, 0.033, C.cream, 0, 0.0375, 0)), s * 0.157, 0.003, Z + 0.014), cypress(0.1, s * 0.183, 0.0, high(s * 0.183, 0)), cypress(0.085, s * 0.176, -0.052, high(s * 0.176, -0.052)), cypress(0.095, s * 0.12, -0.112, high(s * 0.12, -0.112) - 0.004))
        g.add(tree(0.07, 0.03, -0.05, -0.122, high(-0.05, -0.122) - 0.003, [C.moss, C.weed, C.leaf], { seed: 8, tufts: 18 }), tree(0.066, 0.028, 0.045, -0.123, high(0.045, -0.123) - 0.003, [C.moss, C.weed, C.leaf], { seed: 4, tufts: 18 }), at(group(bit(0.052, 0.003, 0.02, C.steel, 0, 0.0015, 0), bit(0.049, 0.0032, 0.0175, C.teal, 0, 0.0018, 0), ...[-1, 0, 1].map((k) => bit(0.0008, 0.0036, 0.0175, C.white, k * 0.0125, 0.002, 0))), -0.14, 0.003, 0.098))
      } else for (let k = 0; k < 16; k++) g.add(at(tilt(bit(0.008, 0.005, 0.006, k % 3 ? C.white : p.trim), 0, random() * 3, random() * 0.4), (random() - 0.5) * 0.3, 0.005, 0.098 + random() * 0.012))
      if (stage > 2) {
        for (let k = 0; k < 58; k++) {
          const row = [2, 4, 5, 9, 10, 11][k % 6]
          const a = Math.PI * (0.06 + 0.88 * ((k * 0.618) % 1))
          const r = 0.0558 + row * 0.0072 + (row > 7 ? 0.003 : 0)
          g.add(folk(Math.cos(a) * r, Z - Math.sin(a) * r, [C.signalRed, C.white, C.teal, C.ochre, C.violet, C.coral, C.navy][k % 7], 0.005 + row * 0.0066, 0.48))
        }
        g.add(folk(-0.016, S + 0.016, C.white, B, 0.75), folk(0.012, S + 0.012, C.berry, B, 0.75), folk(0.028, S + 0.02, C.signalYellow, B, 0.75))
        for (const x of [-0.044, 0.044, -0.128, 0.128]) g.add(at(group(...[0, 1, 2].map((k) => bar([Math.cos(k * 2.09) * 0.0042, 0, Math.sin(k * 2.09) * 0.0042], [0, 0.014, 0], 0.0007, C.iron, 4)), lathe([[0.001, 0], [0.0056, 0.0036], [0.0048, 0.0036]], C.ochre, 0, 0.013, 0, 10), bulb(0.0038, C.lampAmber, 0, 0.0185, 0, 1.9)), x, Math.abs(x) > 0.1 ? 0.003 : B, S + 0.03))
        for (const s of [-1, 1]) for (let k = 0; k < 5; k++) g.add(bulb(0.0019, C.lampWarm, s * (0.06 + k * 0.0128), B + 0.048, S + 0.029, 1.5))
      }
      return g
    },
  },
  malagueta: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.38, h: 0.13, d: 0.36, flat: true })
      const n = 16
      const R = 0.162
      const side = 2 * (R + 0.006) * Math.tan(Math.PI / n)
      g.add(lathe([[0.19, 0], [0.19, 0.003], [0, 0.0032]], C.stone, 0, 0, 0, n).rotateY(Math.PI / n))
      const Y = 0.003
      const H = 0.103
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU
        const gate = k === 0
        const wall = group()
        // Two floors of brick arches, real openings with a gallery in shadow behind.
        const low = [-1, 0, 1].map((j) => ({ x: j * side * 0.3, w: side * 0.2, h: 0.033, kind: 'moor' as const }))
        const up = [-1.5, -0.5, 0.5, 1.5].map((j) => ({ x: j * side * 0.222, w: side * 0.145, h: 0.0265, kind: 'moor' as const }))
        wall.add(at(pierced(side, 0.049, 0.008, p.wall, gate ? [{ x: 0, w: side * 0.46, h: 0.043, kind: 'moor' }] : low), 0, Y, 0), at(pierced(side, 0.043, 0.008, p.wall, up), 0, Y + 0.054, 0), bit(side * 0.99, 0.095, 0.002, C.maroon, 0, Y + 0.048, -0.0105))
        for (const o of gate ? [] : low) wall.add(at(trimmed(o, 0.0017, p.trim, 0.0046, 0.0022), o.x, Y, 0.0046))
        for (const o of up) wall.add(at(trimmed(o, 0.0013, p.trim, 0.0046, 0.0022), o.x, Y + 0.054, 0.0046), bit(o.w * 1.02, 0.0009, 0.0014, C.iron, o.x, Y + 0.0645, 0.003), ...[-1, 0, 1].map((j) => bit(0.0006, 0.0095, 0.0008, C.iron, o.x + j * o.w * 0.27, Y + 0.0595, 0.003)))
        // Bands of cut brick, and teeth under the eaves.
        for (const [y, h] of [[0.0505, 0.0036], [0.0972, 0.003]]) wall.add(bit(side + 0.0022, h, 0.0125, p.trim, 0, Y + y, 0))
        for (let j = 0; j < 11; j++) wall.add(bit(side / 22, 0.0026, 0.003, p.trim, ((j + 0.5) / 11 - 0.5) * side, Y + 0.0942, 0.0054), tilt(bit(0.0026, 0.0026, 0.0012, j % 2 ? C.ochre : p.trim, ((j + 0.5) / 11 - 0.5) * side, Y + 0.046, 0.0043), 0, 0, Math.PI / 4))
        wall.add(at(slope(side * 0.98, 0.0165, -0.036, 0, 0.0095, p.roof, C.roofTile, 0.0075), 0, Y + 0.0995, 0))
        g.add(at(wall, Math.sin(a) * R, 0, Math.cos(a) * R, a))
        // A pier at each corner with a ball on it.
        const c = ((k + 0.5) / n) * TAU
        const far = R / Math.cos(Math.PI / n) + 0.004
        g.add(at(group(bit(0.0085, H, 0.0085, p.wall, 0, Y + H / 2, 0), ...[0.004, 0.0505, 0.0985].map((y) => bit(0.0108, 0.004, 0.0108, p.trim, 0, Y + y, 0)), tilt(at(made(new THREE.ConeGeometry(0.0072, 0.0075, 4), p.trim), 0, Y + H + 0.0055, 0), 0, Math.PI / 4), bead(0.0027, C.ochre, 0, Y + H + 0.0105, 0)), Math.sin(c) * far, 0, Math.cos(c) * far, c))
      }
      // Covered boxes on slim columns, then ten rows of stone benches with stairs.
      for (let k = 0; k < 32; k++) {
        const a = ((k + 0.5) / 32) * TAU
        g.add(column(0.03, 0.0014, C.white, Math.sin(a) * 0.128, 0.0825, Math.cos(a) * 0.128, 7))
        g.add(at(pierced(0.0252, 0.0125, 0.0018, C.white, [{ x: 0, y: -0.005, w: 0.0212, h: 0.0142 }]), Math.sin(a + TAU / 64) * 0.128, 0.1045, Math.cos(a + TAU / 64) * 0.128, a + TAU / 64))
      }
      g.add(lathe([[0.15, 0], [0.128, 0], [0.126, -0.003]], C.cream, 0, 0.0825, 0, 48), rail(oval(0.1275, 0.1275, 0, 0, 64), 0.0825, 0.008, C.signalRed, true, 1, 0.0007, 1))
      const profile: P2[] = []
      for (let k = 0; k < 10; k++) profile.push([0.127 - k * 0.0048, 0.0795 - k * 0.0056], [0.1222 - k * 0.0048, 0.0795 - k * 0.0056])
      const bench = profile.map(([r, y]): P2 => [r, y])
      for (let k = 0; k < 10; k++) g.add(lathe([bench[k * 2], bench[k * 2 + 1], [bench[k * 2 + 1][0], bench[k * 2 + 1][1] - 0.0056]] as P2[], k % 3 === 1 ? C.stone : k % 3 ? C.white : C.cream, 0, 0, 0, 48))
      for (let k = 0; k < 8; k++) for (let j = 0; j < 20; j++) {
        const a = ((k + 0.5) / 8) * TAU
        const r = 0.1258 - j * 0.0024
        g.add(at(bit(0.0085, 0.0028, 0.0026, C.gullGrey), Math.sin(a) * r, 0.0808 - j * 0.0028, Math.cos(a) * r, a))
      }
      // The ring: a red fence, a lane, raked sand.
      g.add(lathe([[0.079, 0.0245], [0.079, 0.0045], [0.071, 0.0045]], C.brick, 0, 0, 0, 48), lathe([[0.0715, 0], [0, 0.0003]], C.ochre, 0, 0.0052, 0, 48))
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * TAU
        g.add(at(bit(0.0106, 0.0105, 0.0014, C.signalRed), Math.sin(a) * 0.071, 0.0105, Math.cos(a) * 0.071, a), at(bit(0.0107, 0.0014, 0.002, C.white), Math.sin(a) * 0.071, 0.0128, Math.cos(a) * 0.071, a))
      }
      for (const r of [0.056, 0.036]) g.add(at(made(new THREE.TorusGeometry(r, 0.0006, 4, 56).rotateX(Math.PI / 2), C.white), 0, 0.0055, 0))
      // The great gate.
      const G = R + 0.007
      g.add(at(group(pierced(0.05, 0.062, 0.0135, C.cream, [{ x: 0, w: 0.027, h: 0.045, kind: 'moor' }]), portal(0.027, 0.045, 0, 0, -0.004, C.signalRed, C.ochre, 'moor'), at(cornice(0.05, 0.0135, 0, C.white, 0.5), 0, 0.0605, 0), at(figure(curve([[-0.024, 0], [0.024, 0], [0.019, 0.0085], [0.008, 0.011], [0, 0.0185], [-0.008, 0.011], [-0.019, 0.0085]], 36), 0.0085, C.cream), 0, 0.0655, -0.004), at(made(new THREE.TorusGeometry(0.0048, 0.0011, 6, 18), C.ochre), 0, 0.074, 0.005), ...[-1, 1].map((s) => column(0.058, 0.0024, C.white, s * 0.0205, 0.001, 0.0095))), 0, Y, G), steps(0.045, 3, 0.0018, 0.005, C.cream, 0, Y - 0.001, G + 0.0125))
      if (stage > 1) {
        for (let k = 1; k < n; k++) {
          const c = ((k + 0.5) / n) * TAU
          const far = R / Math.cos(Math.PI / n) + 0.004
          g.add(at(flag(0, 0, 0, 0.034, 0.019, k % 2 ? C.signalRed : C.white, k % 2 ? C.signalYellow : C.green), Math.sin(c) * far, Y + H + 0.009, Math.cos(c) * far))
        }
        for (const [x, z, s] of [[-0.176, 0.082, 4], [0.178, 0.08, 7], [-0.135, 0.142, 2], [0.137, 0.142, 5]]) g.add(feather(0.082 + s * 0.002, x, z, Y, s))
        g.add(hedge(0.04, 0.009, 0.008, -0.058, Y, 0.186), hedge(0.04, 0.009, 0.008, 0.058, Y, 0.186, 0, 7))
      }
      if (stage > 2) {
        // Concert night: a stage with a lit arch, crowds in every row.
        const random = rand(3)
        for (let k = 0; k < 190; k++) {
          const a = random() * TAU
          const row = Math.floor(random() * 9)
          const [r, y] = [0.1246 - row * 0.0048, 0.0795 - row * 0.0056]
          const c = [C.signalRed, C.white, C.signalYellow, C.signalBlue, C.green, C.coral, C.violet, C.navy][k % 8]
          g.add(at(group(lathe([[0.0024, 0], [0.0013, 0.0058], [0, 0.0062]], c, 0, 0, 0, 6), bead(0.0017, k % 4 ? C.coral : C.timber, 0, 0.0075, 0)), Math.sin(a) * r, y, Math.cos(a) * r))
        }
        g.add(lathe([[0.026, 0], [0.026, 0.006], [0, 0.0062]], C.iron, 0, 0.0052, -0.022, 28), at(made(new THREE.TorusGeometry(0.026, 0.0008, 5, 32).rotateX(Math.PI / 2), C.coral), 0, 0.0112, -0.022))
        for (let k = 0; k < 15; k++) g.add(bulb(0.0021, [C.lampRed, C.lampWarm, C.lampGreen][k % 3], Math.cos((k / 14) * Math.PI) * 0.0245, 0.0115 + Math.sin((k / 14) * Math.PI) * 0.0285, -0.036, 1.7))
        g.add(folk(-0.008, -0.018, C.signalRed, 0.0114, 0.66), folk(0.008, -0.02, C.white, 0.0114, 0.66), folk(-0.012, 0.018, C.navy, 0.0055, 0.55), folk(0.004, 0.022, C.coral, 0.0055, 0.55), folk(0.022, 0.014, C.teal, 0.0055, 0.55), folk(-0.03, 0.012, C.signalYellow, 0.0055, 0.55), folk(-0.02, G + 0.027, C.berry, Y), folk(0.022, G + 0.024, C.signalBlue, Y))
        for (let k = 0; k < 32; k++) g.add(bulb(0.0016, C.lampWarm, Math.sin((k / 32) * TAU) * 0.1262, 0.1172, Math.cos((k / 32) * TAU) * 0.1262, 1.4))
      }
      return g
    },
  },
  cubo: {
    build: (p, stage = 3) => {
      const s = 0.152
      const g = body({ w: 0.36, h: 0.2, d: 0.29, flat: true }, rbox(0.36, 0.013, 0.28, C.stone, 0, 0.0065, 0, 0.001))
      const Y = 0.013
      // The square: pale slabs, with the cube's colours thrown across them.
      const hues = [C.signalRed, C.signalYellow, C.signalBlue, C.green, C.orange, C.pink, C.teal, C.violet]
      for (let i = 0; i < 24; i++) for (let j = 0; j < 18; j++) {
        const [x, z] = [(i - 11.5) * 0.0148, (j - 8.5) * 0.0152]
        const cast = stage > 1 && z > s / 2 + 0.006 && z < 0.128 && Math.abs(x - (z - 0.08) * 0.5) < s / 2
        g.add(bit(0.0142, 0.0012, 0.0146, cast && (i * 5 + j * 3) % 4 ? [C.pink, C.herring, C.paleBlue, C.mint, C.cream, C.white][(i + j * 2) % 6] : (i + j) % 7 ? C.white : C.cream, x, Y + 0.0002, z))
      }
      // The sunken court round the cube, glazed, with galleries lit below.
      g.add(bit(s + 0.03, 0.003, s + 0.03, C.navy, 0, Y + 0.0006, 0))
      for (let k = 0; k < 13; k++) g.add(lamplight(0.0125, 0.0012, 0.008, C.lampWarm, (k - 6) * 0.0138, Y + 0.0022, s / 2 + 0.0085, 0.8), lamplight(0.008, 0.0012, 0.0125, C.lampWarm, s / 2 + 0.0085, Y + 0.0022, (k - 6) * 0.0138, 0.8))
      g.add(rail(([[-1, 1], [1, 1], [1, -1]] as P2[]).flatMap(([a, b], k, all): P2[] => k === 2 ? [[a * (s / 2 + 0.0165), b * (s / 2 + 0.0165)]] : [...Array(12)].map((_, j): P2 => [(a + ((all[k + 1][0] - a) * j) / 12) * (s / 2 + 0.0165), (b + ((all[k + 1][1] - b) * j) / 12) * (s / 2 + 0.0165)])), Y, 0.0085, p.wall, false, 1, 0.0007, 2))
      // The cube: six panes by six, each a hue, a stripe, a mirror or clear, held in fine steel.
      const N = 6
      const c = s / N
      const M = Y + 0.002
      g.add(bit(s - 0.012, s - 0.012, s - 0.012, C.navy, 0, M + s / 2, 0))
      const paneOf = (i: number, j: number, f: number): Model => {
        const pick = (i * 3 + j * 5 + f * 2 + ((i * j) % 3)) % 11
        const w = c - 0.0034
        const on = stage > 1 || (i + j) % 2 === 0
        const hue = hues[pick % 8]
        if (!on || pick === 9) return group(bit(w, w, 0.0024, C.glass), tilt(bit(w * 0.12, w * 0.8, 0.003, C.paleBlue, -w * 0.12), 0, 0, -0.6))
        if (pick >= 8) return group(...[...Array(7)].map((_, k) => bit(w / 7, w, 0.0026, k % 2 ? C.iron : C.white, ((k + 0.5) / 7 - 0.5) * w)))
        const lit = stage > 2 && (i * 7 + j * 3 + f) % 3 === 0
        const m = group(lit ? lamplight(w, w, 0.0024, hue, 0, 0, 0, 0.62) : bit(w, w, 0.0024, hue))
        if (pick === 2 || pick === 5) for (let k = 0; k < 3; k++) m.add(bit(w, w * 0.07, 0.003, C.white, 0, (k - 1) * w * 0.3))
        if (pick === 4) m.add(tilt(bit(w * 0.55, w * 0.55, 0.003, C.signalYellow), 0, 0, Math.PI / 4))
        if (pick === 6) m.add(at(made(new THREE.TorusGeometry(w * 0.28, w * 0.05, 5, 20), C.white), 0, 0, 0.0012))
        return m
      }
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
        const [u, v] = [(i + 0.5) * c - s / 2, (j + 0.5) * c]
        g.add(at(paneOf(i, j, 0), u, M + v, s / 2), at(paneOf(i, j, 1), s / 2, M + v, -u, Math.PI / 2), at(tilt(paneOf(i, j, 2), -Math.PI / 2), u, M + s, s / 2 - v), at(paneOf(i, j, 3), -s / 2, M + v, u, -Math.PI / 2))
      }
      for (let k = 0; k <= N; k++) {
        const u = k * c - s / 2
        const t = k % N ? 0.0021 : 0.0044
        for (const q of [-1, 1]) g.add(bit(t, s, t * 1.4, p.trim, u, M + s / 2, (q * s) / 2), bit(s, t, t * 1.4, p.trim, 0, M + k * c, (q * s) / 2), bit(t * 1.4, s, t, p.trim, (q * s) / 2, M + s / 2, u), bit(t * 1.4, t, s, p.trim, (q * s) / 2, M + k * c, 0))
        g.add(bit(t, t * 1.4, s, p.trim, u, M + s, 0), bit(s, t * 1.4, t, p.trim, 0, M + s, u))
        for (let j = 0; j <= N; j++) g.add(bead(0.0019, p.wall, u, M + j * c, s / 2 + 0.002), bead(0.0019, p.wall, s / 2 + 0.002, M + j * c, u))
      }
      // The way down: broad steps under a floating white canopy.
      g.add(bit(0.05, 0.002, 0.034, C.navy, -0.132, Y + 0.0008, 0.055), ...[0, 1, 2, 3, 4].map((k) => bit(0.046, 0.0012, 0.0052, C.white, -0.132, Y + 0.0024 - k * 0.0002, 0.069 - k * 0.0068)), rbox(0.058, 0.0036, 0.042, C.white, -0.132, Y + 0.037, 0.055, 0.001), ...[[-0.157, 0.072], [-0.107, 0.072], [-0.157, 0.038], [-0.107, 0.038]].map(([x, z]) => bit(0.0018, 0.036, 0.0018, C.steel, x, Y + 0.018, z)), lamplight(0.052, 0.001, 0.002, C.lampWhite, -0.132, Y + 0.0346, 0.0748, 1.2), glassy(0.0012, 0.026, 0.03, -0.107, Y + 0.0145, 0.055))
      if (stage > 1) {
        // A pool that mirrors it, planters and palms.
        const pool = curve([[0.105, 0.07], [0.15, 0.062], [0.166, 0.09], [0.14, 0.118], [0.106, 0.11]], 40)
        g.add(plate(pool, 0.0052, C.white, Y), plate(pool.map(([x, z]): P2 => [0.134 + (x - 0.134) * 0.9, 0.09 + (z - 0.09) * 0.9]), 0.0014, C.waterBody, Y + 0.0046, 0))
        for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) g.add(bead(0.0014 + (j === 6 ? 0.0006 : 0), C.white, 0.122 + k * 0.012 + Math.sin(k * 2) * 0.002, Y + 0.007 + j * 0.0042, 0.09 + (k - 1) * 0.006))
        for (const [x, z, h, k] of [[-0.155, 0.108, 0.13, 4], [0.156, -0.035, 0.145, 9], [-0.15, -0.045, 0.12, 6]]) g.add(lathe([[0.0165, 0], [0.018, 0.009], [0.0155, 0.009]], C.white, x, Y, z, 20), at(crown(0.011, 0, 0, 0, GREENS, k, 16, 0.4), x, Y + 0.0095, z), feather(h, x, z, Y + 0.006, k))
        g.add(rbox(0.05, 0.0062, 0.0095, C.white, -0.072, Y + 0.0045, 0.124, 0.002), rbox(0.05, 0.0062, 0.0095, C.white, 0.05, Y + 0.0045, 0.124, 0.002), folk(0.016, 0.112, C.berry, Y), folk(0.032, 0.116, C.navy, Y))
      }
      if (stage > 2) {
        for (let k = 0; k < 20; k++) g.add(lamplight(0.0036, 0.0008, 0.0036, hues[k % 8], (k - 9.5) * 0.0175, Y + 0.0011, 0.1335, 1.3))
        g.add(folk(-0.05, 0.106, C.signalYellow, Y), folk(-0.034, 0.112, C.coral, Y, 0.55), folk(-0.128, 0.09, C.white, Y), folk(0.09, 0.104, C.teal, Y))
        // A striped ribbon of a sculpture.
        for (let k = 0; k < 22; k++) {
          const at1 = (u: number, v: number): P3 => { const t = (k + u) / 22; return [-0.098 + Math.sin(t * TAU) * 0.013, Y + 0.004 + Math.sin(t * Math.PI) * 0.05 + v * 0.008, 0.1 + Math.cos(t * TAU) * 0.009] }
          g.add(sheet(at1, 2, 1, k % 2 ? C.signalRed : C.white))
        }
      }
      return g
    },
  },
  catedral: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.44, h: 0.46, d: 0.36, flat: false }, bit(0.4, 0.006, 0.32, C.stone, 0, 0.003, 0))
      const Y = 0.006
      const light = p.wall === C.sand ? C.cream : p.wall
      // The body: tall windows between buttresses that end in pinnacles.
      const [W, D, H, Z] = [0.236, 0.19, 0.146, -0.044]
      g.add(bit(W, H, D, p.wall, 0, Y + H / 2, Z), at(cornice(W, D, 0, p.trim, 0.9), 0, Y + H - 0.004, Z), at(cornice(W, D, 0, p.trim, 0.6), 0, Y + H * 0.52, Z))
      for (const s of [-1, 1]) {
        g.add(balustrade(D, s * (W / 2 + 0.004), Y + H + 0.005, Z, light, Math.PI / 2, 0.013))
        for (let k = 0; k < 6; k++) {
          const z = Z - D / 2 + 0.008 + k * 0.035
          g.add(bit(0.013, H * 1.02, 0.01, light, s * (W / 2 + 0.004), Y + H * 0.51, z), lathe([[0.0056, 0], [0.0056, 0.005], [0.0028, 0.008], [0.0042, 0.0125], [0, 0.026]], light, s * (W / 2 + 0.004), Y + H * 1.02, z, 8))
          if (k < 5) g.add(at(group(window_(0.0145, 0.045, 0, H * 0.56, 0, light, 'round'), window_(0.0125, 0.034, 0, H * 0.14, 0, light, 'round'), at(made(new THREE.TorusGeometry(0.0052, 0.0013, 6, 18), light), 0, H * 0.94 - 0.0065, 0.001)), s * (W / 2), Y, z + 0.0175, (s * Math.PI) / 2))
        }
      }
      // The famous roof: rows of small brick domes, and the great one over the crossing.
      for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
        const [x, z] = [(i - 2) * 0.0445, Z - 0.07 + j * 0.0445]
        if (Math.abs(i - 2) < 1.5 && (j === 1 || j === 2)) continue
        g.add(lathe([[0.0195, 0], [0.0185, 0.004], [0.014, 0.0105], [0.007, 0.0142], [0, 0.0152]], p.roof, x, Y + H, z, 14), lathe([[0.0022, 0], [0.003, 0.002], [0, 0.0062]], light, x, Y + H + 0.0148, z, 7), at(made(new THREE.TorusGeometry(0.0195, 0.0011, 5, 22).rotateX(Math.PI / 2), light), x, Y + H + 0.001, z))
      }
      g.add(bit(0.098, 0.011, 0.082, light, 0, Y + H + 0.005, Z - 0.003), cupola(0.036, p.roof, light, 0, Y + H + 0.01, Z - 0.003, { drum: 0.026, wall: p.wall, tall: 0.92, ribs: 12 }))
      // The west front: three great portals in three storeys of paired columns.
      const F = 0.09
      const storey = (y: number, h: number, w: number) => g.add(bit(w, h, 0.05, p.wall, 0, y + h / 2, F - 0.024), at(cornice(w, 0.05, 0, light, 0.8), 0, y + h - 0.004, F - 0.024))
      const [y1, y2, y3] = [Y + 0.004, Y + 0.098, Y + 0.176]
      storey(Y, 0.095, 0.17)
      storey(y2, 0.074, 0.17)
      storey(y3, 0.032, 0.17)
      const pairs = (y: number, h: number, r: number) => { for (const x of [-0.079, -0.0265, 0.0265, 0.079]) for (const d of [-0.0045, 0.0045]) g.add(column(h, r, light, x + d, y, F + 0.0075), bit(0.0195, 0.0036, 0.011, light, x, y + 0.0012, F + 0.006)) }
      pairs(y1, 0.086, 0.0025)
      pairs(y2 + 0.005, 0.063, 0.0021)
      for (const x of [-0.0525, 0, 0.0525]) {
        const big = x === 0
        g.add(portal(big ? 0.029 : 0.024, big ? 0.064 : 0.056, x, y1, F + 0.0012, C.timberDark, light), at(figure([[-0.0165, 0], [0.0165, 0], [0, 0.0085]], 0.004, light), x, y1 + (big ? 0.0715 : 0.0635), F + 0.003), bead(0.0023, C.ochre, x, y1 + (big ? 0.075 : 0.067), F + 0.0055))
        g.add(window_(0.0185, 0.041, x, y2 + 0.009, F + 0.0006, light, 'round'), at(made(new THREE.TorusGeometry(0.0056, 0.0014, 6, 20), light), x, y2 + 0.0595, F + 0.0015), at(made(new THREE.CylinderGeometry(0.005, 0.005, 0.001, 18).rotateX(Math.PI / 2), stage > 2 ? C.lampAmber : C.signalBlue), x, y2 + 0.0595, F + 0.0012), window_(0.0125, 0.0155, x, y3 + 0.0065, F + 0.0006, light, 'flat'))
        for (const s of [-1, 1]) if (big) g.add(statue(0.021, C.white, s * 0.0192, y1 + 0.026, F + 0.0052), bit(0.0072, 0.0026, 0.0062, light, s * 0.0192, y1 + 0.0248, F + 0.004))
      }
      g.add(balustrade(0.166, 0, y3 + 0.036, F - 0.001, light, 0, 0.013), at(figure(curve([[-0.034, 0], [0.034, 0], [0.031, 0.01], [0.017, 0.0145], [0.0125, 0.026], [0, 0.034], [-0.0125, 0.026], [-0.017, 0.0145], [-0.031, 0.01]], 54), 0.009, light), 0, y3 + 0.0355, F - 0.004), at(made(new THREE.TorusGeometry(0.0072, 0.0017, 6, 22), p.trim), 0, y3 + 0.0495, F + 0.006), statue(0.022, C.white, 0, y3 + 0.0685, F))
      for (const x of [-0.079, -0.04, 0.04, 0.079]) g.add(urn(0.0145, light, x, y3 + 0.051, F - 0.001))
      // The towers.
      const tower = (x: number, floors: number) => {
        const t = group()
        for (let f = 0; f < floors; f++) {
          const [w, h, y] = [0.071 - f * 0.0042, f ? 0.078 : 0.094, f ? 0.095 + (f - 1) * 0.081 : 0]
          const open = f > 1
          if (open) t.add(...[0, 1, 2, 3].map((k) => at(at(pierced(w, h, 0.009, p.wall, [{ x: 0, y: 0.012, w: w * 0.38, h: h * 0.68 }]), 0, y, 0), Math.sin((k * Math.PI) / 2) * (w / 2 - 0.0045), y, Math.cos((k * Math.PI) / 2) * (w / 2 - 0.0045), (k * Math.PI) / 2)), bit(w * 0.6, h, w * 0.6, C.timberDark, 0, y + h / 2, 0), lathe([[0, 0.02], [0.0036, 0.0185], [0.0052, 0.009], [0.0085, 0.0015], [0.0085, 0]], C.ochre, 0, y + h * 0.38, w / 2 - 0.007, 12))
          else t.add(bit(w, h, w, p.wall, 0, y + h / 2, 0))
          t.add(at(cornice(w, w, 0, light, 0.8), 0, y + h - 0.0035, 0))
          for (let k = 0; k < 4; k++) {
            if (k === 2) continue
            const face = group()
            if (!open) face.add(window_(0.017, h * 0.5, 0, h * 0.24, 0, light, 'round'), at(figure([[-0.0125, 0], [0.0125, 0], [0, 0.0064]], 0.0034, light), 0, h * 0.79, 0.001))
            else face.add(trimmed({ x: 0, w: w * 0.38, h: h * 0.68 }, 0.0026, light, 0.0012, 0.003).translateY(0.012), balustrade(w * 0.42, 0, 0.0125, 0.0005, light, 0, 0.0115))
            for (const s of [-1, 1]) face.add(column(h * 0.88, 0.0023, light, s * w * 0.32, 0.004, 0.0035), column(h * 0.88, 0.0023, light, s * w * 0.44, 0.004, 0.0035))
            t.add(at(face, Math.sin((k * Math.PI) / 2) * (w / 2), y, Math.cos((k * Math.PI) / 2) * (w / 2), (k * Math.PI) / 2))
          }
        }
        return g.add(at(t, x, Y, 0.068))
      }
      tower(-0.1225, 4)
      // The north tower's crown, balustraded and domed.
      const top = Y + 0.095 + 3 * 0.081 + 0.004
      for (let k = 0; k < 4; k++) g.add(at(group(balustrade(0.058, 0, 0, 0.03, light, 0, 0.0125)), -0.1225, top, 0.068, (k * Math.PI) / 2), urn(0.0165, light, -0.1225 + (k < 2 ? -1 : 1) * 0.03, top + 0.012, 0.068 + (k % 2 ? -1 : 1) * 0.03))
      g.add(lathe([[0.023, 0], [0.023, 0.032], [0.0265, 0.035], [0.0265, 0.038]], p.wall, -0.1225, top - 0.002, 0.068, 8), cupola(0.0215, light, p.trim, -0.1225, top + 0.036, 0.068, { tall: 1.05, ribs: 8 }))
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU
        g.add(at(window_(0.0075, 0.0205, 0, 0, 0, light, 'round'), -0.1225 + Math.sin(a) * 0.0215, top + 0.006, 0.068 + Math.cos(a) * 0.0215, a), column(0.034, 0.0015, light, -0.1225 + Math.sin(a + TAU / 16) * 0.0245, top - 0.002, 0.068 + Math.cos(a + TAU / 16) * 0.0245, 6))
      }
      // The south tower stops halfway: stumps of columns and stones laid ready.
      tower(0.1225, 2)
      const half = Y + 0.095 + 0.082
      const random = rand(4)
      for (const [dx, dz, h] of [[-0.027, 0.027, 0.024], [-0.0145, 0.029, 0.036], [0.0145, 0.029, 0.031], [0.027, 0.027, 0.017], [0.029, 0.004, 0.026], [0.029, -0.016, 0.012], [-0.029, 0.0, 0.031], [-0.029, -0.02, 0.018]]) g.add(lathe([[0.0044, 0], [0.0044, 0.0024], [0.003, 0.004], [0.0027, h], [0, h + 0.0012]], light, 0.1225 + dx, half, 0.068 + dz, 9))
      for (let k = 0; k < 22; k++) g.add(bit(0.0085, 0.006, 0.0075, k % 3 ? p.wall : p.trim, 0.1225 - 0.02 + (k % 6) * 0.008, half + 0.003 + Math.floor(k / 12) * 0.006, 0.068 - 0.018 + (Math.floor(k / 6) % 2) * 0.012, random() * 0.2))
      g.add(at(crown(0.006, 0, 0, 0, [C.weed, C.leaf], 3, 12, 0.6), 0.147, half + 0.003, 0.09))
      // A round apse at the back.
      g.add(lathe([[0.05, 0], [0.05, H * 0.8], [0.054, H * 0.82], [0.052, H * 0.84], [0.03, H * 1.0], [0, H * 1.06]], p.wall, 0, Y, Z - D / 2, 20))
      if (stage > 1) {
        // The court in front: a sweep of steps, railings, orange trees, a fountain.
        for (let k = 0; k < 5; k++) g.add(bit(0.19 + k * 0.018, 0.0024 * (5 - k), 0.0085, k % 2 ? C.cream : C.white, 0, Y + 0.0012 * (5 - k) - 0.001, F + 0.017 + k * 0.0085))
        for (const s of [-1, 1]) {
          const x = s * 0.158
          for (let k = 0; k < 9; k++) g.add(bit(0.0009, 0.0165, 0.0009, C.iron, x + (k - 4) * 0.0056, Y + 0.0085, 0.156), lathe([[0.0012, 0], [0, 0.003]], C.ochre, x + (k - 4) * 0.0056, Y + 0.0165, 0.156, 5))
          g.add(bit(0.048, 0.0011, 0.0011, C.iron, x, Y + 0.0135, 0.156), bit(0.048, 0.0011, 0.0011, C.iron, x, Y + 0.0035, 0.156))
          for (const d of [-0.0255, 0.0255]) g.add(bit(0.0062, 0.021, 0.0062, light, x + d, Y + 0.0105, 0.156), bead(0.0036, light, x + d, Y + 0.0242, 0.156))
          g.add(tree(0.066, 0.021, x - 0.012, 0.132, Y, GREENS, { seed: 7 + s, fruit: C.orange, tufts: 18 }), tree(0.06, 0.019, x + 0.016, 0.138, Y, GREENS, { seed: 3 + s, fruit: C.orange, tufts: 18 }), cypress(0.11, s * 0.16, -0.02, Y), cypress(0.1, s * 0.162, -0.075, Y), urn(0.0165, light, s * 0.106, Y + 0.004, F + 0.054, C.coral))
        }
      }
      if (stage > 2) {
        for (let f = 0; f < 4; f++) for (const s of [-1, 1]) g.add(bulb(0.0023, C.lampWarm, -0.1225 + s * 0.0265, Y + (f ? 0.103 + (f - 1) * 0.081 : 0.01), 0.111 - f * 0.0018, 1.6))
        for (let k = 0; k < 16; k++) g.add(bulb(0.0019, C.lampWarm, (k / 15 - 0.5) * 0.164, y2 + 0.002, F + 0.0135, 1.5))
        for (const x of [-0.1225, 0.1225]) g.add(sheet((u, v) => [x + (u - 0.5) * 0.013, Y + 0.082 - v * 0.052 - (Math.abs(u - 0.5) < 0.2 && v > 0.99 ? -0.006 : 0), 0.112 + Math.sin(v * 4) * 0.0012], 4, 6, C.maroon), bit(0.0155, 0.0016, 0.0024, C.ochre, x, Y + 0.0825, 0.112), bit(0.013, 0.003, 0.0014, C.ochre, x, Y + 0.068, 0.1135))
        for (const [x, z, c, s] of [[-0.03, 0.152, C.berry, 0.7], [0.012, 0.148, C.white, 0.7], [0.026, 0.151, C.navy, 0.7], [0.074, 0.15, C.signalYellow, 0.6], [-0.082, 0.152, C.teal, 0.7]] as const) g.add(folk(x, z, c, Y, s))
        g.add(lampPost(-0.055, 0.154, Y, 0.04), lampPost(0.055, 0.154, Y, 0.04))
      }
      return g
    },
  },
  alcazaba: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.54, h: 0.33, d: 0.34, flat: true })
      const wall = p.wall === C.clay ? C.sand : p.wall
      const mark = p.wall === C.clay ? C.clay : p.trim
      const cliff = (z: number, at0: number) => smooth((at0 - z) / 0.016)
      const high = (x: number, z: number) => (0.046 * cliff(z, 0.112) + 0.05 * cliff(z, 0.048) * smooth((0.225 - Math.abs(x)) / 0.02) + 0.052 * cliff(z, -0.018) * smooth((0.178 - Math.abs(x - 0.012)) / 0.02)) * smooth((0.262 - Math.abs(x)) / 0.03) * smooth((z + 0.165) / 0.03)
      g.add(land(0.54, 0.34, high, C.moss, 90, 56), plate(curve([[-0.26, 0.09], [0.26, 0.09], [0.262, 0.15], [0, 0.166], [-0.262, 0.15]], 40), 0.003, C.sand))
      const [A, B, T] = [0.046, 0.096, 0.148]
      // Three rings of wall, each with its towers, stepping up the hill.
      const ring = (points: P3[], h: number, thick: number, seed: number) => points.slice(1).forEach((b, k) => g.add(rampart(points[k], b, h, wall, mark, seed + k * 5, thick)))
      ring([[-0.24, 0, 0.1], [-0.16, 0, 0.122], [-0.045, 0, 0.122], [0.045, 0, 0.13], [0.15, 0, 0.122], [0.24, 0, 0.098]], 0.056, 0.014, 1)
      ring([[-0.2, A, 0.034], [-0.115, A, 0.058], [0.02, A, 0.058], [0.125, A, 0.056], [0.205, A, 0.032]], 0.06, 0.013, 21)
      ring([[-0.15, B, -0.03], [-0.07, B, -0.008], [0.06, B, -0.008], [0.165, B, -0.03]], 0.06, 0.012, 41)
      for (const [x, y, z, w, h, turn] of [[-0.24, 0, 0.098, 0.036, 0.08, 0.2], [-0.158, 0, 0.124, 0.036, 0.074, 0], [-0.041, 0, 0.131, 0.036, 0.09, 0], [0.041, 0, 0.131, 0.036, 0.09, 0], [0.15, 0, 0.124, 0.036, 0.074, 0], [0.24, 0, 0.096, 0.036, 0.082, -0.2], [-0.203, A, 0.032, 0.033, 0.084, 0.2], [-0.115, A, 0.06, 0.033, 0.078, 0], [0.125, A, 0.058, 0.035, 0.09, 0], [0.207, A, 0.03, 0.033, 0.078, -0.2], [-0.152, B, -0.032, 0.033, 0.088, 0.2], [-0.07, B, -0.007, 0.03, 0.078, 0], [0.062, B, -0.007, 0.03, 0.078, 0], [0.168, B, -0.032, 0.036, 0.108, -0.2]]) g.add(keep(w, h, x, y, z, wall, mark, { turn, seed: Math.round(x * 500 + 200) }))
      // The gates: horseshoe arches of brick and marble, one behind another.
      const gate = (x: number, y: number, z: number, w: number, h: number) => {
        const t = group(bit(w * 1.7, h * 1.32, 0.013, wall, 0, h * 0.66, -0.004), portal(w, h, 0, 0, 0.0034, C.timberDark, C.white, 'moor'), bit(w * 1.62, h * 0.05, 0.003, C.white, 0, h * 1.17, 0.004), teeth(w * 1.7, h * 1.32, 0.0005, wall, mark, 0.8))
        for (let k = 0; k < 15; k++) {
          const a = -0.5 + ((Math.PI + 1) * k) / 14
          t.add(tilt(bit(w * 0.17, w * 0.085, 0.0016, k % 2 ? C.brick : C.white, Math.cos(a) * w * 0.69, h - w / 2 + Math.sin(a) * w * 0.69, 0.0052), 0, 0, a))
        }
        for (let k = 0; k < 11; k++) t.add(tilt(bit(w * 0.085, w * 0.085, 0.0014, k % 2 ? C.signalBlue : C.ochre, (k - 5) * w * 0.145, h * 1.24, 0.0032), 0, 0, Math.PI / 4))
        g.add(at(t, x, y, z))
      }
      gate(0, 0, 0.139, 0.027, 0.05)
      gate(0.01, A, 0.0675, 0.023, 0.046)
      gate(0, B, 0.001, 0.021, 0.044)
      // The palace on the top terrace: arcades, a tower with a tent roof, tiled wings.
      const white = C.white
      const roof = [C.roofTerracotta, C.roofTile] as const
      g.add(at(group(bit(0.13, 0.05, 0.04, white, 0, 0.025, -0.012), at(arcade(5, 0.025, 0.046, white, { kind: 'lobed', back: C.maroon, columns: C.cream, trim: C.ochre, depth: 0.007 }), 0, 0, 0.0125), bit(0.13, 0.004, 0.0105, C.signalBlue, 0, 0.048, 0.0125), at(gable(0.128, 0.052, 0.017, 0, ...roof, 0.01), 0, 0.0505, -0.006)), 0.012, T, -0.098))
      for (const [k, x] of [-0.077, 0.101].entries()) {
        const tall = k ? 0.084 : 0.066
        g.add(at(group(bit(0.043, tall, 0.047, white, 0, tall / 2, 0), at(cornice(0.043, 0.047, 0, C.cream, 0.5), 0, tall - 0.004, 0), ...[-1, 1].map((s) => window_(0.0085, 0.019, s * 0.0095, tall - 0.0285, 0.0237, C.ochre, 'moor', stage > 2)), azulejos(0.036, 0.0085, 0, 0.0075, 0.0238, p.roof), window_(0.0095, 0.021, 0, tall * 0.26, 0.0237, C.ochre, 'moor', stage > 2), at(window_(0.0095, 0.021, 0, tall - 0.0305, 0, C.ochre, 'moor', stage > 2), 0.0217, 0, 0, Math.PI / 2)), x, T, -0.093), tent(0.053, 0.057, 0.0225, x, T + tall + 0.0025, -0.093, ...roof))
      }
      g.add(at(group(bit(0.036, 0.034, 0.028, white, 0, 0.017, 0), at(arcade(3, 0.0108, 0.026, white, { kind: 'moor', back: C.timberDark, columns: C.cream, trim: C.ochre, depth: 0.004 }), 0, 0.004, 0.0155), tent(0.045, 0.037, 0.015, 0, 0.035, 0, ...roof)), 0.012, T + 0.052, -0.106), keep(0.05, 0.062, 0.05, T - 0.02, -0.138, wall, mark))
      // The court of the pools: a long basin, clipped hedges, brick paving.
      for (let i = 0; i < 13; i++) for (let j = 0; j < 4; j++) g.add(bit(0.0132, 0.0014, 0.0088, (i + j) % 2 ? C.roofTerracotta : C.sand, 0.012 + (i - 6) * 0.0138, T + 0.0008, -0.07 + j * 0.0093))
      g.add(rbox(0.078, 0.003, 0.0155, white, 0.012, T + 0.0018, -0.052, 0.0006), bit(0.073, 0.0034, 0.0105, C.waterBody, 0.012, T + 0.0019, -0.052), hedge(0.07, 0.0062, 0.006, 0.012, T, -0.0395, 0, 4), hedge(0.07, 0.0062, 0.006, 0.012, T, -0.0655, 0, 8))
      if (stage > 1) {
        // Gardens on the lower terraces: hedged beds, oranges, cypresses, water running down.
        for (const [x, z, y, h] of [[-0.19, 0.078, A, 0.075], [-0.135, 0.088, A, 0.068], [0.185, 0.078, A, 0.07], [0.09, 0.09, A, 0.075], [-0.095, 0.022, B, 0.08], [0.09, 0.022, B, 0.075], [-0.175, 0.006, B, 0.075], [0.18, 0.002, B, 0.065], [-0.115, -0.07, T, 0.075], [0.148, -0.066, T, 0.07]]) g.add(cypress(h, x, z, y - 0.002))
        for (const [x, z, y, k] of [[-0.08, 0.086, A, 1], [0.058, 0.09, A, 2], [0.215, 0.09, A * 0.9, 3], [-0.045, 0.026, B, 4], [0.05, 0.026, B, 5], [-0.21, 0.088, A * 0.9, 6]]) g.add(tree(0.048, 0.0165, x, z, y - 0.002, GREENS, { seed: k + 3, fruit: k % 2 ? C.orange : undefined, tufts: 16, boughs: 4 }))
        for (const s of [-1, 1]) g.add(hedge(0.05, 0.007, 0.006, s * 0.105, A, 0.096, 0, 3), blooms([...Array(14)].map((_, k): P2 => [s * 0.105 + (k - 6.5) * 0.0036, 0.089 + (k % 2) * 0.004]), A + 0.003, [C.signalRed, C.white, C.pink], 0.0034), hedge(0.036, 0.007, 0.006, s * 0.034, B, 0.036, 0, 6), blooms([...Array(10)].map((_, k): P2 => [s * 0.034 + (k - 4.5) * 0.0036, 0.029 + (k % 2) * 0.0036]), B + 0.003, [C.violet, C.white, C.signalYellow], 0.0034), feather(0.078, s * 0.222, 0.142, 0.003, 5 + s))
        // The Roman columns set beside the gate, and the ramp up to it.
        for (const x of [-0.085, -0.066, 0.066, 0.085]) g.add(column(0.03 + (Math.abs(x) > 0.08 ? 0.008 : 0), 0.0028, C.white, x, 0.003, 0.15))
        for (let k = 0; k < 8; k++) g.add(bit(0.032 + k * 0.001, 0.0013, 0.003, k % 2 ? C.brick : C.cream, 0, 0.0035, 0.1415 + k * 0.0032))
      }
      if (stage > 2) {
        for (const [x, y, z] of [[-0.0205, 0.036, 0.1465], [0.0205, 0.036, 0.1465], [-0.158, 0.03, 0.1425], [0.15, 0.03, 0.1425], [-0.115, A + 0.034, 0.077], [0.125, A + 0.036, 0.076], [-0.0085, A + 0.03, 0.072], [0.029, A + 0.03, 0.072], [-0.07, B + 0.034, 0.0085], [0.062, B + 0.034, 0.0085]]) g.add(torch(x, y, z))
        for (let k = 0; k < 9; k++) g.add(bulb(0.0015, C.lampWarm, -0.024 + k * 0.009, T + 0.0042, -0.0445, 1.5))
        g.add(flag(0.168, B + 0.108, -0.032, 0.05, 0.032, C.white, p.roof), flag(-0.041, 0.09, 0.131, 0.036, 0.022, p.roof, C.white), flag(0.041, 0.09, 0.131, 0.036, 0.022, p.roof, C.white), string([-0.056, T + 0.054, -0.072], [0.08, T + 0.056, -0.072], 13, [C.lampWarm, C.lampAmber], 0.0019, 0.007))
        for (const [x, y, z, c] of [[-0.022, 0.003, 0.156, C.berry], [0.024, 0.003, 0.158, C.signalBlue], [0.108, 0.003, 0.152, C.white], [0.03, A, 0.092, C.coral], [-0.03, A, 0.094, C.signalYellow], [0.0, B, 0.03, C.teal], [-0.03, T, -0.043, C.white], [0.055, T, -0.04, C.violet]] as const) g.add(folk(x, z, c, y, 0.58))
      }
      return g
    },
  },
  gibralfaro: {
    build: (p, stage = 3) => {
      const g = body({ w: 0.52, h: 0.4, d: 0.34, flat: true })
      const round = (x: number, z: number) => Math.hypot(x / 0.258, (z + 0.005) / 0.168)
      const rough = (x: number, z: number) => Math.sin(x * 61) * Math.cos(z * 53) * 0.0035 + Math.sin(x * 27 + z * 40) * 0.004
      const high = (x: number, z: number) => {
        const r = round(x, z)
        return r >= 1 ? 0 : 0.168 * smooth((1 - r) * 1.55) + rough(x, z) * smooth((1 - r) * 3)
      }
      g.add(land(0.52, 0.34, high, C.moss, 84, 56), plate(oval(0.257, 0.167, 0, -0.005, 56), 0.004, C.moss))
      const random = rand(8)
      // Bare rock breaking through.
      for (let k = 0; k < 34; k++) {
        const [x, z] = [(random() - 0.5) * 0.46, 0.02 + random() * 0.13]
        if (round(x, z) < 0.96) g.add(at(tilt(made(new THREE.DodecahedronGeometry(0.005 + random() * 0.007), k % 2 ? C.rock : C.stone), random() * 3, random() * 3), x, high(x, z), z))
      }
      // The curtain wall runs along the brow and folds back on itself, tower after tower.
      const brow: P2[] = [[-0.196, -0.012], [-0.152, 0.036], [-0.112, 0.03], [-0.072, 0.058], [-0.026, 0.052], [0.03, 0.06], [0.074, 0.044], [0.114, 0.05], [0.156, 0.026], [0.196, -0.014]]
      const spot = ([x, z]: P2): P3 => [x, high(x, z) - 0.002, z]
      brow.slice(1).forEach((b, k) => g.add(rampart(spot(brow[k]), spot(b), 0.037, p.wall, p.trim, k * 7 + 2, 0.012)))
      const back: P2[] = [[-0.196, -0.012], [-0.13, -0.07], [-0.04, -0.09], [0.05, -0.09], [0.135, -0.07], [0.196, -0.014]]
      back.slice(1).forEach((b, k) => g.add(rampart(spot(back[k]), spot(b), 0.033, p.wall, p.trim, k * 5 + 80, 0.011)))
      for (const [k, b] of brow.entries()) g.add(keep(k % 3 === 1 ? 0.031 : 0.026, k % 3 === 1 ? 0.066 : 0.054, b[0], high(...b) - 0.003, b[1], p.wall, p.trim, { seed: k * 3 + 5, turn: (k % 2 ? 1 : -1) * 0.12 }))
      for (const b of back.slice(1, -1)) g.add(keep(0.028, 0.056, b[0], high(...b) - 0.003, b[1], p.wall, p.trim, { seed: 31 }))
      // The coracha: a double wall that goes down the hill towards the Alcazaba.
      for (const [d, dz] of [[0, 0], [0.021, 0.009]]) {
        const line: P2[] = [[-0.182 + d, -0.004 + dz], [-0.208 + d, 0.035 + dz], [-0.214 + d, 0.072 + dz], [-0.196 + d, 0.11 + dz]]
        line.slice(1).forEach((b, k) => g.add(rampart(spot(line[k]), spot(b), 0.021, p.wall, p.trim, k + 60, 0.0075)))
      }
      // Inside: the great keep with a taller tower at its shoulder, a mosque, a cistern court.
      const T = high(0, 0) - 0.004
      g.add(keep(0.08, 0.106, 0.004, T, -0.012, p.wall, p.trim, { d: 0.062, seed: 11 }), keep(0.036, 0.148, 0.05, T, -0.026, p.wall, p.trim, { seed: 15 }), keep(0.034, 0.078, -0.044, T, 0.004, p.wall, p.trim, { seed: 19 }))
      g.add(at(portal(0.0185, 0.034, 0, 0, 0, C.timberDark, C.white, 'moor'), 0.004, T + 0.044, 0.0192), at(balustrade(0.032, 0, 0, 0, C.white, 0, 0.009), 0.004, T + 0.0425, 0.0265), bit(0.034, 0.0026, 0.012, p.trim, 0.004, T + 0.0418, 0.0235))
      for (const x of [-0.021, 0.029]) g.add(window_(0.0075, 0.0175, x, T + 0.077, 0.0192, C.white, 'moor', stage > 2))
      for (let k = 0; k < 13; k++) g.add(tilt(bit(0.0036, 0.0036, 0.0014, k % 2 ? C.brick : p.trim, 0.004 + (k - 6) * 0.0058, T + 0.0975, 0.0193), 0, 0, Math.PI / 4))
      g.add(at(group(bit(0.042, 0.03, 0.034, C.white, 0, 0.015, 0), at(arcade(3, 0.0128, 0.025, C.white, { kind: 'moor', back: C.maroon, columns: C.cream, trim: C.ochre, depth: 0.004 }), 0, 0, 0.0185), tent(0.05, 0.042, 0.016, 0, 0.0305, 0, C.roofTerracotta, C.roofTile)), 0.106, high(0.106, 0.004) - 0.004, 0.0), at(group(bit(0.036, 0.034, 0.03, C.white, 0, 0.017, 0), window_(0.0085, 0.017, -0.008, 0.011, 0.0152, C.ochre, 'moor', stage > 2), window_(0.0085, 0.017, 0.008, 0.011, 0.0152, C.ochre, 'moor', stage > 2), at(gable(0.035, 0.03, 0.0105, 0, C.roofTerracotta, C.roofTile, 0.008), 0, 0.0345, 0)), -0.104, high(-0.104, -0.012) - 0.004, -0.014))
      // The gate in the wall, and the path that climbs to it in turns.
      const gz = 0.067
      g.add(at(group(bit(0.04, 0.056, 0.014, p.wall, 0, 0.022, -0.003), portal(0.018, 0.034, 0, 0, 0.0043, C.timberDark, C.white, 'moor'), teeth(0.04, 0.05, 0.001, p.wall, p.trim, 0.8), bit(0.034, 0.0022, 0.003, C.white, 0, 0.0405, 0.0046)), 0.002, high(0.002, gz), gz))
      const route: P2[] = [[-0.03, 0.166], [0.05, 0.152], [0.108, 0.134], [0.086, 0.118], [0.0, 0.122], [-0.078, 0.113], [-0.07, 0.097], [-0.01, 0.099], [0.034, 0.09], [0.022, 0.08], [0.002, 0.073]]
      const way = new THREE.CatmullRomCurve3(route.map(([x, z]) => new THREE.Vector3(x, 0, z)))
      g.add(sheet((u, v) => {
        const [c, t] = [way.getPoint(u), way.getTangent(u)]
        const [x, z] = [c.x - t.z * (v - 0.5) * 0.0105, c.z + t.x * (v - 0.5) * 0.0105]
        return [x, Math.max(0.002, high(x, z)) + 0.0026, z]
      }, 110, 2, C.sand))
      for (let k = 0; k < 74; k++) {
        const [c, t] = [way.getPoint(k / 74), way.getTangent(k / 74)]
        const [x, z] = [c.x + t.z * 0.0062, c.z - t.x * 0.0062]
        g.add(bit(0.0042, 0.0042, 0.0034, k % 3 ? p.trim : C.cream, x, high(x, z) + 0.0024, z, k))
      }
      // Pines and scrub over the whole hill, thinner in the first stage.
      const near = (x: number, z: number) => Math.min(...[...Array(60)].map((_, k) => { const c = way.getPoint(k / 60); return Math.hypot(c.x - x, c.z - z) }))
      let made_ = 0
      for (let k = 0; k < 400 && made_ < (stage > 1 ? 34 : 16); k++) {
        const [x, z] = [(random() - 0.5) * 0.48, 0.055 + random() * 0.105]
        if (round(x, z) > 0.95 || near(x, z) < 0.013 || z < 0.078 - Math.abs(x) * 0.22 || (x < -0.165 && z < 0.12)) continue
        made_++
        const y = high(x, z) - 0.002
        g.add(made_ % 4 === 0 ? cypress(0.036 + random() * 0.014, x, z, y) : pine(0.034 + random() * 0.018, x, z, y, made_))
      }
      for (let k = 0; k < 60; k++) {
        const [x, z] = [(random() - 0.5) * 0.48, 0.05 + random() * 0.11]
        if (round(x, z) < 0.97 && near(x, z) > 0.0095 && z > 0.074 - Math.abs(x) * 0.2) g.add(bead(0.0032 + random() * 0.002, [C.weed, C.leaf, C.leafLight][k % 3], x, high(x, z) + 0.001, z))
      }
      if (stage > 1) g.add(flag(0.05, T + 0.148, -0.026, 0.062, 0.042, p.roof, C.signalYellow), flag(-0.026, high(-0.026, 0.052) + 0.05, 0.052, 0.034, 0.02, C.white, C.green), flag(0.03, high(0.03, 0.06) + 0.05, 0.06, 0.034, 0.02, C.white, C.green), cypress(0.07, 0.082, -0.03, T - 0.004), cypress(0.06, -0.076, -0.028, T - 0.008), cypress(0.066, 0.138, -0.022, high(0.138, -0.022)))
      if (stage > 2) {
        for (const b of brow) g.add(torch(b[0], high(...b) + 0.03, b[1] + 0.0165))
        for (let k = 1; k < 12; k++) {
          const c = way.getPoint(k / 12)
          g.add(at(lampPost(0, 0, 0, 0.0125), c.x, high(c.x, c.z + 0.007) + 0.001, c.z + 0.007))
        }
        for (const [t, c] of [[0.12, C.berry], [0.32, C.white], [0.5, C.signalYellow], [0.77, C.coral]] as const) {
          const v = way.getPoint(t)
          g.add(folk(v.x, v.z, c, high(v.x, v.z) + 0.003, 0.5))
        }
        // Fireworks over the fair in August: trails that bend and end in sparks.
        for (const [x, y, r, c, d] of [[-0.12, 0.36, 0.044, C.lampRed, C.lampWarm], [0.13, 0.385, 0.052, C.lampAmber, C.lampWhite], [-0.012, 0.425, 0.036, C.lampGreen, C.lampWhite]] as const) for (let k = 0; k < 18; k++) {
          const a = (k / 18) * TAU
          for (const [j, s] of [0.35, 0.55, 0.74, 0.9, 1].entries()) g.add(bulb(0.0011 + j * 0.0004, j > 3 ? d : c, x + Math.cos(a) * r * s, y + Math.sin(a) * r * s - s * s * r * 0.2, -0.05 + Math.sin(k * 2.4) * 0.012 * s, 1.8))
        }
      }
      return g
    },
  },
}
void [ball]
