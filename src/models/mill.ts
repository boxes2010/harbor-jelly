import * as THREE from 'three/webgpu'
import { ball, bar, bulb, chip, cone, cyl, pane, prism, rbox } from '../kit'
import { C } from '../style'

// The old brick works between the gate and the town, which every port has: three bays under a sawtooth roof whose glass
// looks north, piers and arches in pale stone, a clock over the door, and the chimney that gave the street its name.
// 0.72 long, 0.44 deep, about its middle at ground level.
export function mill(): THREE.Group {
  const g = new THREE.Group()
  const [W, H, D] = [0.72, 0.29, 0.42]
  const front = D / 2
  const add = (...parts: THREE.Object3D[]) => void g.add(...parts)
  add(rbox(W, H, D, C.brick, 0, H / 2, 0, 0.012), rbox(W + 0.024, 0.032, D + 0.024, C.stone, 0, 0.016, 0, 0.007))
  // Courses of paler brick, and the cornice with its teeth.
  for (const y of [0.112, 0.17]) add(chip(W + 0.006, 0.007, D + 0.006, C.roofTerracotta, 0, y, 0))
  add(rbox(W + 0.03, 0.018, D + 0.03, C.cream, 0, H - 0.004, 0, 0.006))
  for (let k = 0; k < 29; k++) add(chip(0.011, 0.012, 0.01, C.cream, -W / 2 + 0.012 + k * 0.0249, H - 0.02, front + 0.006))

  // Three gabled bays, the middle one taller, between stone piers.
  const bay = W / 3
  for (let k = 0; k <= 3; k++) {
    const x = -W / 2 + k * bay
    add(rbox(0.032, H + 0.03, 0.026, C.roofTerracotta, x, (H + 0.03) / 2, front + 0.006, 0.006), rbox(0.042, 0.012, 0.036, C.cream, x, H + 0.034, front + 0.006, 0.004), ball(0.013, C.cream, x, H + 0.05, front + 0.006))
  }
  const arch = (w: number, h: number, color: string, x: number, y: number, z: number, depth: number): THREE.Mesh => {
    const line: [number, number][] = [[-w / 2, 0], [w / 2, 0]]
    for (let a = 0; a <= 10; a++) line.push([Math.cos((a / 10) * Math.PI) * (w / 2), h - w / 2 + Math.sin((a / 10) * Math.PI) * (w / 2)])
    const mesh = prism(line, depth, color, 0.0018)
    mesh.position.set(x, y, z)
    return mesh
  }
  const window_ = (x: number, y: number, w: number, h: number, late: boolean) => {
    add(arch(w + 0.02, h + 0.013, C.cream, x, y - 0.004, front + 0.002, 0.008), arch(w + 0.004, h + 0.003, C.iron, x, y, front + 0.004, 0.008))
    const glass = pane(w - 0.004, h - w * 0.42, 0.006, x, y + (h - w * 0.42) / 2, front + 0.0075, late)
    add(glass, pane(w * 0.62, w * 0.26, 0.006, x, y + h - w * 0.3, front + 0.0075, late))
    for (const dx of [-w / 6, w / 6]) add(chip(0.003, h * 0.92, 0.003, C.iron, x + dx, y + h * 0.46, front + 0.0115))
    for (const dy of [0.3, 0.62]) add(chip(w, 0.003, 0.003, C.iron, x, y + h * dy, front + 0.0115))
    add(rbox(w + 0.026, 0.008, 0.016, C.cream, x, y - 0.006, front + 0.007, 0.002))
  }
  for (const k of [0, 2]) {
    const x = -W / 2 + (k + 0.5) * bay
    for (const dx of [-0.052, 0.052]) window_(x + dx, 0.182, 0.05, 0.078, k === 0)
    // Loading doors in planks, one pair standing open, each under a striped awning.
    const colors = k ? [C.tealDeep, C.cream] : [C.maroon, C.cream]
    add(rbox(0.158, 0.13, 0.012, C.cream, x, 0.065, front + 0.002, 0.004), chip(0.14, 0.12, 0.01, k ? C.iron : colors[0], x, 0.06, front + 0.006))
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group()
      leaf.add(rbox(0.066, 0.116, 0.008, colors[0], 0.033, 0.058, 0, 0.002))
      for (let i = 0; i < 4; i++) leaf.add(chip(0.0022, 0.11, 0.003, C.iron, 0.012 + i * 0.0145, 0.058, 0.0045))
      leaf.add(bar([0.006, 0.014, 0.006], [0.06, 0.104, 0.006], 0.0026, C.cream, 5))
      leaf.position.set(x + side * 0.07, 0.002, front + 0.012)
      leaf.rotation.y = side < 0 ? (k ? -1.9 : 0) : k ? Math.PI + 1.9 : Math.PI
      if (side > 0 && !k) leaf.children.forEach((part) => (part.position.z *= -1))
      add(leaf)
    }
    for (let i = 0; i < 8; i++) {
      const strip = chip(0.0215, 0.005, 0.062, colors[i % 2], x - 0.0752 + i * 0.0215, 0.146, front + 0.036)
      strip.rotation.x = 0.42
      add(strip, ball(0.0108, colors[i % 2], x - 0.0752 + i * 0.0215, 0.1315, front + 0.0625))
    }
  }
  // The middle bay: a tall arch, a clock above it, lamps on either side.
  add(arch(0.13, 0.2, C.cream, 0, 0.004, front + 0.004, 0.014), arch(0.106, 0.184, C.tealDeep, 0, 0.004, front + 0.009, 0.012), pane(0.084, 0.03, 0.006, 0, 0.124, front + 0.0155), pane(0.05, 0.018, 0.006, 0, 0.155, front + 0.0155))
  add(chip(0.004, 0.108, 0.004, C.cream, 0, 0.058, front + 0.0155), chip(0.09, 0.005, 0.004, C.cream, 0, 0.103, front + 0.0155), ball(0.004, C.ochre, -0.009, 0.056, front + 0.018), ball(0.004, C.ochre, 0.009, 0.056, front + 0.018))
  for (const x of [-0.088, 0.088]) add(bar([x, 0.176, front + 0.004], [x, 0.18, front + 0.032], 0.0025, C.iron, 5), cone(0.013, 0.012, C.iron, x, 0.174, front + 0.032, 12), bulb(0.0072, C.lampWarm, x, 0.165, front + 0.032))
  const gable = prism([[-bay / 2, 0], [bay / 2, 0], [bay / 2, 0.02], [0.05, 0.085], [-0.05, 0.085], [-bay / 2, 0.02]], 0.026, C.brick, 0.003)
  gable.position.set(0, H + 0.004, front - 0.004)
  add(gable, rbox(0.112, 0.011, 0.038, C.cream, 0, H + 0.092, front - 0.004, 0.004), ball(0.011, C.cream, -0.045, H + 0.107, front - 0.004), ball(0.011, C.cream, 0.045, H + 0.107, front - 0.004))
  for (const s of [-1, 1]) add(bar([s * (bay / 2), H + 0.026, front - 0.004], [s * 0.05, H + 0.092, front - 0.004], 0.0065, C.cream, 8))
  const clock = (r: number, depth: number, color: string, z: number) => {
    const face = cyl(r, r, depth, color, 0, H + 0.046, z, 28)
    face.rotation.x = Math.PI / 2
    return face
  }
  add(clock(0.031, 0.008, C.cream, front + 0.011), clock(0.026, 0.008, C.enamel, front + 0.013), bar([0, H + 0.046, front + 0.018], [0, H + 0.064, front + 0.018], 0.0018, C.iron, 5), bar([0, H + 0.046, front + 0.018], [0.013, H + 0.04, front + 0.018], 0.0018, C.iron, 5))

  // The sawtooth: each tooth has a glazed face with its bars, ribs over the slates and a gutter.
  for (let k = 0; k < 3; k++) {
    const x = -bay + k * bay
    const depth = k === 1 ? D - 0.05 : D
    const tooth = prism([[-bay / 2 + 0.004, 0], [-bay / 2 + 0.004, 0.1], [bay / 2 - 0.004, 0.006], [bay / 2 - 0.004, 0]], depth, C.slate, 0.005)
    tooth.position.set(x, H + 0.004, k === 1 ? -0.025 : 0)
    add(tooth)
    const slope = Math.atan2(0.094, bay - 0.008)
    for (let i = 0; i < 9; i++) {
      const rib = chip(bay * 1.05, 0.004, 0.006, C.steel, x + 0.002, H + 0.0585, -depth / 2 + 0.02 + (i / 8) * (depth - 0.04) - (k === 1 ? 0.025 : 0))
      rib.rotation.z = -slope
      add(rib)
    }
    add(rbox(0.014, 0.01, depth + 0.012, C.cream, x - bay / 2 + 0.006, H + 0.106, k === 1 ? -0.025 : 0, 0.003))
    for (let i = 0; i < 6; i++) {
      const glass = pane(0.006, 0.066, depth / 7, x - bay / 2 + 0.0015, H + 0.055, -depth / 2 + ((i + 0.5) / 6) * depth, i % 2 === 0)
      add(glass)
    }
    // A cowl that turns with the wind.
    add(cyl(0.008, 0.01, 0.03, C.steel, x + 0.03, H + 0.066, -0.08, 10), ball(0.0145, C.copper, x + 0.03, H + 0.088, -0.08), chip(0.026, 0.004, 0.026, C.copper, x + 0.03, H + 0.078, -0.08))
  }

  // The chimney: a square foot, eight-sided shaft with bands, and a flared crown.
  const [cx, cz] = [0.27, -0.13]
  add(rbox(0.1, 0.14, 0.1, C.brick, cx, H + 0.06, cz, 0.008), rbox(0.112, 0.014, 0.112, C.cream, cx, H + 0.134, cz, 0.005), cyl(0.026, 0.04, 0.36, C.brick, cx, H + 0.32, cz, 8))
  for (const [y, r] of [[0.2, 0.0385], [0.31, 0.0345], [0.42, 0.0305]]) add(cyl(r, r, 0.009, C.cream, cx, H + y, cz, 8))
  add(cyl(0.039, 0.027, 0.032, C.roofTerracotta, cx, H + 0.508, cz, 8), cyl(0.041, 0.041, 0.01, C.cream, cx, H + 0.528, cz, 8), cyl(0.026, 0.026, 0.01, C.iron, cx, H + 0.536, cz, 8), bulb(0.0055, C.lampRed, cx + 0.036, H + 0.54, cz + 0.012))
  for (let k = 0; k < 14; k++) add(chip(0.012, 0.0025, 0.003, C.iron, cx, H + 0.16 + k * 0.024, cz + 0.043 - k * 0.0009))

  // A water tank on legs, a skylight, and an iron stair down the side towards the town.
  const [tx, tz] = [-0.29, -0.1]
  for (const dx of [-0.026, 0.026]) for (const dz of [-0.026, 0.026]) add(bar([tx + dx, H + 0.05, tz + dz], [tx + dx * 0.8, H + 0.15, tz + dz * 0.8], 0.0032, C.iron, 5))
  add(cyl(0.044, 0.044, 0.07, C.timber, tx, H + 0.186, tz, 18), cyl(0.046, 0.046, 0.005, C.iron, tx, H + 0.168, tz, 18), cyl(0.046, 0.046, 0.005, C.iron, tx, H + 0.204, tz, 18), cone(0.05, 0.034, C.copper, tx, H + 0.238, tz, 18), ball(0.005, C.copper, tx, H + 0.258, tz))
  const side = W / 2
  for (let k = 0; k < 9; k++) add(chip(0.038, 0.004, 0.017, C.iron, side + 0.022, 0.014 + k * 0.0185, 0.15 - k * 0.022))
  add(bar([side + 0.041, 0.04, 0.158], [side + 0.041, 0.2, -0.036], 0.0024, C.iron, 5), chip(0.044, 0.005, 0.09, C.iron, side + 0.022, 0.168, -0.09), rbox(0.008, 0.075, 0.044, C.tealDeep, side + 0.003, 0.208, -0.09, 0.002))
  for (const z of [-0.13, -0.05]) add(bar([side + 0.041, 0.004, z], [side + 0.041, 0.2, z], 0.0026, C.iron, 5))

  // What stands about in front: crates, barrels, a handcart and flowers up the pier.
  for (const [x, y, z, s, c] of [[-0.336, 0, 0.255, 0.036, C.timber], [-0.336, 0.036, 0.255, 0.03, C.ochre], [-0.298, 0, 0.262, 0.028, C.stone], [0.335, 0, 0.255, 0.034, C.timber]] as const) add(rbox(s, s, s, c, x, y + s / 2, z, 0.003), chip(s + 0.003, 0.004, s + 0.003, C.timberDark, x, y + s * 0.5, z))
  for (const [x, z] of [[0.1, 0.262], [0.13, 0.256], [0.115, 0.284]]) add(cyl(0.0125, 0.0125, 0.034, C.timber, x, 0.017, z, 12), cyl(0.0138, 0.0138, 0.004, C.iron, x, 0.01, z, 12), cyl(0.0138, 0.0138, 0.004, C.iron, x, 0.025, z, 12))
  for (let k = 0; k < 9; k++) add(ball(0.011 + (k % 3) * 0.003, [C.leaf, C.berry, C.leafLight, C.coral][k % 4], -bay / 2 + Math.sin(k * 1.9) * 0.014, 0.02 + k * 0.026, front + 0.024))
  return g
}
