// The land round the port that nobody works on: the bank and the far shore across the water, which fill the picture when
// the whole port is shown, and the coast that runs on past both ends of the block.
import * as THREE from 'three/webgpu'
import { BLOCK, FOOT, QUAY_TOP, SEABED, TOWN_FRONT, TOWN_Z0, bulb, chip, cone, cyl, fuse, hull, mat, pane, prism, rand, rbox, slab } from './kit'
import { BANK, bankAt } from './seabed'
import type { Look } from './sim/game'
import { C } from './style'

// How far the coast runs on past the ends of the block, and the far shore back from the water.
export const COAST = 6
// What runs the whole length of the port is made in lengths of so many units, and only those on screen are drawn.
export const LENGTHS = 4
const INLAND = 11
const X0 = BLOCK.x0 - COAST
const X1 = BLOCK.x1 + COAST
const LAND_Y = 0.07

interface Country {
  sand: string; land: string; field: string; road: string
  walls: string[]; roofs: string[]; tree: 'palm' | 'pine' | 'round'; flat: number
}
const COUNTRIES: Record<Look, Country> = {
  nordic: { sand: C.stone, land: C.grass, field: C.leafLight, road: C.asphalt, walls: [C.faluRed, C.ochre, C.white, C.paleBlue], roofs: [C.roofTile, C.slate], tree: 'pine', flat: 0 },
  sunbelt: { sand: C.sand, land: C.grass, field: C.sand, road: C.asphalt, walls: [C.white, C.cream, C.white, C.ochre, C.pink], roofs: [C.roofTerracotta, C.roofTile], tree: 'palm', flat: 0.3 },
  rotterdam: { sand: C.stone, land: C.grass, field: C.leafLight, road: C.asphalt, walls: [C.brick, C.cream, C.roofTile], roofs: [C.roofTile, C.slate], tree: 'round', flat: 0 },
  yokohama: { sand: C.stone, land: C.grass, field: C.leafLight, road: C.asphalt, walls: [C.white, C.cream, C.stone], roofs: [C.slate, C.iron], tree: 'round', flat: 0.15 },
  losangeles: { sand: C.sand, land: C.sand, field: C.grass, road: C.asphalt, walls: [C.white, C.cream, C.mint, C.pink], roofs: [C.roofTerracotta, C.roofTile], tree: 'palm', flat: 0.4 },
  shanghai: { sand: C.stone, land: C.grass, field: C.cobble, road: C.asphalt, walls: [C.cream, C.stone, C.concrete], roofs: [C.slate, C.timberDark], tree: 'round', flat: 0.4 },
}
const PAINTS = [C.white, C.signalRed, C.teal, C.cream, C.navy, C.amber, C.paleBlue]

export function car(color: string, x: number, y: number, z: number, turn = 0): THREE.Group {
  const g = new THREE.Group()
  g.add(rbox(0.135, 0.032, 0.058, color, 0, 0.026, 0, 0.011), chip(0.074, 0.024, 0.052, C.glass, -0.006, 0.05, 0), chip(0.06, 0.005, 0.052, color, -0.006, 0.063, 0))
  for (const dx of [-0.04, 0.04]) g.add(chip(0.024, 0.024, 0.061, C.rubber, dx, 0.013, 0))
  g.position.set(x, y, z)
  g.rotation.y = turn
  return g
}

// `far` ones are only ever seen small, and are made from a third as many faces.
export function tree(kind: Country['tree'], x: number, y: number, z: number, h: number, chance: () => number, far = false): THREE.Group {
  const g = new THREE.Group()
  const [round, high] = far ? [7, 5] : [10, 8]
  if (kind === 'palm') {
    g.add(cyl(0.008, 0.013, h, C.timber, 0, h / 2, 0, 6))
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * Math.PI * 2 + chance()
      const frond = new THREE.Mesh(new THREE.SphereGeometry(h * 0.24, far ? 5 : 8, far ? 4 : 6), mat(i % 2 ? C.leaf : C.leafLight))
      frond.position.set(Math.cos(turn) * h * 0.22, h * 0.97, Math.sin(turn) * h * 0.22)
      frond.scale.set(1, 0.24, 0.4)
      frond.rotation.set(0, -turn, -0.4, 'YXZ')
      g.add(frond)
    }
  } else if (kind === 'pine') {
    g.add(cyl(0.01, 0.014, h * 0.3, C.timberDark, 0, h * 0.15, 0, 6))
    for (let i = 0; i < 3; i++) g.add(cone(h * (0.26 - i * 0.055), h * 0.42, i % 2 ? C.weed : C.moss, 0, h * (0.4 + i * 0.21), 0, far ? 7 : 9))
  } else {
    g.add(cyl(0.01, 0.015, h * 0.45, C.timber, 0, h * 0.22, 0, 6))
    for (const [dx, dy, r, c] of [[0, 0.66, 0.34, C.leaf], [0.2, 0.55, 0.23, C.leafLight], [-0.18, 0.78, 0.2, C.leafLight]] as const) {
      const crown = new THREE.Mesh(new THREE.SphereGeometry(h * r, round, high), mat(c))
      crown.position.set(dx * h, dy * h, 0)
      g.add(crown)
    }
  }
  g.traverse((part) => (part.castShadow = part.receiveShadow = true))
  g.position.set(x, y, z)
  return g
}

// A plain house seen from across the water: nobody ever goes closer.
function house(country: Country, w: number, h: number, d: number, chance: () => number): THREE.Group {
  const g = new THREE.Group()
  const wall = country.walls[Math.floor(chance() * country.walls.length)]
  const roof = country.roofs[Math.floor(chance() * country.roofs.length)]
  g.add(slab(-w / 2, w / 2, 0, h, -d / 2, d / 2, wall))
  if (chance() < country.flat) {
    g.add(slab(-w / 2 - 0.012, w / 2 + 0.012, h, h + 0.02, -d / 2 - 0.012, d / 2 + 0.012, C.white), chip(w * 0.35, 0.07, d * 0.4, wall, w * 0.2, h + 0.045, 0), chip(w * 0.3, 0.01, d * 0.5, roof, -w * 0.22, h + 0.025, 0))
  } else {
    const top = prism([[-d / 2 - 0.025, 0], [0, d * 0.4], [d / 2 + 0.025, 0]], w + 0.04, roof, 0.006)
    top.rotation.y = Math.PI / 2
    top.position.y = h
    g.add(top, chip(0.04, 0.09, 0.04, wall, w * 0.28, h + d * 0.36, -d * 0.12))
  }
  // The windows on the side towards the viewer, one or two of them lit of an evening.
  for (let floor = 0; (floor + 1) * 0.1 <= h + 0.001; floor++) for (let k = 0; k < Math.round(w / 0.13); k++) {
    const x = (k + 0.5 - Math.round(w / 0.13) / 2) * 0.12
    if (chance() < 0.6) g.add(pane(0.04, 0.05, 0.008, x, 0.055 + floor * 0.1, d / 2, chance() < 0.5))
  }
  return g
}

const made = new Map<Look, { bank: THREE.Group; land: THREE.Group }>()
// The bank past the channel and everything beyond the water, made once for each kind of country. `sand` is what the
// bottom of the sea is painted with.
// Returns the bank and the land by themselves: the close view looks down in front of the land, which is then left out.
export function farShore(look: Look, sand: string): { bank: THREE.Group; land: THREE.Group } {
  const done = made.get(look)
  if (done) return { bank: done.bank.clone(), land: done.land.clone() }
  const country = COUNTRIES[look]
  const chance = rand(301 + Object.keys(COUNTRIES).indexOf(look))
  const bank = new THREE.Group()
  let g = bank

  // The bank's own edge hides its side from here. A line of stones marks it, which stands out as the channel deepens.
  g.add(slab(X0, X1, FOOT, SEABED, BANK.edge, BANK.shelf, sand))
  for (let x = X0; x < X1; x += 0.16 + chance() * 0.2) {
    const s = 0.025 + chance() * 0.035
    const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat(chance() < 0.5 ? C.rock : C.stone, 0.95))
    stone.position.set(x, SEABED, BANK.edge + 0.03 + chance() * 0.05)
    stone.scale.set(s * 1.3, s * 0.7, s)
    g.add(stone)
  }
  const strip = (z0: number, z1: number, color: string) => {
    const [y0, y1] = [bankAt(z0), bankAt(z1)]
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0, Math.hypot(z1 - z0, y1 - y0)).rotateX(-Math.PI / 2), mat(color, 0.95))
    flat.position.set((X0 + X1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    flat.rotation.x = -Math.atan2(y1 - y0, z1 - z0)
    flat.receiveShadow = true
    g.add(flat)
  }
  strip(BANK.shelf, BANK.beach, sand)
  strip(BANK.beach, BANK.shore, country.sand)
  const land = (g = new THREE.Group())
  g.add(slab(X0, X1, -0.1, 0.022, BANK.shore, 3.5, country.sand), slab(X0, X1, -0.1, LAND_Y, 3.5, INLAND, country.land))
  g.add(rbox(X1 - X0, 0.035, 0.03, C.cream, (X0 + X1) / 2, LAND_Y, 3.5, 0.008))
  g.add(slab(X0, X1, LAND_Y, LAND_Y + 0.004, 3.52, 3.68, C.cobble), slab(X0, X1, LAND_Y, LAND_Y + 0.004, 3.68, 3.93, country.road))
  for (let x = X0; x < X1; x += 0.4) g.add(slab(x, x + 0.18, LAND_Y + 0.004, LAND_Y + 0.006, 3.8, 3.81, C.white))

  // The beach: parasols in rows, boats pulled up, and rocks where nobody lies.
  for (let x = X0 + 1; x < X1 - 1;) {
    const kind = chance()
    if (kind < 0.5) {
      const color = [C.signalRed, C.teal, C.signalYellow, C.white, C.coral][Math.floor(chance() * 5)]
      for (let k = 0; k < 4; k++) for (let row = 0; row < 2; row++) {
        const [px, pz] = [x + k * 0.17, 3.12 + row * 0.17]
        g.add(cyl(0.004, 0.004, 0.09, C.white, px, 0.065, pz, 5), cone(0.062, 0.03, row % 2 ? C.white : color, px, 0.115, pz, 10), chip(0.05, 0.01, 0.022, color, px + 0.01, 0.032, pz + 0.045))
      }
      x += 0.95
    } else if (kind < 0.75) {
      for (let k = 0; k < 3; k++) {
        const boat = hull(0.26, 0.09, 0.03, 0.02, PAINTS[Math.floor(chance() * 7)], C.timber)
        boat.position.set(x + k * 0.14, 0.045, 3.14)
        boat.rotation.y = Math.PI / 2 + (chance() - 0.5) * 0.3
        g.add(boat)
      }
      x += 0.7
    } else {
      for (let k = 0; k < 5; k++) {
        const s = 0.05 + chance() * 0.06
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat(k % 2 ? C.rock : C.stone, 0.95))
        rock.position.set(x + k * 0.1, 0.01, 2.92 + chance() * 0.3)
        rock.scale.set(s, s * 0.6, s)
        rock.castShadow = rock.receiveShadow = true
        g.add(rock)
      }
      x += 0.7
    }
  }
  // Trees, lamps and parked cars along the front.
  for (let x = X0 + 0.4; x < X1; x += 0.75) {
    g.add(tree(country.tree, x, LAND_Y, 3.6, 0.2 + chance() * 0.08, chance, true))
    if (chance() < 0.6) g.add(cyl(0.005, 0.008, 0.2, C.iron, x + 0.37, LAND_Y + 0.1, 3.6, 5), bulb(0.016, C.lampWarm, x + 0.37, LAND_Y + 0.21, 3.6))
    if (chance() < 0.55) g.add(car(PAINTS[Math.floor(chance() * 7)], x + 0.2, LAND_Y + 0.004, 3.9))
  }
  // The town behind, thinning out into gardens and fields the further it is from the water.
  for (let row = 0; row < 9; row++) {
    const z = 4.28 + row * 0.72
    if (row % 3 === 2) g.add(slab(X0, X1, LAND_Y, LAND_Y + 0.004, z + 0.27, z + 0.42, country.road))
    for (let x = X0 + chance() * 0.3; x < X1;) {
      const w = 0.3 + chance() * 0.26
      if (chance() < 0.2 + row * 0.055) {
        if (chance() < 0.45) g.add(slab(x, x + w + 0.25, LAND_Y, LAND_Y + 0.005, z - 0.2, z + 0.2, country.field))
        for (let k = 0; k < 3; k++) g.add(tree(chance() < 0.7 ? 'round' : country.tree, x + 0.08 + k * 0.17, LAND_Y, z + (chance() - 0.5) * 0.3, 0.17 + chance() * 0.12, chance, true))
        x += w + 0.3
        continue
      }
      const d = 0.24 + chance() * 0.08
      const one = house(country, w, (1 + Math.floor(chance() * (row < 3 ? 3.2 : 2))) * 0.1 + 0.03, d, chance)
      one.position.set(x + w / 2, LAND_Y, z + (chance() - 0.5) * 0.08)
      g.add(one)
      x += w + (chance() < 0.55 ? 0.03 : 0.16)
    }
  }
  const all = { bank: fuse(bank, LENGTHS), land: fuse(land, LENGTHS * 2) }
  made.set(look, all)
  return { bank: all.bank.clone(), land: all.land.clone() }
}
// Lets go of every country that no port on show lies in.
export function forgetShores(but: Look[]): void {
  for (const look of made.keys()) if (!but.includes(look)) made.delete(look)
}

// The coast to either side: the same quay at the west, going over into rocks and trees, and the headland at the east,
// which the town's road goes into by a tunnel.
export function coast(look: Look, wall: string, ground: string): THREE.Group {
  const country = COUNTRIES[look]
  const chance = rand(77)
  const g = new THREE.Group()
  const w = BLOCK.x0
  g.add(slab(X0, w, FOOT, QUAY_TOP, -1.75, 0, wall), slab(X0, w - 0.02, QUAY_TOP, QUAY_TOP + 0.006, -1.73, -0.06, country.land), slab(w - 0.3, w, QUAY_TOP, QUAY_TOP + 0.008, -1.75, -0.06, ground))
  for (let k = 0; k < 46; k++) g.add(tree(chance() < 0.75 ? 'round' : country.tree, w - 0.35 - chance() * (COAST - 0.5), QUAY_TOP, -0.2 - chance() * 1.45, 0.2 + chance() * 0.14, chance))
  const boulder = (x: number, y: number, z: number, s: number, color: string, flat = 0.75) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), mat(color, 0.95))
    rock.position.set(x, y, z)
    rock.scale.set(s, s * flat, s)
    rock.rotation.y = chance() * 6
    rock.castShadow = rock.receiveShadow = true
    g.add(rock)
  }
  for (let x = X0; x < w - 0.1; x += 0.13) for (let k = 0; k < 2; k++) boulder(x + chance() * 0.1, -0.22 + k * 0.2, 0.08 - k * 0.06 + chance() * 0.05, 0.1 + chance() * 0.05, k ? C.stone : C.rock)

  // The headland. Its near side is a stone wall with the mouth of the tunnel in it.
  const e = BLOCK.x1
  g.add(slab(e, X1, FOOT, QUAY_TOP, TOWN_Z0, TOWN_FRONT, wall))
  const hill = (x: number, z: number, rx: number, ry: number, rz: number, color: string) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), mat(color, 0.95))
    mound.position.set(x, QUAY_TOP, z)
    mound.scale.set(rx, ry, rz)
    mound.castShadow = mound.receiveShadow = true
    g.add(mound)
  }
  hill(e + 1.9, -1.0, 2.1, 0.62, 1.15, country.tree === 'palm' ? C.weed : C.moss)
  hill(e + 3.7, -1.4, 2.3, 0.8, 1.25, C.leaf)
  hill(e + 5.2, -0.6, 1.5, 0.45, 0.8, C.weed)
  // Behind the town it comes round to meet the last of the streets.
  hill(e + 0.9, -2.15, 1.5, 0.72, 0.62, C.leaf)
  const x = e - 0.12
  g.add(
    rbox(0.5, 0.36, 0.13, C.stone, x + 0.25, QUAY_TOP + 0.18, -0.475, 0.012), rbox(0.5, 0.36, 0.13, C.stone, x + 0.25, QUAY_TOP + 0.18, -0.13, 0.012),
    rbox(0.5, 0.1, 0.24, C.stone, x + 0.25, QUAY_TOP + 0.31, -0.305, 0.012), rbox(0.54, 0.03, 0.52, C.cream, x + 0.25, QUAY_TOP + 0.375, -0.305, 0.008),
    slab(x + 0.12, x + 0.5, QUAY_TOP, QUAY_TOP + 0.26, -0.41, -0.2, C.ink),
  )
  for (let k = 0; k < 34; k++) {
    const [px, pz] = [e + 0.5 + chance() * (COAST - 0.8), -0.45 - chance() * 1.5]
    const up = Math.max(...[[1.9, -1.0, 2.1, 0.62, 1.15], [3.7, -1.4, 2.3, 0.8, 1.25]].map(([hx, hz, rx, ry, rz]) => ry * Math.sqrt(Math.max(0, 1 - ((px - e - hx) / rx) ** 2 - ((pz - hz) / rz) ** 2))))
    g.add(tree('round', px, QUAY_TOP + up - 0.02, pz, 0.18 + chance() * 0.1, chance))
  }
  for (let px = e - 0.05; px < X1; px += 0.15) for (let k = 0; k < 2; k++) boulder(px + chance() * 0.1, -0.2 + k * 0.22, TOWN_FRONT + 0.06 - k * 0.07 + chance() * 0.05, 0.11 + chance() * 0.06, k ? C.stone : C.rock)
  return g
}
