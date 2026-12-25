import { ball, bar, bulb, chip, cone, cyl, rand, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import { at, awning, azulejos, body, disc, dome, farolillo, group, lamplight, palm, parasol, person, pot, ring, string, type Model, type Paint } from './parts'

// Lamps: `wall` is the metal, `trim` the light. One post each; `span` hangs something from post to post.
const lamp = (wall: string, trim: string = C.lampWarm, roof: string = C.ochre): Paint => ({ wall, trim, roof })
const post = (...parts: Parameters<typeof group>) => body({ w: 0.05, h: 0.2, d: 0.05, flat: true }, ...parts)
const lantern = (p: Paint, x: number, y: number, z = 0, s = 1): Model => at(group(
  lamplight(0.017, 0.022, 0.017, p.trim, 0, 0, 0), chip(0.022, 0.003, 0.022, p.wall, 0, -0.0125, 0), cone(0.018, 0.012, p.wall, 0, 0.018, 0, 4).rotateY(Math.PI / 4), ball(0.0028, p.roof, 0, 0.026, 0),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => chip(0.002, 0.024, 0.002, p.wall, a * 0.0095, 0, b * 0.0095)),
), x, y, z, 0, s)

export interface Lamp extends Design { span?: (p: Paint, from: [number, number, number], to: [number, number, number]) => Model }
export const LAMPS: Lamp[] = [
  { id: 'hierro', name: 'Plain iron', from: 1, note: 'A simple post. The whole city gets light.', paint: lamp(C.iron), build: (p) => post(cyl(0.004, 0.006, 0.16, p.wall, 0, 0.08, 0, 8), bar([0, 0.155, 0], [0.026, 0.166, 0], 0.003, p.wall, 6), cone(0.014, 0.012, p.wall, 0.028, 0.163, 0, 12), bulb(0.0085, p.trim, 0.028, 0.154, 0)) },
  { id: 'marinero', name: 'Fishing lanterns', from: 1, note: 'Boat lamps on driftwood poles.', paint: lamp(C.timber, C.lampAmber, C.signalBlue), build: (p) => post(bar([0, 0, 0], [0.004, 0.17, 0], 0.0055, p.wall, 7), bar([0.004, 0.158, 0], [0.034, 0.164, 0], 0.003, p.wall, 6), cyl(0.0008, 0.0008, 0.014, C.iron, 0.032, 0.156, 0, 4), cyl(0.008, 0.01, 0.004, p.roof, 0.032, 0.146, 0, 10), bulb(0.0085, p.trim, 0.032, 0.137, 0), cyl(0.01, 0.01, 0.004, p.roof, 0.032, 0.127, 0, 10), ring(0.007, 0.0022, C.rope, 0.0, 0.1, 0.004)) },
  { id: 'verbenas', name: 'Bulb strings', from: 1, note: 'Bare bulbs swinging from pole to pole.', paint: lamp(C.white, C.lampWarm), build: (p) => post(cyl(0.0035, 0.005, 0.18, p.wall, 0, 0.09, 0, 8), ball(0.006, p.roof, 0, 0.184, 0)), span: (p, a, b) => string([a[0], a[1] + 0.176, a[2]], [b[0], b[1] + 0.176, b[2]], 11, [p.trim], 0.0055, 0.035) },
  { id: 'fernandina', name: 'Fernandina', from: 2, note: 'The classic Spanish iron lamp with a square lantern.', paint: lamp(C.moss), build: (p) => post(cyl(0.013, 0.016, 0.02, p.wall, 0, 0.01, 0, 8), cyl(0.007, 0.011, 0.016, p.wall, 0, 0.028, 0, 8), cyl(0.0042, 0.0058, 0.12, p.wall, 0, 0.09, 0, 8), ball(0.0075, p.roof, 0, 0.05, 0), chip(0.034, 0.003, 0.003, p.wall, 0, 0.136, 0), cyl(0.007, 0.004, 0.008, p.wall, 0, 0.152, 0, 8), lantern(p, 0, 0.17, 0, 1.15)) },
  { id: 'doble', name: 'Twin lanterns', from: 2, note: 'Two lanterns on curled arms, as on the Alameda.', paint: lamp(C.iron), build: (p) => {
    const g = post(cyl(0.012, 0.015, 0.024, p.wall, 0, 0.012, 0, 8), cyl(0.0042, 0.006, 0.16, p.wall, 0, 0.1, 0, 8), ball(0.006, p.roof, 0, 0.182, 0))
    for (const side of [-1, 1]) g.add(bar([0, 0.14, 0], [side * 0.02, 0.128, 0], 0.0024, p.wall, 6), bar([side * 0.02, 0.128, 0], [side * 0.034, 0.142, 0], 0.0024, p.wall, 6), ring(0.007, 0.0014, p.wall, side * 0.012, 0.15, 0), lantern(p, side * 0.034, 0.157, 0, 0.92))
    return g
  } },
  { id: 'azulejo', name: 'Tiled lamps', from: 2, note: 'Painted tile bases, for a street that feels like a patio.', paint: lamp(C.signalBlue, C.lampWarm), build: (p) => post(rbox(0.036, 0.044, 0.036, C.white, 0, 0.022, 0, 0.003), azulejos(0.034, 0.038, 0, 0.022, 0.017, p.wall), at(azulejos(0.034, 0.038, 0, 0.022, 0.017, p.wall), 0, 0, 0, Math.PI / 2), chip(0.04, 0.005, 0.04, C.roofTerracotta, 0, 0.046, 0), cyl(0.004, 0.005, 0.1, p.wall, 0, 0.098, 0, 8), lantern(p, 0, 0.162, 0, 1.1)) },
  { id: 'nazari', name: 'Moorish glass', from: 3, note: 'Star lamps of red, amber and green glass.', paint: lamp(C.ochre, C.lampRed), build: (p) => {
    const g = post(cyl(0.004, 0.006, 0.18, p.wall, 0, 0.09, 0, 8), bar([-0.03, 0.176, 0], [0.03, 0.176, 0], 0.0026, p.wall, 6), dome(0.006, p.wall, 0, 0.182, 0))
    for (const [x, c, y] of [[-0.028, p.trim, 0.148], [0.028, C.lampAmber, 0.142]] as const) g.add(cyl(0.0008, 0.0008, 0.03, p.wall, x, y + 0.018, 0, 4), bulb(0.0095, c, x, y, 0, 1.4), cone(0.0085, 0.01, p.wall, x, y + 0.012, 0, 8), cone(0.0065, 0.009, p.wall, x, y - 0.011, 0, 8).rotateX(Math.PI), ring(0.0098, 0.0012, p.wall, x, y, 0, true))
    return g
  } },
  { id: 'globos', name: 'Triple globes', from: 3, note: 'Three milk-glass globes on a green stem.', paint: lamp(C.green, C.lampWhite), build: (p) => {
    const g = post(cyl(0.011, 0.015, 0.03, p.wall, 0, 0.015, 0, 10), cyl(0.004, 0.006, 0.15, p.wall, 0, 0.1, 0, 8), bulb(0.0125, p.trim, 0, 0.19, 0, 1.1))
    for (const side of [-1, 1]) g.add(bar([0, 0.13, 0], [side * 0.026, 0.142, 0], 0.0024, p.wall, 6), cyl(0.006, 0.003, 0.006, p.wall, side * 0.026, 0.146, 0, 8), bulb(0.0105, p.trim, side * 0.026, 0.157, 0, 1.1))
    return g
  } },
  { id: 'macetas', name: 'Flower lamps', from: 3, note: 'Geraniums hanging under every light.', paint: lamp(C.iron, C.lampWarm, C.signalRed), build: (p) => {
    const g = post(cyl(0.0042, 0.0062, 0.16, p.wall, 0, 0.08, 0, 8), lantern({ ...p, roof: C.ochre }, 0, 0.176, 0, 1.05))
    for (const side of [-1, 1]) {
      g.add(bar([0, 0.126, 0], [side * 0.028, 0.132, 0], 0.002, p.wall, 5), ball(0.012, C.leaf, side * 0.028, 0.116, 0), cyl(0.0008, 0.0008, 0.014, p.wall, side * 0.028, 0.126, 0, 4))
      for (let k = 0; k < 7; k++) g.add(ball(0.0045, k % 3 ? p.roof : C.coral, side * 0.028 + Math.cos(k * 0.9) * 0.011, 0.114 - (k % 3) * 0.004, Math.sin(k * 0.9) * 0.011))
    }
    return g
  } },
  { id: 'modernista', name: 'Art nouveau stems', from: 4, note: 'Iron that grows like a plant, with a drooping flower of light.', paint: lamp(C.tealDeep, C.lampAmber), build: (p) => {
    const g = post(cyl(0.008, 0.014, 0.02, p.wall, 0, 0.01, 0, 10))
    const curve: [number, number, number][] = [[0, 0.01, 0], [-0.006, 0.07, 0], [0.002, 0.135, 0], [0.018, 0.176, 0], [0.038, 0.184, 0], [0.05, 0.17, 0]]
    for (let k = 0; k < 5; k++) g.add(bar(curve[k], curve[k + 1], 0.0046 - k * 0.0005, p.wall, 7), ball(0.0044 - k * 0.0005, p.wall, ...curve[k + 1]))
    for (const [x, y, a] of [[-0.014, 0.075, 0.7], [0.012, 0.11, -0.7]] as const) {
      const leaf = ball(0.011, p.wall, x, y, 0)
      leaf.scale.set(0.4, 1.3, 0.25)
      leaf.rotation.z = a
      g.add(leaf)
    }
    g.add(bulb(0.0085, p.trim, 0.05, 0.156, 0, 1.4))
    for (let k = 0; k < 6; k++) g.add(cone(0.0055, 0.017, p.roof, 0.05 + Math.cos(k * 1.047) * 0.007, 0.163, Math.sin(k * 1.047) * 0.007, 6))
    return g
  } },
  { id: 'feria', name: 'Fair lanterns', from: 4, note: 'Paper lanterns over the street, as in the August fair.', paint: lamp(C.white, C.signalRed, C.green), build: (p) => {
    const g = post(cyl(0.006, 0.006, 0.19, p.wall, 0, 0.095, 0, 10), ball(0.008, p.trim, 0, 0.194, 0))
    for (let k = 0; k < 7; k++) g.add(cyl(0.0064, 0.0064, 0.009, k % 2 ? p.roof : p.trim, 0, 0.016 + k * 0.026, 0, 10))
    return g
  }, span: (p, a, b) => {
    const g = group()
    for (let k = 0; k < 6; k++) {
      const t = (k + 0.5) / 6
      const x = a[0] + (b[0] - a[0]) * t
      const y = a[1] + 0.185 - Math.sin(t * Math.PI) * 0.03
      g.add(farolillo(x, y - 0.016, a[2] + (b[2] - a[2]) * t, [p.trim, C.white, p.roof][k % 3], 0.0125))
    }
    for (let k = 0; k < 8; k++) g.add(bar([a[0] + (b[0] - a[0]) * (k / 8), a[1] + 0.185 - Math.sin((k / 8) * Math.PI) * 0.03, a[2]], [a[0] + (b[0] - a[0]) * ((k + 1) / 8), a[1] + 0.185 - Math.sin(((k + 1) / 8) * Math.PI) * 0.03, b[2]], 0.0012, C.iron, 4))
    return g
  } },
  { id: 'mastil', name: 'Ship masts', from: 4, note: 'White masts with rigging lights and little flags.', paint: lamp(C.white, C.lampWhite, C.signalBlue), build: (p) => post(cyl(0.003, 0.0058, 0.23, p.wall, 0, 0.115, 0, 8), bar([-0.034, 0.165, 0], [0.034, 0.165, 0], 0.0022, p.wall, 6), bar([-0.034, 0.165, 0], [0, 0.222, 0], 0.0008, C.iron, 4), bar([0.034, 0.165, 0], [0, 0.222, 0], 0.0008, C.iron, 4), bulb(0.006, p.trim, -0.034, 0.157, 0), bulb(0.006, p.trim, 0.034, 0.157, 0), bulb(0.005, C.lampRed, 0, 0.234, 0), chip(0.02, 0.012, 0.0016, p.roof, 0.011, 0.21, 0), chip(0.02, 0.012, 0.0016, C.signalYellow, 0.011, 0.196, 0), cyl(0.012, 0.014, 0.012, p.roof, 0, 0.006, 0, 12)) },
  { id: 'arcos', name: 'Larios light arches', from: 5, note: 'The Christmas arches of Calle Larios, all year round.', paint: lamp(C.white, C.lampWarm), build: (p) => post(cyl(0.004, 0.005, 0.15, p.wall, 0, 0.075, 0, 8), bulb(0.006, p.trim, 0, 0.152, 0)), span: (p, a, b) => {
    const g = group()
    const w = b[0] - a[0]
    for (const [s, n] of [[1, 24], [0.78, 18]] as const) for (let k = 0; k <= n; k++) {
      const t = (k / n) * Math.PI
      g.add(bulb(s === 1 ? 0.0048 : 0.0036, k % 4 ? p.trim : C.lampAmber, a[0] + w / 2 - Math.cos(t) * (w / 2) * s, a[1] + 0.13 + Math.sin(t) * 0.085 * s, a[2], 1.5))
    }
    const star = group()
    for (let k = 0; k < 8; k++) star.add(bar([0, 0, 0], [Math.cos(k * 0.785) * 0.018, Math.sin(k * 0.785) * 0.018, 0], 0.0014, C.ochre, 4), bulb(0.0034, p.trim, Math.cos(k * 0.785) * 0.018, Math.sin(k * 0.785) * 0.018, 0, 1.6))
    return g.add(at(star, a[0] + w / 2, a[1] + 0.212, a[2])) as Model
  } },
  { id: 'palmeras', name: 'Palms of light', from: 5, note: 'Glowing palms down both sides of the street.', paint: lamp(C.timber, C.lampGreen, C.lampAmber), build: (p) => {
    const g = post(cyl(0.004, 0.007, 0.16, p.wall, 0, 0.08, 0, 8))
    for (let k = 0; k < 10; k++) g.add(at(ring(0.0068 - k * 0.0002, 0.0014, p.roof, 0, 0, 0, true), 0, 0.015 + k * 0.0155, 0))
    for (let k = 0; k < 8; k++) for (let j = 1; j < 6; j++) {
      const a = (k / 8) * Math.PI * 2 + 0.2
      g.add(bulb(0.0036, p.trim, Math.cos(a) * j * 0.0095, 0.163 + Math.sin((j / 5) * 2.4) * 0.018 - j * 0.0025, Math.sin(a) * j * 0.0095, 1.5))
    }
    return g
  } },
  { id: 'biznagas', name: 'Biznaga lights', from: 5, note: 'A ball of glowing jasmine on every stem.', paint: lamp(C.green, C.lampWhite), build: (p) => {
    const g = post(cyl(0.0035, 0.005, 0.15, p.wall, 0, 0.075, 0, 8), ball(0.012, p.wall, 0, 0.17, 0))
    for (let k = 0; k < 42; k++) {
      const y = 1 - (k / 41) * 2
      const r = Math.sqrt(1 - y * y)
      g.add(bulb(0.0036, k % 5 ? p.trim : C.lampWarm, Math.cos(k * 2.4) * r * 0.021, 0.17 + y * 0.021, Math.sin(k * 2.4) * r * 0.021, 1.3))
    }
    return g
  } },
]

// Promenade: one stretch of it, LONG by DEEP, laid end to end. `wall` and `trim` pave it.
export const LONG = 0.56
export const DEEP = 0.128
const way = (wall: string, trim: string, roof: string = C.timber): Paint => ({ wall, trim, roof })
const ground = (color: string) => body({ w: LONG, h: 0.005, d: DEEP, flat: true }, rbox(LONG, 0.005, DEEP, color, 0, 0.0025, 0, 0.001))
const Y = 0.005
const bench = (x: number, z: number, color: string, y = Y) => at(group(chip(0.056, 0.004, 0.017, color, 0, 0.015, 0), chip(0.056, 0.014, 0.004, color, 0, 0.026, -0.009), chip(0.004, 0.015, 0.015, C.iron, -0.022, 0.0075, 0), chip(0.004, 0.015, 0.015, C.iron, 0.022, 0.0075, 0)), x, y, z)
const checks = (g: Model, s: number, color: string, on: (i: number, j: number) => boolean) => {
  const cols = Math.round(LONG / s)
  const rows = Math.floor(DEEP / s)
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) if (on(i, j)) g.add(chip(s * 0.96, 0.002, s * 0.96, color, ((i + 0.5) / cols - 0.5) * LONG, Y, ((j + 0.5) / rows - 0.5) * DEEP))
  return g
}

export const PROMENADES: Design[] = [
  { id: 'arena', name: 'Sand and rope', from: 1, note: 'Packed sand behind a rope rail.', paint: way(C.sand, C.rope), build: (p) => {
    const g = ground(p.wall)
    for (let k = 0; k < 7; k++) g.add(cyl(0.004, 0.005, 0.032, p.roof, (k / 7 - 0.43) * LONG, 0.018, DEEP / 2 - 0.008, 7), bar([(k / 7 - 0.43) * LONG, 0.028, DEEP / 2 - 0.008], [((k + 0.5) / 7 - 0.43) * LONG, 0.02, DEEP / 2 - 0.008], 0.0018, p.trim, 5), bar([((k + 0.5) / 7 - 0.43) * LONG, 0.02, DEEP / 2 - 0.008], [((k + 1) / 7 - 0.43) * LONG, 0.028, DEEP / 2 - 0.008], 0.0018, p.trim, 5))
    return g.add(at(rbox(0.05, 0.012, 0.014, p.roof, 0, 0.006, 0, 0.005), -0.1, Y, 0), person(0.08, 0.02, C.signalBlue, Y), person(0.1, 0.01, C.ochre, Y)) as Model
  } },
  { id: 'adoquin', name: 'Cobbles and benches', from: 1, note: 'Old harbour stone, with somewhere to sit.', paint: way(C.stone, C.rock, C.green), build: (p) => {
    const random = rand(4)
    return checks(ground(p.wall), 0.0185, p.trim, () => random() < 0.55).add(bench(-0.14, -0.02, p.roof), bench(0.14, -0.02, p.roof), person(0, 0.02, C.berry, Y), person(0.02, 0.012, C.teal, Y)) as Model
  } },
  { id: 'tarima', name: 'Boardwalk', from: 1, note: 'Timber planks and white posts by the sea.', paint: way(C.timber, C.white, C.ochre), build: (p) => {
    const g = ground(C.timberDark)
    for (let k = 0; k < 32; k++) g.add(chip(LONG / 32 - 0.0022, 0.0034, DEEP, k % 3 ? p.wall : p.roof === C.ochre ? C.brick : p.roof, ((k + 0.5) / 32 - 0.5) * LONG, Y, 0))
    for (let k = 0; k < 8; k++) g.add(cyl(0.0026, 0.003, 0.034, p.trim, (k / 8 - 0.4375) * LONG, 0.022, DEEP / 2 - 0.006, 6))
    return g.add(chip(LONG, 0.003, 0.003, p.trim, 0, 0.038, DEEP / 2 - 0.006), chip(LONG, 0.002, 0.002, p.trim, 0, 0.024, DEEP / 2 - 0.006), bench(-0.08, -0.03, p.trim), person(0.13, 0, C.signalRed, Y)) as Model
  } },
  { id: 'loseta', name: 'Red and white tile', from: 2, note: 'The checked pavement of an old Málaga paseo.', paint: way(C.white, C.signalRed, C.green), build: (p) => checks(ground(p.wall), 0.0255, p.trim, (i, j) => (i + j) % 2 === 0).add(bench(-0.13, -0.03, p.roof), pot(-0.18, -0.03, C.coral, 1.1, Y), pot(-0.08, -0.03, C.coral, 1.1, Y), person(0.06, 0.01, C.signalBlue, Y), person(0.14, 0.03, C.signalYellow, Y)) as Model },
  { id: 'empedrado', name: 'Pebble mosaic', from: 2, note: 'Black and white pebbles laid in stars.', paint: way(C.rope, C.iron, C.stone), build: (p) => {
    const g = ground(p.wall)
    for (let k = 0; k < 5; k++) {
      const x = ((k + 0.5) / 5 - 0.5) * LONG
      for (let j = 0; j < 24; j++) {
        const a = (j / 24) * Math.PI * 2
        const r = 0.024 + (j % 3 === 0 ? 0.017 : 0)
        g.add(ball(0.0034, p.trim, x + Math.cos(a) * r, Y, Math.sin(a) * r))
      }
      g.add(cyl(0.012, 0.012, 0.002, p.trim, x, Y, 0, 8), cyl(0.006, 0.006, 0.003, C.white, x, Y, 0, 8))
    }
    for (let k = 0; k < 40; k++) for (const z of [-0.058, 0.058]) g.add(ball(0.003, p.trim, ((k + 0.5) / 40 - 0.5) * LONG, Y, z))
    return g.add(at(rbox(0.05, 0.016, 0.018, p.roof, 0, 0.008, 0, 0.003), 0.0, Y, -0.046), person(-0.12, 0.034, C.violet, Y)) as Model
  } },
  { id: 'palmera', name: 'Palm avenue', from: 2, note: 'A palm every few steps, and shade at noon.', paint: way(C.cobble, C.cream, C.grass), build: (p) => {
    const g = checks(ground(p.wall), 0.031, p.trim, (i, j) => (i + j) % 3 === 0)
    for (const [x, h, s] of [[-0.2, 0.19, 3], [-0.01, 0.21, 7], [0.18, 0.185, 11]]) g.add(cyl(0.016, 0.017, 0.006, p.roof, x, Y + 0.002, -0.02, 12), palm(h, x, -0.02, Y, s))
    return g.add(person(0.08, 0.03, C.coral, Y), person(-0.1, 0.035, C.teal, Y)) as Model
  } },
  { id: 'azulejos', name: 'Tiled benches', from: 3, note: 'Long curved benches covered in painted tile.', paint: way(C.sand, C.signalBlue, C.ochre), build: (p) => {
    const g = checks(ground(p.wall), 0.0425, C.cream, (i, j) => (i + j) % 2 === 0)
    for (const x of [-0.14, 0.14]) g.add(rbox(0.15, 0.018, 0.024, C.white, x, Y + 0.009, -0.034, 0.004), rbox(0.15, 0.038, 0.009, C.white, x, Y + 0.019, -0.046, 0.003), azulejos(0.146, 0.013, x, Y + 0.009, -0.0225, p.trim, C.white, p.roof), azulejos(0.146, 0.016, x, Y + 0.028, -0.042, p.trim, C.white, p.roof), ball(0.008, p.trim, x - 0.076, Y + 0.044, -0.046), ball(0.008, p.trim, x + 0.076, Y + 0.044, -0.046))
    return g.add(pot(0, -0.036, C.signalRed, 1.4, Y), at(person(0, 0, C.berry), -0.12, Y + 0.012, -0.03), person(0.08, 0.02, C.green, Y)) as Model
  } },
  { id: 'marmol', name: 'Polished marble', from: 3, note: 'The shining floor of Calle Larios.', paint: way(C.white, C.herring, C.rubber), build: (p) => {
    const g = ground(p.wall)
    for (let k = 0; k < 7; k++) g.add(chip(0.003, 0.0016, DEEP, p.trim, ((k + 0.5) / 7 - 0.5) * LONG, Y, 0))
    for (const z of [-0.036, 0.036]) g.add(chip(LONG, 0.0016, 0.006, p.trim, 0, Y, z))
    for (let k = 0; k < 7; k++) g.add(at(chip(0.018, 0.002, 0.018, p.roof, 0, 0, 0), (k / 7 - 0.43) * LONG, Y, 0, Math.PI / 4))
    return g.add(rbox(0.06, 0.016, 0.022, p.wall, -0.12, Y + 0.008, -0.044, 0.003), rbox(0.03, 0.024, 0.03, p.trim, 0.14, Y + 0.012, -0.042, 0.004), ball(0.02, C.leaf, 0.14, Y + 0.036, -0.042), person(0.02, 0.02, C.maroon, Y), person(0.045, 0.026, C.navy, Y)) as Model
  } },
  { id: 'playa', name: 'Beach walk', from: 3, note: 'Loungers, parasols and a shower for sandy feet.', paint: way(C.sand, C.teal, C.coral), build: (p) => {
    const g = ground(p.wall)
    g.add(chip(LONG, 0.002, 0.034, C.timber, 0, Y, -0.044))
    for (const [k, x] of [-0.21, -0.1, 0.02, 0.13].entries()) {
      const back = chip(0.018, 0.003, 0.02, k % 2 ? p.trim : p.roof, x + 0.03, Y + 0.016, 0.02)
      back.rotation.z = 0.6
      g.add(chip(0.044, 0.004, 0.02, k % 2 ? p.trim : p.roof, x, Y + 0.009, 0.02), back, parasol(x + 0.034, 0.034, k % 2 ? p.trim : p.roof, C.white, Y, 0.95))
    }
    return g.add(cyl(0.0025, 0.003, 0.066, C.steel, 0.24, Y + 0.033, 0, 6), chip(0.016, 0.003, 0.003, C.steel, 0.233, Y + 0.066, 0), person(-0.02, -0.044, C.signalYellow, Y)) as Model
  } },
  { id: 'olas', name: 'Wave mosaic', from: 4, note: 'Blue and white waves underfoot, all the way along.', paint: way(C.white, C.signalBlue, C.teal), build: (p) => {
    const g = ground(p.wall)
    for (let row = 0; row < 4; row++) for (let k = 0; k < 40; k++) {
      const x = (k + 0.5) / 40 - 0.5
      const z = -0.048 + row * 0.032 + Math.sin(x * Math.PI * 10) * 0.0085
      g.add(at(chip(LONG / 40 + 0.0025, 0.0018, 0.013, row % 2 ? p.roof : p.trim), x * LONG, Y, z, -Math.cos(x * Math.PI * 10) * 0.42))
    }
    return g.add(at(rbox(0.07, 0.015, 0.02, C.white, 0, 0.0075, 0, 0.006), 0.12, Y, -0.044), person(-0.1, 0.0, C.coral, Y), person(-0.075, 0.008, C.signalYellow, Y)) as Model
  } },
  { id: 'chorros', name: 'Dancing water', from: 4, note: 'Jets that rise from the paving, for hot afternoons.', paint: way(C.herring, C.slate, C.lampWhite), build: (p) => {
    const g = checks(ground(p.wall), 0.0425, p.trim, (i, j) => (i * 2 + j) % 5 === 0)
    for (let k = 0; k < 9; k++) {
      const x = ((k + 0.5) / 9 - 0.5) * LONG
      const h = 0.034 + Math.sin(k * 0.8) * 0.018 + 0.012
      for (let j = 0; j < 7; j++) g.add(ball(0.0036 - j * 0.0002, j > 4 ? C.white : C.paleBlue, x + Math.sin(j + k) * 0.0012, Y + (h * (j + 0.5)) / 7, 0.012))
      g.add(cyl(0.008, 0.008, 0.002, C.teal, x, Y, 0.012, 10), bulb(0.0026, p.roof, x + 0.01, Y + 0.002, 0.012))
    }
    return g.add(person(0.03, 0.036, C.coral, Y), at(person(0, 0, C.signalYellow), -0.09, Y, 0.038, 0, 0.75), at(person(0, 0, C.green), -0.065, Y, 0.03, 0, 0.75)) as Model
  } },
  { id: 'flores', name: 'Flower market', from: 4, note: 'Stalls of carnations and jasmine by the water.', paint: way(C.cobble, C.cream, C.green), build: (p) => {
    const g = checks(ground(p.wall), 0.0255, p.trim, (i, j) => (i + j) % 2 === 0)
    for (const [k, x] of [-0.18, 0, 0.18].entries()) {
      g.add(rbox(0.09, 0.02, 0.026, C.timber, x, Y + 0.01, -0.03, 0.003), at(awning(0.1, 0, 0, 0, [p.roof, C.berry, C.signalBlue][k]), x, Y + 0.082, -0.046))
      for (const side of [-1, 1]) g.add(cyl(0.002, 0.002, 0.08, C.white, x + side * 0.046, Y + 0.04, -0.046, 5), cyl(0.002, 0.002, 0.062, C.white, x + side * 0.046, Y + 0.031, -0.01, 5))
      for (let j = 0; j < 10; j++) g.add(ball(0.0085, [C.signalRed, C.white, C.pink, C.signalYellow, C.violet][(j + k) % 5], x + ((j % 5) / 4 - 0.5) * 0.072, Y + 0.026 + Math.floor(j / 5) * 0.007, -0.022 - Math.floor(j / 5) * 0.013))
      g.add(person(x + 0.056, -0.034, C.white, Y))
    }
    return g.add(person(0.05, 0.02, C.maroon, Y), person(-0.1, 0.024, C.teal, Y)) as Model
  } },
  { id: 'pergola', name: 'White wave pergola', from: 5, note: 'After the Palmeral de las Sorpresas on Muelle Dos.', paint: way(C.cream, C.white, C.leaf), build: (p) => {
    const g = ground(p.wall)
    for (let k = 0; k < 28; k++) {
      const x = ((k + 0.5) / 28 - 0.5) * LONG
      const y = 0.118 + Math.sin((k / 28) * Math.PI * 4) * 0.014
      g.add(at(rbox(0.013, 0.005, 0.1, p.trim, 0, 0, 0, 0.002), x, y, 0.004))
    }
    for (const x of [-0.21, -0.07, 0.07, 0.21]) for (const z of [-0.03, 0.036]) g.add(bar([x, Y, z * 0.7], [x, 0.114, z], 0.0045, p.trim, 8))
    return g.add(palm(0.17, -0.14, -0.05, Y, 5), palm(0.18, 0.14, -0.05, Y, 9), rbox(0.08, 0.012, 0.02, p.trim, 0, Y + 0.006, -0.01, 0.005), person(0, 0.03, C.signalRed, Y), person(-0.16, 0.02, C.navy, Y)) as Model
  } },
  { id: 'jacaranda', name: 'Jacaranda walk', from: 5, note: 'Violet trees and a violet carpet every May.', paint: way(C.stone, C.violet, C.timber), build: (p) => {
    const g = ground(p.wall)
    const random = rand(18)
    for (const x of [-0.2, 0, 0.2]) {
      g.add(bar([x, 0, -0.024], [x + 0.006, 0.09, -0.024], 0.006, p.roof, 7))
      for (const side of [-1, 1]) g.add(bar([x + 0.004, 0.07, -0.024], [x + side * 0.03, 0.118, -0.02], 0.0035, p.roof, 6))
      for (let k = 0; k < 24; k++) g.add(ball(0.012 + random() * 0.009, k % 4 ? p.trim : C.jellyGlow, x + (random() - 0.5) * 0.11, 0.115 + random() * 0.045, -0.024 + (random() - 0.5) * 0.07))
    }
    for (let k = 0; k < 90; k++) g.add(chip(0.005, 0.0014, 0.004, k % 4 ? p.trim : C.jellyGlow, (random() - 0.5) * LONG * 0.98, Y, (random() - 0.5) * DEEP * 0.95))
    return g.add(bench(0.1, -0.03, C.white), person(-0.09, 0.02, C.white, Y)) as Model
  } },
  { id: 'noche', name: 'Glowing floor', from: 5, note: 'Glass paving that shines like shallow water after dark.', paint: way(C.navy, C.lampGreen, C.teal), build: (p) => {
    const g = ground(p.wall)
    const random = rand(9)
    for (let i = 0; i < 18; i++) for (let j = 0; j < 4; j++) {
      const x = ((i + 0.5) / 18 - 0.5) * LONG
      const z = ((j + 0.5) / 4 - 0.5) * DEEP
      g.add(random() < 0.42 ? lamplight(0.028, 0.002, 0.028, random() < 0.5 ? p.trim : C.lampWarm, x, Y, z, 0.75) : chip(0.028, 0.002, 0.028, p.roof, x, Y, z))
    }
    for (const x of [-0.18, 0.18]) g.add(ring(0.03, 0.004, C.white, x, Y + 0.03, -0.034), disc(0.024, 0.004, p.roof, x, Y + 0.03, -0.034))
    return g.add(person(0.02, 0.01, C.white, Y), person(-0.08, 0.03, C.coral, Y)) as Model
  } },
]
