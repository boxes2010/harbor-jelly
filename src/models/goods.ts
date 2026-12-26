import * as THREE from 'three/webgpu'
import { BLOCK, QUAY_TOP, TOWN_BACK, TERMINAL_X0, ball, bar, bulb, chip, cone, cyl, fuse, pane, prism, rbox, slab, torus } from '../kit'
import { GOODS, type GoodsId } from '../sim/game'
import { C } from '../style'
import type { Step } from './town'

const GROUND = QUAY_TOP + 0.006
// The plots of the goods yard, two by two west of the terminal. The front pair is kept low, so that the pair
// behind can be seen over it.
// The buildings are modelled on a small scale and enlarged as they are set down, until a car there is as long as
// one on the road and a storey as high as one in the town.
const GROWN = 1.75
const PLOT = { w: 1.02 * GROWN, d: 0.42 * GROWN }
const WEST = BLOCK.x0 + 1.15
const EAST = TERMINAL_X0 - 1.15
const FRONT = -0.5
const BACK = -1.32
export const PLOTS: Record<GoodsId, [x: number, z: number]> = {
  cars: [WEST, FRONT], medicine: [WEST, BACK], electronics: [EAST, BACK], luxury: [EAST, FRONT],
}
// The middle of the goods yard, where the camera goes to look at it.
export const GOODS_X = (WEST + EAST) / 2

// The ground of the yard before anything stands on it: four paved plots with painted corners, and a hedge along the back.
export function goodsGround(): THREE.Group {
  const g = new THREE.Group()
  for (const [x, z] of Object.values(PLOTS)) {
    const [x0, x1, z0, z1] = [x - PLOT.w / 2, x + PLOT.w / 2, z - PLOT.d / 2, z + PLOT.d / 2]
    g.add(slab(x0, x1, GROUND, GROUND + 0.004, z0, z1, C.cobble))
    for (const cx of [x0, x1]) for (const cz of [z0, z1]) {
      const [sx, sz] = [Math.sign(x - cx), Math.sign(z - cz)]
      g.add(
        chip(0.1, 0.002, 0.008, C.white, cx + sx * 0.06, GROUND + 0.005, cz + sz * 0.015),
        chip(0.008, 0.002, 0.08, C.white, cx + sx * 0.015, GROUND + 0.005, cz + sz * 0.05),
      )
    }
  }
  g.add(rbox(TERMINAL_X0 - BLOCK.x0 - 0.2, 0.04, 0.026, C.moss, (BLOCK.x0 + TERMINAL_X0) / 2, GROUND + 0.02, BLOCK.z0 + 0.03, 0.01))
  return g
}

const PAINTS = [C.signalRed, C.teal, C.cream, C.navy, C.amber, C.green, C.berry, C.paleBlue]
// A car standing across its bay, nose to the water.
function car(color: string, x: number, y: number, z: number, along = false): THREE.Group {
  const g = new THREE.Group()
  g.add(rbox(0.078, 0.022, 0.042, color, 0, 0.02, 0, 0.008), rbox(0.042, 0.02, 0.038, C.glass, -0.004, 0.038, 0, 0.007))
  g.add(chip(0.034, 0.004, 0.034, color, -0.004, 0.049, 0), chip(0.079, 0.004, 0.043, C.iron, 0, 0.0125, 0), chip(0.0025, 0.006, 0.03, C.steel, 0.0395, 0.019, 0))
  for (const dz of [-0.014, 0.014]) g.add(chip(0.003, 0.005, 0.008, C.enamel, 0.0385, 0.0245, dz), chip(0.003, 0.004, 0.008, C.signalRed, -0.0385, 0.0245, dz))
  for (const dx of [-0.024, 0.024]) g.add(chip(0.017, 0.017, 0.046, C.rubber, dx, 0.01, 0), chip(0.008, 0.008, 0.0475, C.gullGrey, dx, 0.01, 0))
  g.position.set(x, y, z)
  g.rotation.y = along ? 0 : -Math.PI / 2
  return g
}

function flag(color: string, x: number, y: number, z: number, h = 0.16): THREE.Object3D[] {
  return [cyl(0.003, 0.004, h, C.rope, x, y + h / 2, z, 6), chip(0.055, 0.034, 0.004, color, x + 0.03, y + h - 0.022, z)]
}

function solar(x: number, y: number, z: number): THREE.Mesh {
  const panel = chip(0.085, 0.006, 0.06, C.navy, x, y + 0.02, z)
  panel.rotation.x = 0.4
  return panel
}

// What each step adds, about the middle of its plot at ground level.
const BUILDINGS: Record<GoodsId, (() => THREE.Object3D[])[]> = {
  cars: [
    () => [
      rbox(0.38, 0.13, 0.2, C.white, -0.28, 0.065, -0.08, 0.01), rbox(0.41, 0.016, 0.23, C.slate, -0.28, 0.137, -0.08, 0.006),
      chip(0.36, 0.026, 0.008, C.signalBlue, -0.28, 0.112, 0.023),
      ...[-0.4, -0.31, -0.22].map((x) => pane(0.08, 0.07, 0.008, x, 0.05, 0.022)), chip(0.07, 0.08, 0.008, C.steel, -0.13, 0.042, 0.022),
    ],
    () => [-0.42, -0.31, -0.2].map((x, i) => car(PAINTS[i], x, 0.004, 0.1, true)),
    () => [0, 1, 2, 3, 4].map((i) => car(PAINTS[(i + 3) % 8], -0.02 + i * 0.066, 0.004, -0.15)),
    () => [0, 1, 2, 3, 4].map((i) => car(PAINTS[(i * 3 + 1) % 8], -0.02 + i * 0.066, 0.004, -0.04)),
    () => {
      // A car tower: open shelves with a car on each.
      const parts: THREE.Object3D[] = []
      for (const dx of [-0.055, 0.055]) for (const dz of [-0.035, 0.035]) parts.push(chip(0.01, 0.25, 0.01, C.steel, 0.42 + dx, 0.125, -0.12 + dz))
      for (let k = 0; k < 4; k++) {
        parts.push(chip(0.12, 0.007, 0.08, C.slate, 0.42, 0.012 + k * 0.062, -0.12))
        if (k < 4) parts.push(car(PAINTS[(k * 5 + 2) % 8], 0.42, 0.015 + k * 0.062, -0.12, true))
      }
      return [...parts, chip(0.13, 0.01, 0.09, C.signalBlue, 0.42, 0.262, -0.12)]
    },
    () => [
      // A transporter, loaded on both decks.
      rbox(0.07, 0.085, 0.066, C.signalRed, 0.4, 0.056, 0.1, 0.01), chip(0.008, 0.03, 0.054, C.glass, 0.436, 0.07, 0.1),
      chip(0.36, 0.008, 0.06, C.iron, 0.18, 0.024, 0.1), chip(0.36, 0.007, 0.06, C.iron, 0.18, 0.082, 0.1),
      ...[0.01, 0.35].flatMap((x) => [-0.028, 0.028].map((dz) => chip(0.008, 0.08, 0.006, C.iron, x, 0.06, 0.1 + dz))),
      ...[0.04, 0.1, 0.3, 0.4].map((x) => chip(0.026, 0.026, 0.068, C.rubber, x, 0.014, 0.1)),
      ...[0.07, 0.18, 0.29].flatMap((x, i) => [car(PAINTS[(i * 2 + 5) % 8], x, 0.026, 0.1, true), car(PAINTS[(i * 3) % 8], x, 0.084, 0.1, true)]),
    ],
    () => [
      rbox(0.24, 0.07, 0.16, C.white, -0.34, 0.18, -0.09, 0.01), rbox(0.26, 0.014, 0.18, C.signalBlue, -0.34, 0.221, -0.09, 0.005),
      ...[-0.41, -0.34, -0.27].map((x, i) => pane(0.052, 0.036, 0.006, x, 0.18, -0.008, i === 1)),
    ],
    () => [C.signalRed, C.signalYellow, C.teal].flatMap((color, i) => flag(color, -0.44 + i * 0.13, 0, 0.17, 0.19)),
  ],
  medicine: [
    () => [
      rbox(0.36, 0.2, 0.28, C.white, -0.31, 0.1, -0.02, 0.012), rbox(0.38, 0.016, 0.3, C.mint, -0.31, 0.206, -0.02, 0.006),
      ...[-0.42, -0.31].map((x) => chip(0.07, 0.08, 0.008, C.steel, x, 0.044, 0.122)),
      chip(0.018, 0.06, 0.008, C.buoyGreen, -0.19, 0.14, 0.123), chip(0.06, 0.018, 0.008, C.buoyGreen, -0.19, 0.14, 0.123),
    ],
    () => [-0.41, -0.31, -0.21].flatMap((x) => [
      rbox(0.075, 0.045, 0.09, C.steel, x, 0.237, 0.03, 0.006), cyl(0.026, 0.026, 0.01, C.iron, x, 0.263, 0.03, 14),
    ]),
    () => [
      rbox(0.22, 0.3, 0.26, C.white, 0, 0.15, -0.04, 0.012), rbox(0.24, 0.016, 0.28, C.mint, 0, 0.306, -0.04, 0.006),
      ...[0.07, 0.14].flatMap((y, k) => [-0.06, 0, 0.06].map((x, i) => pane(0.036, 0.034, 0.006, x, y, 0.092, (i + k) % 2 === 0))),
    ],
    () => [
      rbox(0.13, 0.11, 0.014, C.buoyGreen, 0, 0.235, 0.094, 0.01), chip(0.026, 0.08, 0.01, C.white, 0, 0.235, 0.103), chip(0.08, 0.026, 0.01, C.white, 0, 0.235, 0.103),
      bulb(0.008, C.lampGreen, -0.09, 0.322, 0.07), bulb(0.008, C.lampGreen, 0.09, 0.322, 0.07),
    ],
    () => [0.19, 0.29].flatMap((x) => [
      cyl(0.04, 0.04, 0.24, C.white, x, 0.13, 0.07, 18), ball(0.04, C.white, x, 0.25, 0.07), cyl(0.0415, 0.0415, 0.02, C.mint, x, 0.19, 0.07, 18),
    ]),
    () => [
      cyl(0.05, 0.05, 0.3, C.white, 0.24, 0.16, -0.09, 18), ball(0.05, C.white, 0.24, 0.31, -0.09), cyl(0.0515, 0.0515, 0.024, C.mint, 0.24, 0.25, -0.09, 18),
      bar([0.24, 0.2, -0.05], [0.1, 0.2, -0.05], 0.007, C.steel), bar([0.19, 0.06, 0.1], [0.29, 0.06, 0.1], 0.006, C.steel),
    ],
    () => [
      // Vans with a cross on the side, waiting to be loaded.
      ...[-0.42, -0.26].flatMap((x) => [
        rbox(0.1, 0.055, 0.05, C.white, x, 0.042, 0.17, 0.008), chip(0.024, 0.026, 0.052, C.glass, x + 0.038, 0.054, 0.17), chip(0.1, 0.008, 0.052, C.buoyGreen, x, 0.03, 0.17),
        ...[-0.03, 0.03].map((dx) => chip(0.018, 0.018, 0.054, C.rubber, x + dx, 0.011, 0.17)),
      ]),
    ],
    () => [
      rbox(0.13, 0.42, 0.24, C.white, 0.43, 0.21, -0.05, 0.012), rbox(0.145, 0.018, 0.255, C.mint, 0.43, 0.428, -0.05, 0.006),
      ...[0.08, 0.15, 0.22, 0.29].map((y, i) => pane(0.09, 0.03, 0.006, 0.43, y, 0.072, i % 2 === 0)),
      chip(0.016, 0.054, 0.008, C.buoyGreen, 0.43, 0.37, 0.072), chip(0.054, 0.016, 0.008, C.buoyGreen, 0.43, 0.37, 0.072),
    ],
  ],
  electronics: [
    () => [
      rbox(0.36, 0.19, 0.28, C.slate, -0.31, 0.095, -0.02, 0.012), rbox(0.37, 0.014, 0.29, C.iron, -0.31, 0.195, -0.02, 0.005),
      ...[0.06, 0.13].flatMap((y, k) => [-0.43, -0.35, -0.27, -0.19].map((x, i) => pane(0.062, 0.042, 0.006, x, y, 0.122, (i + k) % 2 === 0))),
      chip(0.35, 0.009, 0.008, C.signalYellow, -0.31, 0.172, 0.122),
    ],
    () => [
      cyl(0.004, 0.009, 0.24, C.steel, -0.44, 0.32, -0.08, 8), ...[0.28, 0.34, 0.4].map((y) => chip(0.05, 0.004, 0.004, C.steel, -0.44, y, -0.08)),
      bulb(0.008, C.lampRed, -0.44, 0.446, -0.08),
    ],
    () => [
      rbox(0.24, 0.29, 0.25, C.glass, 0.01, 0.145, -0.04, 0.012), rbox(0.25, 0.014, 0.26, C.iron, 0.01, 0.295, -0.04, 0.005),
      ...[0.06, 0.12, 0.18, 0.24].flatMap((y, k) => [-0.07, 0.01, 0.09].map((x, i) => pane(0.058, 0.034, 0.006, x, y, 0.087, (i + k) % 3 === 0))),
    ],
    () => {
      const dish = ball(0.055, C.white, 0.02, 0.37, -0.02)
      dish.scale.set(1, 1, 0.35)
      dish.rotation.x = -0.5
      return [cyl(0.008, 0.014, 0.06, C.steel, 0.02, 0.33, -0.05, 8), dish, bar([0.02, 0.37, -0.01], [0.02, 0.395, 0.04], 0.003, C.steel, 6), ball(0.007, C.signalRed, 0.02, 0.397, 0.044)]
    },
    () => [0.19, 0.26, 0.33].flatMap((x, i) => [
      rbox(0.055, 0.1, 0.06, C.iron, x, 0.05, 0.1, 0.006), chip(0.04, 0.004, 0.004, C.steel, x, 0.05, 0.132),
      bulb(0.005, i === 1 ? C.lampAmber : C.lampGreen, x - 0.012, 0.082, 0.132), bulb(0.005, C.lampGreen, x + 0.012, 0.082, 0.132),
    ]),
    () => [-0.35, -0.25, -0.17].flatMap((x) => [0.05, -0.05].map((z) => solar(x, 0.205, z))),
    () => {
      const dome = ball(0.095, C.paleBlue, 0.25, 0.08, -0.08)
      return [cyl(0.105, 0.11, 0.08, C.slate, 0.25, 0.04, -0.08, 24), dome, cyl(0.0975, 0.0975, 0.008, C.signalYellow, 0.25, 0.083, -0.08, 24)]
    },
    () => [
      rbox(0.13, 0.42, 0.2, C.iron, 0.43, 0.21, -0.06, 0.012), chip(0.09, 0.012, 0.16, C.signalYellow, 0.43, 0.427, -0.06),
      ...[0.06, 0.12, 0.18, 0.24, 0.3, 0.36].map((y, i) => pane(0.1, 0.03, 0.006, 0.43, y, 0.042, i % 3 === 0)),
      bulb(0.007, C.lampWhite, 0.38, 0.438, 0.02), bulb(0.007, C.lampWhite, 0.48, 0.438, 0.02),
    ],
  ],
  luxury: [
    () => {
      const roof = prism([[-0.17, 0], [0, 0.05], [0.17, 0]], 0.2, C.slate, 0.005)
      roof.position.set(0, 0.147, -0.07)
      return [
        rbox(0.36, 0.022, 0.26, C.stone, 0, 0.011, -0.05, 0.005), rbox(0.29, 0.12, 0.16, C.enamel, 0, 0.082, -0.09, 0.008), roof,
        ...[-0.13, -0.045, 0.045, 0.13].map((x) => cyl(0.011, 0.013, 0.118, C.white, x, 0.08, 0.02, 12)),
        chip(0.05, 0.08, 0.008, C.timberDark, 0, 0.062, -0.008),
      ]
    },
    () => [cyl(0.06, 0.066, 0.04, C.enamel, 0, 0.2, -0.09, 20), ball(0.06, C.signalYellow, 0, 0.22, -0.09), cone(0.008, 0.05, C.coinEdge, 0, 0.3, -0.09, 8)],
    () => [
      chip(0.056, 0.004, 0.13, C.signalRed, 0, 0.007, 0.135),
      ...[0.09, 0.14, 0.185].flatMap((z) => [-0.045, 0.045].flatMap((x) => [cyl(0.003, 0.004, 0.034, C.signalYellow, x, 0.02, z, 6), ball(0.006, C.signalYellow, x, 0.04, z)])),
    ],
    () => [-0.3, 0.3].flatMap((x) => [
      rbox(0.2, 0.09, 0.14, C.enamel, x, 0.047, -0.1, 0.008), rbox(0.215, 0.012, 0.155, C.slate, x, 0.097, -0.1, 0.004), chip(0.2, 0.008, 0.006, C.signalYellow, x, 0.08, -0.028),
      ...[-0.05, 0.05].map((dx) => pane(0.04, 0.045, 0.006, x + dx, 0.045, -0.029, dx > 0)),
    ]),
    () => [
      cyl(0.075, 0.08, 0.018, C.stone, -0.3, 0.012, 0.1, 24), cyl(0.064, 0.064, 0.005, C.waterBody, -0.3, 0.022, 0.1, 24),
      cyl(0.008, 0.012, 0.05, C.stone, -0.3, 0.045, 0.1, 10), cyl(0.028, 0.012, 0.012, C.stone, -0.3, 0.072, 0.1, 16), ball(0.012, C.signalYellow, -0.3, 0.086, 0.1),
    ],
    () => [
      rbox(0.17, 0.026, 0.046, C.rubber, 0.3, 0.023, 0.13, 0.009), rbox(0.11, 0.022, 0.042, C.glass, 0.29, 0.044, 0.13, 0.007), chip(0.112, 0.004, 0.043, C.rubber, 0.29, 0.056, 0.13),
      ...[-0.055, 0.055].map((dx) => chip(0.019, 0.019, 0.05, C.steel, 0.3 + dx, 0.011, 0.13)), ball(0.005, C.signalYellow, 0.382, 0.038, 0.13),
    ],
    () => [-0.42, -0.18, 0.18, 0.42].flatMap((x) => [
      cyl(0.004, 0.005, 0.03, C.timber, x, 0.015, 0.03, 6), cone(0.03, 0.07, C.moss, x, 0.06, 0.03, 14), cone(0.022, 0.05, C.leaf, x, 0.095, 0.03, 14), ball(0.007, C.signalYellow, x, 0.124, 0.03),
    ]),
    () => [-0.44, 0.44].flatMap((x) => [
      rbox(0.055, 0.03, 0.055, C.stone, x, 0.015, 0.15, 0.005), cyl(0.013, 0.016, 0.17, C.white, x, 0.115, 0.15, 14), rbox(0.04, 0.01, 0.04, C.signalYellow, x, 0.205, 0.15, 0.004),
      ball(0.022, C.signalYellow, x, 0.231, 0.15), bulb(0.006, C.lampWarm, x, 0.258, 0.15),
    ]),
  ],
}

// The finer work on each step: what makes a box a building. It comes with the step it belongs to.
const many = <T,>(n: number, make: (k: number) => T | T[]): T[] => Array.from({ length: n }, (_, k) => make(k)).flat() as T[]
const someone = (x: number, y: number, z: number, color: string, hat: string = C.clay): THREE.Object3D[] => [cyl(0.0052, 0.0074, 0.021, color, x, y + 0.0105, z, 8), ball(0.0054, C.clay, x, y + 0.026, z), cyl(0.0056, 0.0056, 0.003, hat, x, y + 0.03, z, 8)]
const shrub = (x: number, y: number, z: number, r = 0.013): THREE.Object3D[] => [rbox(r * 2, r, r * 1.6, C.cream, x, y + r / 2, z, 0.003), ball(r * 0.95, C.leaf, x - r * 0.3, y + r * 1.5, z), ball(r * 0.75, C.leafLight, x + r * 0.5, y + r * 1.4, z + r * 0.2)]
// A fan housing, a duct and a vent, for flat roofs.
const cooler = (x: number, y: number, z: number, w = 0.05): THREE.Object3D[] => [rbox(w, 0.026, 0.036, C.gullGrey, x, y + 0.013, z, 0.004), cyl(0.0125, 0.0125, 0.004, C.iron, x - w * 0.2, y + 0.027, z, 14), ...many(4, (k) => chip(w * 0.3, 0.0022, 0.002, C.steel, x + w * 0.24, y + 0.006 + k * 0.0048, z + 0.019))]
const parapet = (x: number, y: number, z: number, w: number, d: number, color: string): THREE.Object3D[] => [
  rbox(w, 0.014, 0.008, color, x, y, z + d / 2, 0.002), rbox(w, 0.014, 0.008, color, x, y, z - d / 2, 0.002), rbox(0.008, 0.014, d, color, x - w / 2, y, z, 0.002), rbox(0.008, 0.014, d, color, x + w / 2, y, z, 0.002),
]
const ladder = (x: number, y0: number, y1: number, z: number): THREE.Object3D[] => [
  ...[-0.007, 0.007].map((dx) => bar([x + dx, y0, z], [x + dx, y1, z], 0.0012, C.steel, 5)), ...many(Math.round((y1 - y0) / 0.014), (k) => chip(0.014, 0.0016, 0.0016, C.steel, x, y0 + 0.008 + k * 0.014, z)),
]
// A dock with a roller door: ribs across it, bumpers striped in black and yellow, a lamp above.
const dock = (x: number, z: number, color: string): THREE.Object3D[] => [
  rbox(0.082, 0.09, 0.006, color, x, 0.047, z - 0.001, 0.003), ...many(7, (k) => chip(0.068, 0.0032, 0.004, C.gullGrey, x, 0.012 + k * 0.0105, z + 0.005)),
  ...[-0.041, 0.041].flatMap((dx) => many(4, (k) => chip(0.008, 0.008, 0.01, k % 2 ? C.rubber : C.signalYellow, x + dx, 0.006 + k * 0.008, z + 0.005))),
  rbox(0.088, 0.006, 0.03, color, x, 0.096, z + 0.014, 0.002), bulb(0.0036, C.lampWarm, x, 0.091, z + 0.018),
]
const TRIMMINGS: Record<GoodsId, (() => THREE.Object3D[])[]> = {
  cars: [
    () => [
      // The showroom: a glass front between slim posts, a car turning inside the corner window, vents and a big tyre on the roof.
      ...many(6, (k) => rbox(0.007, 0.1, 0.012, C.cream, -0.452 + k * 0.0615, 0.05, 0.025, 0.002)), rbox(0.4, 0.007, 0.05, C.signalBlue, -0.28, 0.098, 0.045, 0.002),
      ...[-0.44, -0.28, -0.12].map((x) => bar([x, 0.099, 0.066], [x, 0.128, 0.022], 0.0014, C.steel, 5)), ...many(9, (k) => bulb(0.0026, C.lampWarm, -0.45 + k * 0.0425, 0.0925, 0.064)),
      ...parapet(-0.28, 0.149, -0.08, 0.4, 0.22, C.cream), ...cooler(-0.4, 0.145, -0.13), ...cooler(-0.19, 0.145, -0.14, 0.042),
      ...[-0.465, -0.095].flatMap((x) => shrub(x, 0, 0.05)), ...someone(-0.15, 0, 0.056, C.navy), ...someone(-0.34, 0, 0.062, C.coral),
      ...ladder(-0.086, 0.004, 0.15, -0.1), ...[-0.15, -0.09].map((z) => pane(0.006, 0.03, 0.036, -0.0895, 0.09, z)),
    ],
    () => many(4, (k) => [chip(0.003, 0.002, 0.07, C.white, -0.475 + k * 0.11, 0.0025, 0.1), cyl(0.0032, 0.0038, 0.018, C.signalYellow, -0.475 + k * 0.11, 0.009, 0.142, 8), ball(0.0036, C.white, -0.475 + k * 0.11, 0.019, 0.142)]),
    () => [
      ...many(6, (k) => chip(0.0026, 0.002, 0.095, C.white, -0.053 + k * 0.066, 0.0025, -0.15)),
      // A string of little flags over the rows of cars.
      ...[-0.06, 0.3].map((x) => cyl(0.0024, 0.0034, 0.1, C.white, x, 0.05, -0.095, 8)), ...many(12, (k) => {
        const t = (k + 0.5) / 12
        const flagOf = cone(0.0062, 0.013, PAINTS[k % 8], -0.06 + t * 0.36, 0.09 - Math.sin(t * Math.PI) * 0.018, -0.095, 3)
        flagOf.rotation.x = Math.PI
        flagOf.scale.z = 0.25
        return flagOf
      }),
    ],
    () => [...many(6, (k) => chip(0.0026, 0.002, 0.095, C.white, -0.053 + k * 0.066, 0.0025, -0.04)), ...someone(0.11, 0, 0.018, C.green), ...someone(0.126, 0, 0.022, C.white),
      // Charging posts at the head of each bay.
      ...many(5, (k) => [rbox(0.0085, 0.026, 0.007, C.white, -0.02 + k * 0.066, 0.013, 0.012, 0.002), bulb(0.0022, C.lampGreen, -0.02 + k * 0.066, 0.0225, 0.0165)])],
    () => [
      // The lift at the side of the car tower, its counterweight, and rails round every shelf.
      rbox(0.022, 0.29, 0.05, C.white, 0.492, 0.145, -0.12, 0.004), ...many(5, (k) => pane(0.004, 0.02, 0.026, 0.5045, 0.05 + k * 0.05, -0.12, k % 2 === 0)), rbox(0.044, 0.02, 0.06, C.slate, 0.485, 0.297, -0.12, 0.004),
      ...many(3, (k) => [chip(0.114, 0.0024, 0.0024, C.signalYellow, 0.42, 0.034 + (k + 1) * 0.062, -0.079), chip(0.114, 0.0024, 0.0024, C.steel, 0.42, 0.024 + (k + 1) * 0.062, -0.079)]),
      bar([0.366, 0.012, -0.084], [0.474, 0.074, -0.084], 0.0018, C.steel, 5), bar([0.474, 0.074, -0.084], [0.366, 0.136, -0.084], 0.0018, C.steel, 5), bar([0.366, 0.136, -0.084], [0.474, 0.198, -0.084], 0.0018, C.steel, 5),
      ...[0.36, 0.48].map((x) => bulb(0.004, C.lampAmber, x, 0.272, -0.082)), ...solar3(0.42, 0.262, -0.12),
    ],
    () => [chip(0.0045, 0.012, 0.05, C.white, 0.4375, 0.034, 0.1), ...[-0.022, 0.022].map((dz) => bulb(0.0034, C.lampWarm, 0.4385, 0.03, 0.1 + dz)), ...[-0.024, 0.024].map((dz) => cyl(0.0028, 0.0028, 0.05, C.steel, 0.366, 0.1, 0.1 + dz, 8)), chip(0.03, 0.006, 0.062, C.signalRed, 0.4, 0.102, 0.1), ...[-0.027, 0.027].map((dz) => bulb(0.003, C.lampRed, 0.001, 0.034, 0.1 + dz))],
    () => {
      // Upstairs: offices with a balcony, and a wheel as tall as a man on the roof.
      const wheel = torus(0.032, 0.011, C.rubber, -0.34, 0.272, -0.05)
      const hub = cyl(0.021, 0.021, 0.012, C.gullGrey, -0.34, 0.272, -0.05, 20)
      hub.rotation.x = Math.PI / 2
      return [wheel, hub, ...many(5, (k) => bar([-0.34, 0.272, -0.043], [-0.34 + Math.cos(k * 1.2566) * 0.021, 0.272 + Math.sin(k * 1.2566) * 0.021, -0.043], 0.003, C.white, 5)), chip(0.03, 0.012, 0.02, C.slate, -0.34, 0.231, -0.05),
        chip(0.24, 0.0024, 0.0024, C.white, -0.34, 0.172, 0.018), ...many(13, (k) => chip(0.0018, 0.022, 0.0018, C.white, -0.458 + k * 0.0197, 0.161, 0.018)), ...parapet(-0.34, 0.232, -0.09, 0.25, 0.17, C.white),
        ...[-0.45, -0.23].flatMap((x) => shrub(x, 0.147, 0.006, 0.009))]
    },
    () => many(3, (k) => [ball(0.005, C.coinEdge, -0.44 + k * 0.13, 0.193, 0.17), rbox(0.02, 0.008, 0.02, C.stone, -0.44 + k * 0.13, 0.004, 0.17, 0.002)]),
  ],
  medicine: [
    () => [
      ...dock(-0.42, 0.122, C.mint), ...dock(-0.31, 0.122, C.mint), ...parapet(-0.31, 0.219, -0.02, 0.37, 0.29, C.white),
      rbox(0.05, 0.075, 0.005, C.tealDeep, -0.19, 0.04, 0.121, 0.002), pane(0.034, 0.05, 0.004, -0.19, 0.044, 0.1245), rbox(0.066, 0.006, 0.034, C.mint, -0.19, 0.086, 0.137, 0.002),
      ...many(4, (k) => pane(0.03, 0.022, 0.004, -0.455 + k * 0.0585, 0.142, 0.1205, k % 2 === 0)), chip(0.365, 0.005, 0.003, C.mint, -0.31, 0.12, 0.121), chip(0.365, 0.005, 0.003, C.mint, -0.31, 0.17, 0.121),
      ...[-0.235, -0.145].flatMap((x) => shrub(x, 0, 0.14, 0.01)), ...someone(-0.2, 0, 0.158, C.white, C.white),
    ],
    () => [...[-0.41, -0.31, -0.21].flatMap((x) => [...many(5, (k) => chip(0.066, 0.0024, 0.002, C.gullGrey, x, 0.22 + k * 0.0068, 0.0765)), ...many(4, (k) => chip(0.0024, 0.002, 0.042, C.steel, x - 0.015 + k * 0.01, 0.2685, 0.03))]),
      bar([-0.41, 0.232, -0.03], [-0.21, 0.232, -0.03], 0.009, C.gullGrey, 12), bar([-0.41, 0.25, -0.075], [-0.21, 0.25, -0.075], 0.005, C.mint, 10), ...ladder(-0.128, 0.004, 0.21, 0.05)],
    () => [
      // The laboratory: fins between the windows, a glazed entrance, a garden on the roof.
      ...many(5, (k) => rbox(0.005, 0.2, 0.012, C.mint, -0.09 + k * 0.045, 0.125, 0.093, 0.0015)), rbox(0.09, 0.05, 0.02, C.glass, 0, 0.026, 0.1, 0.004), pane(0.07, 0.036, 0.004, 0, 0.024, 0.111), rbox(0.11, 0.006, 0.05, C.white, 0, 0.055, 0.118, 0.002),
      ...[-0.05, 0.05].map((x) => cyl(0.0024, 0.0024, 0.052, C.steel, x, 0.027, 0.138, 8)), ...parapet(0, 0.319, -0.04, 0.23, 0.27, C.white),
      ...many(6, (k) => ball(0.014, k % 2 ? C.leaf : C.leafLight, -0.08 + k * 0.032, 0.318, -0.13 + (k % 2) * 0.02)), rbox(0.2, 0.01, 0.05, C.timber, 0, 0.313, -0.12, 0.003), ...someone(0.03, 0, 0.15, C.white, C.white),
    ],
    () => [rbox(0.142, 0.122, 0.008, C.white, 0, 0.235, 0.091, 0.012), ...many(8, (k) => bulb(0.0028, C.lampGreen, Math.cos(k * 0.785) * 0.058, 0.235 + Math.sin(k * 0.785) * 0.047, 0.104))],
    () => [0.19, 0.29].flatMap((x, i) => [
      ...many(8, (k) => bar([x + Math.cos(k * 0.785) * 0.0405, 0.012, 0.07 + Math.sin(k * 0.785) * 0.0405], [x + Math.cos(k * 0.785) * 0.0405, 0.248, 0.07 + Math.sin(k * 0.785) * 0.0405], 0.0014, C.gullGrey, 4)),
      cyl(0.045, 0.047, 0.012, C.concrete, x, 0.006, 0.07, 18), cyl(0.0422, 0.0422, 0.006, C.mint, x, 0.09, 0.07, 18), ...ladder(x, 0.012, 0.25, 0.114), cyl(0.0045, 0.0045, 0.02, C.steel, x, 0.295, 0.07, 8), rbox(0.022, 0.03, 0.006, i ? C.signalYellow : C.buoyGreen, x, 0.052, 0.112, 0.002),
    ]),
    () => [...many(3, (k) => torus(0.052, 0.0024, C.gullGrey, 0.24, 0.08 + k * 0.08, -0.09).rotateX(Math.PI / 2)), bar([0.24, 0.355, -0.09], [0.24, 0.385, -0.09], 0.004, C.steel, 8), bulb(0.004, C.lampRed, 0.24, 0.389, -0.09), bar([0.14, 0.06, 0.1], [0.14, 0.02, 0.1], 0.004, C.mint, 8), torus(0.0085, 0.002, C.signalRed, 0.24, 0.062, 0.113), chip(0.11, 0.004, 0.03, C.steel, 0.17, 0.215, -0.05), ...many(5, (k) => chip(0.0014, 0.018, 0.0014, C.signalYellow, 0.122 + k * 0.024, 0.226, -0.036)), chip(0.1, 0.0018, 0.0018, C.signalYellow, 0.17, 0.235, -0.036)],
    () => [-0.42, -0.26].flatMap((x) => [chip(0.013, 0.004, 0.02, C.lampRed, x + 0.01, 0.072, 0.17), bulb(0.003, C.lampIce, x + 0.004, 0.0735, 0.17), chip(0.018, 0.005, 0.002, C.signalRed, x - 0.02, 0.048, 0.196), chip(0.005, 0.018, 0.002, C.signalRed, x - 0.02, 0.048, 0.196), bulb(0.0028, C.lampWarm, x + 0.0505, 0.034, 0.185), bulb(0.0028, C.lampWarm, x + 0.0505, 0.034, 0.155), chip(0.12, 0.002, 0.003, C.white, x, 0.002, 0.2)]),
    () => {
      // The tower: ribs of mint, a crown with a helicopter pad, trees at its foot.
      return [...[-0.055, 0.055].map((dx) => rbox(0.007, 0.4, 0.01, C.mint, 0.43 + dx, 0.21, 0.0715, 0.002)), ...many(4, (k) => rbox(0.112, 0.004, 0.012, C.gullGrey, 0.43, 0.06 + k * 0.07, 0.076, 0.001)),
        cyl(0.052, 0.046, 0.012, C.gullGrey, 0.43, 0.45, -0.05, 28), cyl(0.05, 0.05, 0.003, C.slate, 0.43, 0.457, -0.05, 28), chip(0.007, 0.002, 0.036, C.white, 0.419, 0.459, -0.05), chip(0.007, 0.002, 0.036, C.white, 0.441, 0.459, -0.05), chip(0.02, 0.002, 0.007, C.white, 0.43, 0.459, -0.05),
        ...many(8, (k) => bulb(0.0026, C.lampGreen, 0.43 + Math.cos(k * 0.785) * 0.049, 0.459, -0.05 + Math.sin(k * 0.785) * 0.049)), pane(0.06, 0.034, 0.004, 0.43, 0.022, 0.0715), rbox(0.08, 0.005, 0.034, C.mint, 0.43, 0.044, 0.088, 0.002), ...[0.375, 0.485].flatMap((x) => shrub(x, 0, 0.1, 0.012))]
    },
  ],
  electronics: [
    () => [
      ...many(5, (k) => rbox(0.006, 0.165, 0.014, C.iron, -0.47 + k * 0.08, 0.087, 0.125, 0.0015)), ...parapet(-0.31, 0.208, -0.02, 0.362, 0.282, C.iron), ...many(18, (k) => bulb(0.0022, C.lampIce, -0.475 + k * 0.0194, 0.183, 0.1245)),
      ...cooler(-0.22, 0.202, -0.12), ...cooler(-0.29, 0.202, -0.12), ...cooler(-0.36, 0.202, -0.12), rbox(0.056, 0.046, 0.018, C.iron, -0.31, 0.024, 0.128, 0.003), pane(0.044, 0.036, 0.004, -0.31, 0.022, 0.138), rbox(0.072, 0.005, 0.034, C.signalYellow, -0.31, 0.05, 0.138, 0.002),
      ...[-0.37, -0.25].flatMap((x) => shrub(x, 0, 0.146, 0.01)), ...someone(-0.34, 0, 0.168, C.navy, C.signalYellow),
    ],
    () => [...many(4, (k) => [bar([-0.448 + (k % 2) * 0.016, 0.205 + k * 0.05, -0.08], [-0.432 - (k % 2) * 0.016, 0.255 + k * 0.05, -0.08], 0.0015, C.steel, 4)]), ...[-0.47, -0.41].map((x) => bar([x, 0.203, -0.04], [-0.44, 0.36, -0.08], 0.001, C.iron, 4)), ...[0.3, 0.37].map((y) => { const d = ball(0.013, C.white, -0.428, y, -0.066); d.scale.z = 0.4; return d })],
    () => [
      ...many(4, (k) => rbox(0.248, 0.006, 0.012, C.iron, 0.01, 0.09 + k * 0.06, 0.089, 0.001)), ...many(4, (k) => rbox(0.005, 0.28, 0.01, C.steel, -0.108 + k * 0.0785, 0.145, 0.089, 0.001)), ...parapet(0.01, 0.306, -0.04, 0.245, 0.255, C.iron),
      ...cooler(-0.06, 0.302, -0.12, 0.044), ...many(6, (k) => bulb(0.0024, C.lampIce, -0.1 + k * 0.044, 0.3125, 0.0885)), ...someone(0.05, 0, 0.11, C.white, C.signalYellow),
    ],
    () => [...many(6, (k) => bar([0.02, 0.37, -0.012], [0.02 + Math.cos(k * 1.047) * 0.048, 0.375 + Math.sin(k * 1.047) * 0.042, 0.006 - Math.sin(k * 1.047) * 0.02], 0.0011, C.gullGrey, 4)), cyl(0.02, 0.024, 0.01, C.iron, 0.02, 0.306, -0.05, 14), ...[-0.075, 0.09].flatMap((x) => { const d = ball(0.019, C.white, x, 0.332, 0.03); d.scale.z = 0.4; d.rotation.x = -0.6; return [d, cyl(0.003, 0.004, 0.024, C.steel, x, 0.312, 0.022, 6)] })],
    () => [
      ...[0.19, 0.26, 0.33].flatMap((x) => [...many(6, (k) => chip(0.042, 0.0022, 0.002, C.slate, x, 0.022 + k * 0.0082, 0.1315)), chip(0.05, 0.006, 0.054, C.steel, x, 0.103, 0.1), cyl(0.009, 0.009, 0.005, C.gullGrey, x, 0.108, 0.1, 12)]),
      // Cable trays on posts from the racks to the hall.
      bar([0.19, 0.116, 0.085], [0.33, 0.116, 0.085], 0.0028, C.signalYellow, 6), bar([0.19, 0.116, 0.085], [0.14, 0.116, 0.02], 0.0028, C.signalYellow, 6), bar([0.19, 0.111, 0.092], [0.33, 0.111, 0.092], 0.0022, C.signalRed, 6),
      ...many(7, (k) => chip(0.012, 0.0018, 0.004, k % 2 ? C.signalYellow : C.rubber, 0.165 + k * 0.03, 0.002, 0.15)),
    ],
    () => [-0.35, -0.25, -0.17].flatMap((x) => [0.05, -0.05].flatMap((z) => [...many(3, (k) => { const line = chip(0.0014, 0.0012, 0.056, C.paleBlue, x - 0.021 + k * 0.021, 0.229, z); line.rotation.x = 0.4; return line }), ...[-0.03, 0.03].map((dx) => bar([x + dx, 0.203, z - 0.016], [x + dx, 0.232, z - 0.016], 0.0016, C.steel, 4))])),
    () => [...many(8, (k) => { const rib = torus(0.0955, 0.0016, C.white, 0.25, 0.08, -0.08); rib.rotation.y = (k / 8) * Math.PI; return rib }), torus(0.07, 0.0018, C.white, 0.25, 0.145, -0.08).rotateX(Math.PI / 2), cyl(0.006, 0.008, 0.012, C.signalYellow, 0.25, 0.18, -0.08, 10), bulb(0.0042, C.lampIce, 0.25, 0.19, -0.08), rbox(0.044, 0.05, 0.03, C.iron, 0.25, 0.026, 0.026, 0.004), pane(0.03, 0.036, 0.004, 0.25, 0.024, 0.042), ...many(6, (k) => pane(0.02, 0.02, 0.004, 0.25 + Math.sin(-1 + k * 0.4) * 0.1105, 0.05, -0.08 + Math.cos(-1 + k * 0.4) * 0.1105, k % 2 === 0))],
    () => [
      // The tower's screen, lit in colours, cooling fins down its flank and a crown of aerials.
      rbox(0.118, 0.006, 0.01, C.signalYellow, 0.43, 0.03, 0.044, 0.001), ...many(6, (k) => rbox(0.13, 0.0045, 0.01, C.slate, 0.43, 0.09 + k * 0.06, 0.042, 0.001)), ...many(12, (k) => rbox(0.008, 0.38, 0.004, C.slate, 0.4965, 0.205, -0.15 + k * 0.0165, 0.001)),
      ...many(5, (k) => cyl(0.0014, 0.002, 0.04 + (k % 3) * 0.018, C.steel, 0.39 + k * 0.02, 0.45, -0.1, 5)), ...many(14, (k) => bulb(0.0024, k % 3 ? C.lampIce : C.lampAmber, 0.3725, 0.04 + k * 0.0275, 0.0425)), ...many(14, (k) => bulb(0.0024, k % 3 ? C.lampIce : C.lampAmber, 0.4875, 0.04 + k * 0.0275, 0.0425)), bulb(0.004, C.lampRed, 0.43, 0.475, -0.1), ...[0.385, 0.475].flatMap((x) => shrub(x, 0, 0.07, 0.012)),
    ],
  ],
  luxury: [
    () => [
      // A temple of shopping: bases and capitals, teeth under the gable, display windows, steps and urns.
      ...[-0.13, -0.045, 0.045, 0.13].flatMap((x) => [rbox(0.03, 0.007, 0.03, C.cream, x, 0.0255, 0.02, 0.002), rbox(0.031, 0.008, 0.031, C.signalYellow, x, 0.135, 0.02, 0.002), torus(0.0125, 0.0024, C.cream, x, 0.032, 0.02).rotateX(Math.PI / 2)]),
      rbox(0.31, 0.01, 0.17, C.white, 0, 0.143, -0.06, 0.003), ...many(18, (k) => chip(0.007, 0.007, 0.007, C.cream, -0.145 + k * 0.01706, 0.1375, 0.028)), ball(0.013, C.signalYellow, 0, 0.169, 0.03), ...[-0.024, 0.024].map((x) => ball(0.0065, C.signalYellow, x, 0.16, 0.03)),
      ...[-0.088, 0.088].flatMap((x) => [rbox(0.05, 0.07, 0.006, C.signalYellow, x, 0.062, -0.0095, 0.002), pane(0.042, 0.061, 0.006, x, 0.062, -0.0075), ball(0.0072, x < 0 ? C.berry : C.violet, x, 0.045, -0.001), cone(0.0095, 0.022, x < 0 ? C.berry : C.violet, x, 0.033, -0.001, 10)]),
      rbox(0.4, 0.007, 0.29, C.cream, 0, 0.0035, -0.045, 0.002), ...many(3, (k) => rbox(0.15 - k * 0.012, 0.007, 0.02, C.cream, 0, 0.0035 + k * 0.007, 0.105 - k * 0.011, 0.002)), ...[-0.165, 0.165].flatMap((x) => [cyl(0.0085, 0.005, 0.016, C.signalYellow, x, 0.03, 0.062, 12), ball(0.0125, C.leaf, x, 0.045, 0.062), ball(0.006, C.coral, x + 0.005, 0.053, 0.067)]),
      ...[-0.068, 0.068].map((x) => bulb(0.0045, C.lampWarm, x, 0.1, 0.001)),
    ],
    () => [...many(12, (k) => pane(0.012, 0.024, 0.003, Math.cos(k * 0.5236) * 0.064, 0.2, -0.09 + Math.sin(k * 0.5236) * 0.064, k % 2 === 0).rotateY(Math.PI / 2 - k * 0.5236)), torus(0.0645, 0.004, C.white, 0, 0.221, -0.09).rotateX(Math.PI / 2), torus(0.067, 0.004, C.white, 0, 0.181, -0.09).rotateX(Math.PI / 2),
      ...many(6, (k) => { const rib = torus(0.0605, 0.0022, C.coinEdge, 0, 0.22, -0.09); rib.rotation.y = (k / 6) * Math.PI; return rib }), cyl(0.013, 0.015, 0.018, C.white, 0, 0.284, -0.09, 12), bulb(0.0056, C.lampWarm, 0, 0.292, -0.078)],
    () => [...[-0.045, 0.045].map((x) => bar([x, 0.034, 0.09], [x, 0.034, 0.185], 0.0016, C.berry, 5)), chip(0.044, 0.0045, 0.118, C.berry, 0, 0.0075, 0.135), ...someone(-0.064, 0, 0.1, C.maroon, C.signalYellow), ...someone(0.064, 0, 0.1, C.maroon, C.signalYellow), ...someone(0.006, 0.009, 0.14, C.violet, C.ochre), ...someone(-0.014, 0.009, 0.158, C.white, C.iron)],
    () => [-0.3, 0.3].flatMap((x) => [
      // The wings: striped awnings, a balustrade above, wall lamps and a doorway.
      ...[-0.05, 0.05].flatMap((dx) => many(5, (k) => { const strip = chip(0.0105, 0.003, 0.03, k % 2 ? C.enamel : C.berry, x + dx - 0.021 + k * 0.0105, 0.074, -0.016); strip.rotation.x = 0.5; return strip })),
      ...many(11, (k) => cyl(0.0022, 0.003, 0.014, C.white, x - 0.095 + k * 0.019, 0.11, -0.03, 6)), rbox(0.206, 0.004, 0.008, C.white, x, 0.119, -0.03, 0.0015), ...[-0.1, 0, 0.1].map((dx) => ball(0.0062, C.signalYellow, x + dx, 0.126, -0.03)),
      rbox(0.026, 0.05, 0.004, C.timberDark, x, 0.027, -0.0285, 0.001), ...[-0.022, 0.022].map((dx) => bulb(0.0034, C.lampWarm, x + dx, 0.05, -0.025)), ...[-0.085, 0.085].flatMap((dx) => shrub(x + dx, 0, -0.012, 0.009)), ...[-0.05, 0.05].map((dx) => ball(0.0066, dx < 0 ? C.signalYellow : C.teal, x + dx, 0.034, -0.0225)),
    ]),
    () => [...many(8, (k) => bar([-0.3, 0.08, 0.1], [-0.3 + Math.cos(k * 0.785) * 0.045, 0.028, 0.1 + Math.sin(k * 0.785) * 0.045], 0.0014, C.waterSurface, 4)), torus(0.072, 0.005, C.white, -0.3, 0.022, 0.1).rotateX(Math.PI / 2), ...many(8, (k) => ball(0.0052, C.signalYellow, -0.3 + Math.cos(k * 0.785 + 0.39) * 0.072, 0.03, 0.1 + Math.sin(k * 0.785 + 0.39) * 0.072)), ...[-0.39, -0.21].flatMap((x) => [rbox(0.03, 0.005, 0.011, C.timber, x, 0.0125, 0.16, 0.001), rbox(0.026, 0.01, 0.008, C.iron, x, 0.005, 0.16, 0.001)])],
    () => [...[-0.017, 0.017].flatMap((dz) => [bulb(0.0032, C.lampWarm, 0.3855, 0.026, 0.13 + dz), bulb(0.0026, C.lampRed, 0.2145, 0.027, 0.13 + dz)]), chip(0.004, 0.014, 0.018, C.steel, 0.3865, 0.025, 0.13), chip(0.172, 0.003, 0.048, C.signalYellow, 0.3, 0.03, 0.13), ...someone(0.3, 0, 0.172, C.iron, C.iron)],
    () => [-0.42, -0.18, 0.18, 0.42].flatMap((x) => [rbox(0.034, 0.018, 0.034, C.enamel, x, 0.009, 0.03, 0.003), chip(0.036, 0.003, 0.036, C.signalYellow, x, 0.0175, 0.03), ...many(5, (k) => ball(0.0042, [C.coral, C.white, C.berry][k % 3], x + Math.cos(k * 1.257) * 0.024, 0.05 + (k % 2) * 0.012, 0.03 + Math.abs(Math.sin(k * 1.257)) * 0.02))]),
    () => [-0.44, 0.44].flatMap((x) => [torus(0.0145, 0.0022, C.signalYellow, x, 0.06, 0.15).rotateX(Math.PI / 2), torus(0.0145, 0.0022, C.signalYellow, x, 0.18, 0.15).rotateX(Math.PI / 2), ...many(4, (k) => ball(0.0058, C.cream, x + (k % 2 ? 0.022 : -0.022), 0.033, 0.15 + (k < 2 ? 0.022 : -0.022))), ...[-0.03, 0.03].map((dx) => bulb(0.0045, C.lampWarm, x + dx, 0.15, 0.156)), bar([x - 0.03, 0.15, 0.154], [x + 0.03, 0.15, 0.154], 0.0018, C.signalYellow, 5)]),
  ],
}
// Two small panels on the roof of the car tower.
function solar3(x: number, y: number, z: number): THREE.Object3D[] {
  return [-0.03, 0.03].map((dx) => {
    const panel = chip(0.05, 0.004, 0.05, C.navy, x + dx, y + 0.018, z)
    panel.rotation.x = 0.35
    return panel
  })
}

// Every step of the four buildings, for the town model to put up as they are bought.
export function goodsSteps(): Step[] {
  return GOODS.flatMap(({ id }) => BUILDINGS[id].map((parts, i) => {
    const still = new THREE.Group()
    still.add(...parts(), ...TRIMMINGS[id][i]())
    const [x, z] = PLOTS[id]
    // The town, which these are put up with, has been set back.
    still.position.set(x, GROUND + 0.004, z - TOWN_BACK)
    still.scale.setScalar(GROWN)
    return { place: id, step: i + 1, still: fuse(new THREE.Group().add(still)), loose: [], floaters: [], spinners: [] }
  }))
}
