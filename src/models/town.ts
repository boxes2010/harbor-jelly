import * as THREE from 'three/webgpu'
import {
  BLOCK, FOOT, QUAY_TOP, QUAY_Z, SEABED, TERMINAL_X1, TOWN_FRONT, TOWN_Z0,
  ball, bar, bulb, chip, cone, cyl, fuse, glow, hull, mat, pane, prism, rand, rbox, slab,
} from '../kit'
import { TOWN, type GoodsId, type Look, type TownId } from '../sim/game'
import { car as motor, tree as plant } from '../shore'
import { C } from '../style'
import {
  barge, bicycle, bigWheel, bundBlock, canalHouse, carpPole, cityHall, cubeHouses, customsHouse, decoBlock, derrick,
  euromast, fanPalm, greatChurch, hillSign, jackTower, junk, landmarkTower, lanterns, lifeguardTower, liner,
  linerOffice, machiya, observatory, pagoda, pailou, pearlTower, pleasureBoat, recordTower, sailHotel, sakura,
  shrine, skyscraper, stoneLantern, surfboard, torii, towerMill, tulips, turbine, waveTowers,
} from './landmarks'

export interface Floater {
  object: THREE.Object3D
  x: number
  z: number
  span: number
}

interface Spinner {
  object: THREE.Object3D
  speed: number
}

// One thing in the town, in the order they come. Its place is what the player pays for it under; with none, it
// was always there.
interface Lot {
  place: TownId | GoodsId | null
  still: THREE.Group
  // Parts that move, which cannot go into one model with the rest.
  loose: THREE.Object3D[]
  floaters: Floater[]
  spinners: Spinner[]
}
// Everything one step brings.
export interface Step extends Lot {
  step: number
}

// How long something new takes to rise out of the ground.
const RISE = 0.7

// The town as far as it has come. Every step's model is made once; growing only joins up the ones there are.
export class Town {
  readonly group = new THREE.Group()
  floaters: Floater[] = []
  spinners: Spinner[] = []
  private joined = new THREE.Group()
  // What was just built, on its way up.
  private rising: { object: THREE.Group; t: number } | null = null

  // `light` is the plain lighthouse on the mole, where the town may come to have a finer one.
  constructor(private steps: Map<string, Step>, readonly lamp: THREE.Object3D, readonly light: THREE.Object3D | null = null) {}

  // Steps of something else that is put up the same way: the buildings of the goods yard.
  add(steps: Step[]): void {
    for (const one of steps) this.steps.set(`${one.place}${one.step}`, one)
  }

  // What one step brings, as a model of its own: for a blueprint. Null when there is no such step.
  part(place: TownId | GoodsId, step: number): THREE.Group | null {
    const one = this.steps.get(`${place}${step}`)
    if (!one) return null
    const group = new THREE.Group()
    for (const object of [one.still, ...one.loose, ...one.floaters.map((floater) => floater.object)]) group.add(object.clone())
    return group
  }

  // Brings the town in line with the steps taken. `news`, if given, is the one just bought, which rises into place.
  // Returns the middle of it, or null when it is several things standing well apart.
  grow(levels: Record<TownId | GoodsId, number>, news: TownId | GoodsId | null = null): THREE.Vector3 | null {
    const here = [...this.steps.values()].filter(({ place, step }) => !step || step <= levels[place!])
    const fresh = news ? this.steps.get(`${news}${levels[news]}`) : undefined
    const still = new THREE.Group()
    for (const one of here) if (one !== fresh) still.add(one.still)
    for (const mesh of this.joined.children) (mesh as THREE.Mesh).geometry.dispose()
    this.joined = fuse(still)
    this.floaters = here.flatMap((one) => one.floaters)
    this.spinners = here.flatMap((one) => one.spinners)
    this.group.clear()
    this.group.add(this.joined, this.lamp, ...this.floaters.map(({ object }) => object))
    if (this.light) this.group.add(this.light)
    for (const object of here.filter((one) => one !== fresh).flatMap((one) => one.loose)) this.group.add(object)
    this.rising = null
    if (!fresh) return null
    const object = new THREE.Group()
    object.add(fresh.still, ...fresh.loose)
    const middle = new THREE.Box3().setFromObject(object)
    for (const floater of fresh.floaters) middle.expandByObject(floater.object)
    this.rising = { object, t: 0 }
    this.group.add(object)
    this.update(0)
    return middle.max.x - middle.min.x < 0.6 ? middle.getCenter(new THREE.Vector3()) : null
  }

  update(dt: number): void {
    const { rising } = this
    if (!rising || rising.t >= RISE) return
    rising.t = Math.min(RISE, rising.t + dt)
    const k = rising.t / RISE
    const s = k < 1 ? Math.max(0.02, 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2) : 1
    rising.object.scale.y = s
    rising.object.position.y = QUAY_TOP * (1 - s)
  }
}

// What changes from one port's surroundings to the next. The terminal itself is the same everywhere.
const LOOKS: Record<Look, {
  houses: string[]; roofs: string[]; land: string; spire: string; bands: string[]; cap: string
  palms: boolean; flat: boolean; trim: string; door: string
}> = {
  nordic: {
    houses: [C.faluRed, C.ochre, C.white, C.paleBlue, C.mint, C.pink], roofs: [C.roofTile, C.slate, C.roofTerracotta],
    land: C.grass, spire: C.copper, bands: [C.signalRed, C.white, C.signalRed, C.white], cap: C.signalRed,
    palms: false, flat: false, trim: C.white, door: C.timberDark,
  },
  sunbelt: {
    houses: [C.white, C.cream, C.ochre, C.pink, C.clay], roofs: [C.roofTerracotta, C.roofTile],
    land: C.sand, spire: C.signalBlue, bands: [C.white, C.signalBlue, C.white, C.signalBlue], cap: C.signalBlue,
    palms: true, flat: true, trim: C.signalBlue, door: C.signalBlue,
  },
  rotterdam: {
    houses: [C.brick, C.roofTile, C.timberDark, C.cream, C.ochre, C.faluRed], roofs: [C.roofTile, C.slate],
    land: C.grass, spire: C.copper, bands: [C.faluRed, C.faluRed, C.white, C.faluRed], cap: C.iron,
    palms: false, flat: false, trim: C.white, door: C.tealDeep,
  },
  yokohama: {
    houses: [C.white, C.cream, C.white, C.brick], roofs: [C.slate, C.iron],
    land: C.grass, spire: C.copper, bands: [C.white, C.white, C.white, C.signalRed], cap: C.signalRed,
    palms: false, flat: false, trim: C.timberDark, door: C.timberDark,
  },
  losangeles: {
    houses: [C.white, C.cream, C.mint, C.pink, C.paleBlue], roofs: [C.roofTerracotta, C.roofTile],
    land: C.sand, spire: C.slate, bands: [C.white, C.iron, C.white, C.white], cap: C.iron,
    palms: true, flat: true, trim: C.teal, door: C.tealDeep,
  },
  shanghai: {
    houses: [C.cream, C.stone, C.concrete, C.rock], roofs: [C.slate, C.timberDark],
    land: C.cobble, spire: C.copper, bands: [C.white, C.signalRed, C.white, C.signalRed], cap: C.signalRed,
    palms: false, flat: false, trim: C.signalRed, door: C.timberDark,
  },
}
const SEEDS: Record<Look, number> = { nordic: 7, sunbelt: 23, rotterdam: 31, yokohama: 43, losangeles: 59, shanghai: 71 }
// The famous harbours have a skyline of their own on the terrace, in place of the church and the upper row.
const FAMOUS: Look[] = ['rotterdam', 'yokohama', 'losangeles', 'shanghai']

const TERRACE = 0.22
const WALL_Z = -0.72
const ROAD = { z0: -0.41, z1: -0.2 }
// Where a point of the small layout comes to stand: things behind the road grow back from it, and those before it out
// over the water.
const onGround = (at: number, axis: 'x' | 'y' | 'z'): number =>
  axis === 'x' ? TERMINAL_X1 + (at - TERMINAL_X1) * GROWN : axis === 'y' ? QUAY_TOP + (at - QUAY_TOP) * GROWN
    : at <= ROAD.z0 ? ROAD.z0 + (at - ROAD.z0) * GROWN : ROAD.z1 + (at - ROAD.z1) * GROWN
// Enlarges one thing where it stands. What floats grows less, and keeps clear of the channel.
function enlarge(object: THREE.Object3D): void {
  const { x, y, z } = object.position
  if (z > 0) {
    object.position.set(onGround(x, 'x'), y * AFLOAT, TOWN_FRONT + z * 0.85)
    object.scale.multiplyScalar(AFLOAT)
    return
  }
  object.position.set(onGround(x, 'x'), onGround(y, 'y'), onGround(z, 'z'))
  object.scale.multiplyScalar(GROWN)
}
// The road through the town with its pavements, and the paved front along the water.
function streets(g: THREE.Group): void {
  const [W, E, Y] = [TERMINAL_X1, BLOCK.x1, QUAY_TOP]
  g.add(
    slab(W, E, Y, Y + 0.004, ROAD.z0, ROAD.z1, C.asphalt), slab(W, E, Y, Y + 0.003, ROAD.z1 + 0.012, TOWN_FRONT, C.cobble),
    slab(W + 0.55, E, Y, Y + 0.009, ROAD.z0 - 0.012, ROAD.z0, C.stone), slab(W, E, Y, Y + 0.009, ROAD.z1, ROAD.z1 + 0.012, C.stone),
    slab(W - 0.01, W + 0.02, FOOT, QUAY_TOP + 0.006, 0, TOWN_FRONT, C.stone),
  )
  for (let x = W + 0.08; x < E - 0.2; x += 0.34) g.add(slab(x, x + 0.15, Y + 0.004, Y + 0.0055, -0.309, -0.301, C.white))
  for (let x = W + 0.01; x < E - 0.2; x += 0.51) g.add(chip(0.5, 0.024, 0.07, C.cream, x + 0.25, Y + 0.008, TOWN_FRONT - 0.026))
}
const PEOPLE = [C.signalBlue, C.faluRed, C.ochre, C.teal, C.violet, C.cream, C.berry, C.green]

// The town east of the terminal: a waterfront street of wharf houses round a market square, an upper
// row on the terrace behind, a jetty of small boats and a lighthouse on the mole at the harbour mouth.
// `variant` lays out another town of the same look, for harbours that share one.
// Everything is laid out at once, so chance puts each thing in the same spot however far the town has come.
// The things are modelled on a small scale, where a storey is 0.07, and enlarged by `GROWN` as they are set down, so that
// they stand right beside a box. `LAYOUT_E` is the east end of the town on that small scale.
const GROWN = 1.8
const AFLOAT = 1.4
const LAYOUT_E = 8
export function buildTown(style: Look, variant = 0): Town {
  const look = LOOKS[style]
  const random = rand(SEEDS[style] + variant * 101)
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]
  const famous = FAMOUS.includes(style)
  // `loose` parts move, and are kept out of the one fused model.
  const lots: Lot[] = []
  let g!: THREE.Group
  let floaters!: Floater[]
  let spinners!: Spinner[]
  let loose!: THREE.Object3D[]
  // What is built from here on is the next thing the player gets in this place, or with null was always there.
  const lot = (place: TownId | null): void => {
    const next: Lot = { place, still: new THREE.Group(), loose: [], floaters: [], spinners: [] }
    lots.push(next)
    g = next.still
    ;({ loose, floaters, spinners } = next)
  }
  lot(null)
  const put = (model: THREE.Object3D, x: number, y: number, z: number, turn = 0): void => {
    model.position.set(x, y, z)
    model.rotation.y = turn
    g.add(model)
  }
  const W = TERMINAL_X1
  const E = LAYOUT_E
  const Y = QUAY_TOP

  // The ground is laid at its full size, and only what stands on it is enlarged.
  const base = new THREE.Group()
  {
    const [E, up, wall] = [BLOCK.x1, onGround(TERRACE, 'y'), onGround(WALL_Z, 'z')]
    streets(base)
    base.add(
      slab(W + 0.88, E, Y, up, TOWN_Z0, wall, look.land), slab(W + 0.88, E, Y, up + 0.02, wall, wall + 0.035, C.stone),
      slab(W + 0.86, W + 0.9, Y, up + 0.02, TOWN_Z0, wall + 0.035, C.stone),
      slab(W + 0.9, E, Y, Y + 0.003, wall + 0.035, ROAD.z0 - 0.012, C.cobble), slab(W, W + 0.88, Y, Y + 0.004, TOWN_Z0, ROAD.z0, C.asphalt),
    )
    // The old harbour wall: courses of dressed stone under a coping.
    for (let row = 0; row < 7; row++) for (let x = W + (row % 2 ? 0.02 : 0.18); x < E - 0.1; x += 0.31) {
      base.add(chip(0.29, 0.08, 0.02, (row * 7 + Math.round(x * 13)) % 3 ? C.stone : C.rock, x + 0.14, Y - 0.06 - row * 0.092, TOWN_FRONT + 0.004))
    }
    // A park at the east end and a belt of trees along the back, where the town leaves off.
    const chance = rand(SEEDS[style] + 5)
    const kind = look.palms ? 'palm' : style === 'nordic' ? 'pine' : 'round'
    const edge = onGround(LAYOUT_E, 'x')
    for (let x = W + 1.1; x < E - 0.2; x += 0.2 + chance() * 0.2) base.add(plant(chance() < 0.7 ? 'round' : kind, x, up, -2.05 - chance() * 0.5, 0.2 + chance() * 0.12, chance))
    base.add(slab(edge + 0.35, E - 0.75, up, up + 0.004, -1.9, -1.1, C.leafLight))
    for (const [x0, x1, z0, z1] of [[edge + 0.4, E - 0.8, -1.86, -1.85], [edge + 0.4, E - 0.8, -1.15, -1.14], [edge + 0.4, edge + 0.41, -1.86, -1.14], [E - 0.81, E - 0.8, -1.86, -1.14], [(edge + E - 0.4) / 2 - 0.005, (edge + E - 0.4) / 2 + 0.005, -1.86, -1.14]]) {
      base.add(slab(x0, x1, up + 0.004, up + 0.006, z0, z1, C.white))
    }
    for (const x of [edge + 0.4, E - 0.8]) for (const z of [-1.62, -1.38]) base.add(cyl(0.005, 0.005, 0.09, C.white, x, up + 0.045, z, 6), chip(0.008, 0.008, 0.25, C.white, x, up + 0.09, -1.5))
    for (let x = edge + 0.1; x < E - 0.2; x += 0.32) base.add(plant(chance() < 0.5 ? kind : 'round', x, Y, -0.75 + (chance() - 0.5) * 0.25, 0.2 + chance() * 0.1, chance))
  }

  // Most windows have someone at home after dark; some come on later than others and a few stay dark.
  const home = rand(53)
  const glass = (w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh => {
    const who = home()
    return who < 0.28 ? chip(w, h, d, C.glass, x, y, z) : pane(w, h, d, x, y, z, who > 0.66)
  }
  const windows = (b: THREE.Group, w: number, y: number, z: number, count: number, shutters = false): void => {
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * w * 0.86
      b.add(chip(0.03, 0.036, 0.006, C.white, x, y, z), glass(0.018, 0.024, 0.009, x, y, z))
      if (shutters) for (const sx of [-0.02, 0.02]) b.add(chip(0.009, 0.034, 0.007, look.trim, x + sx, y, z))
    }
  }

  // Tall wharf house with its gable to the water.
  const wharf = (x: number, z: number, y: number, w: number, h: number, d = 0.2): void => {
    const b = new THREE.Group()
    const wall = pick(look.houses)
    const rise = w * 0.5
    const roof = prism([[-w / 2 - 0.014, 0], [0, rise], [w / 2 + 0.014, 0]], d + 0.02, pick(look.roofs), 0.008)
    const face = prism([[-w / 2 + 0.012, 0], [0, rise - 0.026], [w / 2 - 0.012, 0]], 0.012, wall, 0.003)
    roof.position.y = h
    face.position.set(0, h, d / 2 + 0.012)
    b.add(rbox(w, h, d, wall, 0, h / 2, 0, 0.012), roof, face)
    const floors = Math.max(1, Math.round((h - 0.06) / 0.066))
    for (let f = 0; f < floors; f++) windows(b, w, 0.085 + f * 0.066, d / 2, w > 0.17 ? 3 : 2)
    b.add(
      chip(0.03, 0.052, 0.008, look.door, (random() - 0.5) * w * 0.4, 0.026, d / 2 + 0.001),
      chip(0.024, 0.03, 0.008, C.timberDark, 0, h + rise * 0.3, d / 2 + 0.017),
      chip(0.008, 0.008, 0.05, C.timberDark, 0, h + rise * 0.62, d / 2 + 0.03),
      chip(0.024, 0.06, 0.024, C.brick, w * 0.24, h + rise * 0.5, -d * 0.2),
    )
    b.position.set(x, y, z)
    g.add(b)
  }

  // Low house with its ridge along the street.
  const cottage = (x: number, z: number, y: number, w: number, h: number, d = 0.15): void => {
    const b = new THREE.Group()
    const wall = pick(look.houses)
    const roof = prism([[-d / 2 - 0.014, 0], [0, d * 0.56], [d / 2 + 0.014, 0]], w + 0.024, pick(look.roofs), 0.008)
    roof.rotation.y = Math.PI / 2
    roof.position.y = h
    b.add(rbox(w, h, d, wall, 0, h / 2, 0, 0.012), roof)
    windows(b, w, h * 0.6, d / 2, w > 0.2 ? 3 : 2)
    b.add(
      chip(0.028, 0.048, 0.008, look.door, w * 0.3, 0.024, d / 2 + 0.001),
      chip(0.034, 0.034, 0.03, wall, -w * 0.18, h + d * 0.2, d * 0.3),
      glass(0.018, 0.02, 0.008, -w * 0.18, h + d * 0.2, d * 0.3 + 0.013),
      chip(0.024, 0.05, 0.024, C.brick, w * 0.26, h + d * 0.42, 0),
    )
    b.position.set(x, y, z)
    g.add(b)
  }

  // Flat-roofed house of the sunbelt: a white block with shutters, a roof terrace and sometimes a dome.
  const villa = (x: number, z: number, y: number, w: number, h: number, d = 0.2): void => {
    const b = new THREE.Group()
    const wall = pick(look.houses)
    b.add(rbox(w, h, d, wall, 0, h / 2, 0, 0.014), rbox(w + 0.014, 0.014, d + 0.014, C.white, 0, h + 0.002, 0, 0.005))
    const floors = Math.max(1, Math.round((h - 0.05) / 0.07))
    for (let f = 0; f < floors; f++) windows(b, w, 0.085 + f * 0.07, d / 2, 2, true)
    b.add(chip(0.03, 0.052, 0.008, look.door, 0, 0.026, d / 2 + 0.001))
    const awning = prism([[0, 0], [0.04, -0.02], [0, -0.004]], w * 0.7, pick(look.roofs), 0.002)
    awning.rotation.y = -Math.PI / 2
    awning.position.set(0, 0.07, d / 2)
    b.add(awning)
    const top = random()
    if (top < 0.3) {
      const dome = ball(w * 0.26, look.spire, 0, h + 0.008, 0)
      dome.scale.y = 0.8
      b.add(dome)
    } else if (top < 0.7) {
      b.add(rbox(w * 0.55, 0.07, d * 0.7, wall, -w * 0.18, h + 0.04, -d * 0.1, 0.012), glass(0.02, 0.026, 0.008, -w * 0.18, h + 0.045, d * 0.25 + 0.001))
    } else {
      b.add(cyl(0.02, 0.02, 0.03, C.cream, w * 0.2, h + 0.024, -0.03, 12), chip(0.05, 0.004, 0.05, pick(look.roofs), -w * 0.15, h + 0.05, 0.02))
      for (const [dx, dz] of [[-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02], [0.02, 0.02]]) b.add(chip(0.005, 0.04, 0.005, C.timber, -w * 0.15 + dx, h + 0.03, 0.02 + dz))
    }
    b.position.set(x, y, z)
    g.add(b)
  }

  const palm = (x: number, y: number, z: number, r: number): void => {
    const b = new THREE.Group()
    const height = r * 2.6
    const trunk = cyl(0.006, 0.01, height, C.timber, 0, height / 2, 0, 8)
    trunk.rotation.z = (random() - 0.5) * 0.3
    b.add(trunk)
    for (let i = 0; i < 6; i++) {
      const turn = (i / 6) * Math.PI * 2 + random()
      const frond = ball(r * 0.62, i % 2 ? C.leaf : C.leafLight, Math.cos(turn) * r * 0.6, height - r * 0.12, Math.sin(turn) * r * 0.6)
      frond.scale.set(1, 0.3, 0.42)
      frond.rotation.set(0, -turn, -0.45, 'YXZ')
      b.add(frond)
    }
    b.position.set(x, y, z)
    g.add(b)
  }
  const tree = (x: number, y: number, z: number, r: number): void => {
    if (style === 'yokohama' && random() < 0.65) return put(sakura(r * 1.1, random), x, y, z)
    if (style === 'losangeles' && random() < 0.55) return put(fanPalm(r * 5.5, random), x, y, z)
    if (look.palms) return palm(x, y, z, r)
    if (random() < 0.35) {
      g.add(cyl(0.007, 0.01, 0.04, C.timber, x, y + 0.02, z, 8))
      for (let i = 0; i < 3; i++) g.add(cone(r * (1 - i * 0.24), r * 1.5, i % 2 ? C.weed : C.moss, x, y + 0.04 + r * (0.6 + i * 0.62), z, 10))
      return
    }
    g.add(
      cyl(0.008, 0.012, 0.06, C.timber, x, y + 0.03, z, 8),
      ball(r, C.leaf, x, y + 0.06 + r * 0.8, z),
      ball(r * 0.7, C.leafLight, x + r * 0.5, y + 0.06 + r * 0.5, z + 0.01),
      ball(r * 0.6, C.leafLight, x - r * 0.45, y + 0.06 + r * 1.2, z - 0.01),
    )
  }
  const person = (x: number, y: number, z: number): void => {
    g.add(cyl(0.008, 0.011, 0.03, pick(PEOPLE), x, y + 0.015, z, 8), ball(0.008, C.clay, x, y + 0.037, z))
  }
  const lampPost = (x: number, z: number): void => {
    g.add(cyl(0.005, 0.007, 0.16, C.iron, x, Y + 0.08, z, 8), chip(0.03, 0.008, 0.008, C.iron, x + 0.012, Y + 0.16, z), bulb(0.012, C.lampWarm, x + 0.026, Y + 0.152, z))
  }
  const parasol = (x: number, y: number, z: number, color: string): void => {
    g.add(cyl(0.003, 0.003, 0.07, C.white, x, y + 0.035, z, 6), cone(0.04, 0.022, color, x, y + 0.078, z, 12), cyl(0.014, 0.014, 0.004, C.white, x, y + 0.03, z, 10))
  }
  // A big wheel on the promenade. It turns.
  const fair = (x: number): void => {
    lot('landmarks')
    const { stand, wheel, hub } = bigWheel(0.165)
    put(stand, x, Y, -0.1)
    wheel.position.set(x, Y + hub, -0.1)
    spinners.push({ object: wheel, speed: 0.22 })
    loose.push(wheel)
  }
  const car = (x: number, z: number, color: string, turn = 0): void => {
    const b = new THREE.Group()
    b.add(rbox(0.075, 0.022, 0.04, color, 0, 0.02, 0, 0.008), rbox(0.04, 0.02, 0.036, C.glass, -0.004, 0.038, 0, 0.007), chip(0.036, 0.004, 0.038, color, -0.004, 0.049, 0))
    for (const wx of [-0.022, 0.022]) b.add(chip(0.016, 0.016, 0.044, C.rubber, wx, 0.01, 0))
    b.position.set(x, Y + 0.003, z)
    b.rotation.y = turn
    g.add(b)
  }

  // Brick warehouse between the gate and the town, with a sawtooth roof and a stack.
  const mill = new THREE.Group()
  mill.add(rbox(0.4, 0.15, 0.3, C.brick, 0, 0.075, 0, 0.012))
  for (let i = 0; i < 3; i++) {
    const tooth = prism([[-0.066, 0], [-0.066, 0.055], [0.066, 0]], 0.31, C.slate, 0.006)
    tooth.position.set(-0.133 + i * 0.133, 0.15, 0)
    mill.add(tooth, chip(0.006, 0.03, 0.26, C.glass, -0.2 + i * 0.133, 0.176, 0))
  }
  for (const x of [-0.11, 0.07]) mill.add(chip(0.07, 0.085, 0.008, C.timberDark, x, 0.044, 0.151), chip(0.076, 0.012, 0.01, C.cream, x, 0.092, 0.151))
  windows(mill, 0.4, 0.118, 0.15, 5)
  mill.add(cyl(0.02, 0.028, 0.3, C.brick, 0.15, 0.15, -0.08, 12), cyl(0.023, 0.023, 0.02, C.iron, 0.15, 0.305, -0.08, 12))
  mill.position.set(W + 0.25, Y, -0.98)
  g.add(mill)
  for (const [x, z, c] of [[W + 0.1, -0.76, C.teal], [W + 0.22, -0.76, C.cream], [W + 0.4, -0.76, C.berry]] as const) car(x, z, c)

  // Waterfront street. The square is left open in front of the stairs to the church.
  const SQUARE = { x0: 5.28, x1: 5.98 }
  const front = (x: number, w: number, h: number): void => {
    if (style === 'shanghai') return put(bundBlock(w + 0.03, h * 1.1 + 0.03, pick(look.houses), Math.floor(random() * 4)), x, Y, -0.59)
    if (style === 'yokohama') return put(machiya(w + 0.02, h * 0.75, random() < 0.25), x, Y, -0.59)
    if (style === 'rotterdam') return put(canalHouse(w, h * 1.2, pick(look.houses), Math.floor(random() * 3)), x, Y, -0.59)
    if (style === 'losangeles' && random() < 0.5) {
      return put(decoBlock(w + 0.02, h * 0.9, pick(look.houses), pick([C.teal, C.coral, C.signalYellow])), x, Y, -0.59)
    }
    return look.flat ? villa(x, -0.59, Y, w, h * 0.8) : wharf(x, -0.59, Y, w, h)
  }
  // Canal houses are narrow and stand wall to wall.
  const terraced = style === 'rotterdam'
  for (let x = W + 0.62; x < E - 1.0;) {
    const w = (0.16 + random() * 0.06) * (terraced ? 0.72 : 1)
    if (x + w > SQUARE.x0 && x < SQUARE.x1 + 0.34) {
      x = SQUARE.x1 + 0.34
      continue
    }
    lot('homes')
    front(x + w / 2, w, 0.17 + random() * 0.13)
    x += w + (terraced ? 0.006 : 0.035 + random() * 0.03)
  }

  lot(null)
  if (style === 'losangeles') {
    // The beach at the east end: a lifeguard tower, boards stood in the sand, parasols.
    g.add(slab(E - 0.95, E, Y, Y + 0.006, WALL_Z + 0.03, ROAD.z0 - 0.02, C.sand))
    lot('landmarks')
    put(lifeguardTower(C.paleBlue), E - 0.62, Y, -0.6)
    lot(null)
    ;[C.coral, C.signalYellow, C.teal, C.white].forEach((color, k) => put(surfboard(color), E - 0.4 + k * 0.035, Y, -0.6, 0.2 * k))
    for (let k = 0; k < 3; k++) parasol(E - 0.84 + k * 0.2, Y + 0.006, -0.5, [C.signalRed, C.teal, C.signalYellow][k])
  } else {
    // Boathouse at the east end, kept low so the windmill behind it shows.
    lot('landmarks')
    const shed = new THREE.Group()
    const shedRoof = prism([[-0.15, 0], [0, 0.06], [0.15, 0]], 0.22, look.roofs[0], 0.008)
    shedRoof.position.y = 0.09
    shed.add(
      rbox(0.27, 0.09, 0.2, look.flat ? C.white : C.faluRed, 0, 0.045, 0, 0.012), shedRoof,
      chip(0.13, 0.075, 0.008, C.timberDark, -0.03, 0.038, 0.101), glass(0.03, 0.03, 0.008, 0.09, 0.055, 0.101),
    )
    shed.position.set(E - 0.7, Y, -0.59)
    g.add(shed)
    const upturned = hull(0.16, 0.07, 0.022, 0.016, C.timberDark, C.paleBlue)
    upturned.rotation.x = Math.PI
    upturned.position.set(E - 0.42, Y + 0.03, -0.5)
    g.add(upturned, cyl(0.016, 0.016, 0.034, C.timber, E - 0.26, Y + 0.02, -0.56, 10), cyl(0.016, 0.016, 0.034, C.timber, E - 0.22, Y + 0.02, -0.54, 10))
    for (let k = 0; k < 4; k++) g.add(chip(0.03, 0.024, 0.03, k % 2 ? C.timber : C.orange, E - 0.3 + (k % 2) * 0.032, Y + 0.015 + Math.floor(k / 2) * 0.025, -0.47))
  }

  // Shanghai's tallest landmark stands here at the front, where the strip has room for its height.
  const pearl = (): THREE.Group => {
    const tower = pearlTower()
    tower.scale.setScalar(0.82)
    return tower
  }
  const halls: Partial<Record<Look, () => THREE.Group>> = {
    shanghai: pearl, yokohama: jackTower, rotterdam: linerOffice, losangeles: cityHall,
  }
  lot('landmarks')
  if (halls[style]) put(halls[style]!(), SQUARE.x1 + 0.16, Y, -0.59)
  else {
    // Town hall on the east side of the square, with its clock tower.
    const hall = new THREE.Group()
    const hallWall = look.flat ? C.cream : C.white
    const hip = prism([[-0.16, 0], [-0.09, 0.07], [0.09, 0.07], [0.16, 0]], 0.24, look.roofs[0], 0.008)
    hip.position.y = 0.19
    hall.add(rbox(0.28, 0.19, 0.22, hallWall, 0, 0.095, 0, 0.012), hip, rbox(0.08, 0.2, 0.08, hallWall, 0, 0.32, 0.07, 0.01))
    const hallCap = cone(0.062, 0.09, look.spire, 0, 0.465, 0.07, 4)
    hallCap.rotation.y = Math.PI / 4
    const dial = cyl(0.027, 0.027, 0.008, C.white, 0, 0.37, 0.111, 20)
    dial.rotation.x = Math.PI / 2
    hall.add(hallCap, dial, chip(0.004, 0.02, 0.004, C.iron, 0, 0.378, 0.116), chip(0.016, 0.004, 0.004, C.iron, 0.006, 0.37, 0.116))
    for (const x of [-0.09, 0, 0.09]) hall.add(chip(0.05, 0.07, 0.008, C.slate, x, 0.036, 0.111), chip(0.056, 0.012, 0.012, C.cream, x, 0.076, 0.111))
    windows(hall, 0.28, 0.13, 0.11, 4, look.flat)
    for (const x of [-0.17, 0.17]) {
      hall.add(cyl(0.003, 0.004, 0.2, C.white, x, 0.1, 0.14, 6), chip(0.04, 0.024, 0.003, x < 0 ? C.signalRed : C.signalBlue, x + 0.022, 0.186, 0.14))
    }
    hall.position.set(SQUARE.x1 + 0.16, Y, -0.59)
    g.add(hall)
  }

  // The square: stairs up to the terrace, then market stalls under striped awnings, a fountain and bunting.
  const cx = (SQUARE.x0 + SQUARE.x1) / 2
  lot(null)
  for (let i = 0; i < 5; i++) {
    g.add(chip(0.22, 0.014, 0.034, i % 2 ? C.cream : C.stone, cx + 0.04, Y + 0.008 + i * 0.016, WALL_Z + 0.12 - i * 0.022))
  }
  const stall = (x: number, z: number, a: string, b: string): void => {
    lot('market')
    g.add(chip(0.09, 0.006, 0.05, C.timber, x, Y + 0.03, z))
    for (const dx of [-0.04, 0.04]) g.add(chip(0.005, 0.07, 0.005, C.timber, x + dx, Y + 0.035, z - 0.02), chip(0.005, 0.05, 0.005, C.timber, x + dx, Y + 0.025, z + 0.022))
    for (let s = 0; s < 5; s++) {
      const stripe = chip(0.021, 0.004, 0.066, s % 2 ? a : b, x - 0.042 + s * 0.021, Y + 0.064, z)
      stripe.rotation.x = 0.3
      g.add(stripe)
    }
    for (let k = 0; k < 3; k++) g.add(ball(0.008, pick([C.orange, C.signalRed, C.leaf, C.signalYellow]), x - 0.025 + k * 0.025, Y + 0.038, z))
    person(x + 0.06, Y + 0.003, z - 0.03)
  }
  stall(SQUARE.x0 + 0.1, -0.47, C.signalRed, C.white)
  lot('market')
  g.add(
    cyl(0.07, 0.076, 0.022, C.stone, cx - 0.05, Y + 0.012, -0.54, 20),
    cyl(0.058, 0.058, 0.006, C.paleBlue, cx - 0.05, Y + 0.024, -0.54, 20),
    cyl(0.01, 0.014, 0.06, C.stone, cx - 0.05, Y + 0.045, -0.54, 10),
    ball(0.016, C.copper, cx - 0.05, Y + 0.082, -0.54),
  )
  person(cx + 0.06, Y + 0.003, -0.55)
  stall(SQUARE.x0 + 0.27, -0.46, C.signalBlue, C.white)
  stall(SQUARE.x1 - 0.12, -0.47, C.amber, C.cream)
  // Bunting from pole to pole over the whole square.
  lot('market')
  for (const x of [SQUARE.x0 + 0.02, SQUARE.x1 - 0.02]) g.add(cyl(0.005, 0.006, 0.24, C.white, x, Y + 0.12, -0.43, 8), ball(0.01, C.signalRed, x, Y + 0.245, -0.43))
  const flags = 13
  for (let k = 0; k < flags; k++) {
    const t = (k + 0.5) / flags
    const flag = prism([[-0.016, 0], [0.016, 0], [0, -0.036]], 0.004, [C.signalRed, C.signalYellow, C.signalBlue, C.white][k % 4], 0.001)
    flag.position.set(SQUARE.x0 + 0.02 + t * (SQUARE.x1 - SQUARE.x0 - 0.04), Y + 0.236 - Math.sin(t * Math.PI) * 0.035, -0.43)
    g.add(flag)
  }
  for (const [x, z] of [[cx - 0.2, -0.5], [cx + 0.2, -0.56]]) person(x, Y + 0.003, z)

  if (!famous) {
    // Upper row on the terrace, with the church above the stairs.
    lot('landmarks')
    const church = new THREE.Group()
    const nave = prism([[-0.1, 0], [0, 0.085], [0.1, 0]], 0.3, C.slate, 0.008)
    nave.rotation.y = Math.PI / 2
    nave.position.set(0.1, 0.15, 0)
    church.add(rbox(0.3, 0.15, 0.17, C.white, 0.1, 0.075, 0, 0.012), nave, rbox(0.12, 0.27, 0.12, C.white, -0.11, 0.135, 0.01, 0.012))
    if (look.flat) {
      const dome = ball(0.055, look.spire, -0.11, 0.3, 0.01)
      church.add(dome, rbox(0.14, 0.014, 0.14, C.white, -0.11, 0.272, 0.01, 0.005), ball(0.012, C.ochre, -0.11, 0.362, 0.01))
    } else {
      const spire = cone(0.082, 0.19, look.spire, -0.11, 0.365, 0.01, 4)
      spire.rotation.y = Math.PI / 4
      church.add(spire, ball(0.01, C.ochre, -0.11, 0.466, 0.01))
    }
    church.add(chip(0.034, 0.06, 0.008, look.door, -0.11, 0.03, 0.071), pane(0.03, 0.04, 0.008, -0.11, 0.2, 0.071))
    for (const x of [0.02, 0.1, 0.18]) church.add(pane(0.022, 0.06, 0.008, x, 0.085, 0.086), chip(0.028, 0.008, 0.01, C.slate, x, 0.118, 0.086))
    church.position.set(cx - 0.02, TERRACE, -0.98)
    g.add(church)

    for (let x = W + 0.68; x < E - 0.2;) {
      if (x > cx - 0.3 && x < cx + 0.36) {
        x = cx + 0.36
        continue
      }
      const w = 0.16 + random() * 0.07
      const kind = random()
      if (kind < 0.16) {
        lot('gardens')
        tree(x + 0.05, TERRACE, -0.98 + (random() - 0.5) * 0.1, 0.05 + random() * 0.02)
        x += 0.14
        continue
      }
      const h = 0.11 + random() * 0.05
      lot('homes')
      if (look.flat) villa(x + w / 2, -1.0, TERRACE, w, h, 0.17)
      else if (kind < 0.62) cottage(x + w / 2, -1.0, TERRACE, w + 0.04, h)
      else wharf(x + w / 2, -1.0, TERRACE, w, h + 0.02, 0.16)
      x += w + (kind < 0.62 && !look.flat ? 0.08 : 0.04) + random() * 0.03
    }
    // Along the terrace edge: a hedge, trees and a few gardens.
    for (let x = W + 0.62; x < E - 0.15; x += 0.3 + random() * 0.25) {
      if (x > cx - 0.14 && x < cx + 0.22) continue
      lot('gardens')
      if (random() < 0.55) tree(x, TERRACE, -0.8 + (random() - 0.5) * 0.04, 0.035 + random() * 0.015)
      else {
        g.add(rbox(0.16, 0.026, 0.03, C.moss, x, TERRACE + 0.013, -0.775, 0.01))
        for (let k = 0; k < 4; k++) g.add(ball(0.007, pick([C.pink, C.signalYellow, C.white, C.coral]), x - 0.06 + k * 0.04, TERRACE + 0.012, -0.845 + (k % 2) * 0.02))
      }
    }

    // Windmill on the terrace at the east end. Its sails turn.
    lot('landmarks')
    const millX = E - 0.42
    const tower = cyl(0.04, 0.06, 0.2, look.flat ? C.white : C.cream, millX, TERRACE + 0.1, -0.84, 16)
    const hat = cone(0.05, 0.06, look.roofs[0], millX, TERRACE + 0.23, -0.84, 16)
    g.add(tower, hat, chip(0.022, 0.036, 0.008, look.door, millX, TERRACE + 0.02, -0.782), pane(0.016, 0.02, 0.008, millX, TERRACE + 0.12, -0.792, true))
    const sails = new THREE.Group()
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group()
      arm.add(chip(0.006, 0.12, 0.006, C.timberDark, 0, 0.06, 0), chip(0.03, 0.085, 0.004, C.white, 0.017, 0.072, 0))
      arm.rotation.z = (i * Math.PI) / 2
      sails.add(arm)
    }
    sails.add(cyl(0.01, 0.01, 0.016, C.timberDark, 0, 0, 0, 8).rotateX(Math.PI / 2))
    const rotor = fuse(sails)
    rotor.position.set(millX, TERRACE + 0.2, -0.78)
    spinners.push({ object: rotor, speed: -0.5 })
    loose.push(rotor)

    // A bandstand by the water next to the port, and a big wheel on the promenade.
    lot('landmarks')
    const stand = new THREE.Group()
    stand.add(cyl(0.1, 0.106, 0.03, C.cream, 0, 0.015, 0, 8), cone(0.125, 0.075, look.roofs[0], 0, 0.185, 0, 8), ball(0.012, C.ochre, 0, 0.228, 0))
    for (let k = 0; k < 8; k++) {
      const turn = ((k + 0.5) / 8) * Math.PI * 2
      stand.add(cyl(0.005, 0.005, 0.125, C.white, Math.cos(turn) * 0.088, 0.09, Math.sin(turn) * 0.088, 6))
    }
    put(stand, W + 0.3, Y, -0.1)
    fair(cx + 1.12)
  }

  // The skylines of the famous harbours, west to east along the terrace.
  const windmill = (x: number, h: number, speed: number): void => {
    lot('landmarks')
    const { body, sails, hub } = towerMill(h)
    put(body, x, TERRACE, -0.88)
    sails.position.set(x, TERRACE + hub[0], -0.88 + hub[1])
    spinners.push({ object: sails, speed })
    loose.push(sails)
  }
  if (style === 'shanghai') {
    // Pudong: the three tall towers and glass between, with the Customs House above the stairs. The old town
    // keeps the east end.
    lot('landmarks')
    put(skyscraper(2, 0.3), W + 0.74, TERRACE, -1.0)
    lot('landmarks')
    put(skyscraper(4, 0.2), W + 0.93, TERRACE, -0.93)
    lot('landmarks')
    put(skyscraper(1, 0.36), W + 1.12, TERRACE, -1.03)
    lot('landmarks')
    put(skyscraper(0, 0.4), W + 1.36, TERRACE, -1.0)
    lot('landmarks')
    const customs = customsHouse()
    customs.scale.setScalar(0.62)
    put(customs, cx + 0.03, TERRACE, -0.97)
    lot('landmarks')
    put(pailou(), cx + 0.04, TERRACE, -0.775)
    lot('landmarks')
    put(skyscraper(5, 0.24), cx + 0.44, TERRACE, -1.03)
    lot('landmarks')
    put(skyscraper(3, 0.3), cx + 0.64, TERRACE, -0.98)
    lot('landmarks')
    put(skyscraper(6, 0.19), cx + 0.84, TERRACE, -1.04)
    lot('landmarks')
    put(shrine(C.ochre, C.timberDark), E - 0.98, TERRACE, -0.98)
    lot('landmarks')
    put(pagoda(4, C.cream, C.timberDark), E - 0.5, TERRACE, -0.92)
    for (const x of [W + 0.62, W + 1.0, cx + 0.3, cx + 1.02, E - 1.25, E - 0.74, E - 0.2]) {
      lot('gardens')
      tree(x, TERRACE, -0.8 + (random() - 0.5) * 0.04, 0.04 + random() * 0.012)
    }
    // Lane houses at the feet of the towers.
    for (const x of [W + 0.76, W + 1.18, W + 1.33, cx + 0.46, cx + 0.62, cx + 0.8]) {
      lot('homes')
      cottage(x, -0.82, TERRACE, 0.12, 0.07, 0.1)
    }
    lot('lamps')
    for (const [y, z] of [[0.2, -0.5], [0.17, -0.42]]) g.add(lanterns([SQUARE.x0 + 0.02, Y + y, z], [SQUARE.x1 - 0.02, Y + y, z], 12))
  }
  if (style === 'yokohama') {
    // The new waterfront to the west, the shrine behind its gate above the stairs, old streets and the big wheel.
    lot('landmarks')
    put(landmarkTower(0.38), W + 0.78, TERRACE, -1.0)
    lot('landmarks')
    put(waveTowers(), W + 1.1, TERRACE, -1.03)
    lot('landmarks')
    put(sailHotel(0.3), W + 1.4, TERRACE, -0.92)
    lot('landmarks')
    put(shrine(), cx - 0.02, TERRACE, -1.0)
    lot('landmarks')
    put(torii(0.17), cx + 0.04, TERRACE, -0.775)
    for (const side of [-0.13, 0.21]) put(stoneLantern(), cx + side, TERRACE, -0.78)
    lot('landmarks')
    put(pagoda(4, C.signalRed, C.slate), cx + 0.38, TERRACE, -0.98)
    for (let x = cx + 0.62; x < E - 0.85;) {
      const w = 0.17 + random() * 0.06
      lot('homes')
      put(machiya(w, 0.1 + random() * 0.04, random() < 0.2), x + w / 2, TERRACE, -1.0)
      x += w + 0.05
    }
    lot('landmarks')
    const { stand, wheel, hub } = bigWheel(0.165)
    put(stand, E - 0.42, TERRACE, -0.88)
    wheel.position.set(E - 0.42, TERRACE + hub, -0.88)
    spinners.push({ object: wheel, speed: 0.22 })
    loose.push(wheel)
    for (const x of [W + 0.6, W + 0.96, W + 1.24, cx - 0.3, cx + 0.56, cx + 0.9, cx + 1.24, E - 0.86]) {
      lot('gardens')
      put(sakura(0.045 + random() * 0.012, random), x, TERRACE, -0.79 + (random() - 0.5) * 0.03)
    }
    lot('gardens')
    put(carpPole(), cx + 0.24, Y, -0.62)
  }
  if (style === 'rotterdam') {
    // Along the dike: the cube houses, the mast, the great church, a row of gables, and two mills among the bulb fields.
    lot('landmarks')
    put(cubeHouses(3), W + 0.84, TERRACE, -0.95)
    lot('landmarks')
    put(euromast(0.4), W + 1.24, TERRACE, -1.02)
    lot('landmarks')
    put(greatChurch(), cx - 0.02, TERRACE, -0.98)
    for (let x = cx + 0.4; x < E - 1.35;) {
      const w = 0.12 + random() * 0.03
      lot('homes')
      put(canalHouse(w, 0.13 + random() * 0.05, pick(look.houses), Math.floor(random() * 3)), x + w / 2, TERRACE, -1.02)
      x += w + 0.006
    }
    windmill(E - 0.98, 0.25, -0.5)
    windmill(E - 0.42, 0.28, -0.42)
    for (const x of [W + 0.6, E - 0.7]) {
      lot('landmarks')
      const { mast, rotor, hub } = turbine(0.24)
      put(mast, x, TERRACE, -1.13)
      rotor.position.set(x, TERRACE + hub, -1.094)
      spinners.push({ object: rotor, speed: 1.3 })
      loose.push(rotor)
    }
    for (const [from, to] of [[W + 0.62, W + 1.0], [W + 1.04, cx - 0.2], [cx + 0.28, cx + 0.7], [cx + 0.74, E - 1.24]]) {
      lot('gardens')
      put(tulips(to - from, 0.08), (from + to) / 2, TERRACE, -0.775)
    }
  }
  if (style === 'losangeles') {
    // The hills behind the town with the sign on them, the observatory above the stairs, and the round tower.
    lot(null)
    for (const [x, w, h, tone] of [[E - 1.1, 0.8, 0.2, C.stone], [E - 0.35, 0.5, 0.15, C.moss], [W + 0.9, 0.5, 0.1, C.cobble]] as const) {
      const hill = ball(1, tone, x, TERRACE - 0.02, -1.1)
      hill.scale.set(w, h, 0.3)
      g.add(hill)
    }
    lot('landmarks')
    put(hillSign('HOLLYWOOD', 0.011), E - 1.1, TERRACE + 0.115, -0.9)
    lot('landmarks')
    put(observatory(), cx - 0.02, TERRACE, -0.98)
    lot('landmarks')
    put(recordTower(0.28), W + 1.3, TERRACE, -0.98)
    lot('homes')
    villa(W + 0.84, -0.98, TERRACE, 0.2, 0.12, 0.17)
    lot('homes')
    villa(cx + 0.46, -0.94, TERRACE, 0.18, 0.11, 0.17)
    for (const x of [W + 0.74, cx + 0.6, cx + 0.88]) {
      lot('homes')
      villa(x, -0.82, TERRACE, 0.13, 0.09, 0.1)
    }
    lot('landmarks')
    put(derrick(0.26), E - 0.36, TERRACE, -0.86)
    fair(cx + 1.12)
    for (const x of [W + 0.62, W + 1.08, cx - 0.32, cx + 0.3, cx + 0.72, E - 1.0, E - 0.66, E - 0.14]) {
      lot('gardens')
      put(fanPalm(0.2 + random() * 0.08, random), x, TERRACE, -0.79 + (random() - 0.5) * 0.04)
    }
  }

  // Along the street: lamps on both sides, benches, trees, cafés under parasols, people out walking, cars by the kerb.
  for (let x = W + 0.75; x < E - 0.5; x += 0.72) {
    lot('lamps')
    lampPost(x, -0.175)
    lampPost(x + 0.36, -0.436)
  }
  lot('lamps')
  for (let k = 0; k < 9; k++) {
    const x = W + 0.7 + k * 0.4
    g.add(cyl(0.004, 0.005, 0.05, C.iron, x, Y + 0.025, -0.022, 6), bulb(0.009, C.lampWarm, x, Y + 0.055, -0.022))
  }
  for (let x = W + 1.1; x < E - 0.6; x += 0.9 + random() * 0.3) {
    lot('promenade')
    g.add(chip(0.06, 0.006, 0.02, C.timber, x, Y + 0.02, -0.05), chip(0.06, 0.02, 0.005, C.timber, x, Y + 0.03, -0.062))
    for (const dx of [-0.024, 0.024]) g.add(chip(0.006, 0.02, 0.018, C.iron, x + dx, Y + 0.01, -0.05))
    for (let k = 0; k < 2; k++) person(x + 0.08 + random() * 0.14, Y + 0.003, -0.03 - random() * 0.13)
    lot('gardens')
    tree(x + 0.3, Y, -0.1, 0.04)
  }
  for (let i = 0; i < 3; i++) {
    lot('promenade')
    for (let k = 0; k < 3; k++) person(W + 0.7 + random() * (E - W - 1.3), Y + 0.003, -0.03 - random() * 0.13)
  }
  const cafe = (x: number, color: string): void => {
    lot('cafes')
    parasol(x, Y + 0.003, -0.455, color)
    person(x + 0.035, Y + 0.003, -0.44)
  }
  for (let k = 0; k < 3; k++) cafe(W + 0.95 + k * 0.11, k % 2 ? C.cream : C.signalRed)
  for (let k = 0; k < 3; k++) cafe(SQUARE.x1 + 0.5 + k * 0.11, k % 2 ? C.amber : C.teal)
  lot(null)
  for (let x = W + 1.5; x < E - 0.4; x += 0.5 + random() * 0.5) {
    if ((x > SQUARE.x0 - 0.1 && x < SQUARE.x1 + 0.1)) continue
    car(x, -0.445, pick([C.teal, C.cream, C.berry, C.amber, C.paleBlue, C.faluRed]))
  }

  if (style === 'shanghai') {
    for (let x = W + 0.75; x < E - 1.25; x += 0.72) {
      lot('lamps')
      g.add(lanterns([x, Y + 0.15, -0.175], [x + 0.72, Y + 0.15, -0.175], 9))
    }
  }
  if (style === 'yokohama') {
    for (let x = W + 1.3; x < E - 0.6; x += 1.1) {
      lot('lamps')
      put(stoneLantern(), x, Y, -0.21)
    }
  }
  if (style === 'rotterdam') {
    for (let x = W + 0.9; x < E - 0.6; x += 0.19 + random() * 0.5) {
      lot('promenade')
      put(bicycle(pick([C.signalRed, C.tealDeep, C.ochre, C.iron, C.signalBlue])), x, Y + 0.003, -0.2, (random() - 0.5) * 0.5)
    }
  }

  // The cats, each in a spot of its own.
  const cats: [x: number, y: number, z: number, turn: number, coat: string, marks: string, asleep: boolean][] = [
    [cx + 0.42, Y + 0.018, -0.03, 0.3, C.orange, C.cream, false],
    [W + 0.93, Y + 0.018, -0.028, -0.2, C.rubber, C.white, true],
    [cx + 0.27, TERRACE + 0.014, -0.7, 0.2, C.white, C.orange, false],
    [cx - 0.52, 0.077, 0.4, 0.5, C.steel, C.white, false],
    [W + 0.62, TERRACE + 0.014, -0.7, -0.3, C.ochre, C.timberDark, true],
    [E - 1.0, Y + 0.018, -0.03, -0.5, C.cream, C.timberDark, false],
    [W + 0.12, Y, -0.7, 0.4, C.timberDark, C.ochre, false],
    [E - 0.72, TERRACE + 0.014, -0.7, 0.1, C.slate, C.white, true],
  ]
  for (const [x, y, z, turn, coat, marks, asleep] of cats) {
    lot('cats')
    put(cat(coat, marks, asleep), x, y, z, turn)
  }
  lot(null)

  // The jetty: planks on piles, with the town's boats alongside.
  const jetty = cx - 0.55
  const pier = new THREE.Group()
  pier.add(rbox(0.1, 0.012, 0.44, C.timber, 0, 0.07, 0.2, 0.004), rbox(0.36, 0.012, 0.09, C.timber, 0, 0.07, 0.4, 0.004))
  for (let i = 0; i < 3; i++) pier.add(chip(0.1, 0.012, 0.03, C.timber, 0, 0.082 + i * 0.016, 0.03 - i * 0.022))
  for (const [x, z] of [[-0.04, 0.1], [0.04, 0.1], [-0.04, 0.26], [0.04, 0.26], [-0.16, 0.4], [0.16, 0.4], [-0.04, 0.42], [0.04, 0.42]]) {
    pier.add(cyl(0.01, 0.01, 0.62, C.timberDark, x, -0.23, z, 8))
  }
  pier.add(cyl(0.006, 0.008, 0.1, C.white, 0.16, 0.126, 0.42, 8), bulb(0.01, C.lampGreen, 0.16, 0.184, 0.42, 2))
  pier.position.set(jetty, 0, 0.001)
  g.add(pier)
  const boat = (x: number, z: number, turn: number, build: (b: THREE.Group) => void): void => {
    const inner = new THREE.Group()
    build(inner)
    inner.rotation.y = turn
    const object = new THREE.Group()
    object.add(fuse(inner))
    lot('jetty')
    object.position.set(x, 0, z)
    floaters.push({ object, x, z, span: 0.08 })
  }
  const fishing = (color: string) => (b: THREE.Group): void => {
    b.add(hull(0.3, 0.11, 0.04, 0.03, color, C.antifoul))
    b.add(
      rbox(0.07, 0.05, 0.07, C.white, -0.06, 0.075, 0, 0.012),
      pane(0.074, 0.018, 0.074, -0.06, 0.084, 0, true),
      chip(0.084, 0.008, 0.084, color, -0.06, 0.104, 0),
      cyl(0.004, 0.005, 0.14, C.timber, 0.03, 0.12, 0, 6),
      bar([0.03, 0.15, 0], [0.12, 0.09, 0], 0.003, C.timber, 5),
      chip(0.05, 0.02, 0.05, C.orange, 0.07, 0.06, 0),
      ball(0.012, C.signalRed, 0.125, 0.06, 0.03),
    )
  }
  const sailing = (b: THREE.Group): void => {
    b.add(hull(0.3, 0.09, 0.035, 0.03, C.white, C.navy))
    b.add(
      rbox(0.1, 0.02, 0.05, C.cream, -0.02, 0.055, 0, 0.008),
      cyl(0.004, 0.005, 0.3, C.timber, 0.03, 0.2, 0, 6),
      bar([0.03, 0.09, 0], [-0.13, 0.085, 0], 0.004, C.timber, 5),
      bar([0.02, 0.09, 0], [-0.12, 0.085, 0], 0.011, C.white, 8),
      chip(0.02, 0.014, 0.003, C.signalRed, 0.042, 0.34, 0),
    )
  }
  const rowing = (color: string) => (b: THREE.Group): void => {
    b.add(hull(0.16, 0.07, 0.022, 0.016, color, C.timberDark))
    b.add(chip(0.012, 0.006, 0.06, C.timber, -0.02, 0.03, 0), chip(0.012, 0.006, 0.055, C.timber, 0.03, 0.03, 0))
  }
  // Each harbour has its own craft among them: junks, a sailing barge, a pleasure boat, the old liner.
  const craft = (make: () => THREE.Group) => (b: THREE.Group): void => void b.add(make())
  const tall = style === 'shanghai' ? craft(() => junk(C.maroon)) : style === 'rotterdam' ? craft(barge) : sailing
  const small = style === 'shanghai' ? craft(() => junk(C.faluRed)) : style === 'yokohama' ? craft(pleasureBoat) : fishing(C.navy)
  boat(jetty - 0.13, 0.17, Math.PI / 2, fishing(look.houses[0]))
  boat(jetty + 0.13, 0.2, -Math.PI / 2, tall)
  boat(jetty + 0.32, 0.3, 0.2, rowing(C.paleBlue))
  boat(jetty - 0.42, 0.1, 0.05, fishing(C.tealDeep))
  if (style === 'losangeles') {
    boat(cx + 0.98, 0.2, 0, craft(liner))
    floaters[floaters.length - 1].span = 0.5
  } else {
    boat(cx + 0.5, 0.09, 0, rowing(C.ochre))
    boat(cx + 1.25, 0.12, 0.08, small)
    boat(cx + 1.75, 0.1, -0.05, tall)
  }

  // The mole at the harbour mouth, and the lighthouse on it.
  lot(null)
  const moleX = E - 0.42
  mole(base, onGround(moleX, 'x'), random)
  const light = new THREE.Group()
  light.add(cyl(0.1, 0.12, 0.14, C.concrete, 0, -0.03, 0))
  look.bands.forEach((c, i) => {
    const r0 = 0.07 - i * 0.008
    light.add(cyl(r0 - 0.008, r0, 0.09, c, 0, 0.085 + i * 0.09, 0, 28))
  })
  light.add(
    cyl(0.062, 0.062, 0.012, C.iron, 0, 0.406, 0, 28),
    new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 20), glow(C.lampWarm, 0.9)).translateY(0.44),
    cone(0.046, 0.05, look.cap, 0, 0.495, 0, 20),
    chip(0.022, 0.04, 0.008, look.door, 0, 0.06, 0.068),
  )
  light.position.set(moleX, 0.12, 0.2)
  g.add(light)
  const lamp = new THREE.Group()
  lamp.add(bulb(0.016, C.lampWhite, 0.036, 0, 0, 3))
  lamp.position.set(moleX, 0.56, 0.2)

  for (const one of lots) for (const object of [...one.still.children, ...one.loose]) enlarge(object)
  for (const { floaters } of lots) for (const floater of floaters) {
    enlarge(floater.object)
    Object.assign(floater, { x: floater.object.position.x, z: floater.object.position.z, span: floater.span * AFLOAT })
  }
  enlarge(lamp)
  lots[0].still.add(base)

  // Shares the things in each place out evenly over its steps. A few stand there from the first day.
  const steps = new Map<string, Step>()
  for (const place of [null, ...TOWN.map(({ id }) => id)]) {
    const here = lots.filter((one) => one.place === place)
    const given = place === 'homes' ? 2 : place === 'landmarks' && famous ? 1 : 0
    const most = TOWN.find(({ id }) => id === place)?.max ?? 0
    const sorted = here.map((one, i) => ({
      one, step: i < given || !most ? 0 : 1 + Math.floor(((i - given) * most) / Math.max(most, here.length - given)),
    }))
    for (let step = 0; step <= most; step++) {
      const mine = sorted.filter((item) => item.step === step).map((item) => item.one)
      const still = new THREE.Group()
      for (const one of mine) still.add(one.still)
      steps.set(`${place}${step}`, {
        place, step, still: fuse(still), loose: mine.flatMap((one) => one.loose),
        floaters: mine.flatMap((one) => one.floaters), spinners: mine.flatMap((one) => one.spinners),
      })
    }
  }
  return new Town(steps, lamp)
}

// The rocks at the harbour mouth, on which a lighthouse stands.
function mole(g: THREE.Group, x: number, random: () => number): void {
  const rock = new THREE.DodecahedronGeometry(1, 1)
  g.add(cyl(0.26, 0.3, 0.7, C.stone, x, -0.24, TOWN_FRONT + 0.12, 20))
  for (let i = 0; i < 54; i++) {
    const s = 0.07 + random() * 0.07
    const turn = random() * Math.PI
    const reach = 0.27 + random() * 0.1
    const stone = new THREE.Mesh(rock, mat(i % 3 ? C.stone : C.steel, 0.95))
    stone.position.set(x + Math.cos(turn) * reach * 1.1, -0.42 + random() * 0.46, TOWN_FRONT + 0.1 + Math.sin(turn) * reach)
    stone.scale.set(s, s * 0.75, s)
    stone.rotation.set(random() * 6, random() * 6, 0)
    stone.castShadow = stone.receiveShadow = true
    g.add(stone)
  }
}

// How the ground of a town with designs of its own lies: the row along the street, the terrace behind it, and the water
// the boats lie in. Things can be set down anywhere on these.
export const SITE = {
  front: { x0: 4.8, x1: 14.15, z0: -1.22, z1: -0.54 }, upper: { x0: 4.0, x1: 14.3, z0: -2.66, z1: -1.33 }, sea: { x0: 4.2, x1: 12.9, z0: 0.24, z1: 0.62 },
  // Kept clear: the steps up to the terrace.
  steps: { x: 9.42, w: 0.46 }, ground: QUAY_TOP + 0.003, terrace: 0.34, lighthouse: [13.62, 0.13, TOWN_FRONT + 0.12] as [number, number, number],
}

// The bare streets of such a town. Everything that stands in them is put there by `city.ts`.
export function townGround(): Town {
  const g = new THREE.Group()
  const { front, upper, steps, terrace } = SITE
  const [W, E, Y] = [TERMINAL_X1, BLOCK.x1, QUAY_TOP]
  const wall = -1.29
  const chance = rand(19)
  streets(g)
  g.add(
    slab(W, W + 0.86, Y, Y + 0.004, wall, ROAD.z0, C.asphalt), slab(W + 0.86, E, Y, Y + 0.003, wall, ROAD.z0 - 0.012, C.cobble),
    slab(W + 0.02, E, Y, terrace, TOWN_Z0, wall, C.sand), slab(W, E, Y, terrace + 0.03, wall, wall + 0.035, C.cream), slab(W, W + 0.03, Y, terrace + 0.03, TOWN_Z0, wall, C.cream),
    // Lanes of paler stone across the terrace and behind the front row.
    slab(upper.x0, E, terrace, terrace + 0.003, wall - 0.08, wall - 0.02, C.cobble), slab(front.x0, E, Y + 0.003, Y + 0.005, -1.27, -1.2, C.stone),
  )
  // Niches along the terrace wall, and flowers over the top of it.
  for (let x = W + 0.95; x < E - 0.2; x += 0.27) {
    if (Math.abs(x - steps.x) < steps.w / 2 + 0.05) continue
    g.add(chip(0.13, 0.12, 0.01, C.ochre, x, Y + 0.075, wall + 0.036))
    if (chance() < 0.5) for (let k = 0; k < 4; k++) g.add(ball(0.018 + chance() * 0.012, [C.berry, C.leaf, C.coral, C.leafLight][k], x - 0.05 + k * 0.035, terrace + 0.025 - (k % 2) * 0.02, wall + 0.035))
  }
  for (let i = 0; i < 8; i++) g.add(chip(steps.w - 0.08, 0.026, 0.045, i % 2 ? C.cream : C.stone, steps.x, Y + 0.013 + i * 0.025, wall + 0.24 - i * 0.03))
  for (const side of [-1, 1]) g.add(rbox(0.04, 0.24, 0.26, C.cream, steps.x + side * (steps.w / 2 - 0.02), Y + 0.12, wall + 0.12, 0.008))

  // The old warehouse between the gate and the town.
  const mill = new THREE.Group()
  mill.add(rbox(0.72, 0.3, 0.44, C.brick, 0, 0.15, 0, 0.014))
  for (let i = 0; i < 3; i++) {
    const tooth = prism([[-0.12, 0], [-0.12, 0.09], [0.12, 0]], 0.46, C.slate, 0.008)
    tooth.position.set(-0.24 + i * 0.24, 0.3, 0)
    mill.add(tooth)
  }
  for (const x of [-0.2, 0.14]) mill.add(chip(0.15, 0.14, 0.012, C.timberDark, x, 0.075, 0.222), chip(0.17, 0.018, 0.016, C.cream, x, 0.155, 0.222))
  for (let k = 0; k < 6; k++) mill.add(pane(0.06, 0.05, 0.01, -0.29 + k * 0.116, 0.235, 0.221, k % 2 === 0))
  mill.add(cyl(0.028, 0.045, 0.62, C.brick, 0.27, 0.31, -0.12, 14), cyl(0.034, 0.034, 0.03, C.iron, 0.27, 0.63, -0.12, 14))
  mill.position.set(W + 0.42, Y, -1.05)
  g.add(mill)

  // Cars along the kerb, trees between and behind the houses.
  const paints = [C.teal, C.cream, C.berry, C.amber, C.paleBlue, C.faluRed, C.white]
  for (let x = W + 1.1; x < E - 0.5; x += 0.18 + chance() * 0.5) if (Math.abs(x - steps.x) > 0.3) g.add(motor(paints[Math.floor(chance() * 7)], x, Y + 0.003, -0.462))
  for (let x = W + 1.0; x < E - 0.2; x += 0.3 + chance() * 0.3) {
    if (Math.abs(x - steps.x) > 0.35) g.add(plant(chance() < 0.4 ? 'palm' : 'round', x, Y, -1.12, 0.2 + chance() * 0.06, chance))
  }
  for (let x = W + 0.2; x < E; x += 0.16 + chance() * 0.16) g.add(plant(chance() < 0.25 ? 'palm' : 'round', x, terrace, -2.6 + chance() * 0.06, 0.24 + chance() * 0.16, chance))

  // Two jetties for the boats, and the rocks the lighthouse stands on.
  for (const x of [6.35, 9.95]) {
    g.add(rbox(0.13, 0.016, 0.42, C.timber, x, 0.09, TOWN_FRONT + 0.21, 0.005))
    for (const dx of [-0.055, 0.055]) for (const z of [0.1, 0.26, 0.4]) g.add(cyl(0.013, 0.013, 0.66, C.timberDark, x + dx, -0.2, TOWN_FRONT + z, 8))
  }
  mole(g, SITE.lighthouse[0], chance)

  const light = new THREE.Group()
  const bands = LOOKS.sunbelt.bands
  light.add(cyl(0.15, 0.17, 0.05, C.concrete, 0, 0.025, 0))
  bands.forEach((c, i) => light.add(cyl(0.095 - i * 0.012, 0.107 - i * 0.012, 0.14, c, 0, 0.12 + i * 0.14, 0, 28)))
  light.add(cyl(0.085, 0.085, 0.018, C.iron, 0, 0.62, 0, 28), new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 20), glow(C.lampWarm, 0.9)).translateY(0.67), cone(0.065, 0.07, C.signalBlue, 0, 0.745, 0, 20))
  const lighthouse = fuse(new THREE.Group().add(light))
  lighthouse.position.set(...SITE.lighthouse)
  const lamp = new THREE.Group().add(bulb(0.022, C.lampWhite, 0.05, 0, 0, 3))
  lamp.position.set(SITE.lighthouse[0], SITE.lighthouse[1] + 0.67, SITE.lighthouse[2])
  const only: Step = { place: null, step: 0, still: fuse(g), loose: [], floaters: [], spinners: [] }
  return new Town(new Map([['null0', only]]), lamp, new THREE.Group().add(lighthouse))
}

// A cat, sitting up or curled asleep. Bigger beside the people than a real one, or nobody would ever see it.
function cat(coat: string, marks: string, asleep: boolean): THREE.Group {
  const g = new THREE.Group()
  const body = ball(0.026, coat, 0, asleep ? 0.018 : 0.03, 0)
  body.scale.set(asleep ? 1.45 : 0.85, asleep ? 0.72 : 1.2, asleep ? 1 : 0.95)
  const [hx, hy, hz] = asleep ? [0.026, 0.026, 0.014] : [0, 0.07, 0.008]
  const head = ball(0.021, coat, hx, hy, hz)
  head.scale.set(1.12, 0.95, 1)
  g.add(body, head, ball(0.01, marks, hx, hy - 0.006, hz + 0.015))
  for (const side of [-1, 1]) {
    g.add(cone(0.009, 0.018, coat, hx + side * 0.013, hy + 0.022, hz, 8))
    if (!asleep) g.add(ball(0.0032, C.ink, side * 0.009, hy + 0.004, hz + 0.02), ball(0.008, marks, side * 0.011, 0.007, 0.02))
  }
  const curve: [number, number, number][] = asleep
    ? [[-0.034, 0.012, 0.006], [-0.022, 0.01, 0.026], [0.004, 0.009, 0.031]]
    : [[0.014, 0.01, -0.016], [0.036, 0.014, -0.008], [0.044, 0.04, -0.006]]
  for (let i = 0; i < 2; i++) g.add(bar(curve[i], curve[i + 1], 0.006, coat, 8), ball(0.006, i ? marks : coat, ...curve[i + 1]))
  return g
}
