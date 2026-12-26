import * as THREE from 'three/webgpu'
import { BOX, QUAY_TOP, ball, bar, bulb, chip, cyl, fuse, rbox, torus, slight } from '../kit'
import { GROUND_Y } from '../sim/layout'
import { C } from '../style'

// Quay crane geometry the simulation relies on: where the rails are and where the boom hinges.
export const QUAY_CRANE = { waterside: -0.07, landside: -0.45, leg: 0.22, girder: 0.785, hinge: -0.03, top: 0.82 }

// Three generations of quay crane, told apart by what stands on top of the portal:
// 0 a single mast over a braced portal and a lattice boom, 1 a tall A-frame, 2 a heavy box boom under twin posts.
export const CRANE_FAMILIES = 3

export interface QuayCraneModel {
  frame: THREE.Group
  boom: THREE.Group
  // Where the forestay leaves the frame, and where it meets the boom, measured from the hinge.
  apex: THREE.Vector3
  hang: THREE.Vector3
}

const quayCranes = new Map<string, QuayCraneModel>()

type Point = [number, number, number]
// A thin rod. Cranes are made of hundreds, so they have few sides.
const rod = (a: Point, b: Point, r: number, color: string) => slight(bar(a, b, r, color, 5))
// A rail along x or z at a walkway's edge, with its posts.
function handrail(g: THREE.Group, a: Point, b: Point, color: string): void {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.07))
  for (const up of [0.017, 0.032]) g.add(rod([a[0], a[1] + up, a[2]], [b[0], b[1] + up, b[2]], 0.0016, color))
  for (let i = 0; i <= n; i++) {
    const [x, y, z] = a.map((v, k) => v + ((b[k] - v) * i) / n)
    g.add(rod([x, y, z], [x, y + 0.033, z], 0.0018, color))
  }
}
// A ladder in a cage, up the outer side of a leg. `out` is which way it faces along x.
function ladder(g: THREE.Group, x: number, y0: number, y1: number, z: number, out: number, color: string): void {
  for (const dz of [-0.011, 0.011]) g.add(rod([x, y0, z + dz], [x, y1, z + dz], 0.0016, color))
  for (let y = y0 + 0.012; y < y1; y += 0.02) g.add(rod([x, y, z - 0.011], [x, y, z + 0.011], 0.0013, color))
  for (let y = y0 + 0.09; y < y1; y += 0.07) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.015, 0.0013, 4, 9, Math.PI), torus(1, 1, color).material)
    hoop.rotation.set(Math.PI / 2, 0, out > 0 ? -Math.PI / 2 : Math.PI / 2)
    hoop.position.set(x, y, z)
    g.add(slight(hoop))
  }
}
// The wheels a crane runs on along its rail, under the foot of one leg.
function bogie(g: THREE.Group, x: number, y: number, z: number, frame: string): void {
  g.add(rbox(0.125, 0.018, 0.032, frame, x, y + 0.026, z, 0.006))
  for (const dx of [-0.045, -0.015, 0.015, 0.045]) {
    const wheel = cyl(0.0135, 0.0135, 0.028, C.iron, x + dx, y + 0.0135, z, 12)
    const hub = cyl(0.005, 0.005, 0.033, C.steel, x + dx, y + 0.0135, z, 7)
    wheel.rotation.x = hub.rotation.x = Math.PI / 2
    g.add(wheel, slight(hub))
  }
  for (const side of [-1, 1]) g.add(chip(0.012, 0.014, 0.018, C.signalYellow, x + side * 0.068, y + 0.022, z))
}
// Yellow and black, on whatever somebody might walk into.
function hazard(g: THREE.Group, x0: number, x1: number, y: number, z: number, h: number, d: number): void {
  const n = Math.round((x1 - x0) / 0.014)
  for (let i = 0; i < n; i++) g.add(slight(chip((x1 - x0) / n, h, d, i % 2 ? C.iron : C.signalYellow, x0 + ((i + 0.5) * (x1 - x0)) / n, y, z)))
}
// A floodlight in its housing, tilted at the ground.
function flood(g: THREE.Group, x: number, y: number, z: number): void {
  g.add(rbox(0.032, 0.02, 0.018, C.iron, x, y, z, 0.004), bulb(0.0095, C.lampWarm, x, y - 0.005, z + 0.007))
}

// What a crane carries besides its frame. Every one has ladders, walkways and a proper machinery house; each step of the
// drives adds to it. All of it keeps clear of the box and its way down between the legs.
function fitOut(f: THREE.Group, b: THREE.Group, family: number, color: string, rise: number, tier: number): void {
  const { waterside: WS, landside: LS, leg: SX } = QUAY_CRANE
  const [G, TOP] = [QUAY_CRANE.girder + rise, QUAY_CRANE.top + rise]
  const rail = C.white
  for (const z of [WS, LS]) for (const sx of [-1, 1]) {
    // Bolted plates where the legs meet the beams.
    for (const y of [TOP - 0.03, 0.43]) f.add(chip(0.062, 0.05, 0.05, color, sx * SX, y, z))
    for (const dy of [-0.014, 0.014]) for (const dx of [-0.018, 0.018]) f.add(slight(chip(0.006, 0.006, 0.0545, C.iron, sx * SX + dx, 0.43 + dy, z)))
    hazard(f, sx > 0 ? 0.166 : -0.25, sx > 0 ? 0.25 : -0.166, QUAY_TOP + 0.056, z, 0.0415, 0.0475)
  }
  ladder(f, -SX - 0.03, QUAY_TOP + 0.08, TOP + 0.02, LS, -1, rail)
  // The walkway round the top of the frame and along the girder.
  for (const side of [-1, 1]) {
    f.add(chip(0.022, 0.004, 0.36, C.steel, side * (SX + 0.026), TOP + 0.012, -0.26))
    handrail(f, [side * (SX + 0.035), TOP + 0.014, WS], [side * (SX + 0.035), TOP + 0.014, LS], rail)
    handrail(f, [side * 0.075, G + 0.016, LS - 0.02], [side * 0.075, G + 0.016, -0.66], rail)
    f.add(chip(0.024, 0.004, 0.2, C.steel, side * 0.064, G + 0.014, -0.56))
  }
  for (let z = -0.62; z < -0.06; z += 0.07) f.add(rod([-0.04, G - 0.012, z], [0.04, G - 0.012, z + 0.035], 0.004, color), rod([0.04, G - 0.012, z], [-0.04, G - 0.012, z + 0.035], 0.004, color))
  // The machinery house: ribs, louvres, a door, and ventilators on the roof.
  const w = family === 2 ? 0.26 : 0.2
  for (let k = 0; k < 7; k++) f.add(chip(0.005, 0.075, 0.176, C.rope, (k / 6 - 0.5) * (w - 0.02), 0.885, -0.57))
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) f.add(chip(0.005, 0.005, 0.06, C.slate, side * (w / 2 + 0.002), 0.868 + k * 0.012, -0.6))
    f.add(cyl(0.017, 0.02, 0.014, C.gullGrey, side * w * 0.26, 0.94, -0.6, 12), cyl(0.012, 0.012, 0.004, C.iron, side * w * 0.26, 0.949, -0.6, 10))
  }
  f.add(chip(0.034, 0.062, 0.005, color, w * 0.3, 0.878, -0.4835), chip(0.005, 0.005, 0.006, C.ochre, w * 0.3 + 0.01, 0.876, -0.481))
  handrail(f, [-w / 2, 0.934, -0.482], [w / 2, 0.934, -0.482], rail)
  flood(f, -0.14, TOP - 0.028, WS + 0.02)
  flood(f, 0.14, TOP - 0.028, WS + 0.02)
  // The boom has a walkway of its own, and stripes at the tip.
  const wide = family === 2 ? 0.062 : 0.064
  b.add(chip(0.02, 0.003, 0.56, C.steel, -wide, 0.016, 0.3))
  handrail(b, [-wide - 0.009, 0.017, 0.03], [-wide - 0.009, 0.017, 0.58], rail)
  for (let z = 0.05; z < 0.56; z += 0.08) {
    if (family === 2) b.add(chip(0.104, 0.044, 0.006, color, 0, 0, z))
    else b.add(rod([-0.04, -0.008, z], [0.04, -0.008, z + 0.04], 0.0042, color), rod([0.04, -0.008, z + 0.04], [-0.04, -0.008, z + 0.08], 0.0042, color))
  }
  hazard(b, -0.059, 0.059, 0, 0.6565, 0.03, 0.006)

  if (tier >= 1) {
    // Stairs up the landward side in flights, and trays of cable up the seaward legs.
    const flights = Math.round((TOP - 0.2) / 0.11)
    for (let k = 0; k < flights; k++) {
      const [y0, y1] = [QUAY_TOP + 0.08 + ((TOP - QUAY_TOP - 0.08) * k) / flights, QUAY_TOP + 0.08 + ((TOP - QUAY_TOP - 0.08) * (k + 1)) / flights]
      const [z0, z1] = k % 2 ? [LS + 0.11, LS + 0.02] : [LS + 0.02, LS + 0.11]
      for (const dx of [0.026, 0.05]) f.add(rod([SX + dx, y0, z0], [SX + dx, y1, z1], 0.0024, C.signalYellow))
      for (let s = 1; s < 6; s++) f.add(chip(0.024, 0.002, 0.012, C.steel, SX + 0.038, y0 + ((y1 - y0) * s) / 6, z0 + ((z1 - z0) * s) / 6))
      f.add(chip(0.032, 0.003, 0.03, C.steel, SX + 0.038, y1, z1), rod([SX + 0.051, y1, z1 - 0.012], [SX + 0.051, y1 + 0.03, z1 - 0.012], 0.0016, rail))
    }
    for (const sx of [-1, 1]) f.add(chip(0.006, TOP - 0.26, 0.018, C.slate, sx * (SX + 0.024), (TOP + 0.2) / 2, WS), chip(0.03, 0.05, 0.022, C.gullGrey, sx * (SX + 0.036), 0.3, WS))
  }
  if (tier >= 2) {
    // Rope sheaves over the hinge, and cable in loops under the walkway for the trolley to draw out.
    for (const x of [-0.024, 0, 0.024]) {
      const sheave = cyl(0.026, 0.026, 0.008, x ? C.iron : C.signalYellow, x, G + 0.045, WS + 0.01, 16)
      sheave.rotation.z = Math.PI / 2
      f.add(sheave)
    }
    f.add(chip(0.07, 0.012, 0.03, color, 0, G + 0.02, WS + 0.01))
    f.add(chip(0.008, 0.006, 0.3, C.steel, -0.076, G - 0.008, -0.25))
    for (let k = 0; k < 7; k++) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0024, 5, 8, Math.PI), torus(1, 1, C.iron).material)
      loop.rotation.set(Math.PI, Math.PI / 2, 0)
      loop.position.set(-0.076, G - 0.01, -0.13 - k * 0.04)
      f.add(loop)
    }
    // A wind gauge.
    f.add(rod([w * 0.4, 0.93, -0.5], [w * 0.4, 1.02, -0.5], 0.0018, C.white))
    for (let k = 0; k < 3; k++) f.add(ball(0.005, C.signalRed, w * 0.4 + Math.cos(k * 2.09) * 0.012, 1.02, -0.5 + Math.sin(k * 2.09) * 0.012))
  }
  if (tier >= 3) {
    // A glazed control room on the beam, a lift up the leg, coolers on the roof and lights along the boom.
    f.add(rbox(0.1, 0.055, 0.06, C.white, SX - 0.02, TOP + 0.052, LS + 0.05, 0.01), chip(0.104, 0.026, 0.05, C.glass, SX - 0.02, TOP + 0.056, LS + 0.05), chip(0.088, 0.026, 0.064, C.glass, SX - 0.02, TOP + 0.056, LS + 0.05), chip(0.112, 0.006, 0.072, color, SX - 0.02, TOP + 0.082, LS + 0.05))
    f.add(rbox(0.036, 0.06, 0.036, C.cream, -SX - 0.036, 0.36, WS - 0.045, 0.006), chip(0.038, 0.026, 0.026, C.glass, -SX - 0.036, 0.366, WS - 0.045), chip(0.006, TOP - 0.2, 0.012, C.steel, -SX - 0.024, (TOP + 0.2) / 2, WS - 0.045))
    for (const x of [-0.04, 0.04]) f.add(rbox(0.05, 0.022, 0.044, C.gullGrey, x, 0.945, -0.545, 0.005), cyl(0.014, 0.014, 0.005, C.iron, x, 0.957, -0.545, 10))
    for (let z = 0.08; z < 0.6; z += 0.1) b.add(bulb(0.0055, C.lampIce, wide - 0.004, 0.006, z))
  }
}

function buildQuayCrane(family: number, color: string, rise: number, tier: number): QuayCraneModel {
  const { waterside: WS, landside: LS, leg: SX } = QUAY_CRANE
  const GIRDER = QUAY_CRANE.girder + rise
  const TOP = QUAY_CRANE.top + rise
  const f = new THREE.Group()
  const sill = QUAY_TOP + 0.056
  const thick = family === 2 ? 0.05 : 0.04
  for (const z of [WS, LS]) {
    f.add(rbox(0.5, 0.04, 0.046, color, 0, sill, z, 0.01), rbox(0.48, 0.036, 0.036, color, 0, TOP, z, 0.008))
    for (const sx of [-SX, SX]) {
      bogie(f, sx, QUAY_TOP + 0.004, z, color)
      f.add(
        rbox(thick, TOP - sill, thick, color, sx, (TOP + sill) / 2, z, 0.009),
      )
    }
  }
  for (const sx of [-SX, SX]) {
    f.add(
      rbox(0.034, 0.034, 0.38, color, sx, 0.43, -0.26, 0.008),
      rbox(0.034, 0.034, 0.42, color, sx, TOP, -0.26, 0.008),
      bar([sx, 0.6, LS], [sx, TOP, -0.3], 0.011, color),
    )
  }
  f.add(rbox(0.44, 0.03, 0.03, color, 0, 0.43, WS, 0.007), rbox(0.44, 0.03, 0.03, color, 0, 0.43, LS, 0.007))

  // Backreach: the fixed half of the girder, carrying the machinery house.
  for (const sx of [-0.04, 0.04]) {
    f.add(rbox(0.022, 0.03, 0.64, color, sx, GIRDER, -0.35, 0.007), chip(0.016, 0.03, 0.016, color, sx, 0.803 + rise, WS), chip(0.016, 0.03, 0.016, color, sx, 0.803 + rise, LS))
  }
  const houseW = family === 2 ? 0.26 : 0.2
  f.add(
    rbox(houseW, 0.11, 0.17, family === 2 ? C.white : C.cream, 0, 0.865, -0.57, 0.014),
    rbox(houseW + 0.016, 0.014, 0.186, C.slate, 0, 0.927, -0.57, 0.005),
    chip(houseW + 0.004, 0.022, 0.174, color, 0, 0.835, -0.57),
    chip(houseW * 0.7, 0.026, 0.006, C.glass, 0, 0.885, -0.484),
  )

  let apex: THREE.Vector3
  if (family === 0) {
    apex = new THREE.Vector3(0, 1.13 + rise, WS)
    f.add(
      rbox(0.036, apex.y - TOP, 0.036, color, 0, (apex.y + TOP) / 2, WS, 0.008),
      chip(0.17, 0.02, 0.02, color, 0, 1.06 + rise, WS),
      bulb(0.01, C.lampRed, 0, apex.y + 0.012, WS),
      bar([-SX, sill, WS], [SX, 0.43, WS], 0.01, color),
      bar([SX, sill, WS], [-SX, 0.43, WS], 0.01, color),
      bar([-SX, 0.43, LS], [SX, TOP, LS], 0.01, color),
      bar([SX, 0.43, LS], [-SX, TOP, LS], 0.01, color),
    )
    for (const sx of [-0.04, 0.04]) f.add(bar([0, apex.y - 0.02, WS], [sx, 0.8 + rise, -0.66], 0.005, C.iron, 6))
  } else if (family === 1) {
    apex = new THREE.Vector3(0, 1.16 + rise, WS)
    for (const sx of [-1, 1]) {
      f.add(
        bar([sx * 0.19, TOP, WS], [sx * 0.012, apex.y, WS], 0.016, color, 10),
        bar([sx * 0.012, apex.y, WS], [sx * 0.1, TOP, LS], 0.012, color, 10),
      )
    }
    f.add(
      rbox(0.06, 0.04, 0.05, color, 0, apex.y, WS, 0.01),
      chip(0.2, 0.022, 0.022, color, 0, 0.99 + rise, WS),
      bulb(0.01, C.lampRed, 0, apex.y + 0.03, WS),
    )
  } else {
    apex = new THREE.Vector3(0, 1.05 + rise, WS)
    f.add(
      rbox(0.5, 0.07, 0.06, color, 0, TOP + 0.016, WS, 0.012),
      rbox(0.29, 0.03, 0.03, color, 0, apex.y, WS, 0.008),
      rbox(0.055, 0.13, 0.05, C.cream, -SX, 0.56, WS + 0.036, 0.01),
      chip(0.04, 0.03, 0.006, C.glass, -SX, 0.585, WS + 0.062),
    )
    for (const sx of [-0.12, 0.12]) {
      f.add(
        rbox(0.03, apex.y - TOP, 0.03, color, sx, (apex.y + TOP) / 2, WS, 0.008),
        bar([sx, apex.y, WS], [sx * 0.4, 0.8 + rise, -0.62], 0.005, C.iron, 6),
        bulb(0.009, C.lampRed, sx, apex.y + 0.024, WS),
      )
    }
  }

  // Boom: the half over the water, which lifts clear when no ship is alongside. Built from its hinge.
  const b = new THREE.Group()
  if (family === 2) {
    b.add(rbox(0.1, 0.04, 0.64, color, 0, 0, 0.32, 0.01))
  } else {
    for (const sx of [-0.04, 0.04]) b.add(rbox(0.022, 0.03, 0.64, color, sx, 0, 0.32, 0.007))
    for (const z of [0.02, 0.33]) b.add(chip(0.1, 0.02, 0.022, color, 0, 0, z))
  }
  b.add(chip(0.116, 0.036, 0.04, C.white, 0, 0, 0.635), chip(0.118, 0.038, 0.012, C.signalRed, 0, 0, 0.635))
  for (const z of [0.2, 0.46]) b.add(bulb(0.008, C.lampWarm, 0.052, -0.012, z))
  if (family === 0) {
    b.add(bar([0, 0.1, 0.02], [0, 0.012, 0.62], 0.009, color))
    for (const z of [0.02, 0.22, 0.42]) {
      const rise = 0.1 - ((z - 0.02) / 0.6) * 0.088
      for (const sx of [-0.04, 0.04]) b.add(bar([sx, 0.01, z], [0, rise, z], 0.006, color, 6))
    }
  }
  fitOut(f, b, family, color, rise, tier)
  return { frame: fuse(f), boom: fuse(b), apex, hang: new THREE.Vector3(0, family === 0 ? 0.04 : 0.02, 0.5) }
}

// The crane of a port far ahead of its time, for the fastest drives: a white shell on splayed legs, swept back over
// the quay, in the berth's own colour where it matters. The last generation wears a ring of lights over the boom.
function buildSwiftCrane(color: string, rise: number, crowned: boolean): QuayCraneModel {
  const { waterside: WS, landside: LS, leg: SX } = QUAY_CRANE
  const GIRDER = QUAY_CRANE.girder + rise
  const TOP = QUAY_CRANE.top + rise
  const f = new THREE.Group()
  const sill = QUAY_TOP + 0.05
  const knee = TOP - 0.17
  for (const z of [WS, LS]) {
    const out = z === WS ? 1 : -1
    for (const sx of [-1, 1]) {
      const along = (t: number): Point => [sx * (SX - 0.02 * t), sill + (knee - sill) * t, z]
      bogie(f, sx * SX, QUAY_TOP + 0.002, z, C.iron)
      f.add(
        rbox(0.142, 0.05, 0.056, C.white, sx * SX, sill, z, 0.02),
        bar([sx * SX, sill, z], [sx * (SX - 0.02), knee, z], 0.021, C.white, 14),
        bar([sx * (SX - 0.02), knee, z], [sx * 0.1, TOP + 0.01, z], 0.021, C.white, 14),
        ball(0.0215, C.white, sx * (SX - 0.02), knee, z),
        bar(along(0.05), along(0.3), 0.0235, color, 14), bar(along(0.3), along(0.315), 0.0255, C.gullGrey, 14), bar(along(0.6), along(0.612), 0.0232, C.gullGrey, 14),
        bar(along(0.332), along(0.342), 0.0238, C.lampIce, 14),
        // A fin along the outside of the leg, and a slot of glass in the shoulder.
        bar([along(0.36)[0] + sx * 0.02, along(0.36)[1], z], [along(0.94)[0] + sx * 0.02, along(0.94)[1], z], 0.006, color, 6), bar([sx * (SX - 0.034), knee + 0.03, z + out * 0.0135], [sx * 0.126, TOP - 0.03, z + out * 0.0135], 0.0105, C.glass, 8),
        bulb(0.008, C.lampIce, sx * (SX - 0.012), knee - 0.09, z + (z === WS ? 0.022 : -0.022)),
      )
    }
    f.add(rbox(0.24, 0.04, 0.046, C.white, 0, TOP + 0.012, z, 0.016))
  }
  for (const sx of [-1, 1]) {
    f.add(
      rbox(0.03, 0.042, 0.72, C.white, sx * 0.062, GIRDER + 0.012, -0.35, 0.014),
      chip(0.032, 0.012, 0.6, color, sx * 0.063, GIRDER + 0.012, -0.36),
    )
  }
  // The nacelle: everything that turns, under one skin.
  const nacelle = ball(0.09, C.white, 0, TOP + 0.05, LS - 0.05)
  nacelle.scale.set(1.05, 0.72, 1.75)
  const band = ball(0.0915, color, 0, TOP + 0.05, LS - 0.05)
  band.scale.set(1.05, 0.26, 1.75)
  const glass = ball(0.0912, C.glass, 0, TOP + 0.062, LS - 0.046)
  glass.scale.set(1.03, 0.5, 1.74)
  f.add(nacelle, band, glass, bulb(0.01, C.lampRed, 0, TOP + 0.12, LS - 0.05))
  // Seams in the skin, intakes at the back, and a mast of sensors.
  for (const z of [-0.09, 0.02, 0.1]) {
    const k = Math.sqrt(1 - (z / 0.158) ** 2)
    const seam = torus(0.0948 * k, 0.0016, C.gullGrey, 0, TOP + 0.05, LS - 0.05 + z)
    seam.scale.y = 0.69
    f.add(seam)
  }
  for (const sx of [-1, 1]) f.add(cyl(0.017, 0.013, 0.03, C.slate, sx * 0.036, TOP + 0.052, LS - 0.198, 12).rotateX(Math.PI / 2), torus(0.0175, 0.003, color, sx * 0.036, TOP + 0.052, LS - 0.212))
  f.add(rod([0.05, TOP + 0.09, LS + 0.02], [0.05, TOP + 0.19, LS + 0.02], 0.002, C.white), ball(0.007, color, 0.05, TOP + 0.19, LS + 0.02), rod([0.036, TOP + 0.16, LS + 0.02], [0.064, TOP + 0.16, LS + 0.02], 0.0018, C.white))
  for (let z = -0.62; z < -0.1; z += 0.085) f.add(rbox(0.1, 0.012, 0.014, C.white, 0, GIRDER + 0.03, z, 0.005))
  for (const sx of [-1, 1]) {
    handrail(f, [sx * 0.082, GIRDER + 0.032, -0.68], [sx * 0.082, GIRDER + 0.032, -0.6], C.gullGrey)
    f.add(rod([sx * 0.1, TOP + 0.03, WS], [sx * 0.1, TOP + 0.03, LS], 0.006, C.white))
    for (let k = 0; k < 4; k++) f.add(bulb(0.0055, C.lampIce, sx * 0.1, TOP + 0.038, WS - 0.05 - k * 0.09))
  }
  const apex = new THREE.Vector3(0, TOP + 0.13, WS)
  f.add(
    bar([-0.1, TOP, WS], [0, apex.y, apex.z], 0.013, C.white, 10), bar([0.1, TOP, WS], [0, apex.y, apex.z], 0.013, C.white, 10),
    ball(0.02, color, apex.x, apex.y, apex.z),
  )
  const b = new THREE.Group()
  b.add(
    rbox(0.026, 0.036, 0.6, C.white, -0.05, 0.002, 0.31, 0.012), rbox(0.026, 0.036, 0.6, C.white, 0.05, 0.002, 0.31, 0.012),
    rbox(0.13, 0.044, 0.07, color, 0, 0.002, 0.61, 0.02),
  )
  for (let z = 0.06; z < 0.56; z += 0.07) b.add(rbox(0.086, 0.01, 0.012, C.white, 0, 0.008, z, 0.004))
  for (const sx of [-1, 1]) b.add(chip(0.006, 0.012, 0.5, color, sx * 0.0625, 0.004, 0.3))
  b.add(chip(0.1, 0.018, 0.004, C.glass, 0, 0.004, 0.6455), bulb(0.006, C.lampRed, 0, 0.028, 0.61))
  for (const z of [0.12, 0.27, 0.42, 0.55]) for (const sx of [-1, 1]) b.add(bulb(0.007, C.lampIce, sx * 0.064, 0, z))
  if (crowned) {
    const ring = torus(0.085, 0.012, C.white, 0, TOP + 0.2, LS - 0.05)
    const inner = torus(0.058, 0.006, color, 0, TOP + 0.2, LS - 0.05)
    ring.rotation.x = inner.rotation.x = Math.PI / 2
    f.add(ring, inner)
    for (let k = 0; k < 5; k++) f.add(rod([Math.cos(k * 1.257) * 0.058, TOP + 0.2, LS - 0.05 + Math.sin(k * 1.257) * 0.058], [Math.cos(k * 1.257) * 0.08, TOP + 0.2, LS - 0.05 + Math.sin(k * 1.257) * 0.08], 0.003, C.white))
    // Fins that sweep back from the shell.
    for (const sx of [-1, 1]) f.add(bar([sx * 0.07, TOP + 0.05, LS - 0.12], [sx * 0.13, TOP + 0.13, LS - 0.26], 0.008, C.white, 8), ball(0.01, color, sx * 0.13, TOP + 0.13, LS - 0.26))
    for (let k = 0; k < 10; k++) {
      const turn = (k / 10) * Math.PI * 2
      f.add(bulb(0.008, C.lampIce, Math.cos(turn) * 0.099, TOP + 0.2, LS - 0.05 + Math.sin(turn) * 0.099))
    }
    for (const sx of [-1, 1]) f.add(bar([sx * 0.03, TOP + 0.1, LS - 0.05], [sx * 0.08, TOP + 0.2, LS - 0.05], 0.005, C.white, 6))
  }
  return { frame: fuse(f), boom: fuse(b), apex, hang: new THREE.Vector3(0, 0.02, 0.5) }
}

// A fresh copy of a quay crane's fixed frame and its boom, which hangs from its hinge. `tier` is the generation of its
// drives, and `rise` how much taller than the first cranes it stands.
export function quayCrane(family: number, color: string, tier = 0, rise = 0): QuayCraneModel {
  const swift = tier - SWIFT
  const key = `${swift < 0 ? `${family}.${tier}` : `swift${swift}`}|${color}|${rise}`
  if (!quayCranes.has(key)) quayCranes.set(key, swift < 0 ? buildQuayCrane(family, color, rise, tier) : buildSwiftCrane(color, rise, swift > 0))
  const model = quayCranes.get(key)!
  const boom = model.boom.clone(true)
  boom.position.set(0, QUAY_CRANE.girder + rise, QUAY_CRANE.hinge)
  return { ...model, frame: model.frame.clone(true), boom }
}

// The levels of the crane drives at which a crane changes its looks, and the generation from which it is a new
// machine altogether.
export const DRIVES = [2, 4, 7, 10, 15]
const SWIFT = 4
const drives = new Map<number, THREE.Group>()

// What better drives add to a quay crane: first a switch house on the portal beam and a cable reel at the
// foot of a landside leg, then a second switch house and a beacon, then lights down its legs. They sit clear of the
// path of the box. The machines after that have it all under their skin.
export function drivePack(tier: number): THREE.Group {
  if (!drives.has(tier)) {
    const g = new THREE.Group()
    const { waterside: WS, landside: LS, leg: SX } = QUAY_CRANE
    if (tier >= SWIFT) {
      drives.set(tier, g)
      return g.clone(true)
    }
    if (tier > 2) for (const x of [-SX, SX]) for (const y of [0.26, 0.34, 0.56, 0.64]) g.add(bulb(0.009, C.lampIce, x, y, WS + 0.026))
    for (const x of [0.15, -0.14].slice(0, tier)) {
      g.add(
        rbox(0.085, 0.06, 0.05, C.cream, x, 0.475, WS, 0.01),
        chip(0.089, 0.012, 0.054, C.signalYellow, x, 0.452, WS),
        chip(0.05, 0.02, 0.006, C.iron, x, 0.484, WS + 0.026),
      )
    }
    if (tier) {
      const reel = cyl(0.05, 0.05, 0.024, C.iron, -SX - 0.045, QUAY_TOP + 0.13, LS, 16)
      reel.rotation.z = Math.PI / 2
      const hub = cyl(0.02, 0.02, 0.032, C.signalYellow, -SX - 0.045, QUAY_TOP + 0.13, LS, 10)
      hub.rotation.z = Math.PI / 2
      g.add(reel, hub)
    }
    if (tier > 1) g.add(bulb(0.012, C.lampAmber, 0.15, 0.514, WS))
    drives.set(tier, fuse(g))
  }
  return drives.get(tier)!.clone(true)
}

// The parts of any crane that travel: the trolley with its cab, and the spreader that grips a box.
export function trolley(width: number, cabX: number): THREE.Group {
  const g = new THREE.Group()
  g.add(
    rbox(width, 0.03, 0.1, C.iron, 0, 0, 0, 0.008),
    rbox(0.05, 0.05, 0.05, C.cream, cabX, -0.04, 0, 0.01),
    chip(0.04, 0.02, 0.006, C.glass, cabX, -0.042, 0.026),
    chip(0.006, 0.02, 0.04, C.glass, cabX + Math.sign(cabX || 1) * 0.026, -0.042, 0),
    chip(0.056, 0.005, 0.056, C.slate, cabX, -0.013, 0), bulb(0.0045, C.lampWarm, cabX, -0.067, 0.02),
    rbox(0.034, 0.022, 0.03, C.signalYellow, -cabX * 0.5, 0.022, -0.026, 0.005),
  )
  // The drums the ropes wind on, and a rail round the top.
  for (const z of [0.012, 0.034]) {
    const drum = cyl(0.0095, 0.0095, Math.min(0.09, width * 0.7), z > 0.02 ? C.steel : C.rope, 0, 0.02, z, 10)
    drum.rotation.z = Math.PI / 2
    g.add(drum)
  }
  for (const z of [-0.047, 0.047]) handrail(g, [-width / 2 + 0.006, 0.014, z], [width / 2 - 0.006, 0.014, z], C.signalYellow)
  return fuse(g)
}

export function spreader(): THREE.Group {
  const g = new THREE.Group()
  g.add(rbox(BOX.l - 0.01, 0.012, BOX.w - 0.01, C.signalYellow, 0, 0, 0, 0.004), chip(0.05, 0.016, 0.04, C.iron, 0, 0.008, 0))
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(chip(0.014, 0.02, 0.014, C.iron, sx * (BOX.l / 2 - 0.008), -0.004, sz * (BOX.w / 2 - 0.006)), chip(0.012, 0.004, 0.012, C.signalRed, sx * (BOX.l / 2 - 0.012), 0.008, sz * (BOX.w / 2 - 0.012)))
  for (const sx of [-1, 1]) g.add(chip(0.05, 0.007, 0.012, C.ochre, sx * 0.055, 0.009, 0), chip(0.01, 0.014, 0.03, C.iron, sx * 0.034, 0.012, 0))
  g.add(cyl(0.013, 0.011, 0.014, C.steel, 0, 0.022, 0, 10))
  return fuse(g)
}

// Yard crane geometry: it straddles the rows of one block and reaches out over the road.
export const YARD_CRANE = { leg: 0.13, front: -0.821, back: -1.56, reach: -0.645, girder: GROUND_Y + 0.48 }
// The levels of the yard crane drives that bring in a new machine.
export const GANTRIES = [3, 8, 14]

const gantries = new Map<string, THREE.Group>()

// The later yard cranes: a white shell over the stacks on four slim legs, lit along its beams, and last with a
// spine of lights on top.
function buildSwiftGantry(rise: number, crowned: boolean): THREE.Group {
  const { leg: SX, front, back, reach } = YARD_CRANE
  const girder = YARD_CRANE.girder + rise
  const g = new THREE.Group()
  const length = reach - back + 0.03
  const middle = (reach + back) / 2
  for (const z of [front, back]) {
    for (const sx of [-1, 1]) {
      g.add(
        rbox(0.08, 0.034, 0.04, C.white, sx * SX, GROUND_Y + 0.024, z, 0.014),
        bar([sx * SX, GROUND_Y + 0.03, z], [sx * SX, girder - 0.05, z], 0.014, C.white, 12),
        bar([sx * SX, girder - 0.05, z], [sx * (SX - 0.03), girder, z], 0.014, C.white, 12),
        bar([sx * SX, GROUND_Y + 0.05, z], [sx * SX, GROUND_Y + 0.16, z], 0.0158, C.teal, 12),
        bar([sx * SX, GROUND_Y + 0.16, z], [sx * SX, GROUND_Y + 0.167, z], 0.0172, C.gullGrey, 12), bar([sx * SX, GROUND_Y + 0.174, z], [sx * SX, GROUND_Y + 0.18, z], 0.0158, C.lampIce, 12),
        bar([sx * SX, GROUND_Y + 0.3, z], [sx * SX, GROUND_Y + 0.306, z], 0.0152, C.gullGrey, 12), chip(0.008, 0.1, 0.012, C.glass, sx * (SX + 0.0115), GROUND_Y + 0.37, z),
        ...[-0.026, 0, 0.026].map((dx) => cyl(0.01, 0.01, 0.026, C.iron, sx * SX + dx, GROUND_Y + 0.01, z, 10).rotateX(Math.PI / 2)),
      )
    }
    g.add(rbox(0.23, 0.024, 0.03, C.white, 0, girder + 0.012, z, 0.01))
  }
  for (const sx of [-1, 1]) {
    g.add(rbox(0.03, 0.036, length, C.white, sx * (SX - 0.02), girder + 0.004, middle, 0.013), chip(0.032, 0.01, length * 0.8, C.teal, sx * (SX - 0.019), girder + 0.004, middle))
    for (const z of [reach - 0.02, front + 0.06]) g.add(bulb(0.007, C.lampIce, sx * (SX - 0.003), girder - 0.01, z))
  }
  // The drive, in a white pod over the back, with a glass front, and ribs across the ends of the span.
  const pod = ball(0.045, C.white, 0, girder + 0.03, back + 0.03)
  const eye = ball(0.0458, C.glass, 0, girder + 0.036, back + 0.034)
  pod.scale.set(1.6, 0.62, 1.1)
  eye.scale.set(1.56, 0.36, 1.12)
  g.add(pod, eye)
  for (const sx of [-1, 1]) {
    handrail(g, [sx * (SX - 0.002), girder + 0.022, back + 0.1], [sx * (SX - 0.002), girder + 0.022, reach - 0.06], C.gullGrey)
    for (let k = 1; k < 6; k++) g.add(chip(0.034, 0.04, 0.005, C.gullGrey, sx * (SX - 0.02), girder + 0.004, back + (length * k) / 6))
    g.add(rod([sx * (SX - 0.03), girder, reach - 0.1], [0, girder + 0.004, reach - 0.012], 0.006, C.white))
  }
  if (crowned) {
    for (const z of [back + 0.03, reach - 0.05]) g.add(torus(0.034, 0.005, C.teal, 0, girder + 0.072, z), torus(0.024, 0.0028, C.lampIce, 0, girder + 0.072, z))
    g.add(rbox(0.05, 0.03, length * 0.86, C.white, 0, girder + 0.07, middle, 0.014))
    for (const z of [reach - 0.05, back + 0.05]) for (const sx of [-1, 1]) g.add(bar([sx * (SX - 0.02), girder + 0.01, z], [0, girder + 0.07, z], 0.007, C.white, 8))
    for (let k = 0; k < 6; k++) g.add(bulb(0.007, C.lampIce, 0, girder + 0.087, back + 0.09 + (k * (length - 0.18)) / 5))
  }
  g.add(bulb(0.009, C.lampAmber, SX - 0.02, girder + 0.03, back))
  return fuse(g)
}

// tier 0 runs on rubber tyres with its own engine; tier 1 is the faster rail-mounted crane fed by a cable.
function buildGantry(tier: number, rise: number): THREE.Group {
  const { leg: SX, front, back, reach } = YARD_CRANE
  const girder = YARD_CRANE.girder + rise
  const g = new THREE.Group()
  const accent = tier ? C.teal : C.amber
  const thick = tier ? 0.03 : 0.024
  const length = reach - back + 0.02
  const middle = (reach + back) / 2
  for (const z of [front, back]) {
    g.add(rbox(0.31, 0.018, 0.018, C.white, 0, GROUND_Y + 0.05, z, 0.005))
    for (const sx of [-SX, SX]) {
      g.add(rbox(thick, 0.44 + rise, thick, C.white, sx, GROUND_Y + 0.26 + rise / 2, z, 0.006))
      if (tier) {
        for (const dx of [-0.024, 0, 0.024]) g.add(cyl(0.011, 0.011, 0.022, C.iron, sx + dx, GROUND_Y + 0.013, z, 10).rotateX(Math.PI / 2))
        g.add(rbox(0.084, 0.02, 0.028, C.gullGrey, sx, GROUND_Y + 0.026, z, 0.006), chip(0.09, 0.006, 0.02, C.signalYellow, sx, GROUND_Y + 0.02, z))
      } else {
        for (const dx of [-0.022, 0.022]) {
          const tyre = cyl(0.019, 0.019, 0.02, C.rubber, sx + dx, GROUND_Y + 0.019, z, 12)
          tyre.rotation.x = Math.PI / 2
          g.add(tyre, chip(0.012, 0.012, 0.022, C.signalYellow, sx + dx, GROUND_Y + 0.019, z))
        }
      }
    }
  }
  for (const sx of [-SX, SX]) {
    g.add(
      rbox(thick + 0.004, 0.03, length, C.white, sx, girder, middle, 0.007),
      chip(thick + 0.008, 0.012, length * 0.7, accent, sx, girder - 0.006, middle),
      bar([sx, girder - 0.13, back], [sx, girder, back + 0.12], 0.008, C.white, 6),
      bar([sx, girder - 0.13, front], [sx, girder, front - 0.1], 0.008, C.white, 6),
    )
  }
  for (const z of [reach, back]) g.add(rbox(0.29, 0.024, 0.024, C.white, 0, girder, z, 0.006))
  g.add(bulb(0.009, C.lampAmber, SX, girder + 0.03, back))
  flood(g, 0, girder - 0.024, reach + 0.004)
  // A ladder up a back leg, walkways along both girders, ties across the top at either end, and stripes at the foot.
  ladder(g, -SX - thick / 2 - 0.006, GROUND_Y + 0.07, girder + 0.03, back, -1, C.gullGrey)
  for (const side of [-1, 1]) {
    g.add(chip(0.018, 0.003, length * 0.94, C.steel, side * (SX + thick / 2 + 0.01), girder + 0.014, middle))
    handrail(g, [side * (SX + thick / 2 + 0.018), girder + 0.014, back + 0.02], [side * (SX + thick / 2 + 0.018), girder + 0.014, reach - 0.02], accent)
    for (const z of [front, back]) g.add(chip(thick + 0.014, 0.034, thick + 0.012, accent, side * SX, girder - 0.05, z), chip(thick + 0.01, 0.02, thick + 0.01, C.gullGrey, side * SX, GROUND_Y + 0.075, z))
  }
  for (const z of [front, back]) hazard(g, -0.06, 0.06, GROUND_Y + 0.05, z, 0.0195, 0.0195)
  for (const [z, way] of [[reach, -1], [back, 1]] as const) for (const sx of [-1, 1]) g.add(rod([sx * SX, girder, z + way * 0.09], [0, girder, z], 0.005, C.white))
  if (tier) {
    const reel = cyl(0.04, 0.04, 0.022, C.iron, SX + 0.0, GROUND_Y + 0.13, back + 0.05, 16)
    reel.rotation.z = Math.PI / 2
    const hub = cyl(0.016, 0.016, 0.03, accent, SX, GROUND_Y + 0.13, back + 0.05, 10)
    hub.rotation.z = Math.PI / 2
    g.add(
      reel, hub,
      rbox(0.06, 0.09, 0.05, C.cream, -SX, GROUND_Y + 0.12, back + 0.04, 0.01),
      chip(0.064, 0.016, 0.054, accent, -SX, GROUND_Y + 0.15, back + 0.04),
      bar([-SX, GROUND_Y + 0.06, back], [SX, girder - 0.14, back], 0.007, C.white, 6),
      bar([SX, GROUND_Y + 0.06, back], [-SX, girder - 0.14, back], 0.007, C.white, 6),
    )
  } else {
    g.add(
      rbox(0.09, 0.06, 0.05, accent, 0, GROUND_Y + 0.09, back, 0.01),
      chip(0.05, 0.03, 0.054, C.iron, 0.01, GROUND_Y + 0.09, back),
      cyl(0.005, 0.005, 0.07, C.iron, -0.03, GROUND_Y + 0.15, back, 6),
    )
  }
  return fuse(g)
}

export function gantryFrame(tier: number, rise = 0): THREE.Group {
  const key = `${tier}|${rise}`
  if (!gantries.has(key)) gantries.set(key, tier < 2 ? buildGantry(tier, rise) : buildSwiftGantry(rise, tier > 2))
  return gantries.get(key)!.clone(true)
}
