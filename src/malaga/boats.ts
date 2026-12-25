import { ball, bar, bulb, chip, cyl, hull, pane, prism, rbox } from '../kit'
import { C } from '../style'
import type { Design } from './homes'
import { at, awning, body, disc, farolillo, group, person, ring, string, type Model, type Paint } from './parts'

// Boats lie bow to the right, afloat at y = 0.
const paint = (wall: string, trim: string, roof: string = C.antifoul): Paint => ({ wall, trim, roof })
const boat = (l: number, b: number, h: number, p: Paint): Model => body({ w: l, h, d: b, flat: true }, hull(l, b, h, 0.024, p.wall, p.roof), chip(l * 0.9, 0.004, b * 0.7, C.timber, -l * 0.02, h + 0.004, 0))
const mast = (x: number, h: number, y = 0.02, color: string = C.timber) => cyl(0.0026, 0.0042, h, color, x, y + h / 2, 0, 7)
const sheet = (points: [number, number][], color: string, z = 0) => at(group(prism(points, 0.005, color, 0.001)), 0, 0, z)
const eye = (x: number, y: number, z: number, s = 1) => group(disc(0.009 * s, 0.003, C.white, x, y, z, 14), disc(0.0056 * s, 0.004, C.signalBlue, x + 0.001, y, z + 0.001, 12), disc(0.0028 * s, 0.005, C.iron, x + 0.001, y, z + 0.0015, 10))
const oars = (xs: number[], reach: number, y: number, color: string) => {
  const g = group()
  for (const x of xs) for (const side of [-1, 1]) g.add(bar([x, y + 0.008, side * 0.012], [x - 0.02, 0.004, side * reach], 0.0018, C.timber, 5), at(chip(0.014, 0.004, 0.018, color), x - 0.022, 0.005, side * (reach + 0.004)))
  return g
}

export const BOATS: Design[] = [
  {
    id: 'jabega', name: 'Jábega', from: 1, note: 'Málaga’s own fishing boat, with the painted eye on its bow.', paint: paint(C.white, C.signalBlue, C.signalRed),
    build: (p) => boat(0.27, 0.07, 0.03, p).add(chip(0.21, 0.007, 0.074, p.trim, -0.03, 0.022, 0), chip(0.21, 0.004, 0.075, C.signalYellow, -0.03, 0.014, 0), eye(0.088, 0.021, 0.031), eye(0.088, 0.021, -0.031), bar([0.128, 0.03, 0], [0.15, 0.068, 0], 0.0042, p.trim, 7), ball(0.006, C.signalRed, 0.151, 0.071, 0), oars([-0.08, -0.035, 0.01], 0.075, 0.034, p.trim), chip(0.034, 0.014, 0.034, C.orange, -0.108, 0.04, 0)) as Model,
  },
  { id: 'bote', name: 'Rowing boat', from: 1, note: 'Small, bright and always a bit crooked.', paint: paint(C.signalYellow, C.white, C.tealDeep), build: (p) => boat(0.17, 0.068, 0.024, p).add(chip(0.14, 0.004, 0.07, p.trim, -0.015, 0.02, 0), chip(0.014, 0.006, 0.056, p.trim, -0.03, 0.032, 0), chip(0.014, 0.006, 0.05, p.trim, 0.026, 0.032, 0), oars([0.004], 0.062, 0.028, p.trim), at(person(0, 0, C.signalBlue), -0.03, 0.034, 0)) as Model },
  { id: 'patin', name: 'Pedal boat', from: 1, note: 'Two floats, a slide and no hurry at all.', paint: paint(C.coral, C.signalYellow, C.white), build: (p) => {
    const g = body({ w: 0.15, h: 0.06, d: 0.09, flat: true })
    for (const z of [-0.034, 0.034]) g.add(rbox(0.16, 0.022, 0.024, p.wall, 0, 0.008, z, 0.01))
    const slide = chip(0.075, 0.005, 0.022, p.trim, -0.035, 0.052, 0)
    slide.rotation.z = 0.62
    return g.add(chip(0.11, 0.006, 0.07, p.roof, 0.004, 0.022, 0), slide, chip(0.004, 0.05, 0.004, C.steel, -0.004, 0.048, 0.01), chip(0.004, 0.05, 0.004, C.steel, -0.004, 0.048, -0.01), rbox(0.02, 0.02, 0.022, p.trim, 0.024, 0.034, 0.016, 0.005), rbox(0.02, 0.02, 0.022, p.trim, 0.024, 0.034, -0.016, 0.005), at(person(0, 0, C.teal), 0.026, 0.036, 0.016), at(person(0, 0, C.violet), 0.026, 0.036, -0.016)) as Model
  } },
  {
    id: 'pesquero', name: 'Fishing boat', from: 2, note: 'White wheelhouse, orange nets.', paint: paint(C.signalBlue, C.white, C.antifoul),
    build: (p) => boat(0.29, 0.1, 0.04, p).add(chip(0.24, 0.006, 0.104, p.trim, -0.025, 0.036, 0), rbox(0.07, 0.056, 0.066, p.trim, -0.05, 0.072, 0, 0.008), pane(0.074, 0.018, 0.07, -0.05, 0.082, 0), chip(0.084, 0.007, 0.078, p.wall, -0.05, 0.103, 0), mast(-0.02, 0.13, 0.04), mast(0.075, 0.09, 0.04), bar([-0.02, 0.15, 0], [0.11, 0.09, 0], 0.002, C.timber, 5), ball(0.013, C.orange, -0.115, 0.052, 0.015), ball(0.015, C.orange, -0.112, 0.053, -0.014), bulb(0.005, C.lampGreen, -0.02, 0.172, 0), chip(0.03, 0.02, 0.03, C.timber, 0.05, 0.055, 0), ring(0.009, 0.003, C.orange, -0.05, 0.07, 0.036)) as Model,
  },
  { id: 'snipe', name: 'Sailing dinghy', from: 2, note: 'One red sail, one very keen sailor.', paint: paint(C.white, C.signalRed, C.navy), build: (p) => boat(0.19, 0.062, 0.022, p).add(mast(0.02, 0.23, 0.02, C.steel), sheet([[0.014, 0.05], [-0.082, 0.056], [0.014, 0.238]], p.trim), sheet([[0.026, 0.042], [0.082, 0.036], [0.026, 0.2]], C.white), bar([0.018, 0.05, 0], [-0.084, 0.054, 0], 0.0024, C.steel, 5), disc(0.012, 0.007, C.white, -0.02, 0.11, 0), at(person(0, 0, C.signalYellow), -0.055, 0.024, 0.016)) as Model },
  { id: 'llaut', name: 'Picnic boat', from: 2, note: 'A striped canopy and lunch on board.', paint: paint(C.tealDeep, C.signalYellow, C.white), build: (p) => {
    const g = boat(0.23, 0.086, 0.03, p)
    g.add(chip(0.19, 0.005, 0.089, C.white, -0.018, 0.026, 0))
    for (const x of [-0.08, 0.035]) for (const z of [-0.032, 0.032]) g.add(cyl(0.002, 0.002, 0.06, C.white, x, 0.062, z, 6))
    for (let k = 0; k < 9; k++) g.add(chip(0.0145, 0.005, 0.084, k % 2 ? C.white : p.trim, -0.08 + k * 0.0145, 0.094, 0))
    return g.add(chip(0.05, 0.004, 0.022, C.white, -0.02, 0.05, 0), chip(0.004, 0.018, 0.004, C.timber, -0.02, 0.041, 0), at(person(0, 0, C.coral), -0.052, 0.034, 0.01), at(person(0, 0, C.signalBlue), 0.012, 0.034, -0.01), ball(0.004, C.orange, -0.02, 0.055, 0)) as Model
  } },
  { id: 'latina', name: 'Lateen sailboat', from: 3, note: 'The long slanting sail of the old Mediterranean.', paint: paint(C.timberDark, C.sand, C.antifoul), build: (p) => boat(0.27, 0.078, 0.03, p).add(chip(0.21, 0.005, 0.08, C.ochre, -0.024, 0.027, 0), mast(0.01, 0.19), bar([0.112, 0.062, 0], [-0.085, 0.29, 0], 0.0034, C.timber, 6), sheet([[0.108, 0.064], [-0.082, 0.284], [-0.105, 0.058]], p.trim, 0.006), chip(0.004, 0.13, 0.008, C.signalRed, -0.045, 0.12, 0.006), rbox(0.034, 0.016, 0.03, C.timber, -0.03, 0.042, 0, 0.004), at(person(0, 0, C.white), -0.105, 0.034, 0)) as Model },
  {
    id: 'regata', name: 'Racing jábega', from: 3, note: 'Seven rowers and a drumbeat, for the summer league.', paint: paint(C.green, C.signalYellow, C.white),
    build: (p) => {
      const g = boat(0.32, 0.066, 0.028, p)
      g.add(chip(0.25, 0.006, 0.07, p.trim, -0.034, 0.02, 0), eye(0.112, 0.02, 0.029), eye(0.112, 0.02, -0.029), bar([0.152, 0.03, 0], [0.176, 0.076, 0], 0.0042, p.trim, 7), oars([-0.1, -0.066, -0.032, 0.002, 0.036, 0.07], 0.082, 0.032, p.trim))
      for (let k = 0; k < 6; k++) g.add(at(person(0, 0, k % 2 ? p.trim : C.white), -0.1 + k * 0.034, 0.028, 0))
      return g.add(at(person(0, 0, C.signalRed), -0.138, 0.032, 0)) as Model
    },
  },
  { id: 'cristal', name: 'Glass-bottom boat', from: 3, note: 'For looking at the fish, and being looked at by them.', paint: paint(C.signalYellow, C.signalBlue, C.teal), build: (p) => {
    const g = boat(0.23, 0.1, 0.03, p)
    g.add(rbox(0.13, 0.045, 0.07, C.glass, -0.02, 0.056, 0, 0.01), chip(0.15, 0.008, 0.084, C.white, -0.02, 0.083, 0))
    for (let k = 0; k < 5; k++) g.add(chip(0.004, 0.046, 0.074, C.white, -0.082 + k * 0.031, 0.056, 0))
    for (const x of [-0.06, 0.0, 0.06]) g.add(disc(0.009, 0.004, C.white, x, 0.014, 0.05), disc(0.0065, 0.006, p.roof, x, 0.014, 0.05))
    const fish = prism([[-0.03, 0], [-0.008, 0.013], [0.014, 0.003], [0.03, 0.013], [0.03, -0.01], [0.014, -0.001], [-0.008, -0.011]], 0.012, C.orange, 0.003)
    return g.add(at(fish, -0.02, 0.103, 0), chip(0.05, 0.006, 0.09, p.trim, 0.07, 0.034, 0)) as Model
  } },
  {
    id: 'golondrina', name: 'Harbour ferry', from: 4, note: 'The little two-deck boat that tours the port.', paint: paint(C.white, C.signalRed, C.navy),
    build: (p) => {
      const g = boat(0.33, 0.11, 0.036, p)
      g.add(chip(0.28, 0.006, 0.114, p.trim, -0.022, 0.03, 0), rbox(0.21, 0.042, 0.08, C.white, -0.03, 0.062, 0, 0.006), chip(0.23, 0.006, 0.096, p.trim, -0.03, 0.086, 0), rbox(0.05, 0.036, 0.06, C.white, 0.05, 0.107, 0, 0.006), pane(0.053, 0.014, 0.064, 0.05, 0.112, 0), chip(0.06, 0.006, 0.07, p.trim, 0.05, 0.127, 0))
      for (let k = 0; k < 7; k++) g.add(pane(0.02, 0.02, 0.084, -0.12 + k * 0.029, 0.066, 0, k % 2 > 0))
      for (let k = 0; k < 5; k++) g.add(at(person(0, 0, [C.teal, C.ochre, C.berry, C.green, C.violet][k]), -0.115 + k * 0.027, 0.089, k % 2 ? 0.02 : -0.018))
      for (const z of [-0.046, 0.046]) g.add(chip(0.15, 0.003, 0.003, C.white, -0.07, 0.112, z))
      return g.add(string([-0.135, 0.13, 0], [0.026, 0.14, 0], 7, [C.lampWarm], 0.0035, 0.01), cyl(0.002, 0.002, 0.05, C.white, -0.135, 0.11, 0, 5)) as Model
    },
  },
  { id: 'catamaran', name: 'Catamaran', from: 4, note: 'Two hulls, a net to lie on, and music at sunset.', paint: paint(C.white, C.violet, C.steel), build: (p) => {
    const g = body({ w: 0.27, h: 0.03, d: 0.14, flat: true })
    for (const z of [-0.05, 0.05]) g.add(at(hull(0.27, 0.036, 0.03, 0.018, p.wall, p.roof), 0, 0, z))
    return g.add(rbox(0.13, 0.012, 0.1, p.wall, -0.045, 0.034, 0, 0.005), chip(0.06, 0.003, 0.08, C.rope, 0.055, 0.03, 0), rbox(0.08, 0.026, 0.07, p.wall, -0.04, 0.052, 0, 0.01), chip(0.084, 0.01, 0.074, C.glass, -0.038, 0.054, 0), mast(0.004, 0.27, 0.04, C.steel), sheet([[-0.002, 0.08], [-0.115, 0.086], [-0.002, 0.305]], p.trim), sheet([[0.01, 0.06], [0.115, 0.046], [0.01, 0.25]], C.white), at(person(0, 0, C.coral), 0.05, 0.032, 0.018), at(person(0, 0, C.teal), 0.07, 0.032, -0.02)) as Model
  } },
  { id: 'yate', name: 'Motor yacht', from: 4, note: 'Sleek, white and slightly too shiny.', paint: paint(C.navy, C.white, C.signalRed), build: (p) => {
    const g = boat(0.32, 0.09, 0.044, p)
    const cabin = prism([[-0.1, 0], [-0.09, 0.034], [0.03, 0.034], [0.09, 0]], 0.068, p.trim, 0.004)
    const upper = prism([[-0.07, 0], [-0.06, 0.026], [0.005, 0.026], [0.04, 0]], 0.054, p.trim, 0.004)
    return g.add(chip(0.27, 0.005, 0.082, C.ochre, -0.02, 0.05, 0), at(cabin, 0, 0.052, 0), chip(0.12, 0.012, 0.074, C.glass, -0.02, 0.07, 0), at(upper, -0.015, 0.09, 0), chip(0.07, 0.009, 0.06, C.glass, -0.025, 0.104, 0), bar([-0.07, 0.115, 0], [-0.09, 0.15, 0], 0.004, p.trim, 6), chip(0.02, 0.005, 0.04, p.trim, -0.088, 0.142, 0), bulb(0.004, C.lampRed, -0.09, 0.154, 0), at(person(0, 0, C.coral), -0.13, 0.05, 0.01)) as Model
  } },
  {
    id: 'goleta', name: 'Tall ship', from: 5, note: 'Two masts and every sail set.', paint: paint(C.timberDark, C.cream, C.antifoul),
    build: (p) => {
      const g = boat(0.36, 0.09, 0.044, p)
      g.add(chip(0.29, 0.007, 0.094, C.ochre, -0.024, 0.036, 0), chip(0.29, 0.004, 0.095, C.white, -0.024, 0.024, 0), rbox(0.07, 0.022, 0.07, C.timber, -0.12, 0.058, 0, 0.004), bar([0.16, 0.05, 0], [0.235, 0.085, 0], 0.0032, C.timber, 6))
      for (const [x, h] of [[-0.075, 0.27], [0.06, 0.3]] as const) {
        g.add(mast(x, h, 0.04))
        for (let k = 0; k < 3; k++) {
          const w = 0.105 - k * 0.024
          const y = 0.09 + k * 0.072
          const sail = rbox(w, 0.056, 0.012, p.trim, x, y + 0.03, 0.008, 0.005)
          g.add(sail, bar([x - w / 2 - 0.006, y + 0.062, 0.004], [x + w / 2 + 0.006, y + 0.062, 0.004], 0.002, C.timber, 5))
        }
        g.add(chip(0.024, 0.01, 0.002, C.signalRed, x - 0.012, 0.046 + h, 0))
      }
      return g.add(sheet([[0.075, 0.09], [0.215, 0.082], [0.075, 0.25]], p.trim), sheet([[-0.09, 0.075], [-0.165, 0.085], [-0.09, 0.2]], p.trim), string([0.23, 0.09, 0], [0.06, 0.33, 0], 7, [C.lampWarm], 0.0032, 0)) as Model
    },
  },
  { id: 'fenicio', name: 'Phoenician ship', from: 5, note: 'How the city’s founders arrived, some 2,800 years ago.', paint: paint(C.maroon, C.violet, C.ochre), build: (p) => {
    const g = boat(0.31, 0.086, 0.036, p)
    for (let k = 0; k < 8; k++) g.add(chip(0.028, 0.05, 0.006, k % 2 ? C.white : p.trim, -0.095 + k * 0.026, 0.145, 0.008), chip(0.028, 0.05, 0.006, k % 2 ? p.trim : C.white, -0.095 + k * 0.026, 0.193, 0.008))
    const horse = prism([[0, 0], [0.02, 0], [0.018, 0.04], [0.036, 0.046], [0.038, 0.058], [0.018, 0.07], [0.004, 0.05]], 0.014, p.roof, 0.003)
    return g.add(chip(0.24, 0.006, 0.09, p.roof, -0.024, 0.03, 0), eye(0.1, 0.022, 0.037, 1.1), eye(0.1, 0.022, -0.037, 1.1), at(horse, 0.132, 0.03, 0), bar([-0.145, 0.03, 0], [-0.172, 0.1, 0], 0.005, p.wall, 7), ball(0.01, p.roof, -0.174, 0.104, 0), mast(-0.004, 0.21, 0.03), bar([-0.112, 0.222, 0.006], [0.104, 0.222, 0.006], 0.0028, C.timber, 6), oars([-0.08, -0.045, -0.01, 0.025, 0.06], 0.076, 0.03, p.roof), disc(0.013, 0.004, p.roof, -0.004, 0.17, 0.014)) as Model
  } },
  { id: 'verbena', name: 'Party boat', from: 5, note: 'Lanterns, a band and dancing until late.', paint: paint(C.violet, C.coral, C.signalYellow), build: (p) => {
    const g = boat(0.31, 0.12, 0.036, p)
    g.add(chip(0.26, 0.006, 0.124, p.trim, -0.02, 0.03, 0), chip(0.24, 0.005, 0.1, C.timber, -0.02, 0.044, 0))
    for (const x of [-0.13, 0.085]) for (const z of [-0.046, 0.046]) g.add(cyl(0.0024, 0.0024, 0.1, C.white, x, 0.09, z, 6))
    g.add(at(awning(0.22, 0, 0, 0, p.trim, C.white, 0.05), -0.022, 0.15, 0.0), at(awning(0.22, 0, 0, 0, p.trim, C.white, 0.05), -0.022, 0.15, 0.0, Math.PI))
    for (let k = 0; k < 6; k++) g.add(farolillo(-0.12 + k * 0.04, 0.112, 0.05, [C.signalRed, C.white, C.green][k % 3], 0.009))
    for (let k = 0; k < 7; k++) g.add(at(person(0, 0, [C.signalRed, C.teal, C.signalYellow, C.white, C.berry, C.green, C.orange][k]), -0.11 + k * 0.03, 0.046, (k % 3) * 0.022 - 0.022))
    return g.add(rbox(0.024, 0.03, 0.024, C.iron, 0.105, 0.06, 0.026, 0.003), rbox(0.024, 0.03, 0.024, C.iron, 0.105, 0.06, -0.026, 0.003)) as Model
  } },
]
