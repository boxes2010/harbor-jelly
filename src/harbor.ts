import * as THREE from 'three/webgpu'
import {
  BLOCK, BOX, FOOT, GOODS_Z0, QUAY_TOP, QUAY_Z, SEABED, TERMINAL_X0, TERMINAL_X1, TOWN_FRONT, TOWN_Z0,
  ball, bar, bulb, chip, cone, cyl, fuse, pane, prism, rand, rbox, slab, torus,
} from './kit'
import { QUAY_CRANE, YARD_CRANE } from './models/cranes'
import { goodsGround, goodsSteps } from './models/goods'
import { gleam } from './gleam'
import { brickWarehouse, marineTower, sakura, stoneLantern } from './models/landmarks'
import { buildTown, townGround, type Floater, type Town } from './models/town'
import { PORTS, type Look, type PortDef } from './sim/game'
import { APRON_Z, BAY_Z, BERTH_X, BOLLARDS, GROUND_Y, LANE_EAST, LANE_WEST, TUG_QUAY } from './sim/layout'
import { AISLES, BLOCK_PITCH, YARD, YARD_SIZE } from './sim/yard'
import { artOf, type Art } from './malaga/art'
import { Inlay, submerge } from './malaga/art/inlay'
import { BANK, DIG } from './seabed'
import { COAST, LENGTHS, car, coast, farShore } from './shore'
import { C, FINISH } from './style'

export type { Floater }

// The colours of the ground and the harbour's own buildings, where a port has no art of its own.
const PLAIN: Art['skin'] = {
  sand: C.sand, under: C.clay, apron: C.concrete, joint: C.stone, road: C.asphalt, yard: C.asphalt, line: C.white,
  coping: C.concrete, edge: C.cream, house: C.cream, roof: C.slate, trim: C.signalBlue, shop: C.cream, vault: C.slate, door: C.signalBlue,
  tank: C.white, band: C.signalRed,
}

export interface Harbor {
  group: THREE.Group
  town: Town
  // The channel's buoys. The town's boats are the town's.
  floaters: Floater[]
  // The bottom of the channel, which goes down as it is dredged.
  dredge: (level: number) => void
  // The land across the water.
  far: THREE.Group
}

const LENGTH = BLOCK.x1 - BLOCK.x0
// About four stones and a dozen weed blades to every unit of seabed.
const STONES = Math.round(LENGTH * 7)
const WEEDS = Math.round(LENGTH * 4) * 5
const PAINT = 0.0015
const random = rand(7)

// A flat mark painted on the ground.
function paint(x0: number, x1: number, z0: number, z1: number, color: string, y = GROUND_Y): THREE.Mesh {
  return slab(x0, x1, y, y + PAINT, z0, z1, color)
}

function ground(g: THREE.Group, art: Art | null): void {
  const skin = art?.skin ?? PLAIN
  const { x0, x1, z0 } = BLOCK
  g.add(
    slab(x0, TERMINAL_X1, FOOT, QUAY_TOP, z0, QUAY_Z, skin.apron),
    slab(x0, TERMINAL_X0, FOOT, GROUND_Y, GOODS_Z0, z0, skin.yard),
    slab(TERMINAL_X1, x1, FOOT, QUAY_TOP, TOWN_Z0, TOWN_FRONT, C.stone),
    slab(x0, TERMINAL_X1, QUAY_TOP, GROUND_Y, z0, -0.69, skin.yard),
    slab(x0, TERMINAL_X1, QUAY_TOP, GROUND_Y, -0.69, -0.5, skin.road),
  )
  // The apron is cast in bays; the joints between them show.
  for (let x = x0 + 1.13; x < TERMINAL_X1; x += 1.13) g.add(paint(x - 0.004, x + 0.004, -0.5, -0.052, skin.joint, QUAY_TOP))

  // Quay wall: steel sheet piling under a concrete cap, coping stones along the edge.
  if (!art) for (let x = x0 + 0.07; x < TERMINAL_X1; x += 0.14) g.add(chip(0.075, 0.66, 0.024, C.steel, x, -0.26, QUAY_Z + 0.004))
  for (let x = x0; x < TERMINAL_X1 - 0.01; x += 1.85) {
    const length = Math.min(1.84, TERMINAL_X1 - x)
    g.add(rbox(length, 0.07, 0.034, skin.coping, x + length / 2, 0.104, QUAY_Z + 0.008, 0.008))
  }
  for (let x = x0; x < TERMINAL_X1 - 0.01; x += 0.6) {
    const length = Math.min(0.59, TERMINAL_X1 - x)
    g.add(rbox(length, 0.016, 0.054, skin.edge, x + length / 2, QUAY_TOP + 0.007, -0.022, 0.006))
  }
  g.add(paint(x0, TERMINAL_X1, -0.056, -0.046, C.signalYellow, QUAY_TOP + 0.0005))
  for (let x = BOLLARDS.x0; x < TERMINAL_X1; x += BOLLARDS.pitch) {
    g.add(
      cyl(0.013, 0.018, 0.03, C.iron, x, QUAY_TOP + 0.03, BOLLARDS.z, 12),
      cyl(0.021, 0.017, 0.012, C.signalYellow, x, QUAY_TOP + 0.05, BOLLARDS.z, 12),
    )
  }
  for (const berth of BERTH_X) {
    for (let x = berth - 1.4; x <= berth + 1.41; x += 0.35) {
      const fender = cyl(0.046, 0.05, 0.03, C.rubber, x, 0.05, QUAY_Z + 0.016, 16)
      fender.rotation.x = Math.PI / 2
      const boss = cyl(0.016, 0.016, 0.034, C.steel, x, 0.05, QUAY_Z + 0.016, 10)
      boss.rotation.x = Math.PI / 2
      g.add(fender, boss)
    }
    // A safety ladder at each end of the berth.
    for (const end of [-1.58, 1.58]) {
      for (const dx of [-0.02, 0.02]) g.add(chip(0.007, 0.24, 0.007, C.signalYellow, berth + end + dx, 0.02, QUAY_Z + 0.03))
      for (let y = -0.08; y < 0.13; y += 0.035) g.add(chip(0.04, 0.006, 0.006, C.signalYellow, berth + end, y, QUAY_Z + 0.03))
    }
  }
  if (!art) for (let x = x0 + 0.4; x < TERMINAL_X1; x += 0.5) {
    const crust = ball(0.02 + random() * 0.015, random() < 0.5 ? C.mussel : C.moss, x + random() * 0.3, -0.06 - random() * 0.15, QUAY_Z + 0.014)
    crust.scale.z = 0.4
    g.add(crust)
  }

  // Crane rails with a buffer at each end, and the yard road with its lane markings.
  for (const z of [QUAY_CRANE.waterside, QUAY_CRANE.landside]) {
    g.add(slab(TERMINAL_X0 + 0.2, TERMINAL_X1 - 0.2, QUAY_TOP, QUAY_TOP + 0.008, z - 0.012, z + 0.012, C.iron))
    for (const x of [TERMINAL_X0 + 0.2, TERMINAL_X1 - 0.2]) g.add(chip(0.03, 0.04, 0.05, C.signalYellow, x, QUAY_TOP + 0.02, z))
  }
  // Traffic goes west along the yard road and back east under the quay cranes. A broken line parts each
  // through lane from the bays beside it, and a yellow box marks every crossing, which is kept clear.
  const lines: [number, number][] = [[(BAY_Z + LANE_WEST) / 2, GROUND_Y], [(LANE_EAST + APRON_Z) / 2, QUAY_TOP]]
  for (const [z, y] of lines) {
    for (let x = TERMINAL_X0 + 0.3; x < TERMINAL_X1 - 0.9; x += 0.32) g.add(paint(x, x + 0.14, z - 0.004, z + 0.004, skin.line, y))
  }
  g.add(paint(TERMINAL_X0 + 0.2, TERMINAL_X1, -0.488, -0.482, skin.line), paint(TERMINAL_X0 + 0.2, TERMINAL_X1 - 0.9, -0.681, -0.676, skin.line))
  for (const aisle of AISLES) {
    for (const [from, to, y] of [[-0.585, -0.49, GROUND_Y], [-0.425, -0.325, QUAY_TOP]]) {
      for (const dx of [-0.37, 0.37]) g.add(paint(aisle + dx - 0.004, aisle + dx + 0.004, from, to, C.signalYellow, y))
      for (const z of [from, to]) g.add(paint(aisle - 0.37, aisle + 0.37, z - 0.004, z + 0.004, C.signalYellow, y))
      for (const dx of [-0.17, 0.17]) g.add(paint(aisle + dx - 0.05, aisle + dx + 0.05, (from + to) / 2 - 0.004, (from + to) / 2 + 0.004, C.signalYellow, y))
    }
  }
}

// A numeral painted on the apron at each berth. The same four serve every port.
const numerals: THREE.MeshStandardMaterial[] = []
function figure(berth: number): THREE.MeshStandardMaterial {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = C.signalBlue
  ctx.font = '900 96px "Helvetica Neue", Arial, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${berth + 1}`, 128, 68)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: FINISH.ground })
}
function numeral(berth: number, lift = 0.001): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), (numerals[berth] ??= figure(berth)))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(BERTH_X[berth], QUAY_TOP + lift, -0.15)
  mesh.receiveShadow = true
  return mesh
}

// Ground the city keeps along the back of the terminal, where another port would have yard blocks: a park
// behind a hedge, and at Yokohama the old brick warehouses and the tower by the water.
function cityside(g: THREE.Group, look: Look, from: number, to: number): void {
  const chance = rand(11 + from)
  const x0 = YARD.x0 + from * BLOCK_PITCH - 0.11
  const x1 = YARD.x0 + to * BLOCK_PITCH - 0.07 + YARD_SIZE.x
  const front = -0.7
  const put = (model: THREE.Object3D, x: number, z: number): void => {
    model.position.set(x, GROUND_Y + 0.005, z)
    g.add(model)
  }
  g.add(
    slab(x0, x1, GROUND_Y, GROUND_Y + 0.005, BLOCK.z0 + 0.02, front, C.grass),
    slab(x0, x1, GROUND_Y + 0.005, GROUND_Y + 0.007, front - 0.1, front - 0.04, C.cobble),
    rbox(x1 - x0, 0.024, 0.02, C.moss, (x0 + x1) / 2, GROUND_Y + 0.017, front, 0.008),
  )
  const length = x1 - x0
  if (look === 'yokohama' && length > 3) {
    g.add(slab(x0 + 0.15, x0 + 3.3, GROUND_Y + 0.005, GROUND_Y + 0.007, -1.16, front - 0.1, C.cobble))
    put(brickWarehouse(1.5), x0 + 1.0, -0.99)
    put(brickWarehouse(1.1), x0 + 2.6, -0.99)
  } else if (look === 'yokohama') {
    put(marineTower(0.44), x0 + 0.5, -1.0)
    g.add(
      cyl(0.09, 0.096, 0.02, C.stone, x0 + 1.3, GROUND_Y + 0.015, -0.95, 20), cyl(0.078, 0.078, 0.006, C.paleBlue, x0 + 1.3, GROUND_Y + 0.026, -0.95, 20),
      cyl(0.012, 0.016, 0.05, C.stone, x0 + 1.3, GROUND_Y + 0.045, -0.95, 10),
    )
  }
  for (let x = x0 + 0.15; x < x1 - 0.1; x += 0.3 + chance() * 0.25) {
    const cherry = look === 'yokohama'
    if (cherry) put(sakura(0.045 + chance() * 0.015, chance), x, front - 0.2 + (chance() - 0.5) * 0.05)
    else put(fuse(new THREE.Group().add(cyl(0.008, 0.012, 0.06, C.timber, 0, 0.03, 0, 8), ball(0.05, C.leaf, 0, 0.1, 0))), x, front - 0.2)
    if (chance() < 0.4) put(stoneLantern(), x + 0.12, front - 0.13)
  }
  for (let x = x0 + 0.5; x < x1 - 0.3; x += 0.9) {
    g.add(chip(0.06, 0.006, 0.02, C.timber, x, GROUND_Y + 0.026, front - 0.12), chip(0.06, 0.02, 0.005, C.timber, x, GROUND_Y + 0.036, front - 0.132))
  }
}

function terminal(g: THREE.Group, def: PortDef, skin: Art['skin']): void {
  const [first, last] = def.rules?.plots ?? [0, YARD.blocks - 1]
  const open = (block: number) => block >= first && block <= last
  if (first > 0) cityside(g, def.look, 0, first - 1)
  if (last < YARD.blocks - 1) cityside(g, def.look, last + 1, YARD.blocks - 1)
  // Yard blocks: a painted outline for every plot, rails for the yard cranes, a light mast in every aisle.
  for (let block = 0; block < YARD.blocks; block++) {
    if (!open(block)) continue
    const x0 = YARD.x0 + block * BLOCK_PITCH - 0.11
    const x1 = x0 + YARD_SIZE.x + 0.04
    for (const z of [-0.698, -1.118]) g.add(paint(x0, x1, z, z + 0.006, skin.line))
    for (const x of [x0, x1 - 0.006]) g.add(paint(x, x + 0.006, -1.112, -0.698, skin.line))
    g.add(slab(x0 - 0.05, x1 + 0.05, GROUND_Y, GROUND_Y + 0.004, YARD_CRANE.back - 0.008, YARD_CRANE.back + 0.008, C.iron))
  }
  for (let aisle = 0; aisle < YARD.blocks - 1; aisle++) {
    if (!open(aisle) || !open(aisle + 1)) continue
    const x = YARD.x0 + aisle * BLOCK_PITCH + YARD_SIZE.x - 0.09 + YARD.blockGap / 2
    g.add(
      cyl(0.008, 0.014, 0.44, C.steel, x, GROUND_Y + 0.22, -1.165, 8),
      rbox(0.11, 0.02, 0.03, C.steel, x, GROUND_Y + 0.44, -1.155, 0.006),
      chip(0.03, 0.03, 0.03, C.iron, x, GROUND_Y + 0.02, -1.165),
    )
    for (const dx of [-0.036, 0, 0.036]) g.add(bulb(0.011, C.lampWarm, x + dx, GROUND_Y + 0.426, -1.146))
  }

  // Terminal office with its control tower, and staff cars beside it.
  const office = new THREE.Group()
  office.add(
    rbox(0.36, 0.15, 0.2, skin.house, 0, 0.075, 0, 0.012),
    rbox(0.39, 0.016, 0.23, skin.roof, 0, 0.155, 0, 0.006),
    chip(0.07, 0.03, 0.06, C.steel, -0.09, 0.176, -0.03),
    chip(0.036, 0.056, 0.008, skin.trim, -0.02, 0.028, 0.101),
    chip(0.3, 0.012, 0.01, skin.trim, 0, 0.139, 0.101),
    rbox(0.08, 0.34, 0.08, skin.house, 0.2, 0.17, -0.04, 0.012),
    rbox(0.13, 0.05, 0.13, C.glass, 0.2, 0.36, -0.04, 0.014),
    rbox(0.15, 0.014, 0.15, skin.roof, 0.2, 0.392, -0.04, 0.005),
    cyl(0.003, 0.004, 0.08, C.rope, 0.2, 0.44, -0.04, 6),
    bulb(0.007, C.lampRed, 0.2, 0.484, -0.04),
  )
  for (const y of [0.05, 0.105]) {
    for (let i = 0; i < 5; i++) {
      if (y < 0.06 && i === 2) continue
      office.add(pane(0.034, 0.03, 0.006, -0.14 + i * 0.062, y, 0.1, (i + (y < 0.06 ? 1 : 0)) % 3 === 0))
    }
  }
  const dish = ball(0.022, C.white, 0.235, 0.41, -0.04)
  dish.scale.set(0.35, 1, 1)
  office.add(dish)
  office.position.set(3.47, GROUND_Y, -1.02)
  office.scale.setScalar(1.45)
  g.add(office)
  for (const [z, color] of [[-1.12, C.pink], [-1.02, C.teal], [-0.92, C.cream]] as const) g.add(car(color, 3.07, GROUND_Y, z))

  // The gate: a sign bridge over the road and a fence along the boundary with the town.
  // Trucks come in on the yard side and leave on the quay side.
  const gateX = TERMINAL_X1 - 0.03
  for (const z of [-0.72, -0.255]) g.add(rbox(0.024, 0.24, 0.024, C.white, gateX, GROUND_Y + 0.12, z, 0.006))
  g.add(
    rbox(0.03, 0.03, 0.49, C.white, gateX, GROUND_Y + 0.24, -0.4875, 0.008),
    chip(0.01, 0.045, 0.2, C.signalBlue, gateX + 0.014, GROUND_Y + 0.235, -0.4875),
    bulb(0.009, C.lampGreen, gateX + 0.02, GROUND_Y + 0.212, BAY_Z, 2),
    bulb(0.009, C.lampRed, gateX + 0.02, GROUND_Y + 0.212, -0.335, 2),
  )
  for (const [from, to] of [[BLOCK.z0 + 0.03, -0.74], [-0.235, -0.1]]) {
    g.add(rbox(0.008, 0.008, to - from, C.white, TERMINAL_X1, GROUND_Y + 0.05, (from + to) / 2, 0.003))
    g.add(rbox(0.008, 0.008, to - from, C.white, TERMINAL_X1, GROUND_Y + 0.028, (from + to) / 2, 0.003))
    for (let z = from; z <= to + 0.001; z += (to - from) / Math.round((to - from) / 0.09)) {
      g.add(chip(0.012, 0.064, 0.012, C.white, TERMINAL_X1, GROUND_Y + 0.032, z))
    }
  }

  // Service yard at the west end: the workshop, fuel tanks and spare gear.
  const west = TERMINAL_X0
  const shop = new THREE.Group()
  const vault = prism([[-0.27, 0], [-0.2, 0.07], [0, 0.1], [0.2, 0.07], [0.27, 0]], 0.36, skin.vault, 0.008)
  vault.position.y = 0.16
  shop.add(rbox(0.52, 0.16, 0.34, skin.shop, 0, 0.08, 0, 0.012), vault)
  for (const x of [-0.13, 0.11]) {
    shop.add(chip(0.16, 0.12, 0.008, skin.door, x, 0.062, 0.171))
    for (let k = 1; k < 5; k++) shop.add(chip(0.16, 0.004, 0.01, C.navy, x, k * 0.025, 0.171))
  }
  shop.add(chip(0.03, 0.05, 0.008, C.timberDark, 0.235, 0.027, 0.171), chip(0.42, 0.014, 0.01, C.signalYellow, 0, 0.142, 0.171))
  shop.position.set(west + 0.42, GROUND_Y, -0.98)
  g.add(shop)
  for (const x of [west + 0.86, west + 1.06]) {
    g.add(
      cyl(0.085, 0.085, 0.2, skin.tank, x, GROUND_Y + 0.1, -1.04, 20),
      cyl(0.087, 0.087, 0.024, skin.band, x, GROUND_Y + 0.14, -1.04, 20),
      cone(0.085, 0.03, skin.tank, x, GROUND_Y + 0.215, -1.04, 20),
      chip(0.008, 0.2, 0.008, C.steel, x + 0.06, GROUND_Y + 0.1, -0.975),
    )
  }
  g.add(rbox(0.44, 0.03, 0.012, C.concrete, west + 0.96, GROUND_Y + 0.015, -0.93, 0.004))
  g.add(rbox(BOX.l, 0.014, BOX.w, C.signalYellow, west + 0.9, GROUND_Y + 0.03, -0.8, 0.004), chip(0.05, 0.03, 0.04, C.iron, west + 0.9, GROUND_Y + 0.02, -0.8))
  for (let k = 0; k < 3; k++) {
    const tyre = torus(0.022, 0.011, C.rubber, west + 1.12, GROUND_Y + 0.012 + k * 0.021, -0.8)
    tyre.rotation.x = Math.PI / 2
    g.add(tyre)
  }
  // Tyre fenders along the stretch of quay where the tugs lie.
  for (let x = TUG_QUAY.x - 0.2; x < TUG_QUAY.x + 1.4; x += 0.4) {
    g.add(torus(0.032, 0.013, C.rubber, x, 0.05, QUAY_Z + 0.03), bar([x, 0.08, QUAY_Z + 0.03], [x, QUAY_TOP, QUAY_Z + 0.008], 0.003, C.rope, 5))
  }
}

function buoy(color: string, tall: boolean): THREE.Group {
  const g = new THREE.Group()
  g.add(cyl(0.035, 0.04, 0.05, color, 0, 0.01, 0, 18), cyl(0.037, 0.039, 0.012, C.white, 0, 0.022, 0, 18))
  if (tall) {
    g.add(cyl(0.012, 0.022, 0.1, color, 0, 0.08, 0, 12), bulb(0.01, C.lampGreen, 0, 0.14, 0, 2))
    for (const turn of [0, Math.PI / 2]) {
      const vane = chip(0.05, 0.03, 0.004, color, 0, 0.1, 0)
      vane.rotation.y = turn
      g.add(vane)
    }
  } else {
    g.add(ball(0.02, color, 0, 0.045, 0))
  }
  return fuse(g)
}

function seabed(group: THREE.Group, g: THREE.Group): void {
  const stones = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ color: C.rock, roughness: 0.95 }),
    STONES,
  )
  const m = new THREE.Matrix4()
  for (let i = 0; i < STONES; i++) {
    const s = 0.012 + random() * 0.025
    m.compose(
      new THREE.Vector3(BLOCK.x0 + 0.2 + random() * (LENGTH - 0.4), SEABED + s * 0.3, QUAY_Z + 0.06 + random() * 1.7),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(random() * 6, random() * 6, 0)),
      new THREE.Vector3(s, s * 0.6, s),
    )
    stones.setMatrixAt(i, m)
  }
  stones.receiveShadow = true
  group.add(stones)

  const weed = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.01, 1, 6),
    new THREE.MeshStandardMaterial({ roughness: 0.9 }),
    WEEDS,
  )
  const color = new THREE.Color()
  for (let i = 0; i < WEEDS; i++) {
    const tuft = Math.floor(i / 5)
    const tx = BLOCK.x0 + 0.3 + ((tuft * 0.618) % 1) * (LENGTH - 0.6)
    const tz = QUAY_Z + 0.5 + ((tuft * 0.377) % 1) * 1.3
    const hgt = 0.04 + random() * 0.08
    m.compose(
      new THREE.Vector3(tx + (random() - 0.5) * 0.05, SEABED + hgt / 2, tz + (random() - 0.5) * 0.05),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((random() - 0.5) * 0.4, 0, (random() - 0.5) * 0.4)),
      new THREE.Vector3(1, hgt, 1),
    )
    weed.setMatrixAt(i, m)
    weed.setColorAt(i, color.set(random() < 0.5 ? C.weed : C.leafLight))
  }
  group.add(weed)

  for (let i = 0; i * 2.05 < LENGTH - 1.5; i++) {
    const star = ball(0.02, i % 2 ? C.wrasse : C.coral, BLOCK.x0 + 1 + i * 2.05, SEABED + 0.004, 0.75 + ((i * 0.37) % 1) * 0.2)
    star.scale.y = 0.3
    g.add(star)
  }
  // Things lost overboard over the years.
  const lost = rbox(BOX.l, BOX.h, BOX.w, C.teal, -6.2, SEABED + 0.025, 0.93, 0.012)
  lost.rotation.set(0.25, 0.5, 0.12)
  const tyre = torus(0.03, 0.013, C.rubber, 1.6, SEABED + 0.012, 0.86)
  tyre.rotation.x = Math.PI / 2 - 0.2
  const anchor = new THREE.Group()
  anchor.add(chip(0.012, 0.09, 0.012, C.iron, 0, 0.045, 0), chip(0.07, 0.012, 0.012, C.iron, 0, 0.012, 0), torus(0.012, 0.004, C.iron, 0, 0.098, 0))
  anchor.position.set(-10.3, SEABED, 0.9)
  anchor.rotation.set(1.2, 0.4, 0.2)
  g.add(lost, tyre, anchor)
}

export function buildHarbor(def: PortDef): Harbor {
  const style = def.look
  const group = new THREE.Group()
  const still = new THREE.Group()
  const art = artOf(def.id)
  ground(still, art)
  terminal(still, def, art?.skin ?? PLAIN)
  still.add(goodsGround())
  // Everything on the bottom of the channel hangs from this.
  const bottom = new THREE.Group()
  const sand = art?.skin.sand ?? C.sand
  const floor = new THREE.Group()
  floor.add(slab(BLOCK.x0 - COAST, BLOCK.x1 + COAST, SEABED - 0.05, SEABED, QUAY_Z - 0.1, BANK.shelf - 0.02, sand))
  const { bank, land } = farShore(style, sand)
  group.add(bottom, bank, land)
  still.add(coast(style, art?.skin.coping ?? C.stone, art?.skin.yard ?? C.asphalt))
  if (art) {
    const wall = new Inlay('wall', QUAY_Z + 0.003)
    const front = new Inlay('wall', TOWN_FRONT + 0.003)
    const apron = new Inlay('floor', QUAY_TOP + 0.0004)
    const bed = new Inlay('floor', SEABED + 0.0006)
    const live = new THREE.Group()
    const sunk = new THREE.Group()
    art.wall(wall, BLOCK.x0, TERMINAL_X1)
    art.wall(front, TERMINAL_X1, BLOCK.x1)
    art.apron(apron)
    art.bed(bed, sunk, live)
    bottom.add(submerge(fuse(sunk, LENGTHS)), bed.build(true), live)
    group.add(wall.build(true), front.build(true), apron.build())
  } else seabed(bottom, floor)
  bottom.add(fuse(floor, LENGTHS))
  const fixed = fuse(still, LENGTHS)
  const shine = gleam(fixed, { floor: QUAY_TOP })
  if (shine) fixed.add(shine)
  group.add(fixed, ...BERTH_X.map((_, berth) => numeral(berth, art ? 0.004 : 0.001)))

  const town = def.city ? townGround() : buildTown(style, PORTS.filter((port) => port.look === style).indexOf(def))
  town.add(goodsSteps())
  group.add(town.group)
  const floaters: Floater[] = []
  const buoys: [THREE.Group, number][] = [
    [buoy(C.buoyGreen, true), -12.2], [buoy(C.signalYellow, false), -8.4], [buoy(C.signalYellow, false), -4.6],
    [buoy(C.buoyGreen, true), 2.4], [buoy(C.signalYellow, false), 5.2],
  ]
  for (const [object, x] of buoys) {
    group.add(object)
    // Out at the very edge, clear of the widest ship in the channel.
    object.scale.setScalar(0.8)
    floaters.push({ object, x, z: BLOCK.z1 - 0.025, span: 0.04 })
  }
  return { group, floaters, town, far: land, dredge: (level) => void (bottom.position.y = -level * DIG) }
}
