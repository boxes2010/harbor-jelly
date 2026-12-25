import { ball, bar, bulb, chip, cone, cyl, hull, prism, rand, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import {
  arch, at, awning, azulejos, balcony, band, barrel, body, climber, disc, dome, door, farolillo, group, hip, lamplight, palm, parasol, person, pot, string, table, tiles, win, windows,
  type Model, type Paint,
} from './parts'

const D = 0.15
const F = D / 2
const paint = (wall: string, trim: string, roof: string = C.roofTerracotta): Paint => ({ wall, trim, roof })
const box = (w: number, h: number, color: string, x = 0, y = 0, z = 0, d = D) => rbox(w, h, d, color, x, y + h / 2, z, 0.006)
// Dried palm or cane, laid in shaggy courses.
const thatch = (w: number, d: number, y: number, rise: number, color: string): Model => {
  const g = group()
  for (let k = 0; k < 4; k++) g.add(hip(w * (1 - k * 0.2), d * (1 - k * 0.2), rise * 0.42, k % 2 ? color : C.ochre, y + k * rise * 0.24, 0.72))
  return g
}
const sign = (w: number, y: number, z: number, back: string, front: string, x = 0): Model => {
  const g = group(chip(w, 0.02, 0.006, back, x, y, z))
  const n = Math.round(w / 0.013) - 1
  for (let k = 0; k < n; k++) g.add(chip(0.006, k % 3 ? 0.009 : 0.012, 0.003, front, x + (k / (n - 1) - 0.5) * (w - 0.024), y, z + 0.004))
  return g
}

export const CAFES: Design[] = [
  {
    id: 'chiringuito', name: 'Chiringuito', from: 1, note: 'The beach bar: a cane roof, stools and cold drinks.', paint: paint(C.signalBlue, C.white, C.timber),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.1, d: D, flat: false }, chip(0.24, 0.006, 0.2, C.sand, 0, 0.003, 0.02), thatch(0.24, 0.19, 0.095, 0.075, p.roof))
      for (const x of [-0.095, 0.095]) for (const z of [-0.06, 0.06]) g.add(cyl(0.004, 0.005, 0.1, C.timber, x, 0.05, z, 8))
      g.add(rbox(0.17, 0.045, 0.03, p.wall, 0, 0.023, 0.035, 0.005), chip(0.182, 0.006, 0.04, p.trim, 0, 0.048, 0.035), box(0.16, 0.085, p.trim, 0, 0, -0.045, 0.03))
      for (let k = 0; k < 9; k++) g.add(cyl(0.003, 0.0036, 0.016, [C.signalRed, C.green, C.amber][k % 3], (k / 8 - 0.5) * 0.13, 0.062, -0.026, 6))
      for (const x of [-0.06, -0.02, 0.02, 0.06]) g.add(cyl(0.009, 0.009, 0.004, p.trim, x, 0.03, 0.075, 10), cyl(0.002, 0.004, 0.03, C.iron, x, 0.015, 0.075, 6))
      return g.add(person(0, 0.005, C.white), palm(0.14, 0.122, 0.05)) as Model
    },
  },
  {
    id: 'espeto', name: 'Espeto grill', from: 1, note: 'Sardines on canes, roasted in a sand-filled boat.', paint: paint(C.signalBlue, C.white, C.signalRed),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.07, d: D, flat: false }, chip(0.24, 0.006, 0.2, C.sand, 0, 0.003, 0.01))
      const boat = hull(0.19, 0.07, 0.03, 0.014, p.wall, p.roof)
      g.add(at(group(boat), -0.02, 0.02, 0.05), chip(0.13, 0.006, 0.042, C.sand, -0.035, 0.053, 0.05), chip(0.17, 0.005, 0.066, p.trim, -0.02, 0.046, 0.05))
      for (let k = 0; k < 5; k++) {
        const x = -0.085 + k * 0.024
        const cane = bar([x, 0.05, 0.062], [x, 0.1, 0.05], 0.0014, C.timber, 5)
        g.add(cane)
        for (let f = 0; f < 4; f++) g.add(rbox(0.016, 0.005, 0.005, f % 2 ? C.herring : C.mackerel, x, 0.066 + f * 0.0085, 0.0595 - f * 0.0022, 0.0022))
      }
      for (let k = 0; k < 6; k++) g.add(bulb(0.005, k % 2 ? C.lampAmber : C.lampRed, -0.075 + k * 0.02, 0.057, 0.036, 1.1))
      for (let k = 0; k < 4; k++) g.add(ball(0.007 + k * 0.004, C.gullGrey, -0.03 + k * 0.007, 0.11 + k * 0.02, 0.03))
      return g.add(person(0.045, 0.0, C.white), parasol(0.09, -0.02, p.roof, p.trim, 0.005, 1.35), table(0.09, -0.02, p.trim, p.wall, 0.005), box(0.11, 0.06, p.trim, -0.045, 0, -0.055, 0.04), thatch(0.13, 0.065, 0.058, 0.03, C.timber).translateX(-0.045).translateZ(-0.055)) as Model
    },
  },
  {
    id: 'kiosk', name: 'Alameda kiosk', from: 1, note: 'An iron kiosk for coffee and flowers.', paint: paint(C.green, C.cream, C.tealDeep),
    build: (p) => {
      const g = body({ w: 0.12, h: 0.12, d: 0.12, flat: false }, cyl(0.058, 0.06, 0.01, C.stone, 0, 0.005, 0, 8), cyl(0.048, 0.048, 0.04, p.wall, 0, 0.03, 0, 8), cyl(0.044, 0.044, 0.05, C.glass, 0, 0.075, 0, 8), cyl(0.066, 0.05, 0.008, p.trim, 0, 0.103, 0, 8), cone(0.07, 0.036, p.roof, 0, 0.125, 0, 8), ball(0.017, p.roof, 0, 0.144, 0), cyl(0.002, 0.002, 0.024, C.ochre, 0, 0.17, 0, 6), ball(0.004, C.ochre, 0, 0.184, 0))
      for (let k = 0; k < 8; k++) g.add(cyl(0.0026, 0.0026, 0.054, p.wall, Math.cos((k / 8) * Math.PI * 2) * 0.047, 0.075, Math.sin((k / 8) * Math.PI * 2) * 0.047, 6))
      for (let k = 0; k < 7; k++) g.add(pot(-0.075 + (k % 4) * 0.022, 0.06 + Math.floor(k / 4) * 0.018, [C.signalRed, C.signalYellow, C.pink, C.coral][k % 4], 0.8))
      return g.add(lamplight(0.03, 0.02, 0.004, C.lampWarm, 0, 0.075, 0.0445), table(0.08, 0.05, p.trim, p.wall), person(0.04, 0.075, C.berry)) as Model
    },
  },
  {
    id: 'tapas', name: 'Tapas bar', from: 2, note: 'Tiled front, barrels for tables and hams in the window.', paint: paint(C.white, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.19, h: 0.13, d: D, flat: false }, box(0.19, 0.13, p.wall), at(tiles(0.19, D, 0.042, p.roof, 0), 0, 0.13, 0), azulejos(0.185, 0.032, 0, 0.018, F, p.trim), door(0.036, 0.07, 0, F + 0.002, C.timberDark, p.trim), sign(0.12, 0.1, F + 0.002, C.timberDark, C.lampWarm))
      for (const x of [-0.06, 0.06]) {
        g.add(win(0.044, 0.04, x, 0.06, F, { frame: C.timberDark }))
        for (let k = 0; k < 3; k++) g.add(ball(0.005, C.maroon, x + (k - 1) * 0.013, 0.066, F + 0.007), ball(0.0034, C.cream, x + (k - 1) * 0.013, 0.073, F + 0.007))
      }
      for (const x of [-0.07, 0.066]) g.add(barrel(x, F + 0.03), chip(0.032, 0.003, 0.026, C.timber, x, 0.028, F + 0.03), ball(0.003, C.moss, x, 0.032, F + 0.03), person(x + 0.025, F + 0.032, C.ochre))
      return g.add(person(-0.095, F + 0.036, C.teal)) as Model
    },
  },
  {
    id: 'helados', name: 'Ice cream parlour', from: 2, note: 'A giant cone and a pink striped awning.', paint: paint(C.pink, C.coral, C.white),
    build: (p) => {
      const g = body({ w: 0.17, h: 0.12, d: D, flat: true }, box(0.17, 0.12, p.wall), band(0.17, D, 0.12, p.roof, 0.012, 0.006), awning(0.16, 0, 0.09, F, p.trim, C.white), door(0.03, 0.06, 0.055, F, C.white, p.trim), chip(0.09, 0.046, 0.006, C.white, -0.025, 0.044, F), chip(0.084, 0.036, 0.008, C.glass, -0.025, 0.048, F))
      for (let k = 0; k < 6; k++) g.add(ball(0.007, [C.pink, C.mint, C.signalYellow, C.timber, C.paleBlue, C.white][k], -0.058 + k * 0.013, 0.036, F + 0.006))
      const cornet = cone(0.024, 0.062, C.ochre, 0, 0.156, 0.02, 14)
      cornet.rotation.x = Math.PI
      return g.add(cornet, ball(0.028, C.jellyBell, 0, 0.192, 0.02), ball(0.022, C.mint, 0.008, 0.216, 0.02), ball(0.016, p.trim, -0.004, 0.236, 0.022), ball(0.006, C.signalRed, 0, 0.253, 0.022), table(-0.05, F + 0.045, C.white, p.trim), table(0.02, F + 0.045, C.white, C.mint)) as Model
    },
  },
  {
    id: 'churros', name: 'Churrería', from: 2, note: 'Coils of hot churros and thick chocolate.', paint: paint(C.signalYellow, C.maroon, C.white),
    build: (p) => {
      const g = body({ w: 0.18, h: 0.115, d: D, flat: true }, box(0.18, 0.115, p.wall), band(0.18, D, 0.115, p.trim, 0.01, 0.006), awning(0.17, 0, 0.09, F, p.trim, p.roof), chip(0.15, 0.032, 0.02, p.roof, 0, 0.018, F + 0.004), chip(0.156, 0.004, 0.026, C.steel, 0, 0.036, F + 0.006), chip(0.14, 0.036, 0.004, C.glass, 0, 0.06, F))
      const wheel = (x: number, y: number, z: number, s: number) => {
        for (let k = 0; k < 34; k++) {
          const a = k * 0.42
          const r = (0.004 + k * 0.00072) * s
          g.add(ball(0.0042 * s, k % 5 ? C.amber : C.ochre, x + Math.cos(a) * r, y + Math.sin(a) * r, z))
        }
      }
      wheel(0, 0.158, 0.05, 1.45)
      g.add(cyl(0.004, 0.004, 0.03, p.trim, 0, 0.128, 0.044, 6))
      for (const x of [-0.045, 0.02]) g.add(cyl(0.006, 0.005, 0.01, C.white, x, 0.044, F + 0.012, 10), cyl(0.005, 0.005, 0.002, C.timberDark, x, 0.049, F + 0.012, 10))
      return g.add(person(0, F - 0.005, C.white, 0.02), person(0.05, F + 0.04, C.signalBlue), person(0.08, F + 0.045, C.green), table(-0.06, F + 0.05, p.roof, p.trim)) as Model
    },
  },
  {
    id: 'bodega', name: 'Bodega', from: 3, note: 'Sweet Málaga wine straight from the barrel.', paint: paint(C.cream, C.timberDark),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.14, d: D, flat: false }, box(0.21, 0.14, p.wall), at(tiles(0.21, D, 0.046, p.roof, 0), 0, 0.14, 0), arch(0.12, 0.112, p.trim, -0.03, 0, F, 0.006), arch(0.108, 0.104, C.timberDark, -0.03, 0, F + 0.002, 0.007))
      for (const [x, y] of [[-0.066, 0], [-0.041, 0], [-0.016, 0], [0.009, 0], [-0.053, 0.022], [-0.028, 0.022], [-0.003, 0.022], [-0.041, 0.044], [-0.016, 0.044]] as const) g.add(barrel(x, F + 0.004, y, true))
      return g.add(win(0.024, 0.032, 0.072, 0.06, F, { grille: C.iron, box: true }), sign(0.05, 0.104, F + 0.002, p.trim, C.ochre, 0.072), barrel(0.05, F + 0.035), barrel(0.09, F + 0.035), chip(0.02, 0.012, 0.02, C.white, 0.05, 0.032, F + 0.035), person(0.07, F + 0.045, C.violet), climber(0.1, 0.05, -0.03, F + 0.002, C.violet, 8, 0.098)) as Model
    },
  },
  {
    id: 'teteria', name: 'Moorish teahouse', from: 3, note: 'Mint tea, cushions and coloured glass lamps.', paint: paint(C.tealDeep, C.ochre, C.white),
    build: (p) => {
      const g = body({ w: 0.19, h: 0.15, d: D, flat: true }, box(0.19, 0.15, p.wall), band(0.19, D, 0.15, p.trim, 0.008, 0.006), azulejos(0.18, 0.02, 0, 0.134, F, p.wall, C.white, p.trim), door(0.042, 0.082, 0, F, C.violet, p.trim, 'moor'), dome(0.034, p.trim, 0, 0.156, 0))
      for (const x of [-0.062, 0.062]) g.add(win(0.034, 0.06, x, 0.07, F, { moor: true, frame: p.trim }))
      for (const [x, c] of [[-0.036, C.lampRed], [0.036, C.lampAmber], [-0.09, C.lampGreen], [0.09, C.lampRed]] as const) g.add(bulb(0.007, c, x, 0.1, F + 0.018, 1.3), cone(0.006, 0.008, p.trim, x, 0.11, F + 0.018, 8), bar([x, 0.114, F + 0.018], [x, 0.126, F], 0.001, C.iron, 4))
      for (const x of [-0.055, 0.055]) g.add(chip(0.07, 0.004, 0.05, C.maroon, x, 0.003, F + 0.035), cyl(0.013, 0.013, 0.012, p.trim, x, 0.011, F + 0.035, 10), rbox(0.018, 0.009, 0.018, C.berry, x - 0.024, 0.009, F + 0.035, 0.004), rbox(0.018, 0.009, 0.018, C.orange, x + 0.024, 0.009, F + 0.035, 0.004), ball(0.004, C.steel, x, 0.021, F + 0.035))
      return g
    },
  },
  {
    id: 'freiduria', name: 'Fried fish shop', from: 3, note: 'Pescaíto frito under a very large anchovy.', paint: paint(C.white, C.teal, C.signalBlue),
    build: (p) => {
      const fish = prism([[-0.07, 0], [-0.03, 0.018], [0.03, 0.016], [0.058, 0.002], [0.08, 0.018], [0.076, 0], [0.08, -0.016], [0.058, -0.002], [0.03, -0.014], [-0.03, -0.016]], 0.02, C.mackerel, 0.004)
      const g = body({ w: 0.19, h: 0.12, d: D, flat: true }, box(0.19, 0.12, p.wall), rbox(0.193, 0.034, D + 0.003, p.trim, 0, 0.017, 0, 0.003), band(0.19, D, 0.12, p.roof, 0.01, 0.006), at(fish, 0, 0.156, 0.045), disc(0.0055, 0.024, C.white, -0.046, 0.16, 0.045, 12), disc(0.003, 0.026, C.iron, -0.046, 0.16, 0.045, 10), awning(0.175, 0, 0.094, F, p.roof, C.white), chip(0.1, 0.042, 0.006, C.glass, -0.03, 0.056, F), door(0.03, 0.062, 0.06, F, p.roof))
      for (const x of [-0.04, 0.04]) g.add(cyl(0.002, 0.002, 0.03, C.iron, x, 0.132, 0.045, 5))
      for (let k = 0; k < 6; k++) g.add(rbox(0.012, 0.005, 0.006, k % 2 ? C.amber : C.herring, -0.066 + k * 0.014, 0.042, F + 0.006, 0.002))
      return g.add(table(-0.06, F + 0.05, C.paleBlue, p.roof), table(0.01, F + 0.05, C.paleBlue, p.roof), person(-0.03, F + 0.055, C.signalRed)) as Model
    },
  },
  {
    id: 'grancafe', name: 'Grand café', from: 4, note: 'Marble tables and waiters in white on the main street.', paint: paint(C.cream, C.green, C.white),
    build: (p) => {
      const g = body({ w: 0.22, h: 0.18, d: D, flat: true }, rbox(0.22, 0.175, D, p.wall, 0, 0.088, 0, 0.022), rbox(0.232, 0.012, D + 0.012, p.roof, 0, 0.172, 0, 0.005), rbox(0.226, 0.008, D + 0.006, p.roof, 0, 0.094, 0, 0.003))
      for (const x of [-0.072, -0.024, 0.024, 0.072]) g.add(arch(0.038, 0.07, p.trim, x, 0, F, 0.006), arch(0.031, 0.064, C.glass, x, 0, F + 0.002, 0.006), lamplight(0.02, 0.018, 0.004, C.lampWarm, x, 0.034, F + 0.005, 0.8))
      g.add(windows(4, 1, 0.144, 0.13, 0, F, 0.02, 0.038, { frame: p.roof }), balcony(0.19, 0, 0.1, F, C.iron, 0.02), awning(0.2, 0, 0.078, F, p.trim, p.trim, 0.04), sign(0.1, 0.193, F - 0.012, p.trim, C.ochre))
      for (let k = 0; k < 4; k++) g.add(table(-0.081 + k * 0.054, F + 0.056, C.white, C.timber))
      return g.add(person(-0.054, F + 0.046, C.white), person(0.054, F + 0.07, C.berry)) as Model
    },
  },
  {
    id: 'tablao', name: 'Flamenco tablao', from: 4, note: 'A stage, a guitar and a red dress at the door.', paint: paint(C.maroon, C.ochre, C.iron),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.16, d: D, flat: true }, box(0.2, 0.155, p.wall), band(0.2, D, 0.155, p.trim, 0.01, 0.008), door(0.04, 0.072, -0.06, F, C.timberDark, p.trim, 'round'), sign(0.13, 0.132, F + 0.002, p.roof, C.lampAmber), chip(0.11, 0.074, 0.006, p.roof, 0.03, 0.062, F), chip(0.018, 0.074, 0.01, C.signalRed, -0.02, 0.062, F + 0.002), chip(0.018, 0.074, 0.01, C.signalRed, 0.08, 0.062, F + 0.002), chip(0.13, 0.014, 0.055, C.timber, 0.03, 0.008, F + 0.026))
      const dancer = (x: number, z: number) => group(cone(0.019, 0.034, C.signalRed, x, 0.031, z, 14), cone(0.022, 0.012, C.berry, x, 0.02, z, 14), cyl(0.005, 0.007, 0.016, C.signalRed, x, 0.052, z, 8), ball(0.0075, C.clay, x, 0.067, z), ball(0.0066, C.rubber, x, 0.07, z - 0.003), ball(0.0035, C.signalRed, x + 0.006, 0.073, z), bar([x + 0.005, 0.058, z], [x + 0.016, 0.076, z], 0.0022, C.clay, 5), bar([x - 0.005, 0.058, z], [x - 0.014, 0.05, z], 0.0022, C.clay, 5))
      return g.add(dancer(0.052, F + 0.028), chip(0.012, 0.012, 0.012, C.timberDark, 0.0, 0.021, F + 0.02), at(person(0, 0, C.rubber), 0, 0.02, F + 0.02), disc(0.007, 0.006, C.orange, 0.004, 0.04, F + 0.033, 12), disc(0.0055, 0.006, C.orange, -0.005, 0.044, F + 0.033, 12), bar([-0.006, 0.044, F + 0.033], [-0.021, 0.054, F + 0.033], 0.0016, C.timber, 5), farolillo(-0.03, 0.105, F + 0.03, C.signalRed, 0.009), farolillo(0.09, 0.105, F + 0.03, C.white, 0.009), string([-0.1, 0.118, F + 0.012], [0.1, 0.118, F + 0.012], 9, [C.lampWarm], 0.0035, 0.008)) as Model
    },
  },
  {
    id: 'pasteleria', name: 'Cake shop', from: 4, note: 'Tortas, borrachuelos and a cake on the roof.', paint: paint(C.mint, C.white, C.coral),
    build: (p) => {
      const g = body({ w: 0.18, h: 0.14, d: D, flat: true }, box(0.18, 0.135, p.wall), band(0.18, D, 0.135, p.trim, 0.012, 0.008), awning(0.165, 0, 0.1, F, p.roof, C.white), door(0.032, 0.066, 0, F, p.trim, p.roof))
      for (const x of [-0.054, 0.054]) {
        g.add(win(0.048, 0.044, x, 0.052, F, { frame: p.trim }))
        for (let k = 0; k < 3; k++) g.add(cyl(0.0055, 0.0055, 0.007, [C.pink, C.timber, C.signalYellow][k], x + (k - 1) * 0.015, 0.036, F + 0.008, 10), ball(0.0025, C.signalRed, x + (k - 1) * 0.015, 0.042, F + 0.008))
      }
      for (const [r, y, c] of [[0.045, 0.156, C.jellyBell], [0.032, 0.181, C.white], [0.02, 0.203, C.pink]] as const) {
        g.add(cyl(r, r, 0.024, c, 0, y, 0.01, 22))
        for (let k = 0; k < 12; k++) g.add(ball(0.0045, p.roof, Math.cos((k / 12) * Math.PI * 2) * r * 0.94, y + 0.013, 0.01 + Math.sin((k / 12) * Math.PI * 2) * r * 0.94))
      }
      return g.add(ball(0.008, C.signalRed, 0, 0.222, 0.01), table(-0.055, F + 0.05, C.white, p.roof), table(0.055, F + 0.05, C.white, p.roof), person(0.02, F + 0.045, C.violet)) as Model
    },
  },
  {
    id: 'azotea', name: 'Rooftop bar', from: 5, note: 'Three floors up, with a pool and the port lights below.', paint: paint(C.white, C.timber, C.violet),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.21, d: D, flat: true }, box(0.2, 0.2, p.wall), windows(4, 3, 0.15, 0.045, 0.058, F, 0.026, 0.04, { frame: p.trim }), chip(0.214, 0.008, D + 0.014, p.trim, 0, 0.203, 0), chip(0.074, 0.006, 0.05, C.teal, -0.056, 0.209, 0.03), chip(0.21, 0.02, 0.002, C.paleBlue, 0, 0.218, F + 0.005))
      g.add(parasol(0.03, 0.03, p.roof, C.white, 0.207), parasol(0.08, 0.035, p.roof, C.white, 0.207), table(0.03, 0.03, C.white, p.roof, 0.207), table(0.08, 0.035, C.white, p.roof, 0.207), rbox(0.09, 0.026, 0.024, p.trim, 0.04, 0.222, -0.04, 0.004), person(0.03, -0.055, C.iron, 0.207), person(-0.08, -0.02, C.coral, 0.207), palm(0.07, -0.02, -0.05, 0.207, 6))
      for (const x of [-0.098, 0.098]) g.add(cyl(0.002, 0.002, 0.075, C.iron, x, 0.243, F, 6), cyl(0.002, 0.002, 0.075, C.iron, x, 0.243, -F, 6))
      return g.add(string([-0.098, 0.279, F], [0.098, 0.279, F], 9, [C.lampWarm], 0.004), string([-0.098, 0.279, -F], [0.098, 0.279, F], 9, [C.lampAmber], 0.004)) as Model
    },
  },
  {
    id: 'muelle', name: 'Glass quay restaurant', from: 5, note: 'White sails over a glass box, like the ones on Muelle Uno.', paint: paint(C.white, C.steel, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.22, h: 0.13, d: D, flat: true }, chip(0.24, 0.008, 0.21, C.timber, 0, 0.004, 0.02), rbox(0.19, 0.07, 0.1, C.glass, 0, 0.043, -0.02, 0.004), chip(0.2, 0.006, 0.11, p.trim, 0, 0.081, -0.02))
      for (let k = 0; k < 6; k++) g.add(chip(0.003, 0.07, 0.003, p.trim, (k / 5 - 0.5) * 0.188, 0.043, 0.031), lamplight(0.012, 0.012, 0.004, C.lampWarm, (k / 5 - 0.5) * 0.15, 0.05, 0.031, 0.9))
      for (const [x, s] of [[-0.062, 1], [0.012, 1.25], [0.082, 0.95]] as const) {
        const sail = prism([[-0.042 * s, 0], [0.042 * s, 0.014], [-0.012 * s, 0.075 * s]], 0.004, p.wall, 0.001)
        sail.rotation.set(-0.35, 0.3, 0)
        g.add(at(group(sail), x, 0.088, 0.02), cyl(0.002, 0.003, 0.09 * s, p.trim, x - 0.012 * s, 0.084 + 0.045 * s, -0.01, 6))
      }
      for (let k = 0; k < 4; k++) g.add(table(-0.084 + k * 0.056, 0.085, C.white, p.roof, 0.008))
      return g.add(person(-0.055, 0.075, C.white, 0.008), person(0.06, 0.1, C.berry, 0.008)) as Model
    },
  },
  {
    id: 'balneario', name: 'Seaside baths', from: 5, note: 'An arcade by the sea, after the Baños del Carmen.', paint: paint(C.white, C.teal, C.roofTerracotta),
    build: (p) => {
      const g = body({ w: 0.24, h: 0.15, d: D, flat: false }, box(0.24, 0.1, p.wall, 0, 0, -0.03, 0.09), at(tiles(0.236, 0.09, 0.03, p.roof, 0), 0, 0.1, -0.03), box(0.066, 0.15, p.wall, 0, 0, -0.005, 0.09), hip(0.086, 0.106, 0.034, p.roof, 0.15, 0.05, 0, -0.005), dome(0.012, p.trim, 0, 0.184, -0.005), chip(0.25, 0.008, 0.19, C.stone, 0, 0.004, 0.02))
      for (const x of [-0.1, -0.067, 0.067, 0.1]) g.add(arch(0.03, 0.07, C.cream, x, 0.008, 0.016, 0.006), arch(0.023, 0.063, C.tealDeep, x, 0.008, 0.018, 0.007))
      g.add(arch(0.046, 0.092, p.trim, 0, 0.008, 0.04, 0.006), arch(0.036, 0.084, C.glass, 0, 0.008, 0.042, 0.007), disc(0.012, 0.006, p.trim, 0, 0.13, 0.041), disc(0.008, 0.008, C.white, 0, 0.13, 0.041))
      for (const x of [-0.1, -0.058, 0.058, 0.1]) g.add(parasol(x, 0.085, x < 0 ? p.trim : C.coral, C.white, 0.008, 0.9), table(x, 0.085, C.white, p.trim, 0.008))
      return g.add(palm(0.15, -0.118, 0.045, 0.008), palm(0.13, 0.12, 0.05, 0.008, 8), person(0.01, 0.09, C.signalYellow, 0.008)) as Model
    },
  },
]

