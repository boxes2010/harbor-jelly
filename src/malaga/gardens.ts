import { ball, bar, bulb, chip, cone, cyl, rand, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import { arch, at, azulejos, body, climber, dome, fruitTree, group, palm, pot, ring, spire, type Model, type Paint } from './parts'

const paint = (wall: string, trim: string, roof: string = C.leaf): Paint => ({ wall, trim, roof })
const bed = (w: number, d: number, edge: string, soil: string = C.timberDark) => body({ w, h: 0.012, d, flat: true }, rbox(w, 0.012, d, edge, 0, 0.006, 0, 0.004), chip(w - 0.012, 0.004, d - 0.012, soil, 0, 0.0115, 0))
const basin = (r: number, color: string, y = 0) => group(cyl(r, r * 1.06, 0.016, color, 0, y + 0.008, 0, 8), cyl(r * 0.84, r * 0.84, 0.004, C.teal, 0, y + 0.0155, 0, 8))
const jets = (r: number, h: number, n: number, y: number) => {
  const g = group()
  for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) {
    const a = (k / n) * Math.PI * 2
    const t = j / 4
    g.add(ball(0.0026, C.white, Math.cos(a) * r * t, y + h * (1 - (t * 1.5 - 0.4) ** 2), Math.sin(a) * r * t))
  }
  return g
}

export const GARDENS: Design[] = [
  {
    id: 'geranios', name: 'Geranium pots', from: 1, note: 'Red and pink pots on every step.', paint: paint(C.white, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.05, d: 0.1, flat: true })
      for (let k = 0; k < 3; k++) {
        g.add(rbox(0.2 - k * 0.0, 0.016 * (3 - k), 0.03, p.wall, 0, 0.008 * (3 - k), -0.035 + k * 0.03, 0.003), chip(0.2, 0.003, 0.004, p.trim, 0, 0.016 * (3 - k) - 0.002, -0.0195 + k * 0.03))
        for (let c = 0; c < 6; c++) g.add(pot((c / 5 - 0.5) * 0.17, -0.036 + k * 0.03, [C.signalRed, C.coral, C.pink, C.white][(c + k) % 4], 0.85, 0.016 * (3 - k)))
      }
      return g
    },
  },
  { id: 'naranjo', name: 'Orange trees', from: 1, note: 'The street tree of the whole south.', paint: paint(C.stone, C.orange), build: (p) => bed(0.2, 0.08, p.wall).add(fruitTree(0.034, p.trim, -0.055, 0, 0.012), fruitTree(0.038, p.trim, 0.045, 0.004, 0.012), chip(0.018, 0.003, 0.018, C.ochre, 0, 0.013, 0.024)) as Model },
  {
    id: 'pitas', name: 'Agave and prickly pear', from: 1, note: 'Dry-hill plants that never need water.', paint: paint(C.rock, C.berry, C.weed),
    build: (p) => {
      const g = bed(0.2, 0.09, p.wall, C.sand)
      for (const [x, s] of [[-0.055, 1], [0.015, 0.7]] as const) for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        const leaf = cone(0.0055 * s, 0.05 * s, k % 2 ? C.copper : p.roof, 0, 0, 0, 6)
        leaf.position.set(x + Math.cos(a) * 0.015 * s, 0.014 + 0.018 * s, Math.sin(a) * 0.015 * s)
        leaf.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75)
        g.add(leaf)
      }
      for (const [x, y, r] of [[0.068, 0.028, 0.016], [0.056, 0.05, 0.013], [0.08, 0.052, 0.012], [0.05, 0.071, 0.009], [0.086, 0.071, 0.009]] as const) {
        const pad = ball(r, p.roof, x, y, 0)
        pad.scale.z = 0.35
        g.add(pad, ball(0.0036, p.trim, x + r * 0.5, y + r * 0.9, 0), ball(0.0036, p.trim, x - r * 0.4, y + r * 0.95, 0))
      }
      return g
    },
  },
  { id: 'palmeras', name: 'Palm trio', from: 2, note: 'Three tall palms over a lawn.', paint: paint(C.cream, C.signalRed, C.grass), build: (p) => {
    const g = bed(0.22, 0.09, p.wall, p.roof).add(palm(0.2, -0.05, 0, 0.012, 3), palm(0.15, 0.012, 0.012, 0.012, 7), palm(0.24, 0.062, -0.01, 0.012, 12)) as Model
    for (let k = 0; k < 9; k++) g.add(ball(0.0055, k % 2 ? p.trim : C.signalYellow, (k / 8 - 0.5) * 0.19, 0.016, 0.034))
    return g
  } },
  {
    id: 'buganvilla', name: 'Bougainvillea arch', from: 2, note: 'A white arch lost under purple flowers.', paint: paint(C.white, C.berry),
    build: (p) => {
      const g = bed(0.2, 0.08, C.stone, C.cobble)
      for (const x of [-0.05, 0.05]) g.add(rbox(0.018, 0.1, 0.03, p.wall, x, 0.06, 0, 0.004), climber(0.05, 0.12, x, 0.012, p.trim, x > 0 ? 4 : 9, 0.01))
      const random = rand(6)
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI
        g.add(chip(0.02, 0.018, 0.03, p.wall, Math.cos(a) * 0.05, 0.11 + Math.sin(a) * 0.045, 0))
        for (let j = 0; j < 4; j++) g.add(ball(0.007 + random() * 0.006, j % 4 === 3 ? C.leaf : p.trim, Math.cos(a) * (0.05 + random() * 0.018), 0.114 + Math.sin(a) * (0.05 + random() * 0.018), (random() - 0.3) * 0.045))
      }
      return g.add(pot(-0.082, 0.02, C.coral, 0.9, 0.012), pot(0.082, 0.02, C.signalRed, 0.9, 0.012)) as Model
    },
  },
  { id: 'limones', name: 'Lemon grove', from: 2, note: 'Four lemon trees in blue and white tubs.', paint: paint(C.signalBlue, C.signalYellow), build: (p) => {
    const g = body({ w: 0.21, h: 0.02, d: 0.09, flat: true }, chip(0.21, 0.005, 0.09, C.cobble, 0, 0.0025, 0))
    for (const [x, z] of [[-0.078, 0.01], [-0.026, -0.018], [0.026, 0.01], [0.078, -0.018]]) g.add(rbox(0.028, 0.024, 0.028, C.white, x, 0.016, z, 0.003), azulejos(0.026, 0.012, x, 0.016, z + 0.0135, p.wall, C.white, p.wall), fruitTree(0.022, p.trim, x, z, 0.026))
    return g
  } },
  {
    id: 'fuente', name: 'Tiled fountain', from: 3, note: 'Eight sides of blue tile, and water you can hear.', paint: paint(C.signalBlue, C.white),
    build: (p) => {
      const g = body({ w: 0.16, h: 0.08, d: 0.14, flat: true }, cyl(0.076, 0.08, 0.006, C.stone, 0, 0.003, 0, 8), basin(0.056, p.trim, 0.006), cyl(0.008, 0.012, 0.045, p.trim, 0, 0.04, 0, 10), cyl(0.026, 0.01, 0.012, p.trim, 0, 0.062, 0, 14), cyl(0.022, 0.022, 0.003, C.teal, 0, 0.068, 0, 14), ball(0.006, p.wall, 0, 0.074, 0), jets(0.036, 0.02, 7, 0.055))
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2
        const face = group(azulejos(0.036, 0.011, 0, 0.014, 0.053, p.wall, C.white, C.ochre))
        face.rotation.y = a
        g.add(face)
      }
      return g.add(pot(-0.07, 0.055, C.signalRed), pot(0.07, 0.055, C.coral)) as Model
    },
  },
  {
    id: 'jazmin', name: 'Jasmine wall', from: 3, note: 'White jasmine, the flower of the biznaga.', paint: paint(C.ochre, C.white, C.weed),
    build: (p) => {
      const g = bed(0.21, 0.07, C.stone)
      g.add(rbox(0.2, 0.09, 0.016, p.wall, 0, 0.055, -0.02, 0.004), chip(0.206, 0.008, 0.024, C.roofTerracotta, 0, 0.102, -0.02))
      const random = rand(21)
      for (let k = 0; k < 130; k++) g.add(ball(k % 3 ? 0.0036 : 0.0105, k % 3 ? p.trim : p.roof, (random() - 0.5) * 0.19, 0.03 + Math.sqrt(random()) * 0.08, -0.01 + random() * 0.008 + (k % 3 ? 0.01 : 0)))
      return g.add(chip(0.06, 0.005, 0.018, C.timber, 0.05, 0.028, 0.02), chip(0.004, 0.016, 0.016, C.iron, 0.026, 0.019, 0.02), chip(0.004, 0.016, 0.016, C.iron, 0.074, 0.019, 0.02)) as Model
    },
  },
  { id: 'cipreses', name: 'Cypress walk', from: 3, note: 'Dark green columns, as on the way up to the castle.', paint: paint(C.sand, C.stone, C.moss), build: (p) => {
    const g = bed(0.22, 0.1, p.trim, p.wall)
    for (let k = 0; k < 5; k++) g.add(spire(0.13 + (k % 2) * 0.02, (k - 2) * 0.046, -0.026, 0.012))
    g.add(rbox(0.2, 0.02, 0.016, p.roof, 0, 0.022, 0.034, 0.005))
    return g
  } },
  {
    id: 'acequia', name: 'Moorish water channel', from: 4, note: 'A narrow pool with crossing jets and myrtle hedges.', paint: paint(C.cream, C.green, C.moss),
    build: (p) => {
      const g = body({ w: 0.23, h: 0.03, d: 0.11, flat: true }, chip(0.23, 0.008, 0.11, p.wall, 0, 0.004, 0), chip(0.19, 0.004, 0.024, C.teal, 0, 0.0085, 0), azulejos(0.2, 0.008, 0, 0.006, 0.0545, p.trim))
      for (const z of [-0.034, 0.034]) g.add(rbox(0.19, 0.018, 0.016, p.roof, 0, 0.017, z, 0.005))
      for (let k = 0; k < 6; k++) for (const side of [-1, 1]) for (let j = 0; j < 6; j++) {
        const t = j / 5
        g.add(ball(0.0022, C.white, (k / 5 - 0.5) * 0.16, 0.011 + 0.026 * Math.sin(t * Math.PI * 0.8), side * (0.018 - t * 0.02)))
      }
      return g.add(arch(0.04, 0.066, p.wall, -0.106, 0.004, 0, 0.012, true), arch(0.03, 0.056, p.trim, -0.106, 0.004, 0.0015, 0.012, true), spire(0.09, 0.104, -0.036), spire(0.09, 0.104, 0.036)) as Model
    },
  },
  {
    id: 'pergola', name: 'Rose pergola', from: 4, note: 'Brick pillars and climbing roses to walk under.', paint: paint(C.brick, C.coral, C.timber),
    build: (p) => {
      const g = bed(0.22, 0.1, C.stone, C.cobble)
      const random = rand(14)
      for (const x of [-0.09, -0.03, 0.03, 0.09]) for (const z of [-0.034, 0.034]) g.add(rbox(0.012, 0.09, 0.012, p.wall, x, 0.056, z, 0.002))
      for (const z of [-0.034, 0.034]) g.add(chip(0.216, 0.007, 0.007, p.roof, 0, 0.104, z))
      for (let k = 0; k < 11; k++) g.add(chip(0.005, 0.006, 0.09, p.roof, (k / 10 - 0.5) * 0.2, 0.11, 0))
      for (let k = 0; k < 64; k++) g.add(ball(0.0045 + random() * 0.005, k % 3 ? (k % 2 ? C.leaf : C.weed) : k % 2 ? p.trim : C.jellyBell, (random() - 0.5) * 0.21, 0.106 + random() * 0.014 - (k % 5 === 0 ? random() * 0.05 : 0), (random() - 0.5) * 0.085))
      return g
    },
  },
  {
    id: 'cactus', name: 'Cactus house', from: 4, note: 'Tall cacti among pink stones.', paint: paint(C.clay, C.signalYellow, C.green),
    build: (p) => {
      const g = bed(0.2, 0.1, C.stone, p.wall)
      const cactus = (x: number, z: number, h: number, arms: boolean) => {
        g.add(cyl(0.009, 0.01, h, p.roof, x, 0.012 + h / 2, z, 8), ball(0.009, p.roof, x, 0.012 + h, z), ball(0.0045, p.trim, x, 0.022 + h, z))
        if (arms) for (const side of [-1, 1]) g.add(bar([x, 0.012 + h * 0.45, z], [x + side * 0.02, 0.012 + h * 0.5, z], 0.0055, p.roof, 7), bar([x + side * 0.02, 0.012 + h * 0.5, z], [x + side * 0.02, 0.012 + h * (0.72 + side * 0.08), z], 0.0055, p.roof, 7), ball(0.0055, p.roof, x + side * 0.02, 0.012 + h * (0.72 + side * 0.08), z))
      }
      cactus(-0.055, -0.01, 0.1, true)
      cactus(0.05, -0.016, 0.075, true)
      cactus(0.0, -0.022, 0.12, false)
      for (const [x, z, r] of [[-0.012, 0.022, 0.015], [0.078, 0.02, 0.012], [-0.082, 0.024, 0.011], [0.028, 0.028, 0.009]] as const) g.add(ball(r, C.weed, x, 0.012 + r * 0.7, z), ball(r * 0.34, C.coral, x, 0.012 + r * 1.65, z))
      return g
    },
  },
  {
    id: 'naranjos', name: 'Orange tree court', from: 5, note: 'Rows of orange trees round a stone basin, as beside the cathedral.', paint: paint(C.stone, C.orange, C.cream),
    build: (p) => {
      const g = body({ w: 0.24, h: 0.03, d: 0.12, flat: true }, chip(0.24, 0.007, 0.12, p.roof, 0, 0.0035, 0))
      for (const x of [-0.092, -0.052, 0.052, 0.092]) for (const z of [-0.036, 0.034]) g.add(ring(0.012, 0.0022, p.wall, x, 0.008, z, true), fruitTree(0.02, p.trim, x, z, 0.007))
      return g.add(at(basin(0.03, p.wall, 0), 0, 0.007, 0), cyl(0.005, 0.008, 0.03, p.wall, 0, 0.034, 0, 8), ball(0.01, p.wall, 0, 0.054, 0), jets(0.022, 0.016, 5, 0.04), chip(0.22, 0.003, 0.004, C.teal, 0, 0.0075, 0.0)) as Model
    },
  },
  {
    id: 'concepcion', name: 'Wisteria pavilion', from: 5, note: 'An iron pavilion hung with wisteria, after La Concepción gardens.', paint: paint(C.green, C.violet, C.white),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.13, d: 0.14, flat: false }, cyl(0.072, 0.076, 0.01, C.stone, 0, 0.005, 0, 8), cyl(0.074, 0.074, 0.006, p.wall, 0, 0.108, 0, 8), dome(0.05, p.wall, 0, 0.108, 0, 0.7))
      const random = rand(31)
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2
        g.add(cyl(0.003, 0.003, 0.1, p.wall, Math.cos(a) * 0.066, 0.06, Math.sin(a) * 0.066, 6))
      }
      for (let k = 0; k < 26; k++) {
        const a = random() * Math.PI * 2
        const long = 2 + Math.floor(random() * 4)
        for (let j = 0; j < long; j++) g.add(ball(0.0072 - j * 0.001, k % 3 ? p.trim : C.jellyBell, Math.cos(a) * 0.071, 0.108 - j * 0.009, Math.sin(a) * 0.071))
        g.add(ball(0.009, C.leaf, Math.cos(a) * 0.062, 0.114, Math.sin(a) * 0.062))
      }
      return g.add(chip(0.05, 0.005, 0.016, p.roof, 0, 0.026, 0), chip(0.004, 0.018, 0.014, p.roof, -0.02, 0.017, 0), chip(0.004, 0.018, 0.014, p.roof, 0.02, 0.017, 0), pot(-0.085, 0.045, C.pink), pot(0.085, 0.045, C.pink)) as Model
    },
  },
  {
    id: 'biznaga', name: 'Biznaga sculpture', from: 5, note: 'The city’s ball of jasmine, two metres tall and lit at night.', paint: paint(C.white, C.lampWarm, C.green),
    build: (p) => {
      const g = body({ w: 0.16, h: 0.16, d: 0.12, flat: true }, cyl(0.056, 0.06, 0.012, C.stone, 0, 0.006, 0, 24), cyl(0.05, 0.05, 0.004, C.grass, 0, 0.013, 0, 24), bar([0, 0.01, 0], [0.004, 0.09, 0], 0.005, p.roof, 8), ball(0.026, p.roof, 0.004, 0.115, 0))
      for (let k = 0; k < 90; k++) {
        const y = 1 - (k / 89) * 2
        const a = k * 2.39996
        const r = Math.sqrt(1 - y * y)
        const v = [Math.cos(a) * r, y, Math.sin(a) * r]
        g.add(bar([0.004 + v[0] * 0.024, 0.115 + v[1] * 0.024, v[2] * 0.024], [0.004 + v[0] * 0.038, 0.115 + v[1] * 0.038, v[2] * 0.038], 0.0013, C.leafLight, 4), ball(0.0058, p.wall, 0.004 + v[0] * 0.041, 0.115 + v[1] * 0.041, v[2] * 0.041))
      }
      for (const [x, z] of [[-0.036, 0.024], [0.036, 0.024], [0, 0.044]]) g.add(bulb(0.005, p.trim, x, 0.017, z, 1.5))
      return g
    },
  },
]
