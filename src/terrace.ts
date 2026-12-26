// The terrace behind the goods yard and the terminal. It carries on from the town's, so that the port's land ends in one straight
// line at the back: a wall, a lane along the top of it, and houses and gardens in the way of the country.
import * as THREE from 'three/webgpu'
import { BLOCK, LAND_Z0, QUAY_TOP, TERMINAL_X1, bulb, chip, cyl, rand, rbox, slab } from './kit'
import { COUNTRIES, car, house, tree } from './shore'
import type { Look } from './sim/game'
import { C } from './style'

const PAINTS = [C.white, C.teal, C.cream, C.amber, C.paleBlue, C.berry]
const WALL = BLOCK.z0

// `art` is 'malaga' for the look that has been drawn for it.
export function terrace(look: Look, art: string): THREE.Group {
  const country = COUNTRIES[look]
  const malaga = art === 'malaga'
  const top = malaga ? 0.34 : 0.3
  const chance = rand(131)
  const g = new THREE.Group()
  const [x0, x1] = [BLOCK.x0, TERMINAL_X1]
  const [face, cap] = malaga ? [C.sand, C.cream] : [C.rock, C.stone]
  g.add(slab(x0, x1, QUAY_TOP, top, LAND_Z0, WALL - 0.03, malaga ? C.sand : country.land), slab(x0, x1, QUAY_TOP, top + 0.03, WALL - 0.035, WALL, cap))
  // The wall is built in bays, with a pier between each two and courses of stone in them.
  for (let x = x0 + 0.24; x < x1 - 0.1; x += 0.48) {
    g.add(chip(0.035, top - QUAY_TOP + 0.02, 0.022, cap, x, (top + QUAY_TOP) / 2 + 0.01, WALL + 0.006))
    if (x + 0.48 > x1) continue
    for (let row = 0; row < 2; row++) g.add(chip(0.4, 0.07, 0.01, row ? face : malaga ? C.ochre : C.stone, x + 0.24, QUAY_TOP + 0.05 + row * 0.085, WALL + 0.001))
  }
  // The lane along the top, with lamps and parked cars.
  const lane = WALL - 0.17
  g.add(slab(x0, x1, top, top + 0.004, lane - 0.09, lane + 0.09, country.road), slab(x0, x1, top, top + 0.006, lane + 0.09, WALL - 0.03, C.cobble), slab(x0, x1, top, top + 0.006, lane - 0.15, lane - 0.09, C.cobble))
  for (let x = x0 + 0.2; x < x1; x += 0.3) g.add(slab(x, x + 0.12, top + 0.004, top + 0.0055, lane - 0.003, lane + 0.003, C.white))
  for (let x = x0 + 0.5; x < x1; x += 1.1) g.add(cyl(0.005, 0.008, 0.19, C.iron, x, top + 0.095, lane + 0.115, 7), chip(0.04, 0.006, 0.008, C.iron, x, top + 0.19, lane + 0.1), bulb(0.013, C.lampWarm, x, top + 0.178, lane + 0.085))
  for (let x = x0 + 0.4; x < x1 - 0.3; x += 0.3 + chance() * 1.1) g.add(car(PAINTS[Math.floor(chance() * 6)], x, top + 0.004, lane - 0.055))
  // Two rows of houses, with gardens and groups of trees between them, and a belt of trees along the back.
  for (const [z, high] of [[lane - 0.36, 2.2], [lane - 0.76, 3.4]] as const) {
    for (let x = x0 + 0.15 + chance() * 0.2; x < x1 - 0.5;) {
      if (chance() < 0.3) {
        const w = 0.45 + chance() * 0.5
        g.add(slab(x, x + w, top, top + 0.004, z - 0.15, z + 0.17, chance() < 0.5 ? country.field : C.grass))
        for (let k = 0; k < w / 0.17; k++) g.add(tree(chance() < 0.55 ? country.tree : 'round', x + 0.08 + k * 0.17, top, z + (chance() - 0.5) * 0.22, 0.2 + chance() * 0.13, chance, 'middling'))
        x += w + 0.06
        continue
      }
      const w = 0.3 + chance() * 0.2
      const one = house(country, w, (1 + Math.floor(chance() * high)) * 0.1 + 0.03, 0.24 + chance() * 0.05, chance)
      one.position.set(x + w / 2, top, z)
      g.add(one)
      if (chance() < 0.5) g.add(rbox(w * 0.9, 0.026, 0.02, C.moss, x + w / 2, top + 0.013, z + 0.18, 0.008))
      x += w + (chance() < 0.4 ? 0.03 : 0.14)
    }
  }
  for (let x = x0 + 0.1; x < x1; x += 0.17 + chance() * 0.17) g.add(tree(chance() < 0.3 ? country.tree : 'round', x, top, LAND_Z0 + 0.07 + chance() * 0.05, 0.24 + chance() * 0.14, chance, 'middling'))
  return g
}
