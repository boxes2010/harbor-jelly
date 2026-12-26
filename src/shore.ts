// The land round the port that nobody works on: the bank and the far shore across the water, which fill the picture when
// the whole port is shown, and the coast that runs on past both ends of the block.
import { trim } from './trim'
import * as THREE from 'three/webgpu'
import { BLOCK, FOOT, LAND_Z0, QUAY_TOP, SEABED, ball, bar, bulb, chip, cone, cyl, fuse, hull, mat, pane, prism, rand, rbox, round, slab } from './kit'
import { BANK, bankAt } from './seabed'
import { ROAD } from './sim/layout'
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

export interface Country {
  sand: string; land: string; field: string; road: string
  walls: string[]; roofs: string[]; tree: 'palm' | 'pine' | 'round'; flat: number
}
export const COUNTRIES: Record<Look, Country> = {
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

// `far` ones are only ever seen small, and are made from a fifth as many faces. `middling` is for the many that stand in rows at the back.
export function tree(kind: Country['tree'], x: number, y: number, z: number, h: number, chance: () => number, far: boolean | 'middling' = false): THREE.Group {
  const plain = far === 'middling'
  const g = far === true ? distant(kind, h, chance) : kind === 'palm' ? palm(h, x, z, plain) : kind === 'pine' ? pine(h, x, z) : broadleaf(h, x, z, undefined, plain)
  g.position.set(x, y, z)
  return g
}
// Across the water a tree is a few pixels high.
function distant(kind: Country['tree'], h: number, chance: () => number): THREE.Group {
  const g = new THREE.Group()
  if (kind === 'palm') {
    g.add(cyl(0.008, 0.013, h, C.timber, 0, h / 2, 0, 6))
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * Math.PI * 2 + chance()
      const frond = new THREE.Mesh(round(h * 0.24, 5, 4), mat(i % 2 ? C.leaf : C.leafLight))
      frond.position.set(Math.cos(turn) * h * 0.22, h * 0.97, Math.sin(turn) * h * 0.22)
      frond.scale.set(1, 0.24, 0.4)
      frond.rotation.set(0, -turn, -0.4, 'YXZ')
      g.add(frond)
    }
  } else if (kind === 'pine') {
    g.add(cyl(0.01, 0.014, h * 0.3, C.timberDark, 0, h * 0.15, 0, 6))
    for (let i = 0; i < 3; i++) g.add(cone(h * (0.26 - i * 0.055), h * 0.42, i % 2 ? C.weed : C.moss, 0, h * (0.4 + i * 0.21), 0, 7))
  } else {
    g.add(cyl(0.01, 0.015, h * 0.45, C.timber, 0, h * 0.22, 0, 6))
    for (const [dx, dy, r, c] of [[0, 0.66, 0.34, C.leaf], [0.2, 0.55, 0.23, C.leafLight], [-0.18, 0.78, 0.2, C.leafLight]] as const) {
      const crown = new THREE.Mesh(round(h * r, 7, 5), mat(c))
      crown.position.set(dx * h, dy * h, 0)
      g.add(crown)
    }
  }
  g.traverse((part) => (part.castShadow = part.receiveShadow = true))
  return g
}
// What a tree is made of throws a shadow, but for the small things on it.
function rooted(g: THREE.Group): THREE.Group {
  g.traverse((part) => {
    part.receiveShadow = true
    part.castShadow = !part.userData.slight
  })
  return g
}
function trifle(shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number, s = 1): THREE.Mesh {
  const mesh = new THREE.Mesh(shape, mat(color))
  mesh.position.set(x, y, z)
  mesh.scale.setScalar(s)
  mesh.userData.slight = true
  return mesh
}
// No two trees are alike, and how one looks follows from where it stands, so that it never upsets what is laid out after it.
const own = (x: number, z: number): (() => number) => rand(1 + (Math.abs(Math.round(x * 7919 + z * 104729)) % 9973))

// A crown is made of soft clumps, darker underneath and lighter where the sun gets to it. Every clump is one of a few shapes, each a ball
// with a lumpy skin.
const clumps = [3, 11, 29].map((seed) => {
  const shape = new THREE.SphereGeometry(1, 8, 6)
  const { position: at, normal } = shape.attributes
  for (let k = 0; k < at.count; k++) {
    const [x, y, z] = [at.getX(k), at.getY(k), at.getZ(k)]
    const far = 1 + 0.13 * Math.sin(x * 5 + seed) * Math.sin(y * 6 + seed * 2) + 0.1 * Math.sin(z * 7 + seed * 3)
    at.setXYZ(k, x * far, y * far * 0.86, z * far)
    // Lit as if it were quite round, so that the lumps stay soft.
    const long = Math.hypot(x, y * 1.2, z)
    normal.setXYZ(k, x / long, (y * 1.2) / long, z / long)
  }
  return shape
})
const tufts = new THREE.SphereGeometry(1, 6, 5)
// `leaves` are its tones from the shade to the sun, for a tree in blossom.
export function broadleaf(h: number, x: number, z: number, leaves?: string[], plain = false): THREE.Group {
  const chance = own(x, z)
  const g = new THREE.Group()
  const lean = (chance() - 0.5) * 0.1 * h
  const fork: [number, number, number] = [lean, h * 0.36, 0]
  const bark = chance() < 0.3 ? C.brick : C.timber
  g.add(cyl(0.02 * h + 0.005, 0.045 * h + 0.006, h * 0.07, bark, 0, h * 0.03, 0, 7), bar([0, 0, 0], fork, 0.024 * h + 0.004, bark, 7))
  const greens = chance() < 0.25 ? [C.moss, C.weed, C.leaf] : [C.weed, C.leaf, C.leafLight]
  const tones: string[] = leaves ?? greens
  // Blossom on some, fruit on others, and nothing on most.
  const kind = chance()
  const dots = leaves || plain ? null : kind < 0.13 ? C.orange : kind < 0.22 ? C.jellyGlow : kind < 0.3 ? C.white : null
  const boughs = 5
  const turn = chance() * 6
  const crown: [number, number, number, number][] = [[lean, h * 0.6, 0, 0.24], [lean + h * 0.02, h * 0.84, 0, 0.19]]
  for (let k = 0; k < boughs; k++) {
    const a = turn + (k / boughs) * Math.PI * 2 + chance() * 0.4
    const [out, up] = [h * (0.19 + chance() * 0.05), h * (0.53 + (k % 2) * 0.15 + chance() * 0.04)]
    const end: [number, number, number] = [lean + Math.cos(a) * out, up, Math.sin(a) * out]
    if (k % 2 === 0 && !plain) g.add(bar(fork, [end[0] * 0.8 + lean * 0.2, end[1] - h * 0.06, end[2] * 0.8], 0.012 * h + 0.002, bark, 5))
    crown.push([...end, 0.17 + chance() * 0.04])
  }
  for (const [k, [cx, cy, cz, r]] of crown.entries()) {
    const clump = new THREE.Mesh(clumps[k % clumps.length], mat(tones[cy > h * 0.74 ? 2 : cy > h * 0.59 ? 1 : 0]))
    clump.position.set(cx, cy, cz)
    clump.scale.setScalar(r * h)
    clump.rotation.y = chance() * 6
    g.add(clump)
    // A small light tuft on the shoulder of each, turned to the sun.
    for (const [n, [dx, dy, dz, size]] of ([[-0.42, 0.5, 0.45, 0.5], [0.5, 0.1, 0.62, 0.42], [-0.15, -0.28, 0.78, 0.4]] as const).entries()) {
      if (plain || cz < -0.02 * h || (n > 1 && k % 2)) continue
      const tone = tones.indexOf(cy > h * 0.74 ? tones[2] : cy > h * 0.59 ? tones[1] : tones[0])
      g.add(trifle(tufts, tones[Math.min(2, Math.max(0, tone + (n < 2 ? 1 : 0)))], cx + r * h * dx, cy + r * h * dy, cz + r * h * dz, r * h * size))
    }
    if (dots && k) for (let n = 0; n < 2; n++) {
      const [a, up] = [chance() * 2.6 + 0.25, chance() * 1.1 - 0.2]
      g.add(trifle(berry, dots, cx + Math.cos(a) * Math.cos(up) * r * h * 0.98, cy + Math.sin(up) * r * h * 0.86, cz + Math.sin(a) * Math.cos(up) * r * h * 0.98))
    }
  }
  return rooted(g)
}
const berry = new THREE.SphereGeometry(0.0085, 5, 3)

// One leaf of a palm, lying along +x and one unit long: a spine that rises and droops, with fingers down both sides.
export const frond = ((): THREE.BufferGeometry => {
  const place: number[] = []
  const index: number[] = []
  const N = 7
  for (const under of [0, 1]) for (let k = 0; k <= N; k++) {
    const t = k / N
    const [px, py] = [t * (1 - 0.18 * t * t), 0.34 * t - 0.78 * t * t]
    const wide = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.7 * 0.17 * (k % 2 ? 1 : 0.5) + 0.006
    const back = k % 2 ? 0.05 : 0
    place.push(px + back, py - wide * 0.55 - under * 0.008, -wide, px, py - under * 0.008, 0, px + back, py - wide * 0.55 - under * 0.008, wide)
    if (k === N) continue
    const n = (under * (N + 1) + k) * 3
    for (const [a, b] of [[0, 1], [1, 2]]) index.push(...(under ? [n + a, n + a + 3, n + b, n + b, n + a + 3, n + b + 3] : [n + a, n + b, n + a + 3, n + b, n + b + 3, n + a + 3]))
  }
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((place.length / 3) * 2), 2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
})()
function palm(h: number, x: number, z: number, plain: boolean): THREE.Group {
  const chance = own(x, z)
  const g = new THREE.Group()
  const [bend, way] = [h * (0.04 + chance() * 0.12), chance() * 6]
  const rings = plain ? 3 : 6
  const at = (t: number): [number, number, number] => [Math.cos(way) * bend * t * t, h * 0.94 * t, Math.sin(way) * bend * t * t]
  for (let k = 0; k < rings; k++) {
    const [a, b] = [at(k / rings), at((k + 1) / rings)]
    const r = 0.011 - k * 0.0007
    const part = cyl(r * 1.16, r * 0.86, h * 0.94 / rings + 0.002, k % 2 ? C.timber : C.brick, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, 7)
    part.rotation.set((b[2] - a[2]) / (h / rings), 0, -(b[0] - a[0]) / (h / rings))
    g.add(part)
  }
  g.add(cyl(0.02, 0.015, 0.012, C.timber, 0, 0.004, 0, 7))
  const top = at(1)
  g.add(ball(0.015, C.moss, top[0], top[1], top[2]))
  const leaves = plain ? 8 : 10
  for (let k = 0; k < leaves; k++) {
    const leaf = new THREE.Mesh(frond, mat([C.leaf, C.leafLight, C.weed][k % 3]))
    leaf.position.set(...top)
    leaf.rotation.set(0, (k / leaves) * Math.PI * 2 + chance() * 0.35, k % 2 ? 0.42 : -0.02, 'YXZ')
    leaf.scale.setScalar(h * (0.5 + chance() * 0.1))
    g.add(leaf)
  }
  // Dates under the crown of some.
  if (chance() < 0.55 && !plain) for (let k = 0; k < 3; k++) {
    const a = way + k * 2.1
    const [dx, dz] = [top[0] + Math.cos(a) * 0.02, top[2] + Math.sin(a) * 0.02]
    for (let n = 0; n < 3; n++) g.add(trifle(berry, n % 2 ? C.ochre : C.orange, dx + (n - 1) * 0.004, top[1] - 0.018 - n * 0.009, dz))
  }
  return rooted(g)
}

// One storey of a fir: a skirt with points round its hem.
const skirt = ((): THREE.BufferGeometry => {
  const place: number[] = [0, 1, 0]
  const index: number[] = []
  const N = 16
  for (let k = 0; k < N; k++) {
    const [a, r] = [(k / N) * Math.PI * 2, k % 2 ? 0.8 : 1]
    place.push(Math.cos(a) * r, k % 2 ? 0.1 : 0, Math.sin(a) * r)
    index.push(0, 1 + ((k + 1) % N), 1 + k)
  }
  place.push(0, 0.2, 0)
  for (let k = 0; k < N; k++) index.push(N + 1, 1 + k, 1 + ((k + 1) % N))
  const shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.Float32BufferAttribute(place, 3))
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((place.length / 3) * 2), 2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
})()
function pine(h: number, x: number, z: number): THREE.Group {
  const chance = own(x, z)
  const g = new THREE.Group()
  g.add(cyl(0.009, 0.015, h * 0.3, C.timberDark, 0, h * 0.15, 0, 7), cyl(0.014, 0.022, 0.012, C.timberDark, 0, 0.005, 0, 7))
  const storeys = 6
  const slim = 0.9 + chance() * 0.25
  for (let k = 0; k < storeys; k++) {
    const t = k / (storeys - 1)
    const part = new THREE.Mesh(skirt, mat(k === storeys - 1 ? C.leaf : k % 2 ? C.weed : C.moss))
    part.scale.set(h * (0.27 - t * 0.19) * slim, h * (0.3 - t * 0.06), h * (0.27 - t * 0.19) * slim)
    part.position.y = h * (0.17 + t * 0.59)
    part.rotation.y = chance() * 6
    g.add(part)
  }
  if (chance() < 0.5) for (let k = 0; k < 6; k++) {
    const [a, t] = [k * 2.4, 0.15 + k * 0.12]
    const r = h * (0.25 - t * 0.17) * slim
    g.add(trifle(berry, C.brick, Math.cos(a) * r, h * (0.2 + t * 0.59), Math.sin(a) * r))
  }
  return rooted(g)
}

// A plain house, for the land that nobody works on.
export function house(country: Country, w: number, h: number, d: number, chance: () => number): THREE.Group {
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
  const all = { bank: trim(fuse(bank, LENGTHS)), land: trim(fuse(land, LENGTHS * 2)) }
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
  g.add(slab(X0, w, FOOT, QUAY_TOP, LAND_Z0, 0, wall), slab(X0, w - 0.02, QUAY_TOP, QUAY_TOP + 0.006, LAND_Z0, -0.06, country.land), slab(w - 0.3, w, QUAY_TOP, QUAY_TOP + 0.008, BLOCK.z0, -0.06, ground))
  for (let k = 0; k < 64; k++) g.add(tree(chance() < 0.75 ? 'round' : country.tree, w - 0.35 - chance() * (COAST - 0.5), QUAY_TOP, -0.2 - chance() * 2.6, 0.2 + chance() * 0.14, chance, 'middling'))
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
  g.add(slab(e, X1, FOOT, QUAY_TOP, LAND_Z0, 0, wall))
  const hill = (x: number, z: number, rx: number, ry: number, rz: number, color: string) => {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), mat(color, 0.95))
    mound.position.set(x, QUAY_TOP, z)
    mound.scale.set(rx, ry, rz)
    mound.castShadow = mound.receiveShadow = true
    g.add(mound)
  }
  hill(e + 1.9, -1.33, 2.1, 0.62, 1.15, country.tree === 'palm' ? C.weed : C.moss)
  hill(e + 3.7, -1.6, 2.3, 0.8, 1.25, C.leaf)
  hill(e + 5.2, -0.9, 1.5, 0.45, 0.8, C.weed)
  // Behind the town it comes round to meet the last of the streets.
  hill(e + 0.9, -2.4, 1.5, 0.72, 0.62, C.leaf)
  const x = e - 0.12
  g.add(
    rbox(0.5, 0.36, 0.13, C.stone, x + 0.25, QUAY_TOP + 0.18, ROAD.z0 - 0.065, 0.012), rbox(0.5, 0.36, 0.13, C.stone, x + 0.25, QUAY_TOP + 0.18, ROAD.z1 + 0.065, 0.012),
    rbox(0.5, 0.1, ROAD.z1 - ROAD.z0 + 0.03, C.stone, x + 0.25, QUAY_TOP + 0.31, (ROAD.z0 + ROAD.z1) / 2, 0.012), rbox(0.54, 0.03, ROAD.z1 - ROAD.z0 + 0.3, C.cream, x + 0.25, QUAY_TOP + 0.375, (ROAD.z0 + ROAD.z1) / 2, 0.008),
    slab(x + 0.12, x + 0.5, QUAY_TOP, QUAY_TOP + 0.26, ROAD.z0, ROAD.z1, C.ink),
  )
  for (let k = 0; k < 34; k++) {
    const [px, pz] = [e + 0.5 + chance() * (COAST - 0.8), -0.78 - chance() * 1.5]
    const up = Math.max(...[[1.9, -1.33, 2.1, 0.62, 1.15], [3.7, -1.6, 2.3, 0.8, 1.25]].map(([hx, hz, rx, ry, rz]) => ry * Math.sqrt(Math.max(0, 1 - ((px - e - hx) / rx) ** 2 - ((pz - hz) / rz) ** 2))))
    g.add(tree('round', px, QUAY_TOP + up - 0.02, pz, 0.18 + chance() * 0.1, chance, 'middling'))
  }
  for (let px = e - 0.05; px < X1; px += 0.15) for (let k = 0; k < 2; k++) boulder(px + chance() * 0.1, -0.2 + k * 0.22, 0.06 - k * 0.07 + chance() * 0.05, 0.11 + chance() * 0.06, k ? C.stone : C.rock)
  return g
}
