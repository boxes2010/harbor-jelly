import * as THREE from 'three/webgpu'
import { SEABED, ball, bar, chip, cyl, fuse, hull, mat, rand } from '../../kit'
import { BAY as A } from '../../style'
import type { Art } from './art'
import type { Point } from './inlay'
import { SEA, WEST, amphora, body, branching, drift, eye, fish, meadow, sink, tube, urchin, vivid } from './shared'

// The living bay: the clear water off Málaga and what lives in it.

// The octopus the bay is known for, sprawled over whatever it has found.
function octopus(): THREE.Group {
  const g = new THREE.Group()
  const head = ball(0.034, A.octopus, -0.012, 0.05, 0)
  head.scale.set(1.15, 1, 0.9)
  g.add(head, ball(0.022, A.octopus, 0.02, 0.034, 0))
  for (const s of [-1, 1]) g.add(ball(0.0075, A.pale, 0.03, 0.05, s * 0.012), ball(0.0038, A.urchin, 0.0355, 0.0515, s * 0.0135))
  for (let k = 0; k < 8; k++) {
    const turn = (k / 8) * Math.PI * 2 + 0.2
    const long = 0.085 + (k % 3) * 0.02
    const at = (r: number, y: number, bend: number): [number, number, number] => [0.012 + Math.cos(turn + bend) * r, y, Math.sin(turn + bend) * r]
    const curl = k % 2 ? 0.5 : -0.5
    g.add(tube([at(0.01, 0.03, 0), at(long * 0.4, 0.022, 0), at(long * 0.75, 0.006, curl * 0.4), at(long, 0.007, curl), at(long * 0.92, 0.014, curl * 1.5)], 0.0058, A.octopus, 7))
    for (const r of [0.5, 0.68, 0.84]) g.add(ball(0.0034, A.sucker, ...at(long * r, 0.0115, curl * (r - 0.35))))
  }
  return fuse(g)
}

// A jábega, the beach boat of Málaga with an eye on her bow, on the bottom where she went down.
function jabega(): THREE.Group {
  const g = new THREE.Group()
  g.add(hull(0.62, 0.16, 0.05, 0.03, A.hullBlue, A.pale), chip(0.46, 0.012, 0.11, A.plank, -0.04, 0.052, 0), tube([[0.27, 0.04, 0], [0.33, 0.08, 0], [0.335, 0.115, 0]], 0.007, A.hullRed))
  for (const x of [-0.2, -0.08, 0.04, 0.16]) g.add(chip(0.022, 0.012, 0.125, A.pale, x, 0.064, 0))
  for (const s of [-1, 1]) {
    g.add(chip(0.5, 0.009, 0.008, A.hullRed, -0.05, 0.05, s * 0.085))
    for (const [r, color, out] of [[0.017, A.pale, 0], [0.0105, A.hullBlue, 0.0015], [0.005, A.urchin, 0.003]] as const) {
      const lid = cyl(r, r, 0.004, color, 0.215, 0.028, s * (0.064 + out), 14)
      lid.rotation.set(Math.PI / 2, 0, s * -0.5)
      g.add(lid)
    }
  }
  g.add(bar([-0.1, 0.02, 0.1], [0.32, 0.012, 0.19], 0.005, A.plank))
  return g
}

const anchovy = fish([[body(0.5), A.silver], [[[0.03, 0.002], [0.01, 0.014], [-0.022, 0.006], [-0.022, 0.002]], A.backBlue], [eye(0.027, 0.002, 0.002), A.urchin]], 0.8, 0.007)
const bream = fish([[body(1.35), A.silver], [[[-0.022, 0.012], [-0.028, 0.012], [-0.028, -0.012], [-0.022, -0.012]], A.urchin], [[[0.028, 0.006], [0.022, 0.026], [0.018, 0.026], [0.024, 0.006]], A.gold], [eye(0.024, 0.002), A.urchin]], 1.25)
const wrasse = fish([[body(0.8), A.ember], [[[0.03, 0], [-0.024, 0], [-0.024, 0.006], [0.028, 0.007]], A.hullBlue], [eye(), A.urchin]], 1)

// The orange coral of this coast, in cushions on the bottom.
function cushions(heads: number, each: number, r: number): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), vivid(A.coral), heads * each)
  const random = rand(12)
  const at = new THREE.Object3D()
  for (let k = 0; k < heads * each; k++) {
    const head = k % heads
    at.position.set(WEST + 0.6 + head * 0.95 + (random() - 0.5) * 0.09, SEABED + 0.02 + random() * 0.03, 0.3 + ((head * 0.377) % 1) * 0.85 + (random() - 0.5) * 0.06)
    at.scale.setScalar(r * (0.6 + random() * 0.8))
    at.updateMatrix()
    mesh.setMatrixAt(k, at.matrix)
  }
  mesh.receiveShadow = true
  return mesh
}

export const sea: Pick<Art, 'water' | 'bed' | 'shoals'> = {
  water: { surface: A.surface, body: A.body, reach: 0.5, glow: A.glow },
  bed(flat, g, live) {
    flat.box(SEA.x0, SEA.x1, 0, SEA.z1, A.sand)
    // The swell leaves its ripples in the sand.
    for (let n = 0; n < 38; n++) {
      const z = 0.03 + n * 0.05
      flat.line(Array.from({ length: 454 }, (_, k): Point => [SEA.x0 + k * 0.1, z + Math.sin(k * 0.31 + n * 0.9) * 0.014 + Math.sin(k * 0.093 + n * 0.2) * 0.02]), 0.011 + (n % 3) * 0.003, n % 2 ? A.ripple : A.pale, 1)
    }
    const random = rand(29)
    const rock = (x: number, z: number, s: number) => {
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), mat(random() < 0.5 ? A.shade : A.joint, 0.95))
      stone.scale.set(s * 1.3, s * 0.75, s)
      stone.position.set(x, SEABED + s * 0.25, z)
      stone.rotation.y = random() * 6
      stone.castShadow = stone.receiveShadow = true
      g.add(stone)
    }
    for (let k = 0; k < 62; k++) {
      const x = WEST + 0.3 + k * 0.54 + random() * 0.3
      const z = 0.2 + random() * 1.55
      const s = 0.03 + random() * 0.045
      rock(x, z, s)
      rock(x + s * 1.5, z + 0.02, s * 0.6)
      if (k % 3 === 0) {
        const fan = branching(k % 2 ? A.gorgonian : A.violet, 0.11, 5, 0.45, 0.0045)
        fan.position.set(x, SEABED + s * 0.7, z)
        fan.rotation.y = random() - 0.5
        g.add(fan)
      }
      if (k % 4 === 1) for (let n = 0; n < 3; n++) g.add(sink(urchin(A.urchin, 0.02 + random() * 0.01), x + (n - 1) * 0.06, z + 0.06 + random() * 0.04, { deep: -0.012 }))
      if (k % 5 === 2) {
        const five = new THREE.Group()
        for (let a = 0; a < 5; a++) five.add(bar([0, 0.006, 0], [Math.cos(a * 1.2566) * 0.034, 0.003, Math.sin(a * 1.2566) * 0.034], 0.0075, A.coral))
        g.add(sink(five, x - 0.14, z + 0.04, { turn: random() * 6 }))
      }
    }
    live.add(cushions(35, 12, 0.009))
    for (const [x, z, turn] of [[-6.35, 0.86, 0.22], [1.75, 0.95, -0.25], [-13.2, 0.9, 2.9]] as const) g.add(sink(jabega(), x, z, { roll: 0.32, turn, lean: 0.07, deep: -0.024 }))
    for (const [x, z] of [[-4.9, 1.02], [-8.8, 0.8], [0.4, 1.05], [-11.6, 0.95], [5.4, 0.9]]) {
      g.add(sink(octopus(), x, z, { turn: random() * 2 - 1, size: 1.25 }), sink(amphora(A.amphora, A.pale), x - 0.15, z - 0.05, { lean: 1.4, turn: 0.5 + random(), deep: -0.02 }))
    }
    live.add(meadow([A.grass, A.grassLight, A.grassDark, A.grass], 8600, [0.05, 0.13], (x, z) => drift(x, z, 1) > 0.6 && z > 0.1, 0.011))
  },
  shoals: [
    { fish: anchovy, count: 90, x: -12, roam: 2.4, spread: 1.3, depth: -0.12 }, { fish: bream, count: 9, x: -9.4, roam: 1.4, spread: 0.9, depth: -0.14 },
    { fish: anchovy, count: 110, x: -5.6, roam: 1.6, spread: 1.5, depth: -0.11 }, { fish: wrasse, count: 9, x: -4, roam: 1.2, spread: 0.8, depth: -0.17 },
    { fish: bream, count: 10, x: -1.2, roam: 1.8, spread: 1, depth: -0.13 }, { fish: anchovy, count: 90, x: 3.2, roam: 2.2, spread: 1.4, depth: -0.12 },
    { fish: wrasse, count: 8, x: 6, roam: 1.1, spread: 0.8, depth: -0.17 },
  ],
}
