import { ball, bar, bulb, chip, cone, cyl, prism, rand, rbox } from '../kit'
import { C } from '../style'
import type { Paint } from './parts'
import type { Design } from './homes'
import { mound, arch, at, azulejos, band, body, disc, dome, door, fruitTree, group, hip, lamplight, merlons, palm, person, pot, pyramid, ring, spire, string, tiles, win, type Model } from './parts'

const paint = (wall: string, trim: string, roof: string): Paint => ({ wall, trim, roof })
// Each has three stages: built, restored, and in its full glory.
export interface Sight extends Omit<Design, 'build'> { build: (p: Paint, stage?: number) => Model }

export const SIGHTS: Sight[] = [
  {
    id: 'farola', name: 'La Farola', from: 1, note: 'The white lighthouse at the end of the quay, and the one with a woman’s name.', paint: paint(C.white, C.cream, C.signalBlue),
    build: (p, stage = 3) => {
      const g = body({ w: 0.24, h: 0.4, d: 0.18, flat: true }, rbox(0.2, 0.066, 0.13, p.wall, 0, 0.033, 0, 0.006), rbox(0.21, 0.008, 0.14, p.trim, 0, 0.068, 0, 0.003))
      for (const x of [-0.075, -0.04, 0.04, 0.075]) g.add(win(0.016, 0.026, x, 0.038, 0.065, { shut: p.roof }))
      g.add(door(0.024, 0.046, 0, 0.066, p.roof), cyl(0.036, 0.046, 0.11, p.wall, 0, 0.125, 0, 24), cyl(0.046, 0.046, 0.008, p.trim, 0, 0.183, 0, 24), cyl(0.027, 0.033, 0.09, p.wall, 0, 0.23, 0, 24), cyl(0.037, 0.037, 0.007, p.trim, 0, 0.278, 0, 24), ring(0.036, 0.0014, C.iron, 0, 0.294, 0, true), cyl(0.018, 0.018, 0.034, C.glass, 0, 0.3, 0, 16), bulb(0.013, C.lampWarm, 0, 0.3, 0, 2.2), dome(0.022, p.roof, 0, 0.316, 0))
      for (const y of [0.11, 0.15, 0.23]) g.add(win(0.01, 0.016, 0, y, y > 0.2 ? 0.031 : 0.0435 - (y - 0.1) * 0.12))
      if (stage > 1) g.add(chip(0.25, 0.006, 0.17, C.stone, 0, 0.003, 0.01), palm(0.12, -0.115, 0.05), palm(0.1, 0.118, 0.052, 0, 8), pot(-0.03, 0.082), pot(0.03, 0.082))
      if (stage > 2) for (let k = 0; k < 14; k++) g.add(bulb(0.004, k % 2 ? C.lampWarm : C.lampWhite, Math.cos((k / 14) * 6.283) * 0.047, 0.19, Math.sin((k / 14) * 6.283) * 0.047, 1.4))
      return g
    },
  },
  {
    id: 'atarazanas', name: 'Atarazanas', from: 1, note: 'An iron market hall behind a Moorish gate, with a stained glass wall.', paint: paint(C.cream, C.green, C.slate),
    build: (p, stage = 3) => {
      const g = body({ w: 0.42, h: 0.16, d: 0.2, flat: false }, rbox(0.42, 0.085, 0.2, p.wall, 0, 0.043, 0, 0.004), at(prism([[-0.21, 0], [-0.15, 0.028], [-0.07, 0.036], [0, 0.085], [0.07, 0.036], [0.15, 0.028], [0.21, 0]], 0.206, p.roof, 0.004), 0, 0.085, 0), at(prism([[-0.066, 0], [0, 0.046], [0.066, 0]], 0.01, C.glass, 0.002), 0, 0.12, 0.1))
      for (let k = 0; k < 9; k++) if (Math.abs(k - 4) > 0.5) g.add(chip(0.03, 0.05, 0.006, C.iron, (k - 4) * 0.044, 0.04, 0.1), chip(0.026, 0.044, 0.008, p.trim, (k - 4) * 0.044, 0.04, 0.1))
      for (let k = 0; k < 9; k++) for (let j = 0; j < 4; j++) if (Math.abs(k - 4) > 0.5) g.add(chip(0.024, 0.0025, 0.01, p.wall, (k - 4) * 0.044, 0.026 + j * 0.01, 0.1))
      if (stage > 1) for (let k = -5; k <= 5; k++) g.add(lamplight(0.0085, 0.036 - Math.abs(k) * 0.0066, 0.003, [C.lampRed, C.lampAmber, C.lampGreen, C.signalBlue, C.lampWarm][(k + 10) % 5], k * 0.0105, 0.122 + (0.036 - Math.abs(k) * 0.0066) / 2, 0.107, 0.8))
      g.add(rbox(0.07, 0.115, 0.03, C.stone, 0, 0.058, 0.1, 0.004), arch(0.046, 0.088, C.white, 0, 0, 0.114, 0.006, true), arch(0.036, 0.078, C.timberDark, 0, 0, 0.116, 0.007, true), merlons(0.07, 0, 0.115, 0.104, C.stone))
      if (stage > 2) {
        for (const [k, x] of [-0.17, -0.1, 0.1, 0.17].entries()) {
          g.add(rbox(0.045, 0.018, 0.02, C.timber, x, 0.009, 0.13, 0.003))
          for (let j = 0; j < 6; j++) g.add(ball(0.0065, [C.orange, C.signalRed, C.leaf, C.signalYellow][(k + j) % 4], x + (j % 3 - 1) * 0.013, 0.021 + Math.floor(j / 3) * 0.004, 0.134 - Math.floor(j / 3) * 0.01))
        }
        g.add(person(-0.135, 0.14, C.berry), person(0.14, 0.142, C.signalBlue), person(0.04, 0.146, C.ochre), string([-0.2, 0.094, 0.106], [0.2, 0.094, 0.106], 16, [C.lampWarm], 0.0034, 0.004))
      }
      return g
    },
  },
  {
    id: 'teatro', name: 'Roman Theatre', from: 2, note: 'Two thousand years old, and only found again in 1951.', paint: paint(C.sand, C.stone, C.brick),
    build: (p, stage = 3) => {
      const g = body({ w: 0.34, h: 0.1, d: 0.2, flat: true })
      const random = rand(12)
      for (let row = 0; row < 7; row++) for (let k = 0; k < 19; k++) {
        const a = Math.PI * (0.03 + (0.94 * k) / 18)
        const r = 0.062 + row * 0.0155
        if (stage < 2 && random() < 0.16 + row * 0.03) continue
        g.add(at(chip(r * 0.172, 0.013 + row * 0.0125, 0.0165, (k + row) % 4 ? p.wall : p.trim), Math.cos(a) * r, (0.013 + row * 0.0125) / 2, 0.05 - Math.sin(a) * r, Math.PI / 2 - a))
      }
      g.add(cyl(0.056, 0.056, 0.005, C.cobble, 0, 0.0025, 0.05, 28), rbox(0.2, 0.012, 0.034, p.roof, 0, 0.006, 0.088, 0.003))
      for (const x of [-0.08, -0.05, 0.05, 0.08]) g.add(cyl(0.005, 0.006, stage > 1 ? 0.056 : 0.02 + Math.abs(x) * 0.3, C.white, x, stage > 1 ? 0.04 : 0.022 + Math.abs(x) * 0.15, 0.092, 10), chip(0.015, 0.005, 0.015, C.white, x, 0.0145, 0.092))
      if (stage > 1) for (const x of [-0.065, 0.065]) g.add(chip(0.05, 0.007, 0.014, C.white, x, 0.071, 0.092))
      if (stage > 2) {
        for (let k = 0; k < 16; k++) g.add(at(person(0, 0, [C.signalRed, C.white, C.teal, C.ochre, C.violet][k % 5]), Math.cos(0.35 + k * 0.163) * 0.108, 0.05, 0.05 - Math.sin(0.35 + k * 0.163) * 0.108, 0, 0.8))
        g.add(person(-0.012, 0.082, C.white, 0.012), person(0.014, 0.084, C.berry, 0.012), bulb(0.005, C.lampAmber, -0.1, 0.02, 0.1, 1.6), bulb(0.005, C.lampAmber, 0.1, 0.02, 0.1, 1.6), spire(0.1, -0.175, -0.02), spire(0.1, 0.175, -0.02))
      }
      return g
    },
  },
  {
    id: 'malagueta', name: 'La Malagueta', from: 3, note: 'The sixteen-sided brick arena by the beach, now also a museum.', paint: paint(C.brick, C.cream, C.roofTerracotta),
    build: (p, stage = 3) => {
      const g = body({ w: 0.36, h: 0.12, d: 0.34, flat: true })
      const n = 16
      for (let k = 0; k < n; k++) {
        const a = ((k + 0.5) / n) * Math.PI * 2
        const wall = group(rbox(0.0665, 0.1, 0.022, p.wall, 0, 0.05, 0, 0.003), chip(0.068, 0.006, 0.026, p.trim, 0, 0.052, 0), chip(0.07, 0.007, 0.03, p.trim, 0, 0.1, 0), chip(0.066, 0.004, 0.056, p.roof, 0, 0.105, -0.022))
        for (const x of [-0.016, 0.016]) wall.add(arch(0.02, 0.034, p.trim, x, 0.008, 0.011, 0.004, true), arch(0.014, 0.028, C.timberDark, x, 0.008, 0.0125, 0.004, true), arch(0.02, 0.034, p.trim, x, 0.06, 0.011, 0.004, true), arch(0.014, 0.028, C.glass, x, 0.06, 0.0125, 0.004, true))
        g.add(at(wall, Math.sin(a) * 0.162, 0, Math.cos(a) * 0.162, a))
      }
      for (let k = 0; k < 4; k++) g.add(cyl(0.148 - k * 0.018, 0.148 - k * 0.018, 0.084 - k * 0.018, k % 2 ? C.stone : C.cream, 0, (0.084 - k * 0.018) / 2, 0, 16))
      g.add(cyl(0.078, 0.078, 0.032, C.maroon, 0, 0.016, 0, 32), cyl(0.074, 0.074, 0.033, C.ochre, 0, 0.0168, 0, 32), ring(0.05, 0.001, C.white, 0, 0.034, 0, true))
      if (stage > 1) for (let k = 0; k < 16; k += 2) {
        const a = (k / n) * Math.PI * 2
        g.add(cyl(0.0016, 0.0016, 0.04, C.white, Math.sin(a) * 0.166, 0.125, Math.cos(a) * 0.166, 5), chip(0.02, 0.012, 0.002, k % 4 ? C.signalYellow : C.signalRed, Math.sin(a) * 0.166 + 0.011, 0.139, Math.cos(a) * 0.166))
      }
      if (stage > 2) {
        const random = rand(3)
        for (let k = 0; k < 60; k++) {
          const a = random() * 6.283
          const row = Math.floor(random() * 3)
          g.add(ball(0.0055, [C.signalRed, C.white, C.signalYellow, C.signalBlue, C.green][k % 5], Math.sin(a) * (0.139 - row * 0.018), 0.09 - row * 0.018, Math.cos(a) * (0.139 - row * 0.018)))
        }
        g.add(rbox(0.05, 0.012, 0.03, C.iron, 0, 0.038, -0.03, 0.003), person(-0.01, -0.028, C.signalRed, 0.044), person(0.012, -0.028, C.white, 0.044))
      }
      return g
    },
  },
  {
    id: 'cubo', name: 'The Cube', from: 4, note: 'The coloured glass cube over the Pompidou museum on the quay.', paint: paint(C.steel, C.white, C.teal),
    build: (p, stage = 3) => {
      const s = 0.15
      const g = body({ w: 0.26, h: 0.17, d: 0.22, flat: true }, chip(0.28, 0.014, 0.22, p.trim, 0, 0.007, 0), chip(0.24, 0.006, 0.19, C.cobble, 0, 0.016, 0), rbox(s - 0.01, s - 0.01, s - 0.01, C.glass, 0, 0.018 + s / 2, 0, 0.003))
      const colors = [C.signalRed, C.signalYellow, C.signalBlue, C.green, C.orange, C.pink, C.teal, C.violet]
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let f = 0; f < 3; f++) {
        const [u, v] = [((i + 0.5) / 4 - 0.5) * s, 0.018 + ((j + 0.5) / 4) * s]
        const on = stage > 1 || (i + j) % 2 === 0
        const color = on ? colors[(i * 3 + j * 5 + f * 2) % 8] : C.paleBlue
        const m = stage > 2 && (i + j + f) % 3 === 0 ? lamplight(0.032, 0.032, 0.004, color, 0, 0, 0, 0.5) : chip(0.032, 0.032, 0.004, color)
        if (f === 0) g.add(at(m, u, v, s / 2))
        if (f === 1) g.add(at(m, s / 2, v, u, Math.PI / 2))
        if (f === 2) {
          m.rotation.x = Math.PI / 2
          m.position.set(u, 0.018 + s, v - 0.018 - s / 2)
          g.add(m)
        }
      }
      for (let k = 0; k <= 4; k++) {
        const u = (k / 4 - 0.5) * s
        g.add(chip(0.003, s, 0.005, p.wall, u, 0.018 + s / 2, s / 2), chip(s, 0.003, 0.005, p.wall, 0, 0.018 + (k / 4) * s, s / 2), chip(0.005, s, 0.003, p.wall, s / 2, 0.018 + s / 2, u), chip(0.005, 0.003, s, p.wall, s / 2, 0.018 + (k / 4) * s, 0))
      }
      if (stage > 1) g.add(palm(0.13, -0.115, 0.075, 0.014, 4), person(0.03, 0.098, C.berry, 0.018), person(0.05, 0.1, C.navy, 0.018))
      if (stage > 2) g.add(palm(0.12, 0.118, 0.08, 0.014, 9), person(-0.05, 0.095, C.signalYellow, 0.018), rbox(0.05, 0.01, 0.014, p.trim, -0.04, 0.023, 0.1, 0.004))
      return g
    },
  },
  {
    id: 'catedral', name: 'La Manquita', from: 5, note: 'The cathedral, called “the one-armed lady” because its south tower was never finished.', paint: paint(C.sand, C.stone, C.roofTerracotta),
    build: (p, stage = 3) => {
      const g = body({ w: 0.42, h: 0.42, d: 0.26, flat: false }, rbox(0.26, 0.15, 0.22, p.wall, 0.05, 0.075, -0.03, 0.005), at(tiles(0.25, 0.2, 0.04, p.roof, 0), 0.05, 0.15, -0.03), rbox(0.17, 0.2, 0.05, p.wall, 0, 0.1, 0.085, 0.004), rbox(0.18, 0.01, 0.06, p.trim, 0, 0.115, 0.086, 0.003), rbox(0.18, 0.01, 0.06, p.trim, 0, 0.2, 0.086, 0.003), at(prism([[-0.05, 0], [0, 0.03], [0.05, 0]], 0.04, p.trim, 0.003), 0, 0.205, 0.086))
      for (const x of [-0.054, 0, 0.054]) g.add(arch(0.036, x ? 0.074 : 0.088, p.trim, x, 0, 0.109, 0.006), arch(0.026, x ? 0.064 : 0.076, C.timberDark, x, 0, 0.111, 0.007), arch(0.026, 0.05, p.trim, x, 0.13, 0.109, 0.005), arch(0.018, 0.04, C.glass, x, 0.132, 0.111, 0.006))
      for (const x of [-0.079, -0.028, 0.028, 0.079]) for (const [y, h] of [[0.052, 0.104], [0.158, 0.076]]) g.add(cyl(0.0042, 0.005, h, C.cream, x, y, 0.114, 10))
      const tower = (x: number, floors: number) => {
        const t = group()
        for (let f = 0; f < floors; f++) {
          const w = 0.072 - f * 0.005
          t.add(rbox(w, 0.083, w, p.wall, 0, 0.041 + f * 0.088, 0, 0.004), rbox(w + 0.01, 0.008, w + 0.01, p.trim, 0, 0.086 + f * 0.088, 0, 0.003), arch(0.026, 0.052, p.trim, 0, 0.014 + f * 0.088, w / 2, 0.005), arch(0.018, 0.044, f > 1 ? C.timberDark : C.glass, 0, 0.015 + f * 0.088, w / 2 + 0.002, 0.006))
          for (const side of [-1, 1]) t.add(cyl(0.0036, 0.0042, 0.08, C.cream, side * w * 0.42, 0.042 + f * 0.088, w / 2 + 0.003, 8))
        }
        g.add(at(t, x, 0, 0.075))
      }
      tower(-0.122, 4)
      g.add(cyl(0.023, 0.027, 0.03, p.wall, -0.122, 0.368, 0.075, 8), dome(0.024, p.trim, -0.122, 0.382, 0.075))
      // The one that was never finished.
      tower(0.122, 2)
      for (const [dx, h] of [[-0.02, 0.02], [0.006, 0.034], [0.024, 0.012]]) g.add(rbox(0.018, h, 0.05, p.wall, 0.122 + dx, 0.176 + h / 2, 0.075, 0.003))
      g.add(dome(0.04, p.wall, 0.12, 0.172, -0.04, 0.8))
      if (stage > 1) g.add(chip(0.36, 0.01, 0.07, C.stone, 0, 0.005, 0.15), chip(0.3, 0.01, 0.05, C.cream, 0, 0.013, 0.145), fruitTree(0.018, C.orange, -0.15, 0.15, 0.01), fruitTree(0.018, C.orange, 0.15, 0.15, 0.01), ring(0.017, 0.003, p.trim, 0, 0.196, 0.112), disc(0.014, 0.004, C.signalBlue, 0, 0.196, 0.111))
      if (stage > 2) {
        for (let k = 0; k < 4; k++) for (const side of [-1, 1]) g.add(bulb(0.0045, C.lampWarm, -0.122 + side * 0.038, 0.09 + k * 0.088, 0.11, 1.5))
        for (let k = 0; k < 9; k++) g.add(bulb(0.004, C.lampWarm, (k / 8 - 0.5) * 0.17, 0.123, 0.12, 1.4))
        for (const x of [-0.105, 0.105]) g.add(chip(0.012, 0.06, 0.003, C.maroon, x - Math.sign(x) * 0.012, 0.15, 0.117), chip(0.012, 0.006, 0.004, C.ochre, x - Math.sign(x) * 0.012, 0.18, 0.117))
        g.add(bulb(0.006, C.lampWarm, -0.122, 0.336, 0.112, 1.8))
      }
      return g
    },
  },
  {
    id: 'alcazaba', name: 'The Alcazaba', from: 6, note: 'The Moorish palace fortress, climbing the hill in terraces.', paint: paint(C.clay, C.brick, C.green),
    build: (p, stage = 3) => {
      const g = body({ w: 0.5, h: 0.3, d: 0.3, flat: true })
      const wall = stage > 0 ? p.wall === C.clay ? C.ochre : p.wall : p.wall
      const stones = (w: number, h: number, d: number, x: number, y: number, z: number) => {
        g.add(rbox(w, h, d, wall, x, y + h / 2, z, 0.004), merlons(w, x, y + h, z + d / 2 - 0.007, wall))
        for (let k = 0; k < Math.floor(w * h * 700); k++) g.add(chip(0.014, 0.005, 0.003, p.trim, x + (((k * 0.618) % 1) - 0.5) * (w - 0.02), y + ((k * 0.37) % 1) * (h - 0.012) + 0.006, z + d / 2))
      }
      for (const [w, h, z] of [[0.52, 0.045, 0.02], [0.42, 0.1, -0.03], [0.3, 0.15, -0.07]]) {
        const hill = mound(C.moss, 0, z)
        hill.scale.set(w / 2 + 0.04, h, 0.13)
        g.add(hill)
      }
      stones(0.46, 0.05, 0.03, 0, 0, 0.12)
      stones(0.36, 0.05, 0.03, 0.02, 0.05, 0.06)
      stones(0.25, 0.05, 0.03, 0.04, 0.1, 0.0)
      for (const [x, y, z, h] of [[-0.22, 0, 0.118, 0.085], [0.0, 0, 0.12, 0.1], [0.225, 0, 0.118, 0.08], [-0.15, 0.05, 0.06, 0.085], [0.19, 0.05, 0.06, 0.09], [-0.08, 0.1, 0.0, 0.085], [0.16, 0.1, 0.0, 0.1]]) stones(0.05, h, 0.05, x, y, z)
      g.add(arch(0.03, 0.056, C.white, 0, 0, 0.146, 0.004, true), arch(0.023, 0.049, C.timberDark, 0, 0, 0.148, 0.004, true))
      g.add(rbox(0.15, 0.07, 0.06, C.white, 0.04, 0.185, -0.045, 0.004), at(tiles(0.15, 0.06, 0.024, p.roof === C.green ? C.roofTerracotta : p.roof, 0), 0.04, 0.22, -0.045))
      for (let k = 0; k < 4; k++) g.add(arch(0.024, 0.046, p.trim, 0.04 + (k - 1.5) * 0.034, 0.155, -0.014, 0.004, true), arch(0.018, 0.04, C.timberDark, 0.04 + (k - 1.5) * 0.034, 0.155, -0.012, 0.004, true))
      if (stage > 1) for (const [x, z, y, h] of [[-0.19, 0.075, 0.045, 0.08], [-0.11, 0.08, 0.05, 0.09], [0.09, 0.08, 0.05, 0.085], [0.24, 0.07, 0.03, 0.08], [-0.13, 0.02, 0.095, 0.09], [0.12, 0.02, 0.1, 0.08]]) g.add(spire(h, x, z, y))
      if (stage > 2) {
        for (const [x, y, z] of [[-0.22, 0.02, 0.148], [-0.11, 0.02, 0.14], [0.11, 0.02, 0.14], [0.225, 0.02, 0.148], [-0.15, 0.07, 0.09], [0.19, 0.07, 0.09], [0.04, 0.12, 0.02]]) g.add(bulb(0.0055, C.lampAmber, x, y, z, 1.6))
        g.add(palm(0.07, -0.03, 0.03, 0.1, 4), cyl(0.0016, 0.0016, 0.05, C.white, 0.16, 0.225, 0, 5), chip(0.026, 0.015, 0.002, p.roof, 0.174, 0.241, 0), string([-0.08, 0.2, 0.02], [0.16, 0.215, 0.02], 10, [C.lampWarm], 0.0035, 0.014))
      }
      return g
    },
  },
  {
    id: 'gibralfaro', name: 'Gibralfaro', from: 7, note: 'The castle at the top of the hill. The last thing you finish.', paint: paint(C.stone, C.rock, C.signalRed),
    build: (p, stage = 3) => {
      const g = body({ w: 0.46, h: 0.34, d: 0.28, flat: true })
      for (const [x, z, w, h, d, c] of [[0, 0, 0.25, 0.17, 0.15, C.moss], [-0.09, 0.03, 0.15, 0.12, 0.11, C.weed], [0.11, 0.03, 0.14, 0.11, 0.11, C.moss]] as const) {
        const hill = mound(c, x, z)
        hill.scale.set(w, h, d)
        g.add(hill)
      }
      const line: [number, number, number][] = [[-0.17, 0.095, 0.05], [-0.09, 0.135, 0.06], [0.0, 0.155, 0.062], [0.09, 0.14, 0.06], [0.165, 0.1, 0.05]]
      for (let k = 0; k < 4; k++) for (let j = 0; j < 5; j++) {
        const t = (j + 0.5) / 5
        const [x, y, z] = [0, 1, 2].map((i) => line[k][i] + (line[k + 1][i] - line[k][i]) * t)
        g.add(chip(0.0185, 0.05, 0.02, (j + k) % 2 ? p.wall : p.trim, x, y + 0.005, z), chip(0.009, 0.012, 0.014, p.wall, x, y + 0.034, z))
      }
      for (const [x, y, z] of line) g.add(rbox(0.036, 0.085, 0.036, p.wall, x, y + 0.015, z, 0.003), merlons(0.036, x, y + 0.057, z + 0.012, p.wall), merlons(0.036, x, y + 0.057, z - 0.012, p.wall))
      g.add(rbox(0.085, 0.15, 0.07, p.wall, 0.0, 0.215, 0.0, 0.004), rbox(0.092, 0.007, 0.077, p.trim, 0, 0.288, 0, 0.002), merlons(0.085, 0, 0.291, 0.03, p.wall), merlons(0.085, 0, 0.291, -0.03, p.wall), win(0.012, 0.022, -0.018, 0.255, 0.035, { round: true }), win(0.012, 0.022, 0.018, 0.255, 0.035, { round: true }), arch(0.024, 0.042, C.white, 0, 0.15, 0.081, 0.004, true), arch(0.017, 0.036, C.timberDark, 0, 0.15, 0.083, 0.004, true))
      const random = rand(8)
      for (let k = 0; k < 22; k++) {
        const x = (random() - 0.5) * 0.4
        const z = 0.075 + random() * 0.055
        g.add(at(group(cyl(0.002, 0.003, 0.016, C.timber, 0, 0.008, 0, 5), ball(0.012 + random() * 0.006, k % 3 ? C.weed : C.leaf, 0, 0.024, 0)), x, Math.max(0, 0.12 - Math.abs(x) * 0.35 - (z - 0.075) * 1.3) * 0.85, z))
      }
      if (stage > 1) {
        g.add(cyl(0.0018, 0.0018, 0.07, C.white, 0.0, 0.33, 0, 6), chip(0.036, 0.022, 0.002, p.roof, 0.019, 0.352, 0))
        for (let k = 0; k < 7; k++) g.add(at(chip(0.03, 0.004, 0.012, C.sand), (k % 2 ? 0.035 : -0.035) * (1 - k * 0.09), 0.016 + k * 0.018, 0.158 - k * 0.012, k % 2 ? 0.4 : -0.4))
      }
      if (stage > 2) {
        for (const [x, y, z] of line) g.add(bulb(0.006, C.lampAmber, x, y + 0.012, z + 0.024, 1.7))
        for (const [x, c] of [[-0.05, C.lampRed], [0.0, C.lampWarm], [0.055, C.lampGreen]] as const) for (let k = 0; k < 14; k++) g.add(bulb(0.003, c, x * 1.6 + Math.cos(k * 0.449) * 0.026, 0.4 + Math.abs(x) * 0.6 + Math.sin(k * 0.449) * 0.026, -0.04, 1.8), bulb(0.0022, c, x * 1.6 + Math.cos(k * 0.449) * 0.013, 0.4 + Math.abs(x) * 0.6 + Math.sin(k * 0.449) * 0.013, -0.04, 1.8))
      }
      return g
    },
  },
]
void [azulejos, band, bar, cone, hip, pyramid, group]

