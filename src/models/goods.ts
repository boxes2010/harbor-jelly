import * as THREE from 'three/webgpu'
import { BLOCK, GOODS_Z0, QUAY_TOP, TERMINAL_X0, ball, bar, bulb, chip, cone, cyl, fuse, pane, prism, rbox, slab } from '../kit'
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
  g.add(rbox(TERMINAL_X0 - BLOCK.x0 - 0.2, 0.04, 0.026, C.moss, (BLOCK.x0 + TERMINAL_X0) / 2, GROUND + 0.02, GOODS_Z0 + 0.03, 0.01))
  return g
}

const PAINTS = [C.signalRed, C.teal, C.cream, C.navy, C.amber, C.green, C.berry, C.paleBlue]
// A car standing across its bay, nose to the water.
function car(color: string, x: number, y: number, z: number, along = false): THREE.Group {
  const g = new THREE.Group()
  g.add(rbox(0.078, 0.022, 0.042, color, 0, 0.02, 0, 0.008), rbox(0.042, 0.02, 0.038, C.glass, -0.004, 0.038, 0, 0.007))
  for (const dx of [-0.024, 0.024]) g.add(chip(0.017, 0.017, 0.046, C.rubber, dx, 0.01, 0))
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

// Every step of the four buildings, for the town model to put up as they are bought.
export function goodsSteps(): Step[] {
  return GOODS.flatMap(({ id }) => BUILDINGS[id].map((parts, i) => {
    const still = new THREE.Group()
    still.add(...parts())
    const [x, z] = PLOTS[id]
    still.position.set(x, GROUND + 0.004, z)
    still.scale.setScalar(GROWN)
    return { place: id, step: i + 1, still: fuse(new THREE.Group().add(still)), loose: [], floaters: [], spinners: [] }
  }))
}
