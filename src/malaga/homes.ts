import { ball, bar, bulb, chip, cyl, hull, prism, rand, rbox } from '../kit'
import { C } from '../style'
import {
  arch, at, awning, azulejos, balcony, band, body, cierro, climber, disc, dome, door, group, hip, merlons, palm, pot, pyramid, ring, spire, tiles, win, windows,
  type Model, type Paint,
} from './parts'

export interface Design { id: string; name: string; from: number; note: string; paint: Paint; build: (p: Paint) => Model }
const D = 0.17
const F = D / 2
const paint = (wall: string, trim: string, roof: string = C.roofTerracotta): Paint => ({ wall, trim, roof })
const box = (w: number, h: number, color: string, x = 0, y = 0, z = 0, d = D) => rbox(w, h, d, color, x, y + h / 2, z, 0.006)

export const HOMES: Design[] = [
  // ------------------------------------------------------------------ level 1
  {
    id: 'casamata', name: 'Casa mata', from: 1, note: 'The one-storey house of the old fishing quarters.', paint: paint(C.white, C.signalBlue),
    build: (p) => body({ w: 0.21, h: 0.115, d: D, flat: true },
      box(0.21, 0.11, p.wall), rbox(0.212, 0.026, D + 0.003, p.trim, 0, 0.013, 0, 0.003), band(0.21, D, 0.111, p.wall, 0.012, 0.005), band(0.19, D - 0.02, 0.117, p.roof, 0.003, 0),
      door(0.03, 0.062, -0.012, F, p.trim), win(0.026, 0.032, 0.062, 0.064, F, { grille: C.white, box: true }), win(0.026, 0.032, -0.07, 0.064, F, { grille: C.white, box: true }),
      chip(0.02, 0.026, 0.02, p.wall, 0.07, 0.132, -0.03), pot(0.03, F + 0.018), pot(-0.045, F + 0.018, C.coral)),
  },
  {
    id: 'hut', name: 'Boat shed home', from: 1, note: 'Planks, oars and nets, right by the sand.', paint: paint(C.paleBlue, C.white, C.timber),
    build: (p) => {
      const g = body({ w: 0.18, h: 0.09, d: D, flat: false }, box(0.18, 0.09, p.wall), tiles(0.18, D, 0.07, p.roof, 0.09), door(0.052, 0.07, 0.035, F, p.trim, C.timberDark), win(0.03, 0.028, -0.045, 0.055, F, { frame: p.trim, shut: p.trim }))
      for (let k = 0; k < 11; k++) g.add(chip(0.002, 0.086, 0.003, C.herring, (k / 10 - 0.5) * 0.17, 0.045, F + 0.001))
      for (const [x, lean] of [[0.082, 0.02], [0.092, -0.01]]) g.add(bar([x, 0, F + 0.024], [x + lean, 0.12, F + 0.008], 0.003, C.timber, 6), chip(0.012, 0.03, 0.004, C.signalRed, x + lean, 0.118, F + 0.009))
      for (let k = 0; k < 4; k++) g.add(ball(0.007, k % 2 ? C.orange : C.white, -0.085 + k * 0.011, 0.075 - Math.sin((k / 3) * Math.PI) * 0.012, F + 0.008))
      const skiff = hull(0.09, 0.04, 0.012, 0.008, C.signalBlue, C.white)
      skiff.rotation.set(Math.PI, 0.25, 0)
      return g.add(at(group(skiff), -0.05, 0.016, F + 0.04)) as Model
    },
  },
  {
    id: 'cortijo', name: 'Cortijo', from: 1, note: 'A little country farmhouse under barrel tiles.', paint: paint(C.white, C.green),
    build: (p) => body({ w: 0.22, h: 0.095, d: D, flat: false },
      box(0.14, 0.1, p.wall, -0.04), at(tiles(0.14, D, 0.052, p.roof, 0), -0.04, 0.1, 0), box(0.08, 0.075, p.wall, 0.07, 0, -0.01, D - 0.02), at(tiles(0.078, D - 0.02, 0.04, p.roof, 0), 0.07, 0.075, -0.01),
      door(0.036, 0.06, -0.04, F, p.trim, C.cream, 'round'), win(0.022, 0.026, -0.088, 0.06, F, { shut: p.trim }), win(0.024, 0.026, 0.07, 0.045, F - 0.01, { shut: p.trim, box: true }),
      chip(0.022, 0.06, 0.022, p.wall, -0.09, 0.15, -0.02), chip(0.028, 0.006, 0.028, p.roof, -0.09, 0.181, -0.02), pot(0.01, F + 0.014, C.pink)),
  },
  // ------------------------------------------------------------------ level 2
  {
    id: 'pueblo', name: 'White village', from: 2, note: 'Stacked white cubes with a stair outside, as in Frigiliana.', paint: paint(C.white, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.175, d: D, flat: true }, box(0.21, 0.09, p.wall), box(0.13, 0.085, p.wall, -0.04, 0.09, -0.015, D - 0.03), box(0.06, 0.04, p.wall, -0.06, 0.175, -0.03, 0.08))
      for (let k = 0; k < 7; k++) g.add(chip(0.014, 0.013 * (k + 1), 0.03, p.wall, 0.02 + (6 - k) * 0.0135, 0.0065 * (k + 1), F + 0.014), chip(0.014, 0.0025, 0.031, p.roof, 0.02 + (6 - k) * 0.0135, 0.013 * (k + 1), F + 0.014))
      return g.add(door(0.03, 0.055, -0.062, F, p.trim), at(door(0.026, 0.05, 0, 0, p.trim), 0.004, 0.09, F - 0.015 - 0.015 + 0.0), win(0.022, 0.026, -0.07, 0.135, F - 0.03, { shut: p.trim, box: true }), win(0.018, 0.02, 0.07, 0.07, F, { frame: p.trim }),
        chip(0.075, 0.012, 0.004, p.wall, 0.066, 0.096, F - 0.002), pot(-0.03, F + 0.014, C.signalRed), pot(-0.095, F + 0.014, C.coral), pot(0.05, F - 0.03, C.signalRed, 1, 0.09), pot(0.085, F - 0.03, C.pink, 1, 0.09)) as Model
    },
  },
  {
    id: 'corralon', name: 'Corralón', from: 2, note: 'Homes round a shared courtyard, as in La Trinidad and El Perchel.', paint: paint(C.cream, C.green),
    build: (p) => {
      const g = body({ w: 0.23, h: 0.15, d: D, flat: false })
      for (const x of [-0.088, 0.088]) g.add(box(0.054, 0.15, p.wall, x), at(tiles(0.054, D, 0.032, p.roof, 0), x, 0.15, 0), win(0.02, 0.024, x, 0.11, F, { shut: p.trim, box: true }), win(0.02, 0.024, x, 0.045, F, { grille: C.iron }))
      g.add(box(0.13, 0.15, p.wall, 0, 0, -0.05, 0.07), at(tiles(0.122, 0.07, 0.03, p.roof, 0), 0, 0.15, -0.05), chip(0.124, 0.006, 0.04, C.timber, 0, 0.078, 0.003), chip(0.124, 0.004, 0.004, p.trim, 0, 0.106, 0.021), chip(0.124, 0.008, 0.05, p.roof, 0, 0.152, 0.004))
      for (let k = 0; k < 13; k++) g.add(chip(0.002, 0.026, 0.002, p.trim, (k / 12 - 0.5) * 0.12, 0.093, 0.021))
      for (const x of [-0.058, 0, 0.058]) g.add(cyl(0.0035, 0.0035, 0.15, C.timberDark, x, 0.075, 0.02, 6))
      for (const x of [-0.03, 0.03]) g.add(at(door(0.02, 0.044, 0, 0, p.trim), x, 0.082, -0.013), door(0.022, 0.05, x, -0.013, p.trim))
      for (let k = 0; k < 6; k++) g.add(pot((k / 5 - 0.5) * 0.105, 0.028, [C.signalRed, C.coral, C.pink][k % 3], 0.75, 0.108))
      return g.add(cyl(0.016, 0.018, 0.018, C.stone, 0, 0.009, 0.055, 14), cyl(0.013, 0.013, 0.004, C.paleBlue, 0, 0.018, 0.055, 14), pot(-0.04, 0.06, C.coral), pot(0.04, 0.06, C.signalRed)) as Model
    },
  },
  {
    id: 'barrio', name: 'Barrio house', from: 2, note: 'Two floors, a flat parapet and an iron balcony.', paint: paint(C.ochre, C.white, C.cream),
    build: (p) => body({ w: 0.18, h: 0.17, d: D, flat: true },
      box(0.18, 0.165, p.wall), band(0.18, D, 0.088, p.trim, 0.008, 0.004), band(0.18, D, 0.166, p.trim, 0.012, 0.008), box(0.176, 0.012, p.wall, 0, 0.17), rbox(0.183, 0.02, D + 0.004, p.roof, 0, 0.01, 0, 0.003),
      door(0.034, 0.062, 0.036, F, C.green, p.trim), win(0.03, 0.034, -0.042, 0.05, F, { frame: p.trim, grille: C.iron }), at(door(0.026, 0.05, 0, 0, C.green, p.trim), 0.042, 0.094, F), at(door(0.026, 0.05, 0, 0, C.green, p.trim), -0.042, 0.094, F),
      balcony(0.05, 0.042, 0.093, F), balcony(0.05, -0.042, 0.093, F), pot(0.055, F + 0.02, C.signalRed, 0.7, 0.098), pot(-0.055, F + 0.02, C.coral, 0.7, 0.098)),
  },
  // ------------------------------------------------------------------ level 3
  {
    id: 'patio', name: 'Patio house', from: 3, note: 'An open arch onto a tiled patio with a palm in it.', paint: paint(C.white, C.signalBlue),
    build: (p) => body({ w: 0.22, h: 0.16, d: D, flat: false },
      box(0.22, 0.155, p.wall, 0, 0, -0.02, D - 0.04), at(tiles(0.22, D - 0.03, 0.04, p.roof, 0), 0, 0.155, -0.015), chip(0.22, 0.006, 0.05, C.stone, 0, 0.003, F - 0.01), arch(0.085, 0.11, C.cobble, 0, 0, F - 0.034, 0.006), arch(0.074, 0.103, C.moss, 0, 0, F - 0.032, 0.008),
      azulejos(0.05, 0.032, -0.082, 0.02, F - 0.036, p.trim), azulejos(0.05, 0.032, 0.082, 0.02, F - 0.036, p.trim),
      win(0.024, 0.032, -0.08, 0.075, F - 0.038, { grille: C.iron }), win(0.024, 0.032, 0.08, 0.075, F - 0.038, { grille: C.iron }), win(0.022, 0.026, -0.08, 0.128, F - 0.038, { shut: p.trim }), win(0.022, 0.026, 0.08, 0.128, F - 0.038, { shut: p.trim }), win(0.022, 0.024, 0, 0.13, F - 0.038, { shut: p.trim, box: true }),
      palm(0.1, 0.014, F - 0.012), cyl(0.012, 0.014, 0.016, C.stone, -0.02, 0.011, F, 8), cyl(0.009, 0.009, 0.004, C.teal, -0.02, 0.019, F, 8), pot(0.055, F + 0.002, C.coral), pot(-0.055, F + 0.002, C.signalRed)),
  },
  {
    id: 'balcones', name: 'Balcony house', from: 3, note: 'Three floors of iron balconies and tall green shutters.', paint: paint(C.pink, C.green),
    build: (p) => {
      const g = body({ w: 0.18, h: 0.225, d: D, flat: false }, box(0.18, 0.22, p.wall), at(tiles(0.18, D, 0.044, p.roof, 0), 0, 0.22, 0), rbox(0.184, 0.03, D + 0.004, C.cream, 0, 0.015, 0, 0.003), door(0.034, 0.062, 0, F, p.trim, C.cream, 'round'))
      for (const x of [-0.058, 0.058]) g.add(win(0.022, 0.034, x, 0.052, F, { frame: C.cream, grille: C.iron }))
      for (const y of [0.086, 0.153]) for (const x of [-0.052, 0.052]) g.add(win(0.02, 0.044, x, y + 0.026, F, { frame: C.cream, shut: p.trim }), balcony(0.056, x, y, F, C.iron, 0.024), pot(x - 0.018, F + 0.016, C.signalRed, 0.62, y + 0.004), pot(x + 0.018, F + 0.016, C.coral, 0.62, y + 0.004))
      return g
    },
  },
  {
    id: 'pintada', name: 'Painted façade', from: 3, note: 'False brick and frames in paint, as 18th-century Málaga wore them.', paint: paint(C.cream, C.faluRed),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.2, d: D, flat: true }, box(0.2, 0.2, p.wall), band(0.2, D, 0.2, C.white, 0.012, 0.01), band(0.2, D, 0.07, p.trim, 0.005, 0.002), band(0.2, D, 0.135, p.trim, 0.005, 0.002))
      for (let f = 0; f < 3; f++) for (let c = 0; c < 9; c++) {
        const mark = chip(0.011, 0.011, 0.002, (c + f) % 2 ? p.trim : C.ochre, (c / 8 - 0.5) * 0.18, 0.082 + f * 0.046 + (f === 2 ? 0.02 : 0), F + 0.001)
        mark.rotation.z = Math.PI / 4
        if (f !== 1) g.add(mark)
      }
      for (const x of [-0.094, 0.094]) for (let k = 0; k < 9; k++) g.add(chip(k % 2 ? 0.012 : 0.018, 0.018, 0.003, p.trim, x, 0.02 + k * 0.021, F))
      for (const x of [-0.055, 0, 0.055]) g.add(chip(0.034, 0.05, 0.002, C.ochre, x, 0.112, F + 0.001), win(0.02, 0.034, x, 0.108, F + 0.001, { frame: C.white, shut: undefined }), win(0.018, 0.024, x, 0.165, F, { frame: p.trim }))
      return g.add(balcony(0.15, 0, 0.088, F, C.iron, 0.022), door(0.036, 0.056, 0, F, C.timberDark, p.trim, 'round'), win(0.024, 0.03, -0.062, 0.036, F, { frame: p.trim, grille: C.iron }), win(0.024, 0.03, 0.062, 0.036, F, { frame: p.trim, grille: C.iron })) as Model
    },
  },
  // ------------------------------------------------------------------ level 4
  {
    id: 'cierros', name: 'Glass balconies', from: 4, note: 'Painted glass boxes, the cierros, stacked up the front.', paint: paint(C.clay, C.white),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.25, d: D, flat: true }, box(0.2, 0.245, p.wall), band(0.2, D, 0.246, p.trim, 0.014, 0.01), rbox(0.204, 0.066, D + 0.004, C.cream, 0, 0.033, 0, 0.003))
      for (const y of [0.074, 0.134, 0.19]) g.add(cierro(0.052, 0.048, -0.056, y, F, p.trim), cierro(0.052, 0.048, 0.056, y, F, p.trim), win(0.02, 0.036, 0, y + 0.024, F, { frame: p.trim }))
      for (let k = 0; k < 10; k++) g.add(chip(0.004, 0.018, 0.004, p.trim, (k / 9 - 0.5) * 0.19, 0.262, F))
      return g.add(chip(0.2, 0.005, 0.008, p.trim, 0, 0.272, F), door(0.034, 0.054, 0, F + 0.002, C.green, p.trim, 'round'), win(0.034, 0.036, -0.06, 0.036, F + 0.002, { frame: C.green }), win(0.034, 0.036, 0.06, 0.036, F + 0.002, { frame: C.green })) as Model
    },
  },
  {
    id: 'barroca', name: 'Baroque mansion', from: 4, note: 'A curled gable and a stone portal.', paint: paint(C.ochre, C.cream),
    build: (p) => {
      const gable = prism([[-0.06, 0], [-0.058, 0.016], [-0.036, 0.022], [-0.03, 0.044], [-0.012, 0.05], [0, 0.066], [0.012, 0.05], [0.03, 0.044], [0.036, 0.022], [0.058, 0.016], [0.06, 0]], 0.03, p.trim, 0.003)
      gable.position.set(0, 0.21, F - 0.014)
      const g = body({ w: 0.22, h: 0.21, d: D, flat: true }, box(0.22, 0.205, p.wall), band(0.22, D, 0.206, p.trim, 0.014, 0.01), gable, disc(0.013, 0.006, C.signalBlue, 0, 0.236, F + 0.004), ball(0.007, C.ochre, 0, 0.282, F - 0.014))
      for (const x of [-0.104, 0.104]) g.add(chip(0.014, 0.2, 0.008, p.trim, x, 0.1, F), ball(0.01, p.trim, x, 0.226, F - 0.01), cyl(0.006, 0.008, 0.012, p.trim, x, 0.216, F - 0.01, 8))
      for (const x of [-0.034, 0.034]) g.add(cyl(0.006, 0.007, 0.086, p.trim, x, 0.043, F + 0.01, 10), ball(0.007, p.trim, x, 0.103, F + 0.01))
      for (const x of [-0.068, 0.068]) g.add(win(0.026, 0.036, x, 0.05, F, { frame: p.trim, grille: C.iron }), win(0.024, 0.042, x, 0.142, F, { frame: p.trim }), balcony(0.04, x, 0.117, F, C.iron, 0.02))
      return g.add(chip(0.086, 0.01, 0.026, p.trim, 0, 0.092, F + 0.008), door(0.04, 0.076, 0, F + 0.002, C.timberDark, p.trim, 'round'), win(0.026, 0.044, 0, 0.142, F, { frame: p.trim, round: true }), balcony(0.06, 0, 0.097, F, C.iron, 0.024)) as Model
    },
  },
  {
    id: 'mirador', name: 'Merchant with a tower', from: 4, note: 'A lookout on the roof to spot your ships coming in.', paint: paint(C.white, C.signalBlue, C.roofTerracotta),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.18, d: D, flat: true }, box(0.2, 0.175, p.wall), band(0.2, D, 0.176, C.cream, 0.012, 0.008), box(0.07, 0.1, p.wall, -0.05, 0.18, -0.02, 0.07), hip(0.088, 0.088, 0.034, p.roof, 0.28, 0.05, -0.05, -0.02), ball(0.005, C.ochre, -0.05, 0.318, -0.02))
      for (const x of [-0.066, -0.034]) g.add(arch(0.02, 0.04, C.glass, x, 0.225, 0.0155, 0.004))
      g.add(band(0.07, 0.07, 0, C.cream, 0.006, 0.004).translateX(-0.05).translateY(0.216).translateZ(-0.02))
      for (let k = 0; k < 8; k++) g.add(chip(0.005, 0.016, 0.005, p.wall, 0.0 + k * 0.0135, 0.19, F))
      return g.add(chip(0.1, 0.005, 0.008, C.cream, 0.048, 0.2, F), windows(3, 1, 0.13, 0.13, 0, F, 0.022, 0.04, { frame: C.cream, shut: p.trim }), balcony(0.17, 0, 0.1, F, C.iron, 0.022), door(0.036, 0.066, 0, F, p.trim, C.cream, 'round'), win(0.026, 0.034, -0.064, 0.05, F, { grille: C.iron }), win(0.026, 0.034, 0.064, 0.05, F, { grille: C.iron }),
        bar([0.07, 0.18, -0.03], [0.07, 0.25, -0.03], 0.002, C.white, 5), chip(0.03, 0.016, 0.002, C.signalRed, 0.086, 0.24, -0.03)) as Model
    },
  },
  // ------------------------------------------------------------------ level 5
  {
    id: 'larios', name: 'Larios corner', from: 5, note: 'Curved corners and even rows, after Strachan’s Calle Larios.', paint: paint(C.cream, C.white, C.slate),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.285, d: D, flat: true })
      const block = (h: number, y: number, grow: number, color: string) => g.add(rbox(0.21 + grow, h, D + grow, color, 0, y + h / 2, 0, 0.036))
      block(0.275, 0, 0, p.wall)
      block(0.012, 0.062, 0.012, p.trim)
      block(0.014, 0.248, 0.022, p.trim)
      block(0.026, 0.262, -0.014, p.roof)
      for (const y of [0.074, 0.132, 0.19]) g.add(windows(4, 1, 0.145, y + 0.026, 0, F, 0.018, 0.038, { frame: p.trim }), balcony(0.162, 0, y, F, C.iron, 0.016))
      for (const x of [-0.058, 0, 0.058]) g.add(arch(0.038, 0.05, C.timberDark, x, 0, F, 0.006), arch(0.03, 0.044, C.glass, x, 0, F + 0.002, 0.007))
      return g.add(awning(0.044, -0.058, 0.05, F, C.green, C.green, 0.026), awning(0.044, 0.058, 0.05, F, C.green, C.green, 0.026)) as Model
    },
  },
  {
    id: 'modernista', name: 'Modernista', from: 5, note: 'Flowing lines, coloured tile and a wavy roofline.', paint: paint(C.mint, C.white, C.tealDeep),
    build: (p) => {
      const top: [number, number][] = [[-0.1, 0]]
      for (let k = 0; k <= 20; k++) top.push([-0.1 + k * 0.01, 0.022 + Math.sin((k / 20) * Math.PI * 3 - 0.6) * 0.012 + Math.sin((k / 20) * Math.PI) * 0.018])
      top.push([0.1, 0])
      const wave = prism(top, 0.05, p.roof, 0.004)
      wave.position.set(0, 0.22, F - 0.024)
      const g = body({ w: 0.2, h: 0.225, d: D, flat: true }, box(0.2, 0.225, p.wall), wave)
      const random = rand(11)
      for (let k = 0; k < 44; k++) g.add(disc(0.0045, 0.003, [C.teal, C.pink, C.signalYellow, C.white][k % 4], (random() - 0.5) * 0.18, 0.075 + random() * 0.14, F + 0.001, 8))
      for (const y of [0.085, 0.153]) for (const x of [-0.05, 0.05]) g.add(arch(0.046, 0.054, p.trim, x, y, F, 0.006), arch(0.036, 0.046, C.glass, x, y, F + 0.003, 0.006), rbox(0.056, 0.016, 0.026, p.roof, x, y, F + 0.012, 0.007))
      return g.add(arch(0.056, 0.068, p.trim, 0, 0, F, 0.007), arch(0.044, 0.06, C.timberDark, 0, 0, F + 0.003, 0.007), disc(0.017, 0.006, p.trim, -0.066, 0.042, F), disc(0.012, 0.008, C.glass, -0.066, 0.042, F), disc(0.017, 0.006, p.trim, 0.066, 0.042, F), disc(0.012, 0.008, C.glass, 0.066, 0.042, F)) as Model
    },
  },
  {
    id: 'neomudejar', name: 'Neo-Mudéjar', from: 5, note: 'Striped brick and horseshoe arches, like La Malagueta.', paint: paint(C.brick, C.cream, C.green),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.22, d: D, flat: true }, box(0.2, 0.215, p.wall))
      for (let k = 0; k < 9; k++) g.add(rbox(0.202, 0.007, D + 0.002, p.trim, 0, 0.018 + k * 0.024, 0, 0.002))
      for (const x of [-0.06, 0, 0.06]) g.add(win(0.028, 0.05, x, 0.146, F + 0.002, { moor: true, frame: p.trim }))
      for (const x of [-0.064, 0.064]) g.add(win(0.028, 0.046, x, 0.046, F + 0.002, { moor: true, frame: p.trim }))
      return g.add(band(0.2, D, 0.108, p.roof, 0.008, 0.004), azulejos(0.19, 0.02, 0, 0.198, F + 0.003, p.roof), door(0.042, 0.076, 0, F + 0.003, p.roof, p.trim, 'moor'), band(0.2, D, 0.217, p.trim, 0.01, 0.008), merlons(0.2, 0, 0.222, F - 0.004, p.wall), merlons(0.15, -0.096, 0.222, 0, p.wall, Math.PI / 2), merlons(0.15, 0.096, 0.222, 0, p.wall, Math.PI / 2)) as Model
    },
  },
  // ------------------------------------------------------------------ level 6
  {
    id: 'limonar', name: 'Limonar villa', from: 6, note: 'A regionalist villa with its tower, from the hill east of town.', paint: paint(C.white, C.ochre, C.roofTerracotta),
    build: (p) => {
      const g = body({ w: 0.24, h: 0.15, d: D, flat: false }, box(0.17, 0.145, p.wall, 0.03), hip(0.2, D + 0.03, 0.046, p.roof, 0.145, 0.42, 0.03), box(0.074, 0.23, p.wall, -0.082, 0, 0.012, 0.09), hip(0.1, 0.112, 0.042, p.roof, 0.23, 0.04, -0.082, 0.012), ball(0.006, C.green, -0.082, 0.276, 0.012))
      for (const x of [-0.098, -0.066]) g.add(arch(0.022, 0.044, p.trim, x, 0.176, 0.0585, 0.004), arch(0.016, 0.038, C.glass, x, 0.176, 0.06, 0.005))
      g.add(azulejos(0.07, 0.014, -0.082, 0.162, 0.058), win(0.024, 0.036, -0.082, 0.11, 0.058, { frame: p.trim, box: true }), win(0.024, 0.034, -0.082, 0.045, 0.058, { grille: C.iron }))
      for (const x of [-0.012, 0.03, 0.072]) g.add(arch(0.036, 0.062, p.trim, x, 0, F + 0.022, 0.012), arch(0.028, 0.055, C.timberDark, x, 0, F + 0.024, 0.012))
      return g.add(chip(0.14, 0.066, 0.02, p.wall, 0.03, 0.033, F + 0.01), chip(0.146, 0.006, 0.03, C.cream, 0.03, 0.068, F + 0.012), balcony(0.14, 0.03, 0.07, F, C.white, 0.026), windows(3, 1, 0.09, 0.104, 0, F, 0.02, 0.034, { frame: p.trim, shut: C.green }).translateX(0.03), climber(0.05, 0.13, 0.108, F + 0.008)) as Model
    },
  },
  {
    id: 'nazari', name: 'Nasrid house', from: 6, note: 'A pool, slim columns and carved arches, after the Alcazaba.', paint: paint(C.sand, C.white, C.green),
    build: (p) => {
      const g = body({ w: 0.23, h: 0.15, d: D, flat: false }, box(0.23, 0.12, p.wall, 0, 0, -0.045, 0.08), at(tiles(0.23, 0.12, 0.034, p.roof, 0), 0, 0.12, -0.026), box(0.07, 0.07, p.wall, 0, 0.12, -0.05, 0.06), hip(0.09, 0.08, 0.034, p.roof, 0.19, 0.04, 0, -0.05), chip(0.23, 0.022, 0.012, p.trim, 0, 0.108, 0.026))
      for (let k = 0; k < 5; k++) g.add(arch(0.036, 0.066, C.timberDark, (k - 2) * 0.044, 0.02, -0.004, 0.004, true))
      for (let k = 0; k < 6; k++) g.add(cyl(0.0034, 0.004, 0.096, p.trim, (k - 2.5) * 0.044, 0.05, 0.026, 8), chip(0.012, 0.008, 0.01, p.trim, (k - 2.5) * 0.044, 0.094, 0.026))
      g.add(azulejos(0.22, 0.018, 0, 0.014, -0.004, C.green), win(0.02, 0.036, -0.016, 0.155, -0.019, { moor: true }), win(0.02, 0.036, 0.016, 0.155, -0.019, { moor: true }))
      return g.add(chip(0.24, 0.008, 0.075, C.stone, 0, 0.004, 0.062), chip(0.13, 0.004, 0.032, C.teal, 0, 0.0085, 0.065), spire(0.085, -0.095, 0.068), spire(0.085, 0.095, 0.068), chip(0.05, 0.01, 0.012, C.moss, -0.02, 0.01, 0.092), chip(0.05, 0.01, 0.012, C.moss, 0.04, 0.01, 0.092)) as Model
    },
  },
  {
    id: 'caleta', name: 'Seaside villa', from: 6, note: 'A summer house from La Caleta with a round porch.', paint: paint(C.pink, C.white, C.tealDeep),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.17, d: D, flat: false }, box(0.19, 0.165, p.wall, 0, 0, -0.01), hip(0.215, D + 0.02, 0.05, p.roof, 0.165, 0.5, 0, -0.01), chip(0.1, 0.004, 0.09, p.trim, 0, 0.217, -0.01), cyl(0.05, 0.054, 0.012, C.stone, 0, 0.006, F, 20), cyl(0.05, 0.05, 0.008, p.trim, 0, 0.08, F, 20))
      for (let k = 0; k < 6; k++) {
        const a = (k / 5) * Math.PI
        g.add(cyl(0.0036, 0.0036, 0.07, p.trim, Math.cos(a) * 0.043, 0.045, F + Math.sin(a) * 0.043, 8), cyl(0.002, 0.002, 0.022, p.trim, Math.cos(a) * 0.045, 0.094, F + Math.sin(a) * 0.045, 6))
      }
      g.add(ring(0.045, 0.0024, p.trim, 0, 0.105, F, true), door(0.032, 0.06, 0, F - 0.01, p.roof, p.trim), at(door(0.03, 0.05, 0, 0, p.roof, p.trim, 'round'), 0, 0.085, F - 0.01))
      for (const x of [-0.068, 0.068]) g.add(win(0.026, 0.036, x, 0.05, F - 0.01, { frame: p.trim, shut: p.roof }), win(0.026, 0.036, x, 0.12, F - 0.01, { frame: p.trim, shut: p.roof, box: true }))
      return g.add(palm(0.13, 0.112, F + 0.01), pot(-0.07, F + 0.02, C.coral)) as Model
    },
  },
  // ------------------------------------------------------------------ level 7
  {
    id: 'relax', name: 'Costa sixties', from: 7, note: 'Kidney balconies and beach colours: the Costa del Sol ‘relax’ style.', paint: paint(C.white, C.coral, C.teal),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.295, d: 0.14, flat: true }, box(0.2, 0.29, p.wall, 0, 0, -0.02, 0.13))
      for (let f = 0; f < 5; f++) {
        const y = 0.06 + f * 0.05
        const side = f % 2 ? 0.03 : -0.03
        const tint = [p.trim, p.roof, C.signalYellow, p.trim, p.roof][f]
        const slab = cyl(0.06, 0.06, 0.018, tint, side, y, 0.036, 26)
        slab.scale.set(1.12, 1, 0.62)
        const small = cyl(0.036, 0.036, 0.018, tint, side + (f % 2 ? -0.066 : 0.066), y, 0.038, 20)
        small.scale.z = 0.7
        g.add(slab, small, chip(0.18, 0.03, 0.004, C.glass, 0, y + 0.024, 0.046))
      }
      for (const x of [-0.08, -0.03, 0.03, 0.08]) g.add(bar([x, 0, 0.03], [x * 0.86, 0.052, 0.03], 0.004, C.white, 8))
      g.add(chip(0.18, 0.044, 0.006, C.glass, 0, 0.024, 0.02), rbox(0.09, 0.03, 0.06, p.trim, -0.03, 0.305, -0.03, 0.01), bar([0.07, 0.29, -0.02], [0.07, 0.35, -0.02], 0.0024, C.iron, 5))
      const roof = prism([[-0.05, 0], [0, 0.018], [0.05, 0], [0.05, 0.005], [0, 0.023], [-0.05, 0.005]], 0.05, p.roof, 0.001)
      return g.add(at(roof, -0.03, 0.325, -0.03)) as Model
    },
  },
  {
    id: 'streamline', name: 'Ship house', from: 7, note: 'A 1930s house shaped like a liner, portholes and all.', paint: paint(C.white, C.signalBlue, C.signalRed),
    build: (p) => {
      const g = body({ w: 0.22, h: 0.21, d: D, flat: true })
      const deck = (w: number, y: number, h: number, x: number) => {
        const nose = cyl(0.062, 0.062, h, p.wall, x + w / 2 - 0.062, y + h / 2, 0, 28)
        g.add(rbox(w - 0.062, h, 0.124, p.wall, x - 0.031, y + h / 2, 0, 0.004), nose)
        g.add(chip(w - 0.07, 0.022, 0.004, C.glass, x - 0.035, y + h * 0.58, 0.062), chip(w - 0.06, 0.004, 0.005, p.trim, x - 0.031, y + 0.008, 0.062))
        for (let k = 0; k < 9; k++) {
          const a = -Math.PI / 2 + (k / 8) * Math.PI
          g.add(at(chip(0.02, 0.022, 0.003, C.glass), x + w / 2 - 0.062 + Math.cos(a) * 0.062, y + h * 0.58, Math.sin(a) * 0.062, -a + Math.PI / 2))
        }
        g.add(at(ring(0.06, 0.0016, p.trim, 0, 0, 0, true), x + w / 2 - 0.062, y + h + 0.018, 0))
      }
      deck(0.22, 0, 0.07, 0)
      deck(0.19, 0.07, 0.062, -0.015)
      deck(0.13, 0.132, 0.055, -0.045)
      for (const x of [-0.08, -0.05]) g.add(disc(0.009, 0.006, p.trim, x, 0.162, 0.063), disc(0.0065, 0.008, C.glass, x, 0.162, 0.063))
      return g.add(door(0.03, 0.05, -0.075, 0.063, p.trim), cyl(0.014, 0.014, 0.05, p.roof, -0.055, 0.212, 0, 16), cyl(0.0145, 0.0145, 0.01, C.white, -0.055, 0.222, 0, 16), bar([-0.095, 0.187, 0], [-0.095, 0.275, 0], 0.002, C.white, 5), chip(0.028, 0.014, 0.002, p.trim, -0.08, 0.265, 0)) as Model
    },
  },
  {
    id: 'mural', name: 'Soho mural', from: 7, note: 'A plain block turned into a giant painting, as in Málaga’s Soho.', paint: paint(C.rope, C.coral, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.27, d: D, flat: true }, box(0.2, 0.27, p.wall), band(0.2, D, 0.27, C.steel, 0.01, 0.004), chip(0.19, 0.2, 0.003, p.roof, 0, 0.165, F))
      const flat = (r: number, color: string, x: number, y: number, k: number, sx = 1, sy = 1) => {
        const mesh = disc(r, 0.003, color, x, y, F + 0.0015 + k * 0.0011, 24)
        mesh.scale.set(sx, 1, sy)
        g.add(mesh)
      }
      flat(0.052, p.trim, -0.03, 0.2, 1)
      flat(0.05, C.signalYellow, 0.045, 0.13, 1)
      flat(0.04, C.violet, -0.055, 0.105, 1)
      flat(0.044, C.clay, 0.004, 0.17, 2, 1, 1.35)
      flat(0.013, C.white, -0.012, 0.182, 3, 1.3)
      flat(0.013, C.white, 0.022, 0.176, 3, 1, 1.3)
      flat(0.006, C.iron, -0.01, 0.182, 4)
      flat(0.006, C.iron, 0.024, 0.176, 4)
      flat(0.014, C.signalRed, 0.008, 0.14, 3, 1.5, 0.6)
      g.add(bar([0.004, 0.188, F + 0.006], [0.014, 0.16, F + 0.006], 0.0022, C.iron, 5))
      for (const [x, y, c] of [[-0.075, 0.24, C.white], [0.075, 0.235, C.coral], [0.078, 0.085, C.teal], [-0.02, 0.08, C.white]] as const) g.add(ball(0.007, c, x, y, F))
      return g.add(chip(0.19, 0.05, 0.004, C.iron, 0, 0.028, F), chip(0.05, 0.044, 0.006, C.signalYellow, -0.06, 0.024, F + 0.001), chip(0.08, 0.036, 0.006, C.glass, 0.03, 0.028, F + 0.001), rbox(0.04, 0.026, 0.04, C.steel, 0.05, 0.286, -0.02, 0.004), cyl(0.018, 0.018, 0.03, C.timber, -0.05, 0.296, -0.02, 12), pyramid(0.034, 0.014, C.timberDark, -0.05, 0.311, -0.02)) as Model
    },
  },
  // ------------------------------------------------------------------ level 8
  {
    id: 'jardines', name: 'Hanging gardens', from: 8, note: 'New white terraces with a garden on every one.', paint: paint(C.white, C.timber, C.leaf),
    build: (p) => {
      const g = body({ w: 0.21, h: 0.32, d: D, flat: true }, box(0.12, 0.33, C.glass, 0, 0, -0.03, 0.1))
      for (let f = 0; f < 6; f++) {
        const y = 0.05 + f * 0.052
        const shift = [0, 0.018, -0.014, 0.012, -0.018, 0][f]
        const w = 0.2 - f * 0.012
        g.add(rbox(w, 0.009, D - f * 0.008, p.wall, shift, y, -0.004, 0.004), chip(w - 0.012, 0.012, 0.012, p.roof, shift, y + 0.01, F - 0.012 - f * 0.004))
        for (let k = 0; k < 7; k++) g.add(ball(0.008 + (k % 3) * 0.002, k % 3 ? C.leaf : k % 2 ? C.berry : C.leafLight, shift + (k / 6 - 0.5) * (w - 0.02), y + 0.016 - (k % 2) * 0.012, F - 0.008 - f * 0.004))
        g.add(chip(0.03, 0.04, 0.004, p.trim, shift - 0.03 + (f % 3) * 0.03, y - 0.026, 0.022))
      }
      return g.add(palm(0.06, 0.03, 0, 0.312, 9), palm(0.05, -0.04, 0.02, 0.312, 4), chip(0.1, 0.044, 0.004, C.glass, 0.02, 0.022, 0.03)) as Model
    },
  },
  {
    id: 'picasso', name: 'Cubist house', from: 8, note: 'Tilted planes and loud colour, for Málaga’s most famous painter.', paint: paint(C.signalBlue, C.ochre, C.signalRed),
    build: (p) => {
      const g = body({ w: 0.2, h: 0.28, d: D, flat: true })
      const tilt = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, a: number, b: number) => {
        const m = rbox(w, h, d, color, x, y, z, 0.004)
        m.rotation.set(0, b, a)
        g.add(m)
      }
      tilt(0.12, 0.13, 0.13, p.wall, -0.035, 0.064, 0, 0, 0.12)
      tilt(0.1, 0.12, 0.12, p.trim, 0.05, 0.06, 0.012, 0.05, -0.16)
      tilt(0.11, 0.1, 0.11, C.white, 0.012, 0.17, -0.005, -0.09, 0.2)
      tilt(0.08, 0.08, 0.09, p.roof, -0.035, 0.24, 0, 0.16, -0.15)
      tilt(0.05, 0.06, 0.06, C.violet, 0.05, 0.245, -0.01, -0.22, 0.3)
      const eye = disc(0.022, 0.006, C.white, 0.02, 0.178, F - 0.026)
      eye.scale.set(1.5, 1, 0.8)
      const shard = prism([[0, 0], [0.05, 0.02], [0.012, 0.075]], 0.012, C.signalYellow, 0.002)
      return g.add(eye, disc(0.012, 0.01, C.iron, 0.024, 0.178, F - 0.024), at(shard, -0.085, 0.09, F - 0.012), win(0.026, 0.034, -0.05, 0.05, F - 0.014, { frame: C.signalYellow }), door(0.034, 0.064, 0.05, F - 0.008, C.iron, C.white), win(0.022, 0.022, -0.034, 0.24, F - 0.036, { frame: C.white }), bar([-0.035, 0.27, 0], [-0.02, 0.33, 0], 0.003, C.iron, 5), ball(0.012, C.signalYellow, -0.02, 0.335, 0)) as Model
    },
  },
  {
    id: 'palacio', name: 'Little palace', from: 8, note: 'Twin towers, a tiled dome and gold on top.', paint: paint(C.white, C.ochre, C.signalBlue),
    build: (p) => {
      const g = body({ w: 0.25, h: 0.19, d: D, flat: true }, box(0.24, 0.18, p.wall), band(0.24, D, 0.18, p.trim, 0.012, 0.008), band(0.24, D, 0.092, p.trim, 0.006, 0.003), azulejos(0.23, 0.02, 0, 0.012, F + 0.001, p.roof))
      for (const x of [-0.1, 0.1]) {
        g.add(box(0.056, 0.26, p.wall, x, 0, 0.03, 0.064), rbox(0.066, 0.008, 0.074, p.trim, x, 0.26, 0.03, 0.003), pyramid(0.062, 0.046, p.roof, x, 0.264, 0.03), ball(0.006, C.ochre, x, 0.313, 0.03))
        g.add(win(0.022, 0.036, x, 0.225, 0.063, { round: true, frame: p.trim }), win(0.022, 0.04, x, 0.14, 0.063, { round: true, frame: p.trim }), win(0.022, 0.036, x, 0.052, 0.063, { grille: C.iron, frame: p.trim }))
      }
      for (const x of [-0.045, 0, 0.045]) g.add(win(0.026, 0.05, x, 0.138, F, { round: true, frame: p.trim }))
      return g.add(cyl(0.044, 0.046, 0.03, p.wall, 0, 0.2, -0.01, 20), dome(0.044, p.roof, 0, 0.215, -0.01), balcony(0.13, 0, 0.098, F, p.trim, 0.026), door(0.046, 0.078, 0, F + 0.002, C.timberDark, p.trim, 'round'), bulb(0.005, C.lampWarm, -0.036, 0.068, F + 0.01), bulb(0.005, C.lampWarm, 0.036, 0.068, F + 0.01), pot(-0.05, F + 0.026, C.signalRed), pot(0.05, F + 0.026, C.signalRed)) as Model
    },
  },
]
