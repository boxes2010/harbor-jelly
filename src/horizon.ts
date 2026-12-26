import * as THREE from 'three/webgpu'
import { ball, bar, cyl, mat, prism, rand } from './kit'
import { soft } from './models/heavens'
import { tree } from './shore'
import type { Look } from './sim/game'
import { BAY, C } from './style'

// The land behind each harbour, as a far part of the same diorama: rounded hills, trees, houses and what the place is
// known by, all solid. One unit is the height of the strip. It is seen from the camera's own height, so what stands
// further back stands higher on the screen, and only what rises above about 0.23 there clears the port in front.
//
// What a harbour's land is made of is a few rows, one behind the other, and each says how much air lies before it (`userData.air`):
// the further, the more of the sky's colour it takes and the slower it goes by. Whatever stands on a hill belongs in the hill's row.

// How far the land runs to either side: past the edges of a very wide screen with the whole port shown.
export const LAND = 12
type Chance = () => number
interface Hill { x: number; z: number; w: number; h: number; d: number }

const at = <T extends THREE.Object3D>(object: T, x: number, y: number, z: number): T => {
  object.position.set(x, y, z)
  return object
}
const far = <T extends THREE.Object3D>(object: T, depth: number, pace?: number): T => {
  object.userData.air = { depth, pace }
  return object
}
const pick = <T,>(chance: Chance, list: readonly T[]): T => list[Math.floor(chance() * list.length)]

// A gumdrop of a hill, a little darker towards the foot, where the next one crowds it.
const DOME = new THREE.SphereGeometry(1, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2)
function mound(hill: Hill, color: string): THREE.Mesh {
  const dome = new THREE.Mesh(DOME.clone(), mat(color))
  const place = DOME.attributes.position
  const [top, foot, now] = [new THREE.Color(color), new THREE.Color(color).multiplyScalar(0.6), new THREE.Color()]
  const colors = new Float32Array(place.count * 3)
  for (let i = 0; i < place.count; i++) now.lerpColors(foot, top, Math.min(1, place.getY(i) * 1.15) ** 0.8).toArray(colors, i * 3)
  dome.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  dome.scale.set(hill.w, hill.h, hill.d)
  return at(dome, hill.x, 0, hill.z)
}
// How high a hill is at a place on it.
const rise = (hill: Hill, x: number, z: number): number =>
  hill.h * Math.sqrt(Math.max(0, 1 - ((x - hill.x) / hill.w) ** 2 - ((z - hill.z) / hill.d) ** 2))

// A row of round hills shouldering into one another. The row swells and sinks as it goes.
function range(chance: Chance, z: number, low: number, high: number, wide: [number, number], colors: string[], depth: number): { group: THREE.Group; hills: Hill[] } {
  const group = far(new THREE.Group(), depth)
  const hills: Hill[] = []
  for (let x = -LAND; x < LAND;) {
    const w = wide[0] + chance() * (wide[1] - wide[0])
    const swell = 0.5 + 0.3 * Math.sin(x * 1.3 + z * 40) + 0.2 * Math.sin(x * 3.1 + z * 9)
    const hill = { x: x + w * 0.6, z: z - chance() * 0.03, w, h: low + (high - low) * Math.min(1, Math.max(0, swell + (chance() - 0.5) * 0.35)), d: 0.07 + w * 0.12 }
    hills.push(hill)
    group.add(mound(hill, colors[hills.length % colors.length]))
    x += w * 1.25
  }
  return { group, hills }
}

// Trees over the near side of some hills, in clumps.
function grove(chance: Chance, hills: Hill[], kinds: readonly ('palm' | 'pine' | 'round')[], size: number, each: number, group: THREE.Group): void {
  for (const hill of hills) {
    const clumps = Math.floor(chance() * each * hill.w)
    for (let c = 0; c < clumps; c++) {
      const kind = pick(chance, kinds)
      const mid = hill.x + (chance() - 0.5) * hill.w * 1.3
      const back = hill.z + chance() * hill.d * 0.55
      for (let k = 0; k < 2 + chance() * 3; k++) {
        const x = mid + (chance() - 0.5) * 0.07
        const z = back + (chance() - 0.5) * 0.02
        const y = rise(hill, x, z)
        if (y > 0.004) group.add(tree(kind, x, y - 0.002, z, size * (0.75 + chance() * 0.5), chance, true))
      }
    }
  }
}

// A pointed roof on four slopes.
const HIP = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4)
function roof(w: number, h: number, d: number, color: string, x: number, y: number, z: number): THREE.Mesh {
  const top = new THREE.Mesh(HIP, mat(color))
  top.scale.set(w, h, d)
  return at(top, x, y + h / 2, z)
}
const PANE = new THREE.PlaneGeometry(1, 1)
function pane(w: number, h: number, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(PANE, mat(C.glass))
  mesh.scale.set(w, h, 1)
  mesh.userData.air = { lit: true }
  return at(mesh, x, y, z + 0.0006)
}

function house(chance: Chance, w: number, h: number, walls: readonly string[], roofs: readonly string[], x: number, y: number, z: number): THREE.Group {
  const g = new THREE.Group()
  const d = 0.036
  g.add(soft(w, h, d, pick(chance, walls), 0, h / 2, 0, 0.16), roof(w * 1.12, 0.007 + w * 0.17, d * 1.15, pick(chance, roofs), 0, h - 0.001, 0))
  const n = Math.max(2, Math.round(w / 0.023))
  for (let k = 0; k < n; k++) for (let row = 0; row * 0.019 < h - 0.02; row++) {
    if (chance() < 0.8) g.add(pane(0.0072, 0.0088, ((k + 0.5) / n - 0.5) * w * 0.86, h - 0.013 - row * 0.019, d / 2))
  }
  return at(g, x, y, z)
}

// Houses side by side from one place to another, the back row standing higher.
function streets(chance: Chance, from: number, to: number, walls: readonly string[], roofs: readonly string[], tall: number, gaps: number, kind: 'palm' | 'pine' | 'round', group: THREE.Group): void {
  for (const [z, y] of [[-0.055, 0.012], [-0.01, 0]]) {
    for (let x = from; x < to;) {
      const w = 0.046 + chance() * 0.036
      if (chance() > gaps) group.add(house(chance, w, 0.044 + chance() * tall, walls, roofs, x + w / 2, y, z))
      else if (chance() < 0.7) group.add(tree(kind, x + w / 2, y, z, 0.05 + chance() * 0.025, chance, true))
      x += w * 1.08
    }
  }
}

// A tower block with soft corners: it steps in once or twice, and has rows of windows.
function tower(chance: Chance, w: number, h: number, color: string, x: number, z: number): THREE.Group {
  const g = new THREE.Group()
  const steps = h > 0.09 && chance() < 0.6 ? 2 : 1
  let [y, wide] = [0, w]
  for (let k = 0; k < steps; k++) {
    const tall = steps === 1 ? h : k ? h * 0.34 : h * 0.66
    g.add(soft(wide, tall + 0.006, wide * 0.8, color, 0, y + tall / 2, 0, 0.16))
    const cols = Math.max(2, Math.round(wide / 0.013))
    for (let c = 0; c < cols; c++) for (let up = y + 0.012; up < y + tall - 0.008; up += 0.0125) {
      if (chance() < 0.62) g.add(pane(0.0058, 0.0052, ((c + 0.5) / cols - 0.5) * wide * 0.82, up, wide * 0.4))
    }
    y += tall
    wide *= 0.7
  }
  if (chance() < 0.3) g.add(cyl(0.0012, 0.002, 0.03, C.steel, 0, h + 0.014, 0, 5))
  else g.add(soft(w * 0.3, 0.012, w * 0.3, C.steel, 0, h + 0.006, 0))
  return at(g, x, 0, z)
}
function city(chance: Chance, from: number, to: number, low: number, high: number, colors: readonly string[], z: number, gaps = 0.05): THREE.Group {
  const g = new THREE.Group()
  for (let x = from; x < to;) {
    const w = 0.038 + chance() * 0.034
    if (chance() > gaps) g.add(tower(chance, w, low + chance() ** 2 * (high - low), pick(chance, colors), x + w / 2, z - chance() * 0.02))
    x += w * 1.1
  }
  return g
}

function windmill(h: number): THREE.Group {
  const g = new THREE.Group()
  g.add(cyl(h * 0.018, h * 0.04, h, C.white, 0, h / 2, 0, 10), ball(h * 0.036, C.white, 0, h, 0.006))
  for (let k = 0; k < 3; k++) {
    const turn = 0.5 + (k / 3) * Math.PI * 2
    const blade = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), mat(C.white))
    blade.scale.set(h * 0.29, h * 0.03, h * 0.012)
    blade.rotation.z = turn
    g.add(at(blade, Math.cos(turn) * h * 0.29, h + Math.sin(turn) * h * 0.29, 0.01))
  }
  return g
}

// A snow-topped mountain, turned like a pot. The snow runs down it in tongues.
function peak(r: number, h: number, slope: number, body: string, snowline: number): THREE.Mesh {
  const rows = 44
  const outline = Array.from({ length: rows + 1 }, (_, k) => {
    const t = k / rows
    return new THREE.Vector2(Math.max(0.0001, r * (1 - t) ** slope * 0.93 + r * 0.07 * Math.sqrt(1 - t * t)), h * t)
  })
  const geometry = new THREE.LatheGeometry(outline, 96)
  const place = geometry.attributes.position
  const [ground, snow] = [new THREE.Color(body), new THREE.Color(C.white)]
  const colors = new Float32Array(place.count * 3)
  for (let i = 0; i < place.count; i++) {
    const turn = Math.atan2(place.getZ(i), place.getX(i))
    const edge = h * (snowline + 0.055 * Math.sin(turn * 9) + 0.035 * Math.sin(turn * 17 + 1))
    ;(place.getY(i) > edge ? snow : ground).toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return new THREE.Mesh(geometry, mat(body))
}

// Gibralfaro over the town: the wall climbs the hill from tower to tower.
function castle(hill: Hill): THREE.Group {
  const g = new THREE.Group()
  const path = (t: number): [number, number, number] => {
    const x = hill.x - hill.w * 0.62 + t * hill.w * 1.2
    const z = hill.z + hill.d * (0.42 - 0.5 * t + 0.25 * t * t)
    return [x, rise(hill, x, z), z]
  }
  const n = 30
  for (let k = 0; k < n; k++) {
    const [x, y, z] = path((k + 0.5) / n)
    const w = (hill.w * 1.2) / n
    g.add(soft(w * 1.1, 0.03, 0.012, BAY.shade, x, y + 0.004, z, 0.1), soft(w * 0.5, 0.008, 0.012, BAY.honey, x, y + 0.022, z, 0.2))
  }
  for (const [t, w, h] of [[0, 0.036, 0.05], [0.2, 0.03, 0.044], [0.42, 0.042, 0.06], [0.62, 0.05, 0.07], [0.82, 0.034, 0.05], [1, 0.034, 0.046]]) {
    const [x, y, z] = path(t)
    g.add(soft(w, h, 0.03, BAY.honey, x, y + h / 2 - 0.006, z + 0.004, 0.1), pane(0.005, 0.01, x, y + h * 0.5, z + 0.019))
    for (let k = 0; k < 3; k++) g.add(soft(w / 4.5, 0.009, 0.03, BAY.honey, x + ((k - 1) * w) / 2.7, y + h - 0.003, z + 0.004, 0.2))
  }
  return g
}

// The cathedral with the one tower it was finished with.
function cathedral(): THREE.Group {
  const g = new THREE.Group()
  g.add(soft(0.27, 0.075, 0.07, BAY.honey, 0, 0.037, 0, 0.08), soft(0.2, 0.03, 0.05, BAY.pale, -0.02, 0.085, 0, 0.12), soft(0.285, 0.008, 0.078, BAY.shade, 0, 0.074, 0, 0.3))
  for (let k = 0; k < 7; k++) g.add(cyl(0.005, 0.006, 0.078, BAY.pale, -0.12 + k * 0.034, 0.039, 0.036, 8), pane(0.009, 0.026, -0.103 + k * 0.034, 0.046, 0.035))
  for (let k = 0; k < 3; k++) {
    const dome = ball(0.02, C.roofTerracotta, -0.085 + k * 0.058, 0.099, 0)
    dome.scale.y = 0.7
    g.add(dome)
  }
  // The tower, storey by storey.
  let y = 0
  for (const [w, h] of [[0.056, 0.082], [0.05, 0.034], [0.042, 0.028]]) {
    g.add(soft(w, h, w, BAY.honey, 0.112, y + h / 2, 0.012, 0.08), soft(w * 1.14, 0.006, w * 1.14, BAY.pale, 0.112, y + h, 0.012, 0.3), pane(w * 0.26, h * 0.5, 0.112, y + h * 0.5, 0.012 + w / 2))
    y += h
  }
  g.add(cyl(0.012, 0.015, 0.018, BAY.pale, 0.112, y + 0.009, 0.012, 10), at(ball(0.0145, C.roofTerracotta), 0.112, y + 0.019, 0.012), cyl(0.001, 0.0015, 0.022, C.iron, 0.112, y + 0.04, 0.012, 5))
  g.add(soft(0.05, 0.088, 0.05, BAY.honey, -0.118, 0.044, 0.012, 0.08))
  return g
}

export function malagaLand(): THREE.Group {
  const chance = rand(23)
  const g = new THREE.Group()
  const mountains = range(chance, -0.25, 0.06, 0.13, [0.2, 0.36], [C.teal, C.copper, C.paleBlue], 0.4)
  const slopes = range(chance, -0.16, 0.04, 0.095, [0.15, 0.28], [C.leaf, C.weed, C.grass], 0.18)
  const near = range(chance, -0.09, 0.025, 0.055, [0.13, 0.24], [C.grass, C.sand, C.leafLight], 0.07)
  const rock: Hill = { x: 0.98, z: -0.12, w: 0.5, h: 0.14, d: 0.12 }
  near.group.add(mound(rock, C.leaf), castle(rock))
  grove(chance, slopes.hills, ['round', 'pine'], 0.026, 16, slopes.group)
  grove(chance, [...near.hills.filter((hill) => Math.abs(hill.x - rock.x) > 0.5), rock], ['round', 'round', 'pine'], 0.03, 14, near.group)
  const town = far(new THREE.Group(), 0.03)
  streets(chance, -4, 3.6, [C.white, C.white, C.cream, BAY.honey, C.pink], [C.roofTerracotta, C.clay, C.orange], 0.036, 0.16, 'round', town)
  streets(chance, -LAND, -4, [C.white, C.cream], [C.roofTerracotta, C.clay], 0.012, 0.6, 'round', town)
  streets(chance, 3.6, LAND, [C.white, C.cream], [C.roofTerracotta, C.clay], 0.012, 0.6, 'round', town)
  town.add(at(cathedral(), -0.68, 0.01, 0.03))
  g.add(mountains.group, slopes.group, near.group, town)
  return g
}

export const HORIZONS: Record<Look, () => THREE.Group> = {
  // The fells over a fjord: bare round tops with snow on them, spruce below, and a few red huts.
  nordic: () => {
    const chance = rand(31)
    const g = new THREE.Group()
    const tops = far(new THREE.Group(), 0.34)
    for (let x = -LAND; x < LAND;) {
      const w = 0.2 + chance() * 0.16
      const top = peak(w, 0.1 + chance() * 0.06, 1.1, chance() < 0.5 ? C.mackerel : C.paleBlue, 0.62)
      top.scale.z = 0.3
      tops.add(at(top, x + w, 0, -0.25 - chance() * 0.03))
      x += w * 1.3
    }
    const slopes = range(chance, -0.17, 0.04, 0.09, [0.15, 0.28], [C.weed, C.moss, C.leaf], 0.18)
    const near = range(chance, -0.08, 0.025, 0.055, [0.13, 0.25], [C.leaf, C.grass, C.leafLight], 0.07)
    grove(chance, slopes.hills, ['pine'], 0.034, 22, slopes.group)
    grove(chance, near.hills, ['pine', 'pine', 'round'], 0.036, 12, near.group)
    const huts = far(new THREE.Group(), 0.03)
    streets(chance, -LAND, LAND, [C.faluRed, C.faluRed, C.ochre, C.white, C.paleBlue], [C.slate, C.roofTile], 0.008, 0.74, 'pine', huts)
    return g.add(tops, slopes.group, near.group, huts)
  },
  // Dry southern hills with pines and white villages.
  sunbelt: () => {
    const chance = rand(37)
    const g = new THREE.Group()
    const mountains = range(chance, -0.27, 0.055, 0.125, [0.2, 0.36], [C.teal, C.copper, C.paleBlue], 0.42)
    const slopes = range(chance, -0.17, 0.035, 0.09, [0.15, 0.28], [C.sand, C.grass, C.leaf], 0.18)
    const near = range(chance, -0.08, 0.025, 0.055, [0.13, 0.24], [C.grass, C.sand, C.leafLight], 0.07)
    grove(chance, slopes.hills, ['round'], 0.026, 14, slopes.group)
    grove(chance, near.hills, ['round', 'palm'], 0.034, 12, near.group)
    const town = far(new THREE.Group(), 0.03)
    streets(chance, -LAND, LAND, [C.white, C.white, C.cream, C.ochre, C.pink], [C.roofTerracotta, C.roofTile], 0.016, 0.45, 'palm', town)
    return g.add(mountains.group, slopes.group, near.group, town)
  },
  // Mount Fuji over the bay, behind a line of low hills.
  yokohama: () => {
    const chance = rand(5)
    const g = new THREE.Group()
    const cone = peak(0.62, 0.26, 1.7, C.mackerel, 0.62)
    cone.scale.z = 0.22
    const fuji = far(at(cone, 0.1, -0.13, -0.32), 0.22, 0.1)
    const slopes = range(chance, -0.18, 0.025, 0.06, [0.15, 0.28], [C.weed, C.leaf, C.moss], 0.18)
    const near = range(chance, -0.08, 0.02, 0.04, [0.13, 0.24], [C.leaf, C.grass, C.leafLight], 0.07)
    grove(chance, slopes.hills, ['pine', 'round'], 0.028, 16, slopes.group)
    grove(chance, near.hills, ['round', 'pine'], 0.03, 14, near.group)
    const town = far(new THREE.Group(), 0.03)
    streets(chance, -LAND, LAND, [C.white, C.cream, C.stone], [C.slate, C.iron, C.steel], 0.018, 0.4, 'round', town)
    return g.add(fuji, slopes.group, near.group, town)
  },
  // The city without end: towers to the horizon, and the three tallest among them.
  shanghai: () => {
    const chance = rand(9)
    const g = new THREE.Group()
    const back = far(city(chance, -LAND, LAND, 0.05, 0.13, [C.herring, C.mackerel, C.gullGrey, C.paleBlue], -0.22), 0.44)
    const front = far(city(chance, -LAND, LAND, 0.04, 0.085, [C.cream, C.paleBlue, C.concrete, C.white, C.clay], -0.05), 0.14)
    const tall = far(new THREE.Group(), 0.24)
    // The twisted one, the one like a bottle opener, and the one like a pagoda.
    for (let k = 0; k < 12; k++) {
      const part = soft(0.062 - k * 0.0028, 0.0195, 0.052 - k * 0.0024, k % 2 ? C.paleBlue : C.herring, 0, 0, 0, 0.3)
      part.rotation.y = k * 0.13
      tall.add(at(part, -0.17, 0.009 + k * 0.0185, -0.14))
    }
    tall.add(prism([[-0.03, 0], [0.03, 0], [0.021, 0.2], [0.012, 0.2], [0.01, 0.176], [-0.01, 0.176], [-0.012, 0.2], [-0.021, 0.2]], 0.04, C.mackerel, 0.004).translateX(-0.34).translateZ(-0.14))
    for (let k = 0; k < 6; k++) tall.add(soft(0.062 - k * 0.008, 0.034, 0.05 - k * 0.006, C.concrete, -0.52, 0.016 + k * 0.028, -0.14, 0.16))
    tall.add(cyl(0.001, 0.003, 0.03, C.steel, -0.52, 0.185, -0.14, 6))
    return g.add(back, tall, front)
  },
  // Flat land under a big sky: the bridge with its bent pylon, the stacked towers beside it, and turbines.
  rotterdam: () => {
    const chance = rand(13)
    const g = new THREE.Group()
    const polder = range(chance, -0.12, 0.012, 0.022, [0.5, 0.9], [C.grass, C.leafLight, C.leaf], 0.24)
    grove(chance, polder.hills, ['round'], 0.034, 9, polder.group)
    const mills = far(new THREE.Group(), 0.3)
    for (const [x, h] of [[-5.2, 0.12], [-4.1, 0.13], [-2.4, 0.13], [-1.9, 0.12], [-1.45, 0.14], [1.5, 0.13], [2.1, 0.14], [2.6, 0.12], [4.4, 0.13], [5.1, 0.12]]) mills.add(at(windmill(h), x, 0, -0.2))
    const town = far(new THREE.Group(), 0.12)
    streets(chance, -LAND, -0.9, [C.brick, C.cream, C.roofTile, C.white], [C.roofTile, C.slate], 0.018, 0.4, 'round', town)
    streets(chance, 0.95, LAND, [C.brick, C.cream, C.roofTile, C.white], [C.roofTile, C.slate], 0.018, 0.4, 'round', town)
    const river = far(new THREE.Group(), 0.12)
    river.add(soft(1.5, 0.012, 0.03, C.white, -0.05, 0.05, -0.04, 0.3))
    for (const x of [-0.7, -0.45, -0.2, 0.5]) river.add(soft(0.02, 0.05, 0.024, C.concrete, x, 0.025, -0.04))
    // The pylon leans back and is held by cables.
    river.add(bar([0.225, 0.02, -0.04], [0.21, 0.12, -0.04], 0.0095, C.white, 12), bar([0.21, 0.12, -0.04], [0.165, 0.215, -0.04], 0.0085, C.white, 12), ball(0.0095, C.white, 0.21, 0.12, -0.04), ball(0.0085, C.white, 0.165, 0.215, -0.04), bar([0.168, 0.21, -0.04], [0.33, 0.055, -0.04], 0.0035, C.white, 8))
    for (let k = 0; k < 8; k++) river.add(bar([0.167 + k * 0.004, 0.208 - k * 0.009, -0.04], [-0.08 - k * 0.07, 0.056, -0.04], 0.0013, C.white, 5))
    for (const [x, h, c] of [[0.45, 0.13, C.slate], [0.51, 0.16, C.herring], [0.57, 0.12, C.slate], [0.68, 0.1, C.brick], [-0.82, 0.09, C.cream]] as const) river.add(tower(chance, 0.05, h, c, x, -0.07))
    return g.add(polder.group, mills, town, river)
  },
  // The mountains behind the basin, the downtown towers in front of them, and palms along the shore.
  losangeles: () => {
    const chance = rand(17)
    const g = new THREE.Group()
    const mountains = range(chance, -0.29, 0.08, 0.145, [0.2, 0.36], [C.mackerel, C.clay, C.paleBlue], 0.4)
    const slopes = range(chance, -0.17, 0.035, 0.08, [0.15, 0.28], [C.sand, C.grass, C.sand], 0.18)
    grove(chance, slopes.hills, ['round'], 0.024, 12, slopes.group)
    const downtown = far(city(chance, -0.78, -0.18, 0.06, 0.15, [C.herring, C.cream, C.mackerel, C.white, C.clay], -0.09, 0), 0.2)
    downtown.add(tower(chance, 0.06, 0.175, C.herring, -0.47, -0.08))
    const shore = far(new THREE.Group(), 0.04)
    streets(chance, -LAND, LAND, [C.white, C.cream, C.mint, C.pink], [C.roofTerracotta, C.roofTile], 0.012, 0.3, 'palm', shore)
    for (let x = -LAND; x < LAND; x += 0.12 + chance() * 0.35) shore.add(tree('palm', x, 0, 0.02, 0.085 + chance() * 0.045, chance, true))
    return g.add(mountains.group, slopes.group, downtown, shore)
  },
}
