// Gardens, boats, lamps and promenades drawn again in more detail.
import * as THREE from 'three/webgpu'
import { ball, bar, bulb, chip, glow, pane, rand, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import {
  arcade, balustrade, bead, bit, blooms, column, crown, cupola, curve, cypress, feather, figure, flag, hedge, lanternOf, lathe, made, oval, pierced, plate, raceme, rail, scroll, sheet, steps, tree, trimmed, tile, tube, urn,
  type P2, type P3,
} from './fine'
import { at, azulejos, body, disc, farolillo, group, lamplight, person, string, type Model, type Paint } from './parts'
import { DEEP, LONG } from './streets'

type Redone = Partial<Omit<Design, 'build'>> & { build: (p: Paint) => Model; span?: undefined }
const TAU = Math.PI * 2
const spin = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => {
  o.rotation.set(x, y, z)
  return o
}
const hoop = (r: number, thick: number, color: string, x: number, y: number, z: number, flat = false, n = 24): THREE.Mesh => at(made(flat ? new THREE.TorusGeometry(r, thick, 5, n).rotateX(Math.PI / 2) : new THREE.TorusGeometry(r, thick, 5, n), color), x, y, z)
// The eight-pointed star of Andalusian tiles.
const star = (s: number, h: number, color: string, x: number, y: number, z: number): Model => at(group(tile(s, h, s, color), tile(s, h, s, color, 0, 0, 0, Math.PI / 4)), x, y, z)
const water = (from: P3, to: P3, high: number, n = 9, r = 0.0011): THREE.Mesh => tube([...Array(n)].map((_, k): P3 => {
  const t = k / (n - 1)
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * high, from[2] + (to[2] - from[2]) * t]
}), r, C.white, 16, 5)
const GREENS = [C.weed, C.leaf, C.leafLight]

const gardens: Record<string, Redone> = {
  naranjos: {
    note: 'A cloister of horseshoe arches, star tiles, water channels and orange trees in flower, as beside the cathedral.',
    build: (p) => {
      const g = body({ w: 0.27, h: 0.07, d: 0.14, flat: true }, rbox(0.27, 0.006, 0.15, p.wall, 0, 0.003, 0, 0.001))
      const Y = 0.006
      // The floor: stars and crosses, with a border.
      for (let i = 0; i < 16; i++) for (let j = 0; j < 8; j++) {
        const [x, z] = [(i - 7.5) * 0.0162, (j - 3.5) * 0.0162 + 0.004]
        g.add(bit(0.0156, 0.0012, 0.0156, (i + j) % 2 ? p.roof : C.sand, x, Y, z))
        if ((i + j) % 2) g.add(star(0.0074, 0.0014, i % 4 < 2 ? C.signalBlue : C.tealDeep, x, Y + 0.0004, z), star(0.0034, 0.0016, C.ochre, x, Y + 0.0007, z))
      }
      // The cloister behind, with a tiled dado and a roof of barrel tiles.
      const wall = group(arcade(9, 0.0285, 0.05, C.white, { kind: 'moor', back: C.roofTile, columns: C.cream, trim: C.ochre, depth: 0.008 }), bit(0.268, 0.004, 0.016, C.white, 0, 0.0525, 0), bit(0.268, 0.002, 0.012, C.signalBlue, 0, 0.0498, 0.0004))
      for (let k = 0; k < 40; k++) wall.add(tube([[-0.132 + k * 0.00677, 0.064, -0.008], [-0.132 + k * 0.00677, 0.0555, 0.0135]], 0.0025, k % 6 === 2 ? C.roofTile : C.roofTerracotta, 1, 6))
      g.add(at(wall, 0, Y, -0.064))
      // An octagonal basin with two bowls; channels run from it to the trees.
      g.add(lathe([[0.0325, 0], [0.034, 0.002], [0.034, 0.012], [0.0315, 0.014], [0.0295, 0.0125], [0.0295, 0.008]], p.wall, 0, Y, 0.012, 8), at(lathe([[0.0296, 0], [0, 0.0002]], C.waterBody, 0, 0, 0, 8), 0, Y + 0.0105, 0.012), lathe([[0.005, 0], [0.007, 0.003], [0.0036, 0.007], [0.0036, 0.016], [0.0165, 0.021], [0.0175, 0.0235], [0.015, 0.0235], [0.0145, 0.022]], C.white, 0, Y + 0.008, 0.012, 14), at(lathe([[0.0148, 0], [0, 0.0002]], C.waterBody, 0, 0, 0, 14), 0, Y + 0.0302, 0.012), lathe([[0.003, 0], [0.002, 0.008], [0.0085, 0.0115], [0.0092, 0.0135], [0.0075, 0.0135], [0, 0.0125]], C.white, 0, Y + 0.03, 0.012, 12))
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU
        g.add(at(azulejos(0.022, 0.0085, 0, 0, 0, C.signalBlue), Math.sin(a) * 0.0315, Y + 0.007, 0.012 + Math.cos(a) * 0.0315, a), water([Math.sin(a) * 0.0085, Y + 0.043, 0.012 + Math.cos(a) * 0.0085], [Math.sin(a) * 0.0138, Y + 0.031, 0.012 + Math.cos(a) * 0.0138], 0.003, 7, 0.0008), water([Math.sin(a) * 0.0165, Y + 0.0315, 0.012 + Math.cos(a) * 0.0165], [Math.sin(a) * 0.025, Y + 0.011, 0.012 + Math.cos(a) * 0.025], 0.005, 7, 0.0009))
      }
      g.add(water([0, Y + 0.043, 0.012], [0.0005, Y + 0.047, 0.012], 0.007, 5, 0.0012))
      for (const s of [-1, 1]) g.add(bit(0.098, 0.0026, 0.0075, C.white, s * 0.084, Y + 0.0006, 0.012), bit(0.097, 0.003, 0.004, C.waterBody, s * 0.084, Y + 0.0008, 0.012))
      // Trees in round beds, with fruit and blossom; low box between them.
      let n = 0
      for (const x of [-0.108, -0.066, 0.066, 0.108]) for (const z of [-0.026, 0.05]) {
        n++
        g.add(lathe([[0.0125, 0], [0.0125, 0.0036], [0.0105, 0.0036]], C.roofTerracotta, x, Y, z, 14), lathe([[0.0105, 0.003], [0, 0.0032]], C.timberDark, x, Y, z, 12), tree(0.05, 0.0165, x, z, Y, GREENS, { seed: n + 2, boughs: 4, fruit: p.trim, tufts: 22, size: 0.66, lean: 0.03 }))
        for (let k = 0; k < 7; k++) g.add(bead(0.0013, C.white, x + Math.cos(k * 2.4) * 0.016, Y + 0.038 + Math.sin(k * 1.7) * 0.008, z + Math.abs(Math.sin(k * 2.4)) * 0.016))
      }
      for (const s of [-1, 1]) g.add(hedge(0.03, 0.007, 0.007, s * 0.087, Y, -0.026, 0, 3), hedge(0.03, 0.007, 0.007, s * 0.087, Y, 0.05, 0, 6), urn(0.014, C.white, s * 0.128, Y, 0.066, C.coral), at(group(bit(0.026, 0.002, 0.009, C.white, 0, 0.0085, 0), azulejos(0.026, 0.0075, 0, 0.004, 0.0036, C.green)), s * 0.043, Y, 0.066))
      return g.add(at(person(0, 0, C.berry), -0.022, Y, 0.06, 0, 0.8), at(person(0, 0, C.navy), 0.03, Y, -0.034, 0, 0.8)) as Model
    },
  },
  concepcion: {
    note: 'An iron pavilion on a tiled terrace, dripping with wisteria, over a lily pond. After La Concepción gardens.',
    build: (p) => {
      const g = body({ w: 0.25, h: 0.15, d: 0.15, flat: false }, plate(curve([[-0.12, -0.05], [0, -0.07], [0.12, -0.05], [0.126, 0.03], [0.07, 0.07], [-0.04, 0.074], [-0.122, 0.04]], 40), 0.004, C.grass))
      const Y = 0.004
      // Three steps, a star on the floor.
      for (let k = 0; k < 3; k++) g.add(lathe([[0.07 - k * 0.0065, 0], [0.07 - k * 0.0065, 0.0036], [0, 0.0036]], k % 2 ? C.stone : p.roof, 0, Y + k * 0.0036, -0.012, 8))
      const F = Y + 0.0108
      for (let k = 0; k < 8; k++) g.add(at(bit(0.012, 0.001, 0.04, k % 2 ? C.signalBlue : C.ochre), Math.sin((k / 8) * TAU) * 0.024, F + 0.0004, -0.012 + Math.cos((k / 8) * TAU) * 0.024, (k / 8) * TAU))
      g.add(star(0.022, 0.0016, p.roof, 0, F + 0.0006, -0.012))
      // Eight pairs of slender iron columns with scrolls and lace between them.
      const R = 0.05
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU
        const [x, z] = [Math.sin(a) * R, Math.cos(a) * R - 0.012]
        const b = (k / 8) * TAU
        const side = 2 * R * Math.sin(Math.PI / 8)
        const mid = R * Math.cos(Math.PI / 8)
        g.add(column(0.078, 0.0019, p.wall, x, F, z, 8), bead(0.0028, C.ochre, x, F + 0.052, z))
        const lace = group(pierced(side, 0.02, 0.0024, p.wall, [{ x: 0, y: -0.004, w: side * 0.68, h: 0.0165 }, { x: -side * 0.41, y: 0.011, w: 0.0044, h: 0.0044, kind: 'eye' }, { x: side * 0.41, y: 0.011, w: 0.0044, h: 0.0044, kind: 'eye' }]), scroll(0.0052, p.wall, -side * 0.37, -0.002, 0, 1, 0.0009), scroll(0.0052, p.wall, side * 0.37, -0.002, 0, -1, 0.0009))
        g.add(at(lace, Math.sin(b) * mid, F + 0.0585, Math.cos(b) * mid - 0.012, b))
        if (k !== 0) {
          const low = group(bit(side * 0.94, 0.0014, 0.0014, p.wall, 0, 0.0165, 0), bit(side * 0.94, 0.0014, 0.0014, p.wall, 0, 0.003, 0))
          for (let j = 0; j < 4; j++) low.add(hoop(0.0042, 0.0007, p.wall, (j - 1.5) * side * 0.23, 0.0098, 0, false, 12))
          g.add(at(low, Math.sin(b) * mid, F, Math.cos(b) * mid - 0.012, b))
        }
      }
      g.add(lathe([[0.052, 0], [0.057, 0.001], [0.057, 0.004], [0.053, 0.006]], p.wall, 0, F + 0.078, -0.012, 8), cupola(0.049, p.wall, C.ochre, 0, F + 0.083, -0.012, { tall: 0.62, ribs: 16 }))
      // Wisteria over the eaves: a mat of leaves and long racemes, longest at the front corners.
      const random = rand(31)
      for (let k = 0; k < 70; k++) {
        const a = random() * TAU
        const r = 0.05 + random() * 0.009
        g.add(bead(0.0042 + random() * 0.0028, [C.leaf, C.leafLight, C.weed, p.trim][k % 4], Math.sin(a) * r, F + 0.083 + random() * 0.007 - (r - 0.05) * 0.3, Math.cos(a) * r - 0.012))
      }
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * TAU + random() * 0.1
        const front = Math.cos(a) > 0.55 && Math.abs(Math.sin(a)) < 0.45
        g.add(raceme(Math.sin(a) * 0.057, F + 0.08, Math.cos(a) * 0.057 - 0.012, (front ? 0.012 : 0.022) + random() * 0.018, k % 3 ? p.trim : C.jellyGlow, C.jellyBell, 0.0046))
      }
      for (const a of [2.0, 4.3, 0.95]) g.add(tube([[Math.sin(a) * 0.056, Y, Math.cos(a) * 0.056 - 0.012], [Math.sin(a + 0.12) * 0.053, F + 0.03, Math.cos(a + 0.12) * 0.053 - 0.012], [Math.sin(a - 0.06) * 0.054, F + 0.06, Math.cos(a - 0.06) * 0.054 - 0.012], [Math.sin(a) * 0.056, F + 0.084, Math.cos(a) * 0.056 - 0.012]], 0.0022, C.timber, 14, 6))
      // A pond with lilies, a path, beds and urns.
      const pond = curve([[0.056, 0.03], [0.09, 0.02], [0.114, 0.034], [0.1, 0.054], [0.07, 0.06], [0.05, 0.048]], 36)
      g.add(plate(pond, 0.0036, C.waterBody, Y - 0.001))
      pond.forEach(([x, z], k) => { if (k % 2 === 0) g.add(at(ball(0.0034, k % 4 ? C.stone : C.rock), x, Y + 0.0014, z)) })
      for (const [x, z, c] of [[0.074, 0.036, C.pink], [0.09, 0.032, C.white], [0.084, 0.05, C.coral], [0.1, 0.044, C.white], [0.066, 0.048, C.pink]] as const) {
        g.add(lathe([[0.0052, 0], [0, 0.0004]], C.green, x, Y + 0.0032, z, 12))
        for (let k = 0; k < 6; k++) g.add(at(spin(bead(0.0014, c), 0, 0, 0), x + Math.cos(k * 1.05) * 0.0017, Y + 0.0046, z + Math.sin(k * 1.05) * 0.0017))
      }
      for (let k = 0; k < 7; k++) g.add(at(plate(curve([[-0.008, -0.003], [0.007, -0.004], [0.0085, 0.003], [-0.006, 0.0042]], 14), 0.0014, C.stone), -0.004 + Math.sin(k * 0.7) * 0.006, Y, 0.062 + k * 0.0002 - k * 0.0014))
      const beds: P2[] = []
      for (let k = 0; k < 24; k++) beds.push([-0.112 + (k % 8) * 0.0074 + random() * 0.003, 0.022 + Math.floor(k / 8) * 0.011 + random() * 0.003])
      g.add(blooms(beds, Y + 0.0045, [p.trim, C.white, C.pink, C.jellyGlow], 0.0044), tree(0.1, 0.034, -0.098, -0.03, Y, GREENS, { seed: 9, tufts: 26 }), feather(0.1, 0.1, -0.03, Y, 6), cypress(0.09, 0.076, -0.048, Y), cypress(0.08, -0.066, -0.054, Y), urn(0.018, p.roof, -0.036, Y, 0.052, C.pink), urn(0.018, p.roof, 0.034, Y, 0.054, C.pink))
      return g.add(at(group(bit(0.026, 0.002, 0.008, p.roof, 0, 0.009, 0), bit(0.026, 0.008, 0.0016, p.roof, 0, 0.0145, -0.004), bit(0.0022, 0.009, 0.007, p.roof, -0.011, 0.0045, 0), bit(0.0022, 0.009, 0.007, p.roof, 0.011, 0.0045, 0)), 0, F, -0.026)) as Model
    },
  },
  biznaga: {
    id: 'arboreto', name: 'Arboretum', note: 'A palm house and rare trees from everywhere the ships have been, along a winding path.', paint: { wall: C.white, trim: C.violet, roof: C.leaf },
    build: (p) => {
      const g = body({ w: 0.29, h: 0.17, d: 0.15, flat: true }, plate(curve([[-0.14, -0.056], [-0.05, -0.076], [0.06, -0.074], [0.14, -0.05], [0.146, 0.03], [0.09, 0.072], [-0.02, 0.078], [-0.12, 0.066], [-0.148, 0.01]], 48), 0.005, C.grass))
      const Y = 0.005
      // The palm house: glass on white ribs, with the tallest palms inside it.
      const [bx, bz] = [0.008, -0.034]
      g.add(at(rbox(0.1, 0.008, 0.05, C.stone, 0, 0.004, 0, 0.001), bx, Y, bz))
      const vault = (r: number, long: number, x: number, y: number, n: number) => {
        for (let k = 0; k < n; k++) for (let j = 0; j < 9; j++) {
          const [a, b] = [(j / 9) * Math.PI, ((j + 1) / 9) * Math.PI]
          const [px, py, pz] = [x + ((k + 0.5) / n - 0.5) * long, y + Math.sin((a + b) / 2) * r, -Math.cos((a + b) / 2) * r]
          const m = lit(0.93 * (long / n), (r * Math.PI) / 9 - 0.0006, j % 3 === 1)
          m.position.set(bx + px, py, bz + pz)
          m.rotation.x = Math.PI / 2 - (a + b) / 2
          m.rotation.x = -(Math.PI / 2 - (a + b) / 2)
          g.add(m)
        }
        for (let k = 0; k <= n; k++) g.add(tube([...Array(13)].map((_, j): P3 => [bx + x + (k / n - 0.5) * long, y + Math.sin((j / 12) * Math.PI) * r * 1.02, bz - Math.cos((j / 12) * Math.PI) * r * 1.02]), 0.0012, p.wall, 16, 5))
        for (const j of [2, 4.5, 7]) g.add(bit(long, 0.0016, 0.0016, p.wall, bx + x, y + Math.sin((j / 9) * Math.PI) * r * 1.02, bz - Math.cos((j / 9) * Math.PI) * r * 1.02))
      }
      const lit = (w: number, h: number, late: boolean): THREE.Mesh => {
        const m = made(new THREE.BoxGeometry(w, h, 0.0012), late ? C.mint : C.paleBlue)
        m.castShadow = false
        return m
      }
      vault(0.021, 0.034, -0.032, Y + 0.02, 4)
      vault(0.021, 0.034, 0.032, Y + 0.02, 4)
      for (const s of [-1, 1]) {
        g.add(bit(0.034, 0.013, 0.042, C.paleBlue, bx + s * 0.032, Y + 0.0145, bz))
        for (let k = 0; k < 5; k++) g.add(bit(0.0014, 0.014, 0.0436, p.wall, bx + s * 0.032 + (k - 2) * 0.0084, Y + 0.0145, bz))
        g.add(lathe([[0.021, 0], [0.0215, 0.001], [0, 0.001]], p.wall, bx + s * 0.049, Y + 0.02, bz, 12))
      }
      g.add(lathe([[0.023, 0], [0.023, 0.03]], C.paleBlue, bx, Y + 0.008, bz, 16), lathe([[0.0245, 0], [0.0245, 0.003], [0.022, 0.004]], p.wall, bx, Y + 0.037, bz, 16), cupola(0.023, C.mint, p.wall, bx, Y + 0.04, bz, { tall: 1.05, ribs: 14 }))
      for (let k = 0; k < 14; k++) g.add(bit(0.0016, 0.03, 0.0016, p.wall, bx + Math.sin((k / 14) * TAU) * 0.0235, Y + 0.023, bz + Math.cos((k / 14) * TAU) * 0.0235))
      g.add(at(pierced(0.018, 0.026, 0.006, p.wall, [{ x: 0, w: 0.0115, h: 0.021 }]), bx, Y + 0.004, bz + 0.026), bit(0.011, 0.02, 0.002, C.green, bx, Y + 0.0145, bz + 0.024), steps(0.02, 2, 0.003, 0.005, C.stone, bx, Y, bz + 0.032))
      // Paths of pale gravel, a pond with a red bridge.
      const path: P2[] = [[-0.13, 0.05], [-0.09, 0.036], [-0.05, 0.05], [-0.01, 0.046], [0.012, 0.018], [0.05, 0.03], [0.09, 0.05], [0.13, 0.03]]
      const way = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)))
      g.add(sheet((u, v) => {
        const at0 = way.getPoint(u)
        const t = way.getTangent(u)
        return [at0.x - t.z * (v - 0.5) * 0.012, Y + 0.0012, at0.z + t.x * (v - 0.5) * 0.012]
      }, 50, 1, C.sand))
      const pond = curve([[0.03, 0.052], [0.056, 0.044], [0.084, 0.06], [0.064, 0.072], [0.034, 0.07]], 30)
      g.add(plate(pond, 0.0026, C.waterBody, Y - 0.0006))
      pond.forEach(([x, z], k) => { if (k % 2) g.add(at(ball(0.003, k % 4 === 1 ? C.stone : C.rock), x, Y + 0.001, z)) })
      const arc = (t: number, z: number): P3 => [0.03 + t * 0.05, Y + 0.003 + Math.sin(t * Math.PI) * 0.011, z]
      g.add(sheet((u, v) => arc(u, 0.056 + v * 0.01), 12, 1, C.timber))
      for (const z of [0.056, 0.066]) {
        g.add(tube([0, 0.25, 0.5, 0.75, 1].map((t): P3 => [arc(t, z)[0], arc(t, z)[1] + 0.0085, z]), 0.0009, C.signalRed, 14, 5))
        for (let k = 0; k < 7; k++) g.add(bit(0.0011, 0.0085, 0.0011, C.signalRed, arc(k / 6, z)[0], arc(k / 6, z)[1] + 0.0042, z))
      }
      // Trees. The great fig, with buttress roots and roots let down from its boughs.
      g.add(tree(0.115, 0.05, -0.1, -0.026, Y, [C.moss, C.weed, C.leaf], { seed: 5, boughs: 6, tufts: 34, size: 0.52, bark: C.rock }))
      for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU
        g.add(sheet((u, v) => [-0.1 + Math.cos(a) * (0.003 + u * 0.017), Y + v * (1 - u) ** 1.8 * 0.027, -0.026 + Math.sin(a) * (0.003 + u * 0.017)], 7, 1, C.rock))
        if (k < 6) g.add(tube([[-0.1 + Math.cos(a) * 0.033, Y + 0.074, -0.026 + Math.sin(a) * 0.026], [-0.1 + Math.cos(a) * 0.031, Y + 0.03, -0.026 + Math.sin(a) * 0.024], [-0.1 + Math.cos(a) * 0.032, Y, -0.026 + Math.sin(a) * 0.025]], 0.0009, C.rock, 8, 4))
      }
      // The dragon tree: an umbrella on a bundle of bare arms.
      const [dx, dz] = [-0.044, 0.018]
      g.add(tube([[dx, Y, dz], [dx, Y + 0.028, dz]], 0.0052, C.rock, 3, 8))
      for (let k = 0; k < 9; k++) {
        const a = (k / 9) * TAU
        const r = k % 3 ? 0.019 : 0.009
        g.add(tube([[dx, Y + 0.024, dz], [dx + Math.cos(a) * r * 0.5, Y + 0.036, dz + Math.sin(a) * r * 0.5], [dx + Math.cos(a) * r, Y + 0.05, dz + Math.sin(a) * r]], 0.0024, C.rock, 6, 6))
        for (let j = 0; j < 14; j++) {
          const b = j * 2.4
          const up = 0.35 + (j % 3) * 0.3
          g.add(bar([dx + Math.cos(a) * r, Y + 0.05, dz + Math.sin(a) * r], [dx + Math.cos(a) * r + Math.cos(b) * 0.0115, Y + 0.05 + up * 0.0105, dz + Math.sin(a) * r + Math.sin(b) * 0.0115], 0.0009, j % 2 ? C.green : C.weed, 3))
        }
      }
      // A monkey puzzle, tier on tier.
      const [mx, mz] = [0.076, -0.036]
      g.add(lathe([[0.0042, 0], [0.0018, 0.124]], C.timber, mx, Y, mz, 7))
      for (let f = 0; f < 8; f++) for (let k = 0; k < 7; k++) {
        const a = (k / 7) * TAU + f * 0.5
        const [r, y] = [0.031 * (1 - f / 8.6), Y + 0.032 + f * 0.0122]
        g.add(tube([[mx, y, mz], [mx + Math.cos(a) * r * 0.6, y - 0.002, mz + Math.sin(a) * r * 0.6], [mx + Math.cos(a) * r, y + 0.0055, mz + Math.sin(a) * r]], 0.0023, f % 2 ? C.moss : C.green, 8, 5))
      }
      // A jacaranda in flower, a palm from the south, a traveller's fan, bamboo.
      g.add(tree(0.08, 0.034, 0.114, 0.012, Y, [p.trim, C.jellyGlow, p.trim], { seed: 12, tufts: 28 }), feather(0.13, -0.05, -0.052, Y, 4), feather(0.075, 0.134, -0.02, Y, 11))
      for (let k = 0; k < 9; k++) {
        const a = -1.15 + k * 0.2875
        g.add(tube([[-0.124, Y, 0.032], [-0.124 + Math.sin(a) * 0.02, Y + Math.cos(a) * 0.02, 0.032]], 0.0011, C.leafLight, 3, 5), at(spin(sheet((u, v) => [(v - 0.5) * 0.0085 * Math.sin(Math.PI * (0.06 + u * 0.92)), 0.018 + u * 0.026, Math.abs(v - 0.5) * 0.003], 6, 2, k % 2 ? C.leaf : C.weed), 0, 0, -a), -0.124, Y, 0.032))
      }
      const random = rand(17)
      for (let k = 0; k < 16; k++) {
        const [x, z, h] = [0.03 + random() * 0.03 + 0.016, -0.066 + random() * 0.012, 0.05 + random() * 0.03]
        g.add(bar([x, Y, z], [x + (random() - 0.5) * 0.014, Y + h, z], 0.0009, k % 2 ? C.leafLight : C.ochre, 5), bead(0.0034, C.leaf, x + (random() - 0.5) * 0.012, Y + h * 0.9, z), bead(0.003, C.leafLight, x + (random() - 0.5) * 0.012, Y + h * 0.7, z))
      }
      // Beds along the path, each with a little label.
      for (const [x, z, c] of [[-0.082, 0.058, [C.coral, C.signalRed, C.white]], [-0.018, 0.064, [C.signalYellow, C.orange, C.white]], [0.104, 0.046, [C.berry, C.pink, C.white]], [-0.014, 0.012, [C.white, p.trim, C.jellyGlow]]] as [number, number, string[]][]) {
        g.add(blooms([...Array(13)].map((_, k): P2 => [x + Math.cos(k * 2.4) * Math.sqrt(k) * 0.0038, z + Math.sin(k * 2.4) * Math.sqrt(k) * 0.0026]), Y + 0.004, c, 0.0036), bit(0.0008, 0.008, 0.0008, C.iron, x + 0.017, Y + 0.004, z + 0.006), spin(bit(0.0062, 0.004, 0.0008, C.white, x + 0.017, Y + 0.009, z + 0.006), -0.3))
      }
      return g.add(at(person(0, 0, C.signalBlue), -0.064, Y, 0.044, 0, 0.8), at(person(0, 0, C.coral), 0.028, Y, 0.03, 0, 0.8)) as Model
    },
  },
}

// ------------------------------------------------------------------ boats
interface Hull { l: number; b: number; high: (u: number) => number; deep: number; full?: number; rake?: number; stern?: number; bands: [from: number, to: number, color: string][]; deck?: string; deckAt?: number }
// A real hull: rounded in section, fine at the bow, with its sheer and its planks in bands of colour.
const shell = (h: Hull): { g: Model; edge: (u: number, side: number, out?: number, v?: number) => P3 } => {
  const { l, b, high, deep, full = 0.55, rake = 0.03, stern = 0.62 } = h
  const wide = (u: number) => (u > 0.55 ? Math.max(0, Math.cos(((u - 0.55) / 0.45) * 1.5708)) ** 0.75 : stern + (1 - stern) * Math.sin((u / 0.55) * 1.5708))
  const edge = (u: number, side: number, out = 0, v = 1): P3 => {
    const section = Math.min(1, 0.12 + 0.88 * Math.sin(Math.min(1, v) * 1.5708) ** full)
    return [(u - 0.5) * l + (u > 0.55 ? ((u - 0.55) / 0.45) ** 2 * rake * v : -(((0.55 - u) / 0.55) ** 3) * rake * 0.6 * v), -deep + (high(u) + deep) * v, side * ((b / 2) * wide(u) * section + out)]
  }
  const g = group()
  for (const [from, to, color] of h.bands) for (const side of [-1, 1]) g.add(sheet((u, v) => edge(u, side, 0, from + (to - from) * v), 34, 4, color))
  g.add(sheet((u, v) => edge(0, u * 2 - 1, 0, v), 8, 8, h.bands[h.bands.length - 1][2]))
  g.add(sheet((u, v) => {
    const [x, y, z] = edge(u, 1, -0.0012, h.deckAt ?? 0.9)
    return [x, y, z * (v * 2 - 1)]
  }, 30, 2, h.deck ?? C.timber))
  for (const side of [-1, 1]) g.add(tube([...Array(16)].map((_, k) => edge(k / 15, side)), 0.0019, C.timber, 40, 5))
  return { g, edge }
}
// A sail full of wind, on its yard.
const squareSail = (x: number, y: number, w: number, h: number, color: string, belly = 0.016, stripe?: string): Model => {
  const g = group()
  const panels = stripe ? 7 : 1
  for (let k = 0; k < panels; k++) g.add(sheet((u, v) => {
    const s = (k + u) / panels
    return [x + Math.sin(s * Math.PI) * 0.004 + Math.sin(v * Math.PI) * belly * 0.4 * 0 + (s - 0.5) * w * (0.88 + 0.12 * v), y - h * v + Math.sin(s * Math.PI) * h * 0.09 * v, 0.006 + Math.sin(Math.min(1, v * 1.08) * 2.6) * belly * (0.55 + 0.45 * Math.sin(s * Math.PI))]
  }, stripe ? 3 : 12, 8, stripe && k % 2 ? stripe : color))
  g.add(bar([x - w * 0.48, y + 0.0018, 0.005], [x + w * 0.48, y + 0.0018, 0.005], 0.0017, C.timber, 6))
  for (let k = 0; k <= 6; k++) g.add(bead(0.0013, C.rope, x + (k / 6 - 0.5) * w * 0.88, y + 0.0004, 0.0066))
  return g
}

const boats: Record<string, Redone> = {
  goleta: {
    note: 'Three masts, fourteen sails, gunports, a gilded stern and a golden lady at the bow.',
    build: (p) => {
      const g = body({ w: 0.36, h: 0.05, d: 0.09, flat: true })
      const high = (u: number) => 0.036 + (u - 0.45) ** 2 * 0.1 + (u < 0.24 ? 0.012 : 0)
      const { g: h, edge } = shell({ l: 0.33, b: 0.082, high, deep: 0.02, rake: 0.036, stern: 0.7, bands: [[0, 0.42, p.roof], [0.42, 0.62, p.wall], [0.62, 0.76, C.ochre], [0.76, 1, p.wall]], deckAt: 0.93 })
      g.add(h)
      for (const side of [-1, 1]) {
        for (let k = 0; k < 11; k++) {
          const [x, y, z] = edge(0.14 + k * 0.066, side, 0.0008, 0.69)
          g.add(at(bit(0.0072, 0.0068, 0.0022, C.maroon), x, y, z), at(spin(bit(0.0072, 0.0062, 0.0014, C.signalRed), side * -0.9), x, y + 0.005, z + side * 0.0026), bar([x, y, z], [x, y, z + side * 0.0042], 0.0014, C.iron, 6))
        }
        for (const v of [0.62, 0.76]) g.add(tube([...Array(14)].map((_, k) => edge(0.02 + k * 0.074, side, 0.0006, v)), 0.0013, C.white, 40, 5))
        for (let k = 0; k < 24; k++) {
          const [x, y, z] = edge(0.02 + k * 0.038, side)
          g.add(bit(0.0013, 0.0085, 0.0013, C.cream, x, y + 0.004, z))
        }
        g.add(tube([...Array(14)].map((_, k): P3 => { const [x, y, z] = edge(0.02 + k * 0.0672, side); return [x, y + 0.0085, z] }), 0.0011, C.timber, 40, 5))
      }
      // The stern: a gallery of lit windows between gilded pilasters, and three lanterns.
      const back = -0.176
      g.add(rbox(0.05, 0.016, 0.056, C.timber, -0.142, 0.062, 0, 0.002), bit(0.056, 0.0024, 0.062, C.ochre, -0.142, 0.0712, 0), balustrade(0.05, -0.142, 0.0724, 0.0275, C.cream, 0, 0.009), balustrade(0.05, -0.142, 0.0724, -0.0275, C.cream, 0, 0.009))
      for (let k = 0; k < 5; k++) for (const side of [-1, 1]) g.add(lamplight(0.0066, 0.0085, 0.0016, C.lampWarm, -0.158 + k * 0.0095, 0.062, side * 0.0285, 0.9), bit(0.0014, 0.0115, 0.003, C.ochre, -0.1628 + k * 0.0095, 0.062, side * 0.0286))
      for (let k = 0; k < 4; k++) g.add(lamplight(0.0016, 0.0085, 0.0085, C.lampWarm, back + 0.0085, 0.062, (k - 1.5) * 0.0125, 0.9))
      for (const z of [-0.02, 0, 0.02]) g.add(bar([-0.166, 0.071, z], [-0.17, 0.085, z], 0.0012, C.ochre, 5), at(lanternOf(0.0125, C.ochre, C.ochre, (x, y, w) => bulb(0.0028, C.lampWarm, x, y, w, 1.6), 6), -0.17, 0.084, z))
      g.add(bar([-0.158, 0.072, 0.0], [-0.176, 0.112, 0], 0.0011, C.timber, 5), at(sheet((u, v) => [-u * 0.036, 0.112 - v * 0.02 - u * 0.004, Math.sin(u * 7) * 0.003 * u], 10, 2, C.signalRed), -0.174, 0, 0), at(sheet((u, v) => [-u * 0.036, 0.107 - v * 0.0095 - u * 0.004, 0.0006 + Math.sin(u * 7) * 0.003 * u], 10, 1, C.signalYellow), -0.174, 0, 0.0002))
      // Bowsprit, with the figurehead under it.
      const nose: P3 = [0.27, 0.098, 0]
      g.add(bar([0.142, 0.06, 0], nose, 0.0027, C.timber, 7), at(spin(group(lathe([[0, 0], [0.0036, 0.001], [0.0028, 0.008], [0.0044, 0.0135], [0.0015, 0.0165], [0, 0.0165]], C.ochre, 0, 0, 0, 8), bead(0.0032, C.ochre, 0, 0.0192, 0)), 0, 0, -0.75), 0.199, 0.043, 0))
      for (const s of [-1, 1]) g.add(scroll(0.0068, C.ochre, 0.187, 0.05, s * 0.004, 1, 0.0013))
      const masts: [x: number, top: number, sails: [y: number, w: number, h: number][]][] = [
        [-0.105, 0.24, [[0.156, 0.066, 0.05], [0.205, 0.05, 0.043], [0.235, 0.034, 0.026]]],
        [-0.012, 0.31, [[0.156, 0.1, 0.066], [0.222, 0.08, 0.058], [0.268, 0.058, 0.04], [0.3, 0.038, 0.027]]],
        [0.084, 0.285, [[0.15, 0.088, 0.06], [0.21, 0.07, 0.054], [0.252, 0.05, 0.037], [0.279, 0.034, 0.023]]],
      ]
      masts.forEach(([x, top, sails], m) => {
        g.add(lathe([[0.0038, 0], [0.003, (top - 0.04) * 0.5], [0.0014, top - 0.036]], C.timber, x, 0.036, 0, 8), lathe([[0.0055, 0], [0.0078, 0.003], [0.0078, 0.005], [0, 0.005]], C.timberDark, x, 0.158, 0, 10), at(sheet((u, v) => [-u * 0.026, (0.5 - v) * 0.0085 * (1 - u * 0.8), Math.sin(u * 8) * 0.002], 9, 1, [C.signalBlue, C.signalRed, C.white][m]), x, top - 0.001, 0))
        for (const [y, w, tall] of sails) g.add(squareSail(x, y, w, tall, p.trim, w * 0.19))
        // Shrouds with their rope ladders.
        for (const s of [-1, 1]) {
          const u = (x + 0.165) / 0.33
          const feet = [-0.05, 0, 0.05].map((d) => edge(u - 0.04 + d, s, 0.001))
          const head: P3 = [x, 0.156, s * 0.003]
          for (const foot of feet) g.add(bar(foot, head, 0.0006, C.iron, 4))
          for (let k = 1; k < 9; k++) {
            const t = k / 9.6
            g.add(bar([0, 1, 2].map((i) => feet[0][i] + (head[i] - feet[0][i]) * t) as P3, [0, 1, 2].map((i) => feet[2][i] + (head[i] - feet[2][i]) * t) as P3, 0.0004, C.rope, 3))
          }
        }
      })
      // Jibs, the spanker, stays with lights along them.
      for (const [t, k] of [[1, 0], [0.74, 1], [0.5, 2]]) g.add(sheet((u, v) => {
        const [ax, ay] = [0.142 + (nose[0] - 0.142) * t, 0.062 + (nose[1] - 0.062) * t]
        const [bx, by] = [0.09, 0.262 - k * 0.052]
        const foot: P2 = [0.108 + k * 0.004, 0.082 + k * 0.004]
        const a = [ax + (bx - ax) * u, ay + (by - ay) * u]
        return [a[0] + (foot[0] + (bx - foot[0]) * u - a[0]) * v, a[1] + (foot[1] + (by - foot[1]) * u - a[1]) * v, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.014]
      }, 10, 6, p.trim))
      g.add(sheet((u, v) => [-0.109 - u * (0.056 - v * 0.02), 0.082 + v * 0.07 + u * v * 0.016, -Math.sin(u * 3) * Math.sin(v * 3) * 0.009 - 0.004], 8, 6, p.trim), bar([-0.107, 0.081, -0.004], [-0.172, 0.083, -0.004], 0.0014, C.timber, 5), string(nose, [0.084, 0.285, 0], 9, [C.lampWarm], 0.002, 0), string([0.084, 0.285, 0], [-0.012, 0.31, 0], 5, [C.lampWarm], 0.002, 0.006), string([-0.012, 0.31, 0], [-0.105, 0.24, 0], 5, [C.lampWarm], 0.002, 0.006), string([-0.105, 0.24, 0], [-0.168, 0.086, 0], 8, [C.lampWarm], 0.002, 0))
      // On deck: a boat, hatches, the wheel, sailors.
      g.add(at(plate(curve([[-0.016, 0], [-0.006, 0.0062], [0.008, 0.006], [0.017, 0], [0.008, -0.006], [-0.006, -0.0062]], 22), 0.006, C.white), 0.036, 0.044, 0), bit(0.018, 0.004, 0.014, C.timberDark, -0.055, 0.042, 0), hoop(0.0055, 0.0009, C.ochre, -0.112, 0.0815, 0.0), at(person(0, 0, C.navy), -0.128, 0.072, 0.008, 0, 0.62), at(person(0, 0, C.white), 0.062, 0.04, 0.016, 0, 0.62), at(person(0, 0, C.white), -0.05, 0.04, 0.018, 0, 0.62), tube([[0.17, 0.052, 0.014], [0.172, 0.036, 0.015]], 0.0009, C.iron, 2, 4), tube([[0.166, 0.038, 0.0155], [0.169, 0.034, 0.0155], [0.172, 0.033, 0.0155], [0.175, 0.034, 0.0155], [0.178, 0.038, 0.0155]], 0.001, C.iron, 8, 5))
      return g
    },
  },
  yate: {
    note: 'Three decks, a pool, a helipad and somewhere to keep the smaller boat.',
    build: (p) => {
      const g = body({ w: 0.34, h: 0.05, d: 0.1, flat: true })
      const high = (u: number) => 0.027 + Math.max(0, u - 0.3) ** 1.6 * 0.024
      const { g: h, edge } = shell({ l: 0.32, b: 0.088, high, deep: 0.014, rake: 0.03, stern: 0.84, full: 0.42, bands: [[0, 0.3, p.roof], [0.3, 0.36, C.white], [0.36, 0.94, p.wall], [0.94, 1, C.white]], deck: C.ochre, deckAt: 0.96 })
      g.add(h)
      // A long dark window and a row of portholes in the side; the swimming step and a tender behind.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 9; k++) {
          const [x, y, z] = edge(0.3 + k * 0.045, s, 0.0006, 0.72)
          g.add(at(pane(0.0085, 0.0042, 0.0016, 0, 0, 0, k % 2 === 0), x, y, z))
        }
        for (let k = 0; k < 6; k++) {
          const [x, y, z] = edge(0.08 + k * 0.034, s, 0.0006, 0.7)
          g.add(disc(0.0019, 0.0016, C.white, x, y, z, 12), at(pane(0.0022, 0.0022, 0.002, 0, 0, 0), x, y, z + s * 0.0004))
        }
      }
      g.add(rbox(0.022, 0.0036, 0.062, C.ochre, -0.166, 0.0035, 0, 0.0014), rbox(0.022, 0.003, 0.064, C.white, -0.166, 0.0008, 0, 0.0012))
      // A deck of the house: walls of glass between a white floor and a white roof that flies out aft on two struts.
      const storey = (x0: number, x1: number, wide: number, y: number, tall: number, over: number, late: boolean): void => {
        const line = (grow: number, back: number): P2[] => curve([[x0 - back, -wide / 2 - grow], [x0 - back, wide / 2 + grow], [(x0 + x1) / 2, wide / 2 + grow], [x1 - 0.022 + grow, wide * 0.36 + grow], [x1 + grow, 0], [x1 - 0.022 + grow, -wide * 0.36 - grow], [(x0 + x1) / 2, -wide / 2 - grow]], 44)
        g.add(plate(line(-0.0012, 0), tall, C.glass, y), plate(line(0, 0), tall * 0.26, p.trim, y), plate(line(0.003, over), 0.0042, p.trim, y + tall))
        for (const s of [-1, 1]) {
          for (let k = 0; k < Math.round((x1 - x0) / 0.016) - 1; k++) g.add(at(pane(0.0112, tall * 0.5, 0.0014, 0, 0, 0, late), x0 + 0.009 + k * 0.016, y + tall * 0.58, s * (wide / 2 - 0.0003)))
          g.add(bar([x0 - over + 0.004, y, s * (wide / 2 - 0.002)], [x0 - over + 0.012, y + tall, s * (wide / 2 - 0.002)], 0.0013, p.trim, 6))
          for (let k = 0; k < 4; k++) g.add(bulb(0.0011, C.lampWarm, x0 - over + 0.006 + k * 0.007, y + tall - 0.0008, s * wide * 0.3, 1.6))
        }
      }
      const D1 = 0.0295
      storey(-0.086, 0.082, 0.07, D1, 0.0165, 0.034, false)
      const D2 = D1 + 0.0207
      storey(-0.07, 0.05, 0.058, D2, 0.0145, 0.034, true)
      const D3 = D2 + 0.0187
      storey(-0.034, 0.016, 0.042, D3, 0.012, 0.018, false)
      const D4 = D3 + 0.0162
      const deckRail = (y: number, from: number, to: number, wide: number) => g.add(rail(curve([[from, -wide / 2], [from, wide / 2], [(from + to) / 2, wide / 2], [to, wide * 0.34], [to + 0.01, 0], [to, -wide * 0.34], [(from + to) / 2, -wide / 2]], 40), y, 0.0072, C.steel, true, 1, 0.0005, 1))
      deckRail(D2, -0.118, 0.078, 0.074)
      deckRail(D3, -0.102, 0.046, 0.062)
      // Forward: the helipad, with its ring and letter, and a rail round the bow.
      const PAD = 0.0385
      g.add(at(made(new THREE.CylinderGeometry(0.0245, 0.0245, 0.0028, 32), C.slate), 0.108, PAD, 0), hoop(0.0195, 0.0009, C.signalYellow, 0.108, PAD + 0.0016, 0, true, 32), bit(0.0026, 0.0008, 0.0165, C.white, 0.1025, PAD + 0.0018, 0), bit(0.0026, 0.0008, 0.0165, C.white, 0.1135, PAD + 0.0018, 0), bit(0.009, 0.0008, 0.0026, C.white, 0.108, PAD + 0.0018, 0))
      for (let k = 0; k < 8; k++) g.add(bulb(0.0009, C.lampGreen, 0.108 + Math.cos((k / 8) * TAU) * 0.0232, PAD + 0.0022, Math.sin((k / 8) * TAU) * 0.0232, 1.8))
      for (const s of [-1, 1]) g.add(tube([...Array(9)].map((_, k): P3 => { const [x, y, z] = edge(0.7 + k * 0.036, s, -0.001); return [x, y + 0.008, z] }), 0.0006, C.steel, 24, 4), ...[...Array(7)].map((_, k) => { const [x, y, z] = edge(0.71 + k * 0.045, s, -0.001); return bar([x, y, z], [x, y + 0.008, z], 0.0005, C.steel, 4) }))
      // Aft: a pool let into the deck, sunbeds, a table laid for eight, and the tender on its cradle.
      g.add(rbox(0.03, 0.003, 0.034, C.white, -0.132, D1 + 0.001, 0, 0.0012), rbox(0.025, 0.002, 0.029, C.waterBody, -0.132, D1 + 0.0024, 0, 0.0008))
      for (const z of [-0.026, 0.026]) for (const x of [-0.142, -0.128]) g.add(bit(0.0105, 0.0022, 0.0056, C.white, x, D1 + 0.0018, z), at(spin(bit(0.0045, 0.0018, 0.0056, p.trim === C.white ? C.signalBlue : p.trim), 0, 0, -0.7), x + 0.0062, D1 + 0.0036, z))
      g.add(rbox(0.018, 0.0016, 0.01, C.timber, -0.088, D2 + 0.0065, 0, 0.0005), bar([-0.088, D2, 0], [-0.088, D2 + 0.006, 0], 0.0012, C.steel, 6))
      for (let k = 0; k < 4; k++) for (const s of [-1, 1]) g.add(bit(0.003, 0.0042, 0.003, C.cream, -0.0945 + k * 0.0044, D2 + 0.002, s * 0.0085))
      g.add(at(plate(curve([[-0.012, 0], [-0.0085, 0.0045], [0.006, 0.0042], [0.013, 0], [0.006, -0.0042], [-0.0085, -0.0045]], 20), 0.0044, C.signalRed), -0.062, D3 + 0.001, 0.011), bit(0.012, 0.0014, 0.0052, C.white, -0.062, D3 + 0.0056, 0.011))
      // On top: a mast raked back, with radar bars, two white domes and a flag aft.
      g.add(at(spin(rbox(0.012, 0.026, 0.0085, p.trim, 0, 0.012, 0, 0.002), 0, 0, 0.42), -0.012, D4, 0), bit(0.004, 0.0016, 0.03, p.trim, -0.02, D4 + 0.019, 0), bit(0.0024, 0.0016, 0.019, C.steel, -0.013, D4 + 0.0145, 0), ball(0.0046, C.white, -0.02, D4 + 0.0225, 0.0115), ball(0.0046, C.white, -0.02, D4 + 0.0225, -0.0115), bar([-0.022, D4 + 0.02, 0], [-0.026, D4 + 0.04, 0], 0.0007, C.steel, 5), bulb(0.0013, C.lampWhite, -0.026, D4 + 0.041, 0, 2))
      g.add(bulb(0.0013, C.lampRed, 0.044, D2 + 0.0115, -0.0225, 2), bulb(0.0013, C.lampGreen, 0.044, D2 + 0.0115, 0.0225, 2), flag(-0.156, D1, 0, 0.026, 0.017, C.signalRed, C.signalYellow))
      return g.add(at(person(0, 0, C.coral), -0.112, D1, 0.012, 0, 0.7), at(person(0, 0, C.white), -0.106, D1, -0.008, 0, 0.7), at(person(0, 0, C.navy), -0.05, D3, -0.012, 0, 0.7), at(person(0, 0, C.signalYellow), 0.074, D1 + 0.006, 0.02, 0, 0.7)) as Model
    },
  },
  fenicio: {
    note: 'A horse at the bow, shields along the rail, two banks of oars: how the founders arrived 2,800 years ago.',
    build: (p) => {
      const g = body({ w: 0.32, h: 0.04, d: 0.09, flat: true })
      const high = (u: number) => 0.028 + Math.max(0, u - 0.72) ** 2 * 0.36 + Math.max(0, 0.26 - u) ** 2 * 0.56
      const { g: h, edge } = shell({ l: 0.27, b: 0.08, high, deep: 0.018, rake: 0.02, stern: 0.3, bands: [[0, 0.44, p.roof], [0.44, 0.7, p.wall], [0.7, 0.82, C.white], [0.82, 1, p.wall]], deckAt: 0.9 })
      g.add(h)
      // The horse: an arched neck with a mane, ears, a bridle.
      const neck: P3[] = [[0.13, 0.03, 0], [0.15, 0.052, 0], [0.156, 0.078, 0], [0.166, 0.096, 0], [0.176, 0.098, 0]]
      const curveOf = new THREE.CatmullRomCurve3(neck.map((v) => new THREE.Vector3(...v)))
      g.add(sheet((u, v) => {
        const c = curveOf.getPoint(u)
        const t = curveOf.getTangent(u)
        const r = 0.0125 - u * 0.0055
        const a = v * TAU
        return [c.x - t.y * Math.cos(a) * r * 1.25, c.y + t.x * Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.72]
      }, 14, 12, p.roof), at(spin(lathe([[0, -0.001], [0.0074, 0.002], [0.0062, 0.012], [0.0046, 0.02], [0.0052, 0.025], [0, 0.028]], p.roof, 0, 0, 0, 12), 0, 0, -2.05), 0.169, 0.1, 0))
      for (const s of [-1, 1]) g.add(at(spin(lathe([[0.0026, 0], [0, 0.0105]], p.roof, 0, 0, 0, 6), s * 0.25, 0, 0.25), 0.167, 0.105, s * 0.004), bead(0.0017, C.iron, 0.18, 0.0985, s * 0.006), tube([[0.187, 0.096, s * 0.0062], [0.176, 0.092, s * 0.007], [0.166, 0.09, s * 0.0066]], 0.0008, C.signalRed, 8, 4), bead(0.0012, C.iron, 0.1935, 0.0895, s * 0.003))
      for (let k = 0; k < 11; k++) {
        const c = curveOf.getPoint(0.08 + k * 0.083)
        const t = curveOf.getTangent(0.08 + k * 0.083)
        g.add(at(spin(bit(0.0095, 0.0062, 0.0038, k % 2 ? p.trim : C.ochre), 0, 0, Math.atan2(t.x, -t.y)), c.x - t.y * 0.0165, c.y + t.x * 0.0165, 0))
      }
      // The stern curls over like a wave, above a tent for the captain.
      const tail: P3[] = [[-0.128, 0.034, 0], [-0.15, 0.056, 0], [-0.16, 0.09, 0], [-0.148, 0.114, 0], [-0.13, 0.116, 0], [-0.126, 0.104, 0], [-0.134, 0.099, 0]]
      g.add(tube(tail, 0.0044, p.wall, 40, 7), tube(tail.map(([x, y]): P3 => [x - 0.0012, y + 0.0014, 0.0036]), 0.0011, C.ochre, 40, 5), tube(tail.map(([x, y]): P3 => [x - 0.0012, y + 0.0014, -0.0036]), 0.0011, C.ochre, 40, 5))
      for (let k = 0; k < 4; k++) g.add(tube([[-0.15 - k * 0.003, 0.058 + k * 0.012, 0], [-0.164 - k * 0.002, 0.066 + k * 0.012, 0], [-0.168, 0.076 + k * 0.011, 0]], 0.0018, C.ochre, 8, 5))
      g.add(sheet((u, v) => [-0.132 + u * 0.048, 0.072 + Math.sin(v * Math.PI) * 0.013, (v - 0.5) * 0.05], 1, 12, p.trim))
      for (let k = 0; k < 4; k++) g.add(sheet((u, v) => [-0.129 + k * 0.0125 + u * 0.005, 0.0727 + Math.sin(v * Math.PI) * 0.013, (v - 0.5) * 0.0506], 1, 12, C.ochre))
      for (const x of [-0.13, -0.086]) for (const s of [-1, 1]) g.add(bar([x, 0.034, s * 0.023], [x, 0.073, s * 0.0245], 0.0014, C.timber, 5), bead(0.0024, C.ochre, x, 0.0745, s * 0.025))
      // Shields, eyes and oars.
      for (const s of [-1, 1]) {
        for (let k = 0; k < 11; k++) {
          const [x, y, z] = edge(0.25 + k * 0.05, s, 0.0026)
          g.add(at(group(disc(0.0068, 0.0024, k % 2 ? C.ochre : C.signalRed, 0, 0, 0, 16), disc(0.0046, 0.0032, k % 2 ? p.trim : C.white, 0, 0, 0, 14), bead(0.0017, C.ochre, 0, 0, s * 0.0018)), x, y + 0.001, z))
          const [ox, oy, oz] = edge(0.24 + k * 0.05, s, 0, 0.8)
          g.add(bar([ox, oy, oz], [ox - 0.013, -0.004, oz + s * 0.036], 0.0011, C.timber, 5), at(spin(bit(0.0056, 0.0014, 0.014, k % 2 ? C.ochre : C.timber), s * 0.75), ox - 0.0145, -0.006, oz + s * 0.0415))
          if (k % 2 === 0) g.add(bead(0.0036, C.clay, x, y + 0.0085, z - s * 0.009), bead(0.0029, C.timberDark, x, y + 0.0105, z - s * 0.0095))
        }
        const [ex, ey, ez] = edge(0.9, s, 0.0014, 0.76)
        const eye = group(disc(0.0076, 0.0016, C.white, 0, 0, 0, 18), disc(0.0048, 0.0024, C.signalBlue, 0.0006, 0, 0, 14), disc(0.0024, 0.0032, C.iron, 0.0006, 0, 0, 10), tube([[-0.0105, -0.001, 0], [-0.004, 0.0085, s * 0.0008], [0.006, 0.0078, s * 0.0008], [0.0115, 0.002, 0]], 0.0011, C.iron, 12, 5))
        g.add(at(spin(eye, 0, s * 0.52, 0), ex, ey, ez), bar([-0.108, 0.05, s * 0.026], [-0.142, -0.008, s * 0.042], 0.0016, C.timber, 6), at(spin(bit(0.0095, 0.024, 0.0014, C.timber), 0, 0, -0.5), -0.139, 0.0, s * 0.0415))
      }
      // Sail, striped and full, with a winged sun; amphorae and cedar in the hold.
      g.add(lathe([[0.0036, 0], [0.0018, 0.176]], C.timber, 0, 0.024, 0, 8), squareSail(0, 0.178, 0.15, 0.108, C.white, 0.026, p.trim), at(group(disc(0.0115, 0.0024, p.roof, 0, 0, 0, 22), disc(0.0078, 0.0034, C.signalRed, 0, 0, 0, 18), ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => sheet((u, v) => [s * (0.011 + u * (0.03 - k * 0.006)), 0.004 - k * 0.0048 + v * 0.0038 + u * 0.004, 0.001 - u * 0.007], 5, 1, p.roof)))), 0.003, 0.126, 0.036), bead(0.003, C.ochre, 0, 0.202, 0), bar([0, 0.198, 0], [0.156, 0.08, 0], 0.0006, C.iron, 4), bar([0, 0.198, 0], [-0.152, 0.11, 0], 0.0006, C.iron, 4))
      for (const s of [-1, 1]) g.add(bar([s * 0.066, 0.18, 0.005], [-0.1, 0.05, 0.026 * s], 0.0005, C.rope, 4))
      for (let k = 0; k < 6; k++) g.add(lathe([[0, 0], [0.0032, 0.003], [0.0046, 0.0095], [0.002, 0.014], [0.0016, 0.0175], [0.0026, 0.0185]], k % 2 ? C.roofTerracotta : C.clay, 0.022 + (k % 3) * 0.0095, 0.028, (k > 2 ? 1 : -1) * 0.007, 8))
      for (let k = 0; k < 3; k++) g.add(bar([-0.062, 0.031 + (k === 2 ? 0.005 : 0), (k === 2 ? 0 : k * 2 - 1) * 0.0034], [-0.018, 0.031 + (k === 2 ? 0.005 : 0), (k === 2 ? 0 : k * 2 - 1) * 0.0034], 0.0032, C.brick, 7))
      return g.add(at(person(0, 0, p.trim), -0.104, 0.036, 0, 0, 0.72), at(person(0, 0, C.white), 0.084, 0.034, 0, 0, 0.66)) as Model
    },
  },
  verbena: {
    note: 'Two decks of lanterns, a band on the bow, a bar, a chequered dance floor and a mirror ball.',
    build: (p) => {
      const g = body({ w: 0.32, h: 0.05, d: 0.12, flat: true })
      const { g: h, edge } = shell({ l: 0.29, b: 0.12, high: (u) => 0.026 + Math.max(0, u - 0.6) ** 2 * 0.09, deep: 0.014, rake: 0.016, stern: 0.9, full: 0.4, bands: [[0, 0.42, C.navy], [0.42, 0.62, p.wall], [0.62, 0.78, p.trim], [0.78, 1, p.wall]], deckAt: 0.97 })
      g.add(h)
      for (const s of [-1, 1]) {
        for (let k = 0; k < 9; k++) {
          const [x, y, z] = edge(0.08 + k * 0.088, s, 0.001, 0.5)
          g.add(disc(0.0046, 0.002, C.ochre, x, y + 0.001, z), disc(0.0032, 0.003, C.lampWarm, x, y + 0.001, z))
        }
        g.add(tube([...Array(30)].map((_, k): P3 => { const [x, y, z] = edge(0.02 + k * 0.0325, s, 0.0014, 0.9); return [x, y - Math.abs(Math.sin(k * 1.05)) * 0.0066, z] }), 0.0011, C.white, 90, 4))
      }
      const D1 = 0.027
      // A floor of black and white squares; the bar aft, with bottles; the band forward.
      for (let i = 0; i < 10; i++) for (let j = 0; j < 7; j++) g.add(bit(0.0118, 0.0014, 0.0118, (i + j) % 2 ? C.white : C.iron, -0.054 + i * 0.012, D1 + 0.001, (j - 3) * 0.012))
      g.add(rbox(0.012, 0.015, 0.06, p.trim, -0.084, D1 + 0.0075, 0, 0.002), bit(0.016, 0.0018, 0.064, C.white, -0.084, D1 + 0.0158, 0), rbox(0.01, 0.044, 0.074, C.timberDark, -0.118, D1 + 0.022, 0, 0.001))
      for (let r = 0; r < 3; r++) {
        g.add(lamplight(0.0014, 0.0014, 0.064, C.lampAmber, -0.1122, D1 + 0.0125 + r * 0.011, 0, 1.2))
        for (let k = 0; k < 12; k++) g.add(lathe([[0.0014, 0], [0.0014, 0.0046], [0.0005, 0.0066], [0.0005, 0.0084]], [C.green, C.signalRed, C.white, C.orange, C.signalBlue][(k + r * 2) % 5], -0.11, D1 + 0.0135 + r * 0.011, (k - 5.5) * 0.0054, 5))
      }
      for (let k = 0; k < 4; k++) g.add(lathe([[0.0024, 0], [0.0007, 0.001], [0.0007, 0.009], [0.0034, 0.0095], [0.0034, 0.011], [0, 0.011]], C.signalRed, -0.0715, D1, (k - 1.5) * 0.015, 8))
      const stage = 0.088
      g.add(plate(curve([[0.068, -0.044], [0.068, 0.044], [0.09, 0.038], [0.116, 0.018], [0.124, 0], [0.116, -0.018], [0.09, -0.038]], 40), 0.006, C.timber, D1), lathe([[0.0066, 0], [0.0066, 0.0085], [0, 0.0085]], C.signalRed, stage + 0.02, D1 + 0.007, 0, 14), lathe([[0.004, 0], [0.004, 0.006], [0, 0.006]], C.white, stage + 0.013, D1 + 0.011, -0.0095, 12), lathe([[0.004, 0], [0.004, 0.006], [0, 0.006]], C.white, stage + 0.013, D1 + 0.011, 0.0095, 12), lathe([[0.0048, 0], [0, 0.0006]], C.ochre, stage + 0.022, D1 + 0.02, 0.0115, 12), lathe([[0.0048, 0], [0, 0.0006]], C.ochre, stage + 0.022, D1 + 0.02, -0.0115, 12))
      for (const s of [-1, 1]) g.add(rbox(0.0125, 0.027, 0.0125, C.iron, 0.066, D1 + 0.0195, s * 0.041, 0.001), disc(0.0042, 0.0014, C.slate, 0.066, D1 + 0.014, s * 0.0476), disc(0.0028, 0.0014, C.slate, 0.066, D1 + 0.025, s * 0.0476))
      const man = (x: number, z: number, color: string, y: number, s = 0.72) => at(person(0, 0, color), x, y, z, 0, s)
      g.add(man(stage + 0.031, 0, C.white, D1 + 0.007), man(stage, -0.018, C.signalYellow, D1 + 0.006), man(stage - 0.004, 0.018, C.berry, D1 + 0.006), at(spin(group(disc(0.0042, 0.0022, C.orange, 0, 0, 0, 12), disc(0.0033, 0.0022, C.orange, 0, 0.0052, 0, 12), bit(0.0012, 0.015, 0.0012, C.timberDark, 0, 0.0135, 0)), 0, 0.3, 1.1), stage - 0.004, D1 + 0.018, 0.0265), bar([stage - 0.012, D1 + 0.006, 0], [stage - 0.012, D1 + 0.026, 0], 0.0007, C.steel, 4), bead(0.0018, C.iron, stage - 0.012, D1 + 0.027, 0), man(stage - 0.018, 0, C.signalRed, D1 + 0.006))
      // Turned posts and arches carry the top deck.
      const D2 = 0.078
      for (const s of [-1, 1]) {
        for (let k = 0; k < 6; k++) g.add(column(D2 - D1, 0.0021, C.white, -0.122 + k * 0.0365, D1, s * 0.05, 8))
        for (let k = 0; k < 5; k++) g.add(at(pierced(0.0365, 0.014, 0.002, p.trim, [{ x: 0, y: -0.006, w: 0.031, h: 0.0165 }]), -0.1038 + k * 0.0365, D2 - 0.0145, s * 0.05), farolillo(-0.1038 + k * 0.0365, D2 - 0.0125, s * 0.0525, [C.signalRed, p.roof, C.green, C.white, C.signalBlue][k], 0.0062))
      }
      const top = curve([[-0.132, -0.054], [-0.132, 0.054], [0.03, 0.054], [0.06, 0.04], [0.068, 0], [0.06, -0.04], [0.03, -0.054]], 52)
      g.add(plate(top, 0.0044, C.white, D2 - 0.001), plate(top.map(([x, z]): P2 => [x * 0.985, z * 0.97]), 0.0012, C.timber, D2 + 0.0032, 0), rail(top, D2 + 0.0034, 0.012, C.white, true, 1, 0.0008, 2))
      for (let k = 0; k < 40; k++) if (k % 2) g.add(bulb(0.0014, C.lampWarm, top[k][0] * 1.012, D2 + 0.0005, top[k][1] * 1.02, 1.5))
      g.add(at(made(new THREE.IcosahedronGeometry(0.0088, 1), C.gullGrey), 0.0, D2 - 0.016, 0), bar([0, D2 - 0.008, 0], [0, D2, 0], 0.0005, C.iron, 4))
      for (let k = 0; k < 16; k++) g.add(bead(0.0011, [C.white, C.lampAmber, C.jellyGlow][k % 3], Math.cos(k * 2.4) * 0.0088 * Math.sqrt(1 - ((k - 8) / 8.5) ** 2), D2 - 0.016 + ((k - 8) / 8.5) * 0.0088, Math.sin(k * 2.4) * 0.0088 * Math.sqrt(1 - ((k - 8) / 8.5) ** 2)))
      // Upstairs: a scalloped awning on hoops, tables, a wheelhouse with a heart of bulbs.
      const D3 = D2 + 0.004
      for (let k = 0; k < 8; k++) g.add(sheet((u, v) => [-0.124 + ((k + u) / 8) * 0.112, D3 + 0.034 + Math.sin(v * Math.PI) * 0.013, (v - 0.5) * 0.1], 1, 12, k % 2 ? C.white : p.trim))
      for (const s of [-1, 1]) for (let k = 0; k < 16; k++) g.add(at(spin(disc(0.0036, 0.001, k % 4 < 2 ? p.trim : C.white, 0, 0, 0, 10), 0, 0, 0), -0.1205 + k * 0.007, D3 + 0.0335, s * 0.0502))
      for (const x of [-0.122, -0.068, -0.014]) for (const s of [-1, 1]) g.add(bar([x, D3, s * 0.047], [x, D3 + 0.034, s * 0.049], 0.0011, C.white, 5))
      for (const [x, z] of [[-0.1, 0.022], [-0.064, -0.02], [-0.034, 0.024]]) g.add(lathe([[0.004, 0], [0.0008, 0.001], [0.0008, 0.0125], [0.0082, 0.013], [0.0082, 0.0145], [0, 0.0145]], C.white, x, D3, z, 12), bead(0.0016, C.lampAmber, x, D3 + 0.0162, z), man(x - 0.012, z, [C.teal, C.coral, C.green][Math.round(-x * 30) % 3], D3), man(x + 0.012, z, [C.orange, C.violet, C.signalBlue][Math.round(-x * 30) % 3], D3))
      g.add(rbox(0.03, 0.024, 0.036, C.white, 0.024, D3 + 0.012, 0, 0.003), bit(0.031, 0.0095, 0.03, C.glass, 0.0244, D3 + 0.015, 0), bit(0.027, 0.0095, 0.037, C.glass, 0.024, D3 + 0.015, 0), rbox(0.038, 0.003, 0.044, p.roof, 0.024, D3 + 0.0255, 0, 0.001), lathe([[0.0044, 0], [0.0044, 0.018], [0.0052, 0.018], [0.0052, 0.021], [0, 0.021]], p.trim, 0.014, D3 + 0.026, 0, 12))
      for (let k = 0; k < 20; k++) {
        const t = (k / 20) * TAU
        g.add(bulb(0.0015, C.lampRed, 0.031 + 16 * Math.sin(t) ** 3 * 0.0007, D3 + 0.0445 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.0007, 0.004, 1.6))
      }
      // Dancers, and strings of lights from mast to mast.
      for (const [k, [x, z]] of [[-0.046, 0.026], [-0.032, 0.022], [-0.012, -0.014], [0.004, -0.008], [0.026, 0.028], [0.04, 0.022], [-0.03, -0.026], [0.03, -0.024]].entries()) g.add(man(x, z, [C.signalRed, C.white, C.teal, C.signalYellow, C.berry, C.green, C.orange, C.violet][k], D1 + 0.001))
      g.add(man(-0.1, 0.008, C.white, D1), bar([-0.128, D2, 0], [-0.134, D2 + 0.072, 0], 0.0014, C.white, 5), string([-0.134, D2 + 0.072, 0], [0.02, D3 + 0.05, 0], 11, [C.lampWarm], 0.0021, 0.008), string([0.03, D3 + 0.03, 0.004], [0.142, 0.042, 0], 9, [C.lampWarm, C.lampAmber], 0.0021, 0.004), flag(0.136, 0.036, 0, 0.034, 0.018, C.signalRed, C.signalYellow))
      return g
    },
  },
}

// ------------------------------------------------------------------ lamps, all in the old manner
const post = (...parts: Parameters<typeof group>) => body({ w: 0.06, h: 0.24, d: 0.05, flat: true }, ...parts)
const flame = (p: Paint, r: number) => (x: number, y: number, z: number): THREE.Mesh => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), glow(p.trim, 1.4))
  m.position.set(x, y, z)
  m.scale.y = 1.35
  return m
}
const plinth = (p: Paint, stone: string): Model => group(
  lathe([[0.0195, 0], [0.0195, 0.005], [0.0165, 0.007]], stone, 0, 0, 0, 8), lathe([[0.0145, 0.007], [0.0135, 0.026], [0.0155, 0.0285], [0.0155, 0.031], [0.0095, 0.034]], p.wall, 0, 0, 0, 8),
  ...[0, 1, 2, 3].flatMap((k) => {
    const a = (k * Math.PI) / 2
    return [at(group(hoop(0.0056, 0.0009, p.roof, 0, 0, 0, false, 14), bead(0.0022, p.roof)), Math.sin(a) * 0.0135, 0.017, Math.cos(a) * 0.0135, a), at(scroll(0.0042, p.roof, 0, 0, 0, 1, 0.0008), Math.sin(a + 0.785) * 0.0145, 0.0305, Math.cos(a + 0.785) * 0.0145, a)]
  }),
)
const shaft = (p: Paint, from: number, to: number, r: number): Model => {
  const g = group(lathe([[r * 1.9, from], [r * 2.1, from + 0.003], [r * 1.3, from + 0.0065], [r * 1.5, from + 0.012], [r, from + 0.017], [r * 0.82, to - 0.012], [r * 1.5, to - 0.008], [r * 1.1, to - 0.005], [r * 1.7, to]], p.wall, 0, 0, 0, 12))
  for (let k = 0; k < 8; k++) g.add(bar([Math.cos(k * 0.785) * r, from + 0.018, Math.sin(k * 0.785) * r], [Math.cos(k * 0.785) * r * 0.86, to - 0.014, Math.sin(k * 0.785) * r * 0.86], r * 0.2, p.wall, 4))
  // Leaves round the foot of it, and a gilded ring halfway.
  for (let k = 0; k < 8; k++) g.add(sheet((u, v) => {
    const a = (k / 8) * TAU + (v - 0.5) * 0.7 * (1 - u * 0.7)
    const s = r * (1.25 + Math.sin(u * 2.6) * 0.75)
    return [Math.cos(a) * s, from + 0.013 + u * 0.018, Math.sin(a) * s]
  }, 5, 2, k % 2 ? p.roof : p.wall))
  return g.add(lathe([[r, 0], [r * 1.7, 0.002], [r * 1.7, 0.004], [r, 0.006]], p.roof, 0, (from + to) / 2 + 0.01, 0, 12)) as Model
}
const lamps: Record<string, Redone> = {
  arcos: {
    id: 'candelabro', name: 'Alameda candelabra', note: 'Five lanterns on scrolled iron arms, with gilded leaves. The grandest lamps of the old paseo.', paint: { wall: C.iron, trim: C.lampWarm, roof: C.ochre }, span: undefined,
    build: (p) => {
      const g = post(plinth(p, C.stone), shaft(p, 0.033, 0.142, 0.0042))
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + (k % 2 ? 0 : 0)
        const long = k % 2 ? 0.018 : 0.039
        const arm = group(tube([[0.003, 0.132, 0], [long * 0.34, 0.122, 0], [long * 0.8, 0.125, 0], [long, 0.142, 0]], 0.0018, p.wall, 18, 6), lathe([[0.001, 0], [0.0048, 0.003], [0.0036, 0.005]], p.roof, long, 0.1405, 0, 8), at(lanternOf(0.034, p.wall, p.roof, flame(p, 0.0052), 6), long, 0.145, 0))
        if (k % 2 === 0) arm.add(scroll(0.0082, p.wall, long * 0.44, 0.1365, 0, 1, 0.0012), scroll(0.0052, p.roof, long * 0.72, 0.1345, 0, -1, 0.0009), scroll(0.006, p.wall, long * 0.3, 0.1145, 0, -1, 0.0011), bead(0.002, p.roof, long * 0.62, 0.121, 0), tube([[long * 0.98, 0.139, 0], [long * 1.14, 0.134, 0], [long * 1.12, 0.128, 0]], 0.0011, p.roof, 8, 5))
        g.add(at(arm, 0, 0, 0, a))
      }
      return g.add(lathe([[0.007, 0.142], [0.0045, 0.147], [0.0032, 0.152], [0.0032, 0.168], [0.0062, 0.172], [0.003, 0.175]], p.wall, 0, 0, 0, 10), at(lanternOf(0.044, p.wall, p.roof, flame(p, 0.0068), 6), 0, 0.174, 0), lathe([[0.0018, 0], [0.0034, 0.003], [0, 0.0095]], p.roof, 0, 0.218, 0, 8)) as Model
    },
  },
  palmeras: {
    id: 'farolon', name: 'Cathedral lanterns', note: 'One great lantern, hung from a crook of wrought iron with flowers worked into it.', paint: { wall: C.moss, trim: C.lampAmber, roof: C.ochre },
    build: (p) => {
      const g = post(at(group(rbox(0.032, 0.03, 0.032, C.stone, 0, 0.019, 0, 0.002), bit(0.038, 0.005, 0.038, C.rock, 0, 0.0025, 0), bit(0.036, 0.004, 0.036, C.rock, 0, 0.036, 0), azulejos(0.024, 0.021, 0, 0.019, 0.016, C.signalBlue), at(azulejos(0.024, 0.021, 0, 0.019, 0.016, C.signalBlue), 0, 0, 0, Math.PI / 2)), -0.012, 0, 0))
      const x0 = -0.012
      g.add(at(shaft(p, 0.038, 0.168, 0.0038), x0, 0, 0))
      // The crook, doubled, with scrolls filling the bend.
      g.add(tube([[x0, 0.164, 0], [x0 + 0.001, 0.2, 0], [x0 + 0.014, 0.224, 0], [x0 + 0.036, 0.226, 0], [x0 + 0.05, 0.212, 0], [x0 + 0.044, 0.2, 0], [x0 + 0.036, 0.205, 0]], 0.0022, p.wall, 40, 7), tube([[x0, 0.176, 0], [x0 + 0.01, 0.196, 0], [x0 + 0.026, 0.212, 0], [x0 + 0.038, 0.2235, 0]], 0.0013, p.wall, 20, 5))
      g.add(scroll(0.0088, p.wall, x0 + 0.0105, 0.206, 0, 1, 0.0013, 1.8), scroll(0.0066, p.roof, x0 + 0.0125, 0.186, 0, -1, 0.001), scroll(0.0072, p.wall, x0 - 0.009, 0.182, 0, -1, 0.0012), scroll(0.005, p.roof, x0 - 0.007, 0.198, 0, 1, 0.0009), scroll(0.0056, p.wall, x0 + 0.03, 0.2155, 0, 1, 0.001))
      for (const [x, y] of [[x0 + 0.002, 0.216], [x0 + 0.025, 0.2275], [x0 + 0.0505, 0.2135], [x0 - 0.0085, 0.171]]) {
        g.add(bead(0.0022, p.roof, x, y, 0.002))
        for (let k = 0; k < 6; k++) g.add(bead(0.0017, C.coral, x + Math.cos(k * 1.047) * 0.0031, y + Math.sin(k * 1.047) * 0.0031, 0.0014))
      }
      for (let k = 0; k < 7; k++) g.add(at(spin(sheet((u, v) => [u * 0.0095, (v - 0.5) * 0.0052 * Math.sin(u * 3.1), 0], 5, 2, C.weed), 0, 0, 0.5 + (k % 2) * 1.9), x0 + 0.002 + k * 0.0062, 0.206 + Math.sin(k * 0.55) * 0.0215, 0.0012))
      // Chain, and the lantern itself with a gallery of little gables.
      for (let k = 0; k < 3; k++) g.add(at(hoop(0.0021, 0.0006, p.wall, 0, 0, 0, false, 10), x0 + 0.043, 0.1975 - k * 0.0034, 0, k % 2 ? Math.PI / 2 : 0))
      const big = at(lanternOf(0.058, p.wall, p.roof, flame(p, 0.0088), 8), x0 + 0.043, 0.13, 0)
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU
        big.add(at(figure([[-0.0066, 0], [0.0066, 0], [0, 0.0085]], 0.0012, p.roof), Math.sin(a) * 0.0195, 0.0385, Math.cos(a) * 0.0195, a), at(hoop(0.0034, 0.0006, p.wall, 0, 0, 0, false, 12), Math.sin(a) * 0.0162, 0.02, Math.cos(a) * 0.0162, a))
      }
      return g.add(big, lathe([[0.0024, 0], [0.0042, 0.003], [0.0012, 0.009], [0, 0.012]], p.roof, x0 + 0.043, 0.131, 0, 8).rotateX(Math.PI), lathe([[0.0042, 0], [0.0024, 0.004], [0, 0.014]], p.roof, x0 - 0.001, 0.2, 0, 8)) as Model
    },
  },
  biznagas: {
    id: 'columnas', name: 'Marble light columns', note: 'Fluted marble with a bronze crown of six lanterns, as if for a royal visit every night.', paint: { wall: C.white, trim: C.lampWarm, roof: C.ochre },
    build: (p) => {
      const metal: Paint = { ...p, wall: C.tealDeep }
      const g = post(rbox(0.04, 0.006, 0.04, C.stone, 0, 0.003, 0, 0.001), rbox(0.034, 0.03, 0.034, p.wall, 0, 0.021, 0, 0.002), bit(0.038, 0.004, 0.038, p.wall, 0, 0.037, 0))
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2
        g.add(at(group(bit(0.025, 0.021, 0.001, C.cream), hoop(0.0062, 0.0011, p.roof, 0, 0.0006, 0.001, false, 16), figure([[-0.0028, -0.0032], [0.0028, -0.0032], [0.0032, 0.001], [0, 0.0044], [-0.0032, 0.001]], 0.0012, p.roof, 0.0004), tube([[-0.0105, 0.004, 0.001], [-0.0085, -0.004, 0.001], [-0.004, -0.0078, 0.001]], 0.0009, p.roof, 8, 5), tube([[0.0105, 0.004, 0.001], [0.0085, -0.004, 0.001], [0.004, -0.0078, 0.001]], 0.0009, p.roof, 8, 5)), Math.sin(a) * 0.0172, 0.021, Math.cos(a) * 0.0172, a))
      }
      // A fluted shaft, with a garland wound round it and a leafy capital.
      const flutes: P3[][] = [...Array(14)].map((_, k) => [[Math.cos((k / 14) * TAU) * 0.0086, 0.048, Math.sin((k / 14) * TAU) * 0.0086], [Math.cos((k / 14) * TAU) * 0.0072, 0.138, Math.sin((k / 14) * TAU) * 0.0072]])
      g.add(lathe([[0.0125, 0.039], [0.0128, 0.042], [0.0098, 0.0445], [0.0112, 0.047], [0.0082, 0.049], [0.0068, 0.139]], p.wall, 0, 0, 0, 14), ...flutes.map((line) => tube(line, 0.0013, p.wall, 1, 5)))
      const wind = [...Array(40)].map((_, k): P3 => [Math.cos(k * 0.34) * 0.0096, 0.054 + k * 0.0019, Math.sin(k * 0.34) * 0.0096])
      g.add(tube(wind, 0.0012, C.tealDeep, 100, 5), ...wind.filter((_, k) => k % 2 === 0).map(([x, y, z], k) => bead(0.0019, k % 3 ? C.tealDeep : p.roof, x * 1.12, y, z * 1.12)))
      g.add(lathe([[0.0075, 0.138], [0.0095, 0.14], [0.0085, 0.143], [0.0095, 0.15], [0.0145, 0.156]], p.roof, 0, 0, 0, 14), bit(0.03, 0.004, 0.03, p.wall, 0, 0.158, 0, Math.PI / 4))
      for (let k = 0; k < 8; k++) g.add(sheet((u, v) => {
        const a = (k / 8) * TAU + (v - 0.5) * 0.7
        const s = 0.0092 + u * u * 0.0085
        return [Math.cos(a) * s, 0.142 + u * 0.0135 - u ** 4 * 0.003, Math.sin(a) * s]
      }, 6, 2, k % 2 ? p.roof : C.tealDeep))
      // The crown of lanterns.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + Math.PI / 6
        g.add(at(group(tube([[0.004, 0.163, 0], [0.013, 0.158, 0], [0.024, 0.162, 0], [0.0265, 0.172, 0]], 0.0016, metal.wall, 14, 6), scroll(0.0052, p.roof, 0.013, 0.1665, 0, 1, 0.0009), at(lanternOf(0.028, metal.wall, p.roof, flame(p, 0.0044), 6), 0.0265, 0.172, 0)), 0, 0, 0, a))
      }
      return g.add(lathe([[0.006, 0.16], [0.0036, 0.166], [0.0036, 0.188], [0.007, 0.192], [0.003, 0.195]], metal.wall, 0, 0, 0, 10), at(lanternOf(0.042, metal.wall, p.roof, flame(p, 0.0064), 8), 0, 0.194, 0), lathe([[0.0016, 0], [0.003, 0.003], [0, 0.009]], p.roof, 0, 0.236, 0, 8)) as Model
    },
  },
}

// ------------------------------------------------------------------ promenades
const ground = (color: string) => body({ w: LONG, h: 0.005, d: DEEP, flat: true }, rbox(LONG, 0.005, DEEP, color, 0, 0.0025, 0, 0.001))
const Y = 0.005
const seat = (x: number, z: number, color: string, metal: string, turn = 0): Model => {
  const g = group()
  for (let k = 0; k < 4; k++) g.add(bit(0.06, 0.0018, 0.0036, color, 0, 0.0155, -0.006 + k * 0.0046), bit(0.06, 0.0034, 0.0018, color, 0, 0.0205 + k * 0.0046, -0.0095 - k * 0.0006))
  for (const s of [-1, 1]) g.add(tube([[s * 0.026, 0, 0.0095], [s * 0.026, 0.011, 0.008], [s * 0.026, 0.0145, -0.002], [s * 0.026, 0.02, -0.0095], [s * 0.026, 0.037, -0.0125]], 0.0014, metal, 16, 5), tube([[s * 0.026, 0, -0.0125], [s * 0.026, 0.008, -0.009], [s * 0.026, 0.0145, -0.005]], 0.0014, metal, 8, 5), tube([[s * 0.026, 0.025, -0.0095], [s * 0.026, 0.0265, 0.003], [s * 0.026, 0.0225, 0.0085], [s * 0.026, 0.019, 0.0055]], 0.0012, metal, 12, 5))
  return at(g, x, Y, z, turn)
}
const promenades: Record<string, Redone> = {
  pergola: {
    note: 'A rolling canopy of white lace on branching columns, over waves of terrazzo. After the Palmeral de las Sorpresas.',
    build: (p) => {
      const g = ground(p.wall)
      // The floor: bands that flow, each edged in brass, with chips of stone.
      const wave = (x: number, k: number) => Math.sin((x / LONG) * TAU * 2 + k * 0.5) * 0.011
      const bands: [number, number, string][] = [[-0.052, 0.009, C.herring], [-0.034, 0.013, C.white], [-0.014, 0.014, C.paleBlue], [0.007, 0.012, C.white], [0.026, 0.013, C.teal], [0.045, 0.01, C.herring]]
      bands.forEach(([z, w, color], b) => {
        g.add(sheet((u, v) => [(u - 0.5) * LONG, Y + 0.0011, Math.max(-DEEP / 2, Math.min(DEEP / 2, z + (v - 0.5) * w * 1.3 + wave((u - 0.5) * LONG, b)))], 64, 1, color, true))
        g.add(tube([...Array(33)].map((_, k): P3 => [(k / 32 - 0.5) * LONG, Y + 0.0012, z + w * 0.66 + wave((k / 32 - 0.5) * LONG, b)]), 0.0008, C.ochre, 90, 4))
      })
      const random = rand(41)
      for (let k = 0; k < 130; k++) g.add(bit(0.0032, 0.0008, 0.0024, [C.slate, C.ochre, C.tealDeep, C.clay][k % 4], (random() - 0.5) * LONG * 0.98, Y + 0.0013, (random() - 0.5) * DEEP * 0.94, random() * 3))
      // The canopy rolls both ways. Ribs run along and across it, with leaves of white between them.
      const roof = (x: number, z: number): number => 0.126 + Math.sin((x / LONG) * TAU * 2) * 0.012 + Math.cos((z / DEEP) * 4.2 + Math.sin((x / LONG) * TAU) * 0.9) * 0.0085
      const [z0, z1] = [-0.056, 0.05]
      const edge = (x: number, s: number) => (s < 0 ? z0 : z1) + s * Math.sin((x / LONG) * TAU * 4) * 0.0045
      const NX = 44
      const NZ = 8
      const node = (i: number, j: number, up = 0): P3 => {
        const x = (i / NX - 0.5) * LONG
        const z = edge(x, -1) + (edge(x, 1) - edge(x, -1)) * (j / NZ)
        return [x, roof(x, z) + up, z]
      }
      for (let j = 0; j <= NZ; j++) g.add(tube([...Array(NX / 2 + 1)].map((_, k) => node(k * 2, j)), j % NZ ? 0.0011 : 0.0026, p.trim, NX * 2, 5))
      for (let i = 0; i < NX; i += 2) g.add(tube([0, 2, 4, 6, 8].map((j) => node(i, j)), 0.0014, p.trim, 14, 5))
      // Petals: every cell holds a leaf, a flower or a ring, so the shade falls like lace.
      for (let i = 0; i < NX; i += 2) for (let j = 0; j < NZ; j++) {
        const [a, b] = [node(i, j), node(i + 2, j + 1)]
        const [cx, cz] = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2]
        const [w, d] = [b[0] - a[0], b[2] - a[2]]
        const leaf = (dx: number, dz: number, long: number, wide: number, turn: number, color: string) => g.add(sheet((u, v) => {
          const [s, t] = [(u - 0.5) * long, (v - 0.5) * wide * Math.sin(Math.PI * u)]
          const [x, z] = [cx + dx + s * Math.cos(turn) - t * Math.sin(turn), cz + dz + s * Math.sin(turn) + t * Math.cos(turn)]
          return [x, roof(x, z) + 0.001, z]
        }, 6, 2, color))
        if ((i / 2 + j) % 3 === 0) for (let k = 0; k < 4; k++) leaf(Math.cos(k * 1.571 + 0.785) * w * 0.23, Math.sin(k * 1.571 + 0.785) * d * 0.23, w * 0.42, w * 0.2, k * 1.571 + 0.785, p.trim)
        else leaf(0, 0, w * 1.02, d * 0.72, ((i / 2 + j) % 2 ? 1 : -1) * 0.75, (i / 2 + j) % 3 === 1 ? p.trim : C.cream)
      }
      // Columns that branch like trees, in planters, with vines climbing two of them.
      for (const [n, x] of [-0.21, -0.07, 0.07, 0.21].entries()) {
        const z = n % 2 ? 0.012 : -0.02
        g.add(lathe([[0.012, 0], [0.0062, 0.006], [0.0042, 0.02], [0.0036, 0.06]], p.trim, x, Y, z, 12))
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + 0.3
          const [ex, ez] = [x + Math.cos(a) * 0.044, z + Math.sin(a) * 0.03]
          g.add(tube([[x, Y + 0.05, z], [x + Math.cos(a) * 0.008, Y + 0.082, z + Math.sin(a) * 0.006], [ex, roof(ex, ez), ez]], 0.0021, p.trim, 12, 6))
        }
        g.add(lamplight(0.0085, 0.0014, 0.0085, C.lampWarm, x, Y + 0.0025, z + 0.018, 1.2))
        const vine = [...Array(18)].map((_, k): P3 => [x + Math.cos(k * 0.8) * 0.0062, Y + k * 0.0056, z + Math.sin(k * 0.8) * 0.0062])
        if (n % 2 === 0) g.add(tube(vine, 0.001, C.timber, 40, 4), ...vine.map(([vx, vy, vz], k) => bead(0.003 + (k % 3) * 0.0006, k % 4 === 0 ? C.berry : [C.leaf, p.roof][k % 2], vx, vy, vz)))
      }
      for (const x of [-0.14, 0.14]) g.add(plate(curve([[x - 0.034, -0.05], [x, -0.056], [x + 0.034, -0.05], [x + 0.028, -0.036], [x, -0.032], [x - 0.028, -0.036]], 30), 0.011, p.trim, Y), at(crown(0.009, 0, 0, 0, [C.weed, C.leaf, C.leafLight], 3, 26, 0.7), x - 0.02, Y + 0.014, -0.045), at(crown(0.01, 0, 0, 0, [C.weed, C.berry, C.leaf], 5, 26, 0.7), x + 0.004, Y + 0.014, -0.044), at(crown(0.008, 0, 0, 0, [C.weed, C.leaf, C.white], 7, 26, 0.7), x + 0.021, Y + 0.013, -0.044))
      return g.add(plate(curve([[-0.03, 0.03], [0, 0.022], [0.034, 0.03], [0.03, 0.04], [0, 0.034], [-0.028, 0.04]], 36), 0.0105, p.trim, Y), person(0.012, 0.05, C.signalRed, Y), person(-0.16, 0.03, C.navy, Y), at(person(0, 0, C.signalYellow), -0.142, Y, 0.034, 0, 0.75), person(0.155, 0.02, C.coral, Y)) as Model
    },
  },
  jacaranda: {
    note: 'Jacarandas in full flower over a carpet of star and cross tiles, with tiled seats round every tree.',
    build: (p) => {
      const g = ground(C.white)
      const COLS = 24
      const s = LONG / COLS
      const rows = 5
      // Star-and-cross tiling in four glazes, inside a braided border.
      for (let i = 0; i < COLS; i++) for (let j = 0; j < rows; j++) {
        const [x, z] = [(i + 0.5) * s - LONG / 2, (j - 2) * s]
        const one = (i + j) % 2 === 0
        g.add(star(s * 0.62, 0.0014, one ? C.signalBlue : C.tealDeep, x, Y + 0.0002, z), star(s * 0.42, 0.0018, C.white, x, Y + 0.0002, z), star(s * 0.25, 0.0022, one ? C.ochre : p.trim, x, Y + 0.0002, z), tile(s * 0.1, 0.0026, s * 0.1, C.white, x, Y + 0.0002, z))
        if (j < rows - 1) g.add(tile(s * 0.42, 0.0014, s * 0.13, C.ochre, x + s / 2, Y + 0.0002, z + s / 2), tile(s * 0.13, 0.0014, s * 0.42, C.ochre, x + s / 2, Y + 0.0002, z + s / 2), tile(s * 0.12, 0.002, s * 0.12, C.signalBlue, x + s / 2, Y + 0.0002, z + s / 2, Math.PI / 4))
      }
      for (const side of [-1, 1]) {
        g.add(tile(LONG, 0.0014, 0.0016, C.signalBlue, 0, Y + 0.0004, side * 0.0595))
        for (let k = 0; k < COLS * 2; k++) g.add(tile(0.006, 0.0014, 0.006, k % 2 ? C.signalBlue : C.ochre, (k + 0.5) * (s / 2) - LONG / 2, Y, side * 0.0628 - side * 0.0008, Math.PI / 4))
      }
      const random = rand(18)
      const bloom = [p.trim, C.jellyGlow, p.trim, C.jellyBell]
      for (const [n, x] of [-0.187, 0, 0.187].entries()) {
        const z = -0.022
        // A round seat of painted tile about the trunk.
        g.add(lathe([[0.027, 0], [0.027, 0.0125], [0.0285, 0.0135], [0.0285, 0.0155], [0.018, 0.0155], [0.018, 0.008]], C.white, x, Y, z, 24), lathe([[0.018, 0.011], [0, 0.012]], C.timberDark, x, Y, z, 16))
        for (let k = 0; k < 16; k++) g.add(at(azulejos(0.0104, 0.0095, 0, 0, 0, k % 2 ? C.signalBlue : C.green), x + Math.sin((k / 16) * TAU) * 0.0268, Y + 0.0068, z + Math.cos((k / 16) * TAU) * 0.0268, (k / 16) * TAU))
        // The tree: a dark trunk that forks twice, then clouds of small bells with sky between them.
        const fork: P3 = [x + 0.006, Y + 0.062, z]
        g.add(tube([[x - 0.002, Y + 0.008, z], [x + 0.004, Y + 0.034, z + 0.002], fork], 0.0048, p.roof, 12, 8), lathe([[0.0105, 0], [0.0062, 0.0075], [0.005, 0.014]], p.roof, x - 0.001, Y + 0.009, z, 9))
        for (let b = 0; b < 7; b++) {
          const a = (b / 7) * TAU + n
          const [r, up] = [b === 6 ? 0.008 : 0.042 + random() * 0.01, b === 6 ? 0.142 : 0.108 + random() * 0.018]
          const end: P3 = [x + Math.cos(a) * r, Y + up, z + Math.sin(a) * r * 0.78]
          const mid: P3 = [x + Math.cos(a) * r * 0.42, Y + 0.082, z + Math.sin(a) * r * 0.34]
          g.add(tube([fork, mid, end], 0.0024, p.roof, 10, 6))
          for (const t of [-0.5, 0.5]) {
            const tip: P3 = [end[0] + Math.cos(a + t) * 0.014, end[1] + 0.009, end[2] + Math.sin(a + t) * 0.011]
            g.add(tube([mid, [(mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2 + 0.003, (mid[2] + tip[2]) / 2], tip], 0.0012, p.roof, 8, 5))
          }
          g.add(crown(0.019 + random() * 0.004, end[0], end[1] + 0.006, end[2], bloom, n * 9 + b, 50, 0.7, 0.2))
          // Bunches hang from the ends, and here and there a feathery leaf.
          for (let k = 0; k < 5; k++) {
            const c = random() * TAU
            g.add(raceme(end[0] + Math.cos(c) * 0.018, end[1] - 0.001, end[2] + Math.sin(c) * 0.016, 0.009 + random() * 0.008, k % 2 ? p.trim : C.jellyGlow, C.jellyBell, 0.0034))
          }
          for (let k = 0; k < 2; k++) g.add(bead(0.0042, k ? C.leafLight : C.leaf, end[0] + (random() - 0.5) * 0.03, end[1] + 0.019, end[2] + (random() - 0.5) * 0.022))
        }
      }
      // Fallen flowers, thickest under the trees.
      for (let k = 0; k < 230; k++) {
        const near = [-0.187, 0, 0.187][k % 3] + (random() + random() - 1) * 0.105
        const z = -0.012 + (random() + random() - 1) * 0.056
        g.add(tile(0.0036, 0.0009, 0.0027, k % 3 ? p.trim : k % 2 ? C.jellyGlow : C.jellyBell, Math.max(-0.276, Math.min(0.276, near)), Y + 0.0017, z, random() * 3))
      }
      return g.add(seat(0.094, -0.044, C.white, C.iron), seat(-0.094, -0.044, C.white, C.iron), person(-0.074, 0.03, C.white, Y), person(-0.054, 0.034, C.signalBlue, Y), at(person(0, 0, C.signalYellow), 0.13, Y, 0.028, 0, 0.72)) as Model
    },
  },
  noche: {
    name: 'Tomorrow walk', note: 'Glowing glass, a river of light that runs with the tide, floating seats and jellyfish made of nothing but light.',
    build: (p) => {
      const g = ground(p.wall)
      const shine = (geo: THREE.BufferGeometry, color: string, bright: number): THREE.Mesh => new THREE.Mesh(geo, glow(color, bright))
      const line = (points: P3[], r: number, color: string, bright = 1.3, steps = points.length * 4, closed = false) => shine(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)), closed), steps, r, 5, closed), color, bright)
      const LAMP = [C.lampGreen, C.teal, C.signalBlue, C.violet, C.coral]
      const river = (x: number) => Math.sin((x / LONG) * TAU) * 0.018 + Math.sin((x / LONG) * TAU * 2) * 0.007
      // Six-sided glass tiles; the nearer the river, the brighter and the higher they stand.
      const r = LONG / 40 / 1.5 * 1.0
      const across = Math.sqrt(3) * r
      for (let i = 0; i < 40; i++) for (let j = -7; j <= 7; j++) {
        const x = (i + 0.5) * (LONG / 40) - LONG / 2
        const z = j * across + (i % 2 ? across / 2 : 0)
        if (Math.abs(z) > DEEP / 2 - 0.008) continue
        const far = Math.abs(z - river(x))
        if (far < 0.0085) continue
        const near = Math.max(0, 1 - far / 0.05)
        const cell = new THREE.CylinderGeometry(r * 0.92, r * 0.98, 0.0022 + near * 0.0026, 6)
        cell.rotateY(Math.PI / 6 + Math.PI / 6)
        cell.translate(x, Y + 0.001 + near * 0.0013, z)
        const pick = (i * 7 + j * 13) % 11
        if (far < 0.019) g.add(shine(cell, LAMP[1], 0.55))
        else if (pick === 0) g.add(shine(cell, LAMP[3], 0.55))
        else if (pick === 4) g.add(shine(cell, p.trim, 0.5))
        else g.add(at(made(cell, [p.roof, C.tealDeep, C.navy, C.slate][Math.min(3, Math.floor(far / 0.013))]), 0, 0, 0))
      }
      // The river itself: threads of light in a glass channel.
      for (let k = 0; k < 5; k++) g.add(line([...Array(29)].map((_, i): P3 => {
        const x = (i / 28 - 0.5) * LONG
        return [x, Y + 0.0022 + Math.sin((i / 28) * TAU * 3 + k) * 0.0009, river(x) + (k - 2) * 0.0031 + Math.sin((i / 28) * TAU * 4 + k * 1.7) * 0.0012]
      }), 0.0011, [p.trim, C.lampWhite, C.teal, C.lampWhite, C.signalBlue][k], 1.4, 110))
      for (const s of [-1, 1]) g.add(tube([...Array(29)].map((_, i): P3 => [(i / 28 - 0.5) * LONG, Y + 0.0024, river((i / 28 - 0.5) * LONG) + s * 0.0092]), 0.0014, C.white, 100, 5))
      // Two hoops to walk through, twisted, each with a second ring of light floating inside it.
      for (const [x, color, inner] of [[-0.14, C.teal, C.coral], [0.14, C.violet, p.trim]] as const) {
        const z = river(x)
        const loop = (radius: number, twist: number, lift: number): P3[] => [...Array(36)].map((_, k) => {
          const a = (k / 36) * TAU
          return [x + Math.sin(a * 2) * twist, Y + lift + radius - 0.006 + Math.sin(a) * radius, z + Math.cos(a) * radius * 0.86]
        })
        g.add(tube(loop(0.054, 0.012, 0), 0.0042, C.white, 110, 9, true), line(loop(0.0492, 0.012, 0.0048), 0.0016, color, 1.5, 110, true), line(loop(0.0405, -0.011, 0.0135), 0.0011, inner, 1.4, 110, true))
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * TAU
          g.add(shine(new THREE.OctahedronGeometry(0.0018), C.lampWhite, 1.6).translateX(x + Math.sin(a * 2) * -0.011).translateY(Y + 0.048 + Math.sin(a) * 0.036).translateZ(z + Math.cos(a) * 0.031))
        }
      }
      // Jellyfish of light, drifting over the walk.
      for (const [x, y, z, k, color, soft] of [[0.0, 0.098, -0.03, 1, C.jellyGlow, C.jellyBell], [0.056, 0.074, -0.044, 0.66, C.teal, C.mint], [-0.05, 0.07, -0.046, 0.58, C.violet, C.jellyBell], [0.246, 0.086, -0.036, 0.72, C.coral, C.jellyBell], [-0.226, 0.092, -0.04, 0.8, C.signalBlue, C.paleBlue]] as const) {
        const jelly = group()
        const bell = [...Array(9)].map((_, i) => new THREE.Vector2(Math.max(0.0001, 0.0165 * Math.sin((i / 8) * 1.85)), 0.0145 * Math.cos((i / 8) * 1.85)))
        jelly.add(shine(new THREE.LatheGeometry(bell, 20), color, 0.75), shine(new THREE.SphereGeometry(0.0062, 10, 8), C.lampWhite, 1).translateY(0.003))
        for (let i = 0; i < 10; i++) jelly.add(line([...Array(4)].map((_, j): P3 => [Math.cos(i * 0.628) * 0.0158 * Math.sin(0.5 + j * 0.45), 0.0148 * Math.cos(0.5 + j * 0.45) + 0.0006, Math.sin(i * 0.628) * 0.0158 * Math.sin(0.5 + j * 0.45)]), 0.0005, C.lampWhite, 1.1, 8))
        for (let i = 0; i < 9; i++) {
          const a = i * 0.698
          const long = i % 3 ? 0.028 : 0.042
          jelly.add(line([...Array(6)].map((_, j): P3 => [Math.cos(a) * (0.0145 - j * 0.0014) + Math.sin(j * 1.5 + i) * 0.0022, -0.003 - (j / 5) * long, Math.sin(a) * (0.0145 - j * 0.0014) + Math.cos(j * 1.4 + i) * 0.0022]), i % 3 ? 0.0006 : 0.0012, i % 3 ? soft : color, 0.9, 16))
        }
        jelly.rotation.z = Math.sin(x * 40) * 0.3
        jelly.scale.setScalar(k)
        jelly.position.set(x, Y + y, z)
        g.add(jelly)
      }
      // Seats that float, and a glass rail with a lit edge.
      for (const x of [-0.068, 0.068, 0.24]) {
        const slab = curve([[x - 0.028, 0.034], [x - 0.012, 0.028], [x + 0.014, 0.03], [x + 0.03, 0.035], [x + 0.016, 0.043], [x - 0.016, 0.043]], 34)
        g.add(plate(slab, 0.0052, C.white, Y + 0.0135, 0.0016), shine(plate(slab.map(([a, b]): P2 => [x + (a - x) * 0.86, 0.036 + (b - 0.036) * 0.7]), 0.001, C.white, 0, 0).geometry, C.teal, 1.3).translateY(Y + 0.012), shine(plate(slab.map(([a, b]): P2 => [x + (a - x) * 0.8, 0.036 + (b - 0.036) * 0.6]), 0.0006, C.white, 0, 0).geometry, C.teal, 0.8).translateY(Y + 0.0024))
      }
      for (let k = 0; k < 14; k++) g.add(chip(0.0375, 0.0062, 0.0012, C.paleBlue, (k + 0.5) * 0.04 - LONG / 2, Y + 0.0045, DEEP / 2 - 0.0035), bit(0.0016, 0.0085, 0.0022, C.white, k * 0.04 - LONG / 2 + 0.0008, Y + 0.0045, DEEP / 2 - 0.0035))
      g.add(lamplight(LONG, 0.0016, 0.002, p.trim, 0, Y + 0.0084, DEEP / 2 - 0.0035, 1.4), lamplight(LONG, 0.001, 0.0016, C.teal, 0, Y + 0.0008, DEEP / 2 - 0.0014, 1.2))
      // Slim light trees at the back.
      for (const x of [-0.1, 0.1, 0.19]) for (let k = 0; k < 5; k++) {
        const a = (k - 2) * 0.42
        g.add(tube([[x, Y, -0.05], [x + Math.sin(a) * 0.004, Y + 0.04, -0.05], [x + Math.sin(a) * 0.026, Y + 0.04 + Math.cos(a) * 0.036, -0.05]], 0.0011, C.white, 12, 5), shine(new THREE.SphereGeometry(0.0034, 10, 8), LAMP[k], 1.4).translateX(x + Math.sin(a) * 0.027).translateY(Y + 0.041 + Math.cos(a) * 0.037).translateZ(-0.05))
      }
      return g.add(person(-0.012, 0.012, C.white, Y + 0.003), person(0.01, 0.018, C.coral, Y + 0.003), person(-0.19, 0.03, C.signalYellow, Y + 0.002)) as Model
    },
  },
}
export const FINER2: Record<string, Record<string, Redone & { id?: string }>> = { gardens, boats, lamps, promenade: promenades }
void trimmed
