import { trim } from '../trim'
import * as THREE from 'three/webgpu'
import { BOX, ball, bar, bulb, chip, cyl, fuse, mat, pane, prism, rand, rbox, torus, slight } from '../kit'
import { gleam, streaks } from '../gleam'
import { BAY_PITCH, deckOf, type ClassId, type ShipClass } from '../sim/layout'
import { C, FINISH } from '../style'

// Where the house stands: at the stern, at the stern with deck cranes, two bays forward of the stern,
// split in two with the funnel aft and the bridge forward, or with the bridge right up in the bow.
export type Plan = 'aft' | 'geared' | 'mid' | 'twin' | 'bow'
const PLANS: Record<ClassId, Plan[]> = {
  coaster: ['aft'], feeder: ['aft', 'geared'], panamax: ['aft', 'mid'], neo: ['aft', 'twin'],
  mega: ['twin', 'aft'], malacca: ['twin', 'bow'], titan: ['bow'],
}
const ACCENTS = [C.signalYellow, C.white, C.orange, C.signalRed]
const FUNNELS = 3

export interface Rig { plan: Plan; funnel: number; accent: string; key: string }

function hash(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

// A ship's design follows from its name, so the same ship looks the same on every call.
export function rigFor(spec: ShipClass, name = ''): Rig {
  const h = hash(name)
  const plan = name ? PLANS[spec.id][h % PLANS[spec.id].length] : 'aft'
  const funnel = (h >>> 4) % FUNNELS
  return { plan, funnel, accent: ACCENTS[(h >>> 8) % ACCENTS.length], key: `${spec.id}|${plan}|${funnel}` }
}

// Where each bay of boxes sits along the hull, from the stern forward.
export function bayXs(spec: ShipClass, plan: Plan): number[] {
  const stern = -spec.length / 2
  const run = (from: number, count: number) => Array.from({ length: count }, (_, i) => stern + from + i * BAY_PITCH)
  if (plan === 'mid') return [...run(0.25, 2), ...run(0.96, spec.bays - 2)]
  if (plan === 'twin') return [...run(0.46, 3), ...run(1.37, spec.bays - 3)]
  if (plan === 'bow') return run(0.5, spec.bays)
  // The boxes begin right behind the house, or behind the crane of a ship that carries one.
  return run(0.24 + houseOf(spec) + (plan === 'geared' ? 0.08 : 0), spec.bays)
}
// How long the house of a ship is that has it at the stern.
const houseOf = (spec: ShipClass): number => ({ coaster: 0.15, feeder: 0.19, panamax: 0.23 } as Partial<Record<ClassId, number>>)[spec.id] ?? 0.28

// Stand-ins for the two colours a shipping line paints its ships in. Every copy swaps in its own.
const LINE = new THREE.MeshStandardMaterial({ color: C.navy, roughness: FINISH.hull })
const TRIM = new THREE.MeshStandardMaterial({ color: C.signalYellow, roughness: FINISH.matte })
const inLine = (mesh: THREE.Mesh) => ((mesh.material = LINE), mesh)
const inTrim = (mesh: THREE.Mesh) => ((mesh.material = TRIM), mesh)

function waterline(length: number, beam: number): THREE.Shape {
  const shape = new THREE.Shape()
  const l = length / 2
  const b = beam / 2
  shape.moveTo(-l, -b * 0.8)
  shape.lineTo(l * 0.35, -b)
  shape.quadraticCurveTo(l * 0.85, -b, l, 0)
  shape.quadraticCurveTo(l * 0.85, b, l * 0.35, b)
  shape.lineTo(-l, b * 0.8)
  shape.quadraticCurveTo(-l * 1.06, 0, -l, -b * 0.8)
  return shape
}

// `out` is how far it stands out from the shape, where that is not as much as its edges are rounded.
function layer(shape: THREE.Shape, depth: number, bevel: number, y: number, material: THREE.Material, out = bevel): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: true, bevelSize: out, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12,
  })
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(geo, material)
  mesh.position.y = y
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

// A length of rail along the ship at height y, with its posts.
function railing(g: THREE.Group, x0: number, x1: number, y: number, z: number, color: string = C.white): void {
  if (x1 - x0 < 0.02) return
  for (const up of [0.014, 0.024]) g.add(slight(chip(x1 - x0, 0.0025, 0.0025, color, (x0 + x1) / 2, y + up, z)))
  const n = Math.max(1, Math.round((x1 - x0) / 0.06))
  for (let i = 0; i <= n; i++) g.add(slight(chip(0.003, 0.026, 0.003, color, x0 + ((x1 - x0) * i) / n, y + 0.013, z)))
}
// A ring stood on edge, facing the side.
const ring = (r: number, thick: number, color: string, x: number, y: number, z: number): THREE.Mesh => slight(torus(r, thick, color, x, y, z))
// A round window with a brass or a white rim.
function porthole(g: THREE.Group, x: number, y: number, z: number, rim: string, late = false): void {
  const side = Math.sign(z)
  const rimmed = cyl(0.0105, 0.0105, 0.005, rim, x, y, z, 12)
  rimmed.rotation.x = Math.PI / 2
  g.add(slight(rimmed), pane(0.0115, 0.0115, 0.005, x, y, z + side * 0.0012, late))
}

// What shows on the sides of the hull: rust and old tyres on the first ships, ports and anchors on all, clean sweeping lines on the last.
function hullwork(g: THREE.Group, spec: ShipClass, age: number): void {
  const { length, beam, freeboard } = spec
  const [l, half] = [length / 2, beam / 2]
  const skin = half + Math.min(beam, freeboard) * 0.12
  // The side is straight from here to here.
  const [from, to] = [-l * 0.55, l * 0.33]
  // It draws in a little towards the stern.
  const at = (x: number) => skin - half * 0.2 * Math.max(0, (0.35 * l - x) / (1.35 * l))
  // Her name is written here (`Form` in `sim/ship.ts`): nothing goes across it.
  const named = Math.min(1.28, l) * 0.34
  const clear = (x: number, wide: number) => Math.abs(x + l * 0.08) > named + wide
  for (const side of [-1, 1]) {
    // An anchor in its pocket.
    const [ax, az] = [l * 0.72, side * (half * 0.62 + 0.004)]
    g.add(cyl(0.012, 0.012, 0.012, C.iron, ax, freeboard * 0.62, az, 10), chip(0.024, 0.005, 0.006, C.iron, ax, freeboard * 0.4, az + side * 0.006), chip(0.005, 0.024, 0.006, C.iron, ax, freeboard * 0.5, az + side * 0.006))
    if (age === 0) {
      const chance = rand(17)
      for (let k = 0; k < 9; k++) {
        const x = from + chance() * (to - from) * 1.1
        const high = 0.012 + chance() * 0.03
        const stain = chip(0.008 + chance() * 0.02, high, 0.003, chance() < 0.6 ? C.brick : C.timber, x, freeboard - 0.03 - high / 2 - chance() * 0.016, side * (at(x) - 0.0004))
        if (clear(x, 0.02)) g.add(stain)
      }
      for (let x = from; x < to + 0.1; x += 0.11) if (clear(x, 0.02)) g.add(ring(0.017, 0.0075, C.rubber, x, freeboard * 0.42, side * (at(x) + 0.004)), chip(0.002, freeboard * 0.5, 0.002, C.rope, x, freeboard * 0.75, side * (at(x) + 0.004)))
    } else if (age === 1) {
      // Riveted plates: a belt along the side, and a row of portholes. On a small ship the name reaches down to where the belt would be.
      for (const y of length < 2 ? [] : [0.17, 0.25]) for (let k = 0; k < 6; k++) {
        const [a, b] = [-l * 0.9 + (k * l * 1.25) / 6, -l * 0.9 + ((k + 1) * l * 1.25) / 6]
        g.add(bar([a, freeboard * y, side * at(a)], [b, freeboard * y, side * at(b)], 0.0028, C.cream, 5))
      }
      for (let k = 0; k < 4; k++) porthole(g, from - 0.06 + k * 0.034, freeboard * 0.7, side * (at(from) - 0.0005), C.ochre, k % 2 === 0)
    } else if (age < 4) {
      // Draught marks and a pilot's door.
      for (const x of [from, to]) for (let k = 0; k < 4; k++) g.add(chip(0.008, 0.004, 0.003, C.white, x, 0.02 + k * 0.016, side * at(x)))
      g.add(chip(0.03, freeboard * 0.36, 0.004, C.iron, to - 0.3, freeboard * 0.42, side * at(to - 0.3)), chip(0.034, 0.005, 0.005, C.signalYellow, to - 0.3, freeboard * 0.62, side * at(to - 0.3)))
    } else {
      // A white line that rises towards the bow, and a run of lights under the deck.
      const n = 18
      const line = (k: number): [number, number, number] => {
        const x = -l * 0.92 + (k / n) * l * 1.27
        return [x, freeboard * (0.18 + 0.46 * Math.max(0, (k / n - 0.76) / 0.24) ** 1.4), side * (at(x) + 0.0005)]
      }
      for (let k = 0; k < n; k++) g.add(bar(line(k), line(k + 1), 0.0045, C.white, 5))
      for (let x = from; x < to; x += 0.11) g.add(pane(0.06, 0.005, 0.004, x, freeboard * 0.66, side * (at(x) + 0.001)))
      if (age > 4) for (let k = 0; k < 3; k++) g.add(chip(0.05 - k * 0.012, 0.006, 0.004, C.lampIce, l * 0.2 - k * 0.012, freeboard * 0.34 - k * 0.012, side * at(l * 0.2)))
    }
  }
}

// The house of the first two ships: planks and brass portholes on the one, cream paint and square lines on the other. Both have
// an open wheelhouse with a pitched or a flat roof on top.
function oldHouse(g: THREE.Group, age: number, cx: number, len: number, width: number, deck: number, height: number): number {
  const wood = age === 0
  const top = deck + height
  const lower = height - 0.062
  g.add(rbox(len, lower, width, wood ? C.cream : C.cream, cx, deck + lower / 2, 0, 0.01), rbox(len + 0.018, 0.007, width + 0.022, wood ? C.timber : C.white, cx, deck + lower, 0, 0.003))
  if (wood) for (let y = deck + 0.012; y < deck + 0.05; y += 0.0125) g.add(chip(len + 0.004, 0.0095, width + 0.004, y > deck + 0.03 ? C.timber : C.timberDark, cx, y, 0))
  for (let y = deck + lower - 0.026; y > deck + (wood ? 0.055 : 0.02); y -= 0.046) {
    const n = Math.max(2, Math.round(len / 0.05))
    for (let k = 0; k < n; k++) for (const side of [-1, 1]) porthole(g, cx + ((k + 0.5) / n - 0.5) * len * 0.86, y, side * (width / 2 + 0.001), wood ? C.ochre : C.white, k % 2 === 0)
    for (const z of [-0.26, 0, 0.26]) g.add(pane(0.005, 0.014, 0.016, cx + len / 2 + 0.001, y, z * width))
  }
  // The wheelhouse.
  const [w, d] = [len * 0.6, width * 0.72]
  const x = cx + len * 0.12
  g.add(rbox(w, 0.05, d, wood ? C.timber : C.white, x, top - 0.034, 0, 0.007), chip(w + 0.004, 0.017, d * 0.86, C.glass, x, top - 0.026, 0), chip(w * 0.8, 0.017, d + 0.004, C.glass, x, top - 0.026, 0))
  for (const z of [-0.3, 0, 0.3]) g.add(chip(w + 0.007, 0.018, 0.005, wood ? C.timberDark : C.white, x, top - 0.026, z * d))
  if (wood) {
    const roof = prism([[-d / 2 - 0.012, 0], [0, 0.022], [d / 2 + 0.012, 0]], w + 0.026, C.brick, 0.004)
    roof.rotation.y = Math.PI / 2
    roof.position.set(x, top - 0.01, 0)
    g.add(roof)
  } else g.add(rbox(w + 0.02, 0.008, d + 0.022, C.slate, x, top - 0.006, 0, 0.003), chip(0.03, 0.012, 0.05, C.ochre, x, top + 0.004, 0))
  for (const side of [-1, 1]) {
    railing(g, cx - len / 2, cx + len / 2, deck + lower + 0.003, side * (width / 2 + 0.004), wood ? C.timber : C.white)
    g.add(ring(0.0095, 0.0035, C.orange, x, deck + lower + 0.018, side * (width / 2 + 0.009)))
    g.add(bulb(0.0055, side < 0 ? C.lampRed : C.lampGreen, x + w / 2, top - 0.004, side * (d / 2 + 0.008), 2))
  }
  // A ventilator with its mouth to the wind, either side of the funnel.
  for (const side of [-1, 1]) {
    const [vx, vz] = [cx - len * 0.36, side * width * 0.32]
    const cowl = ball(0.0125, wood ? C.ochre : C.white, vx + 0.004, deck + lower + 0.042, vz)
    const mouth = cyl(0.009, 0.0105, 0.006, C.signalRed, vx + 0.014, deck + lower + 0.043, vz, 10)
    mouth.rotation.z = -Math.PI / 2
    g.add(cyl(0.007, 0.008, 0.04, wood ? C.ochre : C.white, vx, deck + lower + 0.02, vz, 9), cowl, mouth)
  }
  return top + (wood ? 0.012 : 0)
}

// The house of the biggest ships: one white shell, leaning forward, with ribbons of glass all the way round it.
function shell(g: THREE.Group, age: number, cx: number, len: number, width: number, deck: number, height: number): number {
  const top = deck + height
  const lean = Math.min(0.035, len * 0.16)
  const body = prism([[-len / 2, 0], [len / 2 - lean * 0.4, 0], [len / 2 + lean, height], [-len / 2 + lean * 1.4, height]], width, C.white, 0.016)
  body.position.set(cx, deck, 0)
  g.add(body)
  const bands = Math.max(2, Math.floor((height - 0.05) / 0.074))
  for (let k = 0; k < bands; k++) {
    const y = height - 0.05 - k * 0.074
    const t = y / height
    const [back, front] = [-len / 2 + lean * 1.4 * t, len / 2 - lean * 0.4 + lean * 1.4 * t]
    g.add(pane(front - back - 0.028, 0.022, width + 0.034, cx + (front + back) / 2 + 0.004, deck + y, 0, k % 2 === 1), pane(front - back + 0.034, 0.022, width * 0.86, cx + (front + back) / 2, deck + y, 0, k % 2 === 1))
    g.add(chip(front - back + 0.02, 0.004, width + 0.044, C.gullGrey, cx + (front + back) / 2, deck + y - 0.017, 0))
  }
  // The bridge: a lens of glass from side to side under a thin white roof.
  const wide = width + Math.min(0.1, width * 0.24)
  const x = cx + lean
  g.add(rbox(len * 0.86, 0.012, wide, C.white, x, top + 0.004, 0, 0.005), rbox(len * 0.78, 0.034, wide - 0.012, C.glass, x + 0.004, top + 0.025, 0, 0.014), rbox(len * 0.92, 0.01, wide + 0.01, C.white, x, top + 0.046, 0, 0.004))
  for (const [side, lamp] of [[-1, C.lampRed], [1, C.lampGreen]] as const) g.add(bulb(0.006, lamp, x + len * 0.3, top + 0.006, side * (wide / 2 + 0.004), 2))
  for (let k = 0; k < 5; k++) g.add(bulb(0.0055, C.lampIce, x + len * 0.45, top + 0.004, (k / 4 - 0.5) * wide * 0.8))
  for (const z of [-0.27, 0.27]) g.add(cyl(0.012, 0.016, 0.014, C.gullGrey, x - len * 0.2, top + 0.056, z * width, 12), ball(age > 4 ? 0.026 : 0.021, C.white, x - len * 0.2, top + 0.076, z * width))
  return top + 0.052
}

// A white shell rising out of the deck, with a ribbon of glass round it.
function dome(g: THREE.Group, x: number, y: number, rx: number, ry: number, rz: number): void {
  const turned = (from: number, to: number, out: number, material: THREE.Material): THREE.Mesh => {
    const arc = Array.from({ length: 11 }, (_, i) => {
      const a = from + ((to - from) * i) / 10
      return new THREE.Vector2(Math.max(0.0001, Math.cos(a) * out), Math.sin(a) * out)
    })
    const mesh = new THREE.Mesh(new THREE.LatheGeometry(arc, 32), material)
    mesh.scale.set(rx, ry, rz)
    mesh.position.set(x, y, 0)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  g.add(turned(0, Math.PI / 2, 1, mat(C.white)))
  for (const [k, at] of [0.3, 0.72].entries()) g.add(turned(at, at + 0.17, 1.012, pane(1, 1, 1, 0, 0, 0, k === 1).material as THREE.Material))
}

// What stands about on deck in each age.
function fittings(g: THREE.Group, spec: ShipClass, rig: Rig, age: number, { fore, castleTop, bays, cargo }: { fore: number; castleTop: number; bays: number[]; cargo: number }): void {
  const [l, half] = [spec.length / 2, spec.beam / 2]
  const deck = deckOf(spec)
  const stern = -l
  if (age < 2 && rig.plan === 'aft') {
    // The mast before the hold, its derricks topped up out of the way of the port's cranes.
    const x = fore + 0.035
    const tall = 0.25 + age * 0.08
    const paint = age ? C.ochre : C.timber
    g.add(cyl(0.0055, 0.009, tall, paint, x, castleTop + tall / 2, 0, 8), chip(0.007, 0.007, 0.075, paint, x, castleTop + tall * 0.76, 0), ball(0.0075, C.signalYellow, x, castleTop + tall + 0.004, 0))
    for (const side of [-1, 1]) {
      g.add(bar([x, castleTop + 0.02, side * 0.012], [x + 0.016, castleTop + tall * 0.86, side * 0.042], 0.0042, age ? C.white : C.ochre, 6), bar([x, castleTop + tall * 0.95, 0], [x + 0.016, castleTop + tall * 0.86, side * 0.042], 0.0012, C.iron, 4))
      g.add(bar([x, castleTop + tall * 0.9, 0], [l - 0.05, castleTop, side * 0.006], 0.0012, C.iron, 4), bar([x, castleTop + tall * 0.9, 0], [x - 0.03, deck, side * half * 0.86], 0.0012, C.iron, 4))
    }
    g.add(bar([x, castleTop + tall * 0.94, 0], [stern + 0.18, deck + cargo + 0.07, 0], 0.001, C.iron, 4))
  }
  if (age === 0) {
    // Rope, a barrel and a crate on the poop, and a flag with a patch in it.
    g.add(torus(0.013, 0.0045, C.rope, stern + 0.05, deck + 0.005, 0.03).rotateX(Math.PI / 2), torus(0.01, 0.004, C.rope, stern + 0.05, deck + 0.012, 0.03).rotateX(Math.PI / 2))
    g.add(cyl(0.0095, 0.0095, 0.024, C.timber, stern + 0.05, deck + 0.014, -0.035, 10), cyl(0.01, 0.01, 0.004, C.iron, stern + 0.05, deck + 0.014, -0.035, 10), rbox(0.024, 0.02, 0.024, C.ochre, stern + 0.066, deck + 0.012, -0.004, 0.003))
  }
  if (age < 4) g.add(bar([stern + 0.012, deck, 0], [stern - 0.012, deck + 0.07, 0], 0.0022, C.timber, 5), chip(0.034, 0.02, 0.002, age ? C.signalBlue : C.signalRed, stern - 0.028, deck + 0.058, 0), chip(0.034, 0.006, 0.0026, C.white, stern - 0.028, deck + 0.058, 0))
  if (age > 0 && age < 4) {
    // Mooring winches with the rope still on them, bitts, and hatch vents.
    for (const side of [-1, 1]) {
      const drum = cyl(0.0085, 0.0085, 0.022, C.rope, stern + 0.045, deck + 0.012, side * half * 0.42, 10)
      drum.rotation.x = Math.PI / 2
      g.add(drum, chip(0.02, 0.014, 0.005, C.signalYellow, stern + 0.045, deck + 0.009, side * (half * 0.42 + 0.014)))
      for (const dx of [0, 0.018]) g.add(cyl(0.004, 0.004, 0.014, C.iron, fore + 0.12 + dx, castleTop + 0.007, side * half * 0.5, 7))
    }
  }
  if (age === 2 || age === 3) for (const x of bays) for (const side of [-1, 1]) g.add(chip(0.012, 0.018, 0.01, C.signalYellow, x + 0.06, deck + 0.009, side * (half - 0.012)))
  if (age > 3) {
    // A smooth cowl over the bow that parts the wind before the boxes, and lights along the lashing bridges.
    if (rig.plan !== 'bow') dome(g, fore + 0.09, castleTop - 0.004, 0.1, 0.13, half * 0.6)
    for (let i = 1; i < bays.length; i++) if (bays[i] - bays[i - 1] < BAY_PITCH + 0.02) for (const side of [-1, 1]) g.add(bulb(0.005, C.lampIce, (bays[i] + bays[i - 1]) / 2, deck + BOX.h * 2 + 0.01, side * (half - 0.012)))
    if (rig.plan !== 'bow' && age > 4) {
      // A sail that turns on the spot to catch the wind, right aft.
      g.add(cyl(0.024, 0.024, cargo * 0.8, C.white, stern + 0.075, deck + cargo * 0.4, 0, 18), cyl(0.034, 0.034, 0.01, C.white, stern + 0.075, deck + cargo * 0.8, 0, 18), inTrim(cyl(0.0248, 0.0248, cargo * 0.12, C.white, stern + 0.075, deck + cargo * 0.62, 0, 18)))
    }
  }
}

// Ships of each size are of an age. The smallest is an old tramp with a wooden house and derricks, and the next a freighter of the
// fifties; the middle ones are of today, and the biggest are white shells with glass all round, which no yard has built yet.
const AGES: Record<ClassId, number> = { coaster: 0, feeder: 1, panamax: 2, neo: 3, mega: 4, malacca: 5, titan: 6 }

function build(spec: ShipClass, rig: Rig): THREE.Group {
  const g = new THREE.Group()
  const age = AGES[spec.id]
  const { length, beam, draft, freeboard } = spec
  const DECK = deckOf(spec)
  // Small ships have small fittings.
  const small = Math.min(1, 0.45 + beam)
  const l = length / 2
  const stern = -l
  const bevel = Math.min(beam, freeboard) * 0.12
  const cargo = spec.tiers * BOX.h

  // Hull: antifoul below, the line's colour above, a white boot-top at the waterline and a stripe under the deck.
  g.add(
    layer(waterline(length, beam), draft, bevel, -draft, mat(C.antifoul, FINISH.hull)),
    layer(waterline(length, beam), freeboard, bevel, 0, LINE),
    layer(waterline(length, beam), 0.012, 0.002, -0.002, mat(C.white, FINISH.hull), bevel + 0.003),
    layer(waterline(length, beam), 0.01, 0.002, freeboard - 0.022, TRIM, bevel + 0.003),
    ...(age > 4 ? [layer(waterline(length, beam), freeboard * 0.17, 0.002, freeboard * 0.7, mat(C.white, FINISH.hull), bevel + 0.0022)] : []),
    layer(waterline(length - 0.03, beam - 0.012), 0.003, 0.002, DECK - 0.002, mat(C.deck)),
  )
  const nose = ball(draft * 0.42, C.antifoul, l - 0.03, -draft * 0.55, 0)
  nose.scale.set(2.2, 1, 1)
  const aft = stern * 1.03 - bevel
  const hub = cyl(0.011, 0.011, 0.03, C.ochre, aft - 0.004, -draft * 0.6, 0, 10)
  hub.rotation.z = Math.PI / 2
  g.add(nose, hub, rbox(0.045, draft * 0.9, 0.014, C.antifoul, aft - 0.04, -draft * 0.5, 0, 0.005))
  for (let i = 0; i < 4; i++) {
    const turn = (i / 4) * Math.PI * 2 + 0.4
    const blade = ball(0.02, C.ochre, aft - 0.004, -draft * 0.6 + Math.cos(turn) * 0.017, Math.sin(turn) * 0.017)
    blade.scale.set(0.22, 1, 0.5)
    blade.rotation.x = turn
    g.add(blade)
  }

  hullwork(g, spec, age)

  // Forecastle: a raised deck that follows the bow, with its mast, breakwater and windlasses.
  const bays = bayXs(spec, rig.plan)
  const fore = bays[bays.length - 1] + BOX.l / 2 + 0.05
  const half = beam / 2
  const curve = (t: number): [number, number] =>
    [0.35 * l * (1 - t) ** 2 + 2 * t * (1 - t) * 0.85 * l + t * t * l, half * (1 - t * t)]
  const edge: [number, number][] = [[fore, half * 0.88]]
  for (let i = 0; i <= 14; i++) {
    const [x, z] = curve(i / 14)
    if (x > fore + 0.01) {
      if (edge.length === 1) edge[0][1] = Math.min(half, z + 0.01) * 0.88
      edge.push([x - 0.014, z * 0.88])
    }
  }
  const castle = new THREE.Shape()
  edge.forEach(([x, z], i) => (i ? castle.lineTo(x, -z) : castle.moveTo(x, -z)))
  for (let i = edge.length - 2; i >= 0; i--) castle.lineTo(edge[i][0], edge[i][1])
  castle.closePath()
  const castleTop = DECK + 0.03
  g.add(layer(castle, 0.022, 0.008, DECK, LINE))
  const mastX = fore + (l - fore) * 0.5
  g.add(
    chip(0.012, 0.03, edge[0][1] * 1.7, C.white, fore + 0.02, castleTop + 0.012, 0),
    cyl(0.005, 0.007, 0.13, C.white, mastX, castleTop + 0.065, 0, 8),
    chip(0.008, 0.008, 0.07, C.white, mastX, castleTop + 0.1, 0),
    bulb(0.007, C.lampWhite, mastX, castleTop + 0.136, 0),
  )
  for (const z of [-0.035, 0.035]) {
    const winch = cyl(0.011, 0.011, 0.03, C.iron, fore + 0.07, castleTop + 0.011, z, 10)
    winch.rotation.x = Math.PI / 2
    g.add(winch)
  }

  // A house of several decks, each with a band of windows, under a bridge that is wider than the house.
  const tower = (cx: number, len: number, width: number, height: number): number => {
    const top = DECK + height
    if (age < 2) return oldHouse(g, age, cx, len, width, DECK, height)
    if (age > 3) return shell(g, age, cx, len, width, DECK, height)
    g.add(rbox(len, height, width, C.white, cx, DECK + height / 2, 0, 0.018))
    for (let y = top - 0.036; y > DECK + 0.04; y -= 0.068) {
      g.add(
        pane(len * 0.8, 0.017, 0.006, cx, y, width / 2 + 0.001),
        pane(0.006, 0.017, width * 0.8, cx + len / 2 + 0.001, y, 0),
      )
    }
    const bridge = cx + len * 0.16
    const wing = Math.min(0.09, beam * 0.24)
    g.add(
      rbox(len * 0.62, 0.04, width + wing, C.white, bridge, top + 0.02, 0, 0.012),
      chip(len * 0.62 + 0.005, 0.017, width + wing + 0.005, C.glass, bridge, top + 0.023, 0),
      rbox(len * 0.68, 0.008, width + wing + 0.01, C.white, bridge, top + 0.044, 0, 0.003),
    )
    for (const z of [-width * 0.24, width * 0.24]) g.add(ball(age > 2 ? 0.02 : 0.013, C.white, cx - len * 0.12, top + 0.054, z))
    // Stairs up the back of the house from deck to deck, a rail round its roof, and on the later ones glass wings to the bridge.
    const decks = Math.floor((height - 0.03) / 0.068)
    for (let k = 0; k < decks; k++) {
      const [y0, y1, z0, z1] = [DECK + 0.03 + k * 0.068, DECK + 0.03 + (k + 1) * 0.068, (k % 2 ? 0.3 : -0.3) * width, (k % 2 ? -0.3 : 0.3) * width]
      g.add(bar([cx - len / 2 - 0.012, y0, z0], [cx - len / 2 - 0.012, y1, z1], 0.0045, C.steel, 5), chip(0.024, 0.004, width * 0.8, C.gullGrey, cx - len / 2 - 0.01, y1, 0))
    }
    for (const side of [-1, 1]) {
      railing(g, cx - len / 2, cx - len * 0.16, top, side * width * 0.48)
      if (age > 2) g.add(chip(len * 0.4, 0.03, 0.034, C.glass, bridge, top + 0.022, side * (width + wing) / 2), chip(len * 0.44, 0.006, 0.04, rig.accent, bridge, top + 0.002, side * (width + wing) / 2))
      g.add(ring(0.0075, 0.0025, C.orange, cx + len * 0.32, DECK + 0.036, side * (width / 2 + 0.002)))
    }
    // Red to port and green to starboard on the wings of the bridge, and floodlights over the deck.
    for (const [side, lamp] of [[-1, C.lampRed], [1, C.lampGreen]] as const) g.add(bulb(0.0055, lamp, bridge + len * 0.26, top + 0.012, side * ((width + wing) / 2 + 0.004), 2))
    for (const z of [-width * 0.3, width * 0.3]) g.add(bulb(0.006, C.lampWarm, cx + len / 2 + 0.006, top - 0.008, z))
    return top + 0.048
  }
  let radarAt = new THREE.Vector3()
  let stack = [0, 0, 0]
  const mast = (x: number, roof: number, height: number): void => {
    g.add(cyl(0.004, 0.006, height, C.rope, x, roof + height / 2, 0, 8), chip(0.008, 0.008, 0.06, C.rope, x, roof + height * 0.6, 0))
    radarAt = new THREE.Vector3(x, roof + height + 0.004, 0)
  }
  const funnel = (x: number, base: number, h: number): void => {
    if (age === 0) {
      // Tall and thin, with a black top and a steam pipe up its front.
      const tall = h + 0.1
      stack = [x, base + tall + 0.03, 0]
      g.add(
        inLine(cyl(0.017, 0.02, tall, C.navy, x, base + tall / 2, 0, 14)), inTrim(cyl(0.0185, 0.019, tall * 0.2, C.white, x, base + tall * 0.6, 0, 14)),
        cyl(0.0185, 0.0185, tall * 0.2, C.iron, x, base + tall * 0.91, 0, 14), cyl(0.0035, 0.0035, tall * 0.9, C.ochre, x + 0.021, base + tall * 0.45, 0, 6),
      )
      for (const z of [-1, 1]) g.add(bar([x, base + tall * 0.75, z * 0.012], [x + 0.05, base, z * 0.05], 0.0014, C.iron, 4))
      return
    }
    if (age > 3) {
      // Swept back like a fin, with a glowing slot.
      stack = [x - 0.03, base + h + 0.03, 0]
      const fin = prism([[-0.075, 0], [0.06, 0], [0.012, h], [-0.07, h]], 0.07, C.navy, 0.01)
      const stripe = prism([[-0.0745, h * 0.55], [0.0365, h * 0.55], [0.0265, h * 0.76], [-0.0725, h * 0.76]], 0.073, C.white, 0.002)
      for (const [part, paint] of [[fin, inLine], [stripe, inTrim]] as const) {
        part.position.set(x, base, 0)
        g.add(paint(part))
      }
      g.add(chip(0.06, 0.01, 0.05, C.iron, x - 0.03, base + h + 0.012, 0), pane(0.05, 0.006, 0.09, x - 0.015, base + h * 0.4, 0))
      return
    }
    stack = [x, base + h + 0.03, 0]
    if (rig.funnel === 0) {
      g.add(
        inLine(cyl(0.036, 0.044, h, C.navy, x, base + h / 2, 0)),
        inTrim(cyl(0.0405, 0.0425, h * 0.28, C.white, x, base + h * 0.64, 0)),
        cyl(0.03, 0.034, 0.012, C.iron, x, base + h + 0.004, 0),
      )
    } else if (rig.funnel === 1) {
      g.add(
        inLine(rbox(0.09, h, 0.076, C.navy, x, base + h / 2, 0, 0.016)),
        inTrim(chip(0.094, h * 0.28, 0.08, C.white, x, base + h * 0.64, 0)),
        chip(0.066, 0.012, 0.052, C.iron, x, base + h + 0.004, 0),
      )
    } else {
      for (const z of [-0.03, 0.03]) {
        g.add(
          inLine(cyl(0.017, 0.021, h, C.navy, x, base + h / 2, z, 12)),
          inTrim(cyl(0.0205, 0.022, h * 0.24, C.white, x, base + h * 0.66, z, 12)),
          cyl(0.013, 0.014, 0.01, C.iron, x, base + h + 0.003, z, 10),
        )
      }
      g.add(chip(0.022, 0.012, 0.06, C.white, x, base + h * 0.3, 0))
    }
  }
  const lifeboat = (x: number, y: number, z: number): void => {
    const boat = ball(0.016, C.orange, x, y, z + 0.016)
    boat.scale.set(2.3, 1, 1)
    g.add(boat, chip(0.07, 0.008, 0.012, C.white, x, y + 0.02, z + 0.006))
  }
  // Deck crane of a geared ship, topped up out of the way while the port's cranes work.
  const derrick = (x: number, base: number, lean: number): void => {
    g.add(
      cyl(0.02, 0.026, 0.17, C.white, x, base + 0.085, 0, 14),
      rbox(0.056, 0.05, 0.062, C.cream, x, base + 0.195, 0, 0.012),
      chip(0.006, 0.02, 0.04, C.glass, x + Math.sign(lean) * 0.029, base + 0.2, 0),
      chip(0.022, 0.014, 0.044, C.iron, x + lean, base + 0.45, 0),
      bar([x + lean, base + 0.44, 0], [x + lean, base + 0.3, 0], 0.0025, C.iron, 5),
      chip(0.016, 0.02, 0.016, C.signalYellow, x + lean, base + 0.295, 0),
    )
    for (const z of [-0.014, 0.014]) g.add(inTrim(bar([x, base + 0.2, z], [x + lean, base + 0.45, z], 0.007, C.white)))
  }

  if (rig.plan === 'aft' || rig.plan === 'geared') {
    const height = cargo + 0.07
    const house = houseOf(spec)
    const roof = tower(stern + 0.09 + house / 2, house, beam * 0.84, height)
    // The old houses step back under their wheelhouse, and the funnel stands on the step.
    const step = age < 2 ? 0.062 : 0
    funnel(stern + 0.09 + house * 0.18, DECK + height - step, 0.1 * small + step)
    mast(stern + 0.09 + house * 0.75, roof, 0.05)
    lifeboat(stern + 0.09 + house * 0.4, DECK + height * 0.5, beam * 0.42)
    if (rig.plan === 'geared') {
      derrick(stern + 0.09 + house + 0.055, DECK, 0.05)
      derrick(fore + 0.07, castleTop, 0.05)
    }
  } else if (rig.plan === 'mid') {
    const height = cargo + 0.08
    const roof = tower(stern + 0.68, 0.24, beam - 0.05, height)
    funnel(stern + 0.6, DECK + height, 0.09)
    mast(stern + 0.74, roof, 0.05)
    lifeboat(stern + 0.67, DECK + height * 0.45, beam / 2 - 0.025)
    g.add(
      cyl(0.004, 0.006, 0.1, C.white, stern + 0.05, DECK + 0.05, 0, 8),
      bulb(0.006, C.lampWhite, stern + 0.05, DECK + 0.105, 0),
      chip(0.05, 0.02, 0.05, C.iron, stern + 0.1, DECK + 0.01, 0),
    )
  } else if (rig.plan === 'bow') {
    // A low house in the bow with the boxes sheltered behind it, and two sails that turn on the spot to catch the wind.
    const x = l - 0.42
    const roof = tower(x, 0.16, beam * 0.7, 0.36)
    mast(x + 0.02, roof, 0.05)
    dome(g, stern + 0.255, DECK, 0.145, 0.17, beam * 0.4)
    funnel(stern + 0.265, DECK + 0.14, 0.14)
    for (const [at, height] of [[stern + 0.09, cargo + 0.06], [l - 0.26, 0.32]]) {
      g.add(
        cyl(0.03, 0.03, height, C.white, at, DECK + height / 2, 0),
        cyl(0.042, 0.042, 0.012, C.white, at, DECK + height, 0),
        inTrim(cyl(0.0308, 0.0308, height * 0.16, C.white, at, DECK + height * 0.8, 0)),
        inTrim(cyl(0.0308, 0.0308, height * 0.06, C.white, at, DECK + height * 0.55, 0)),
        cyl(0.038, 0.042, 0.024, C.iron, at, DECK + 0.012, 0),
      )
    }
  } else {
    if (age > 3) dome(g, stern + 0.25, DECK, 0.12, 0.18, beam * 0.34)
    else g.add(rbox(0.17, 0.16, beam * 0.6, C.white, stern + 0.24, DECK + 0.08, 0, 0.018), pane(0.12, 0.017, 0.006, stern + 0.24, DECK + 0.115, beam * 0.3 + 0.001))
    funnel(stern + 0.24, DECK + 0.16, 0.19)
    const roof = tower(stern + 1.09, 0.2, beam - 0.04, cargo + 0.09)
    mast(stern + 1.11, roof, 0.04)
    if (age < 4) lifeboat(stern + 0.24, DECK + 0.06, beam * 0.3)
  }

  // What the bigger ships have and the small ones do without: railings and hatches, then lashing bridges between the bays,
  // then a shield over the bow, and at last solar panels, floodlights and somewhere to land a helicopter.
  const grade = spec.dredge
  fittings(g, spec, rig, age, { fore, castleTop, bays, cargo })
  for (const x of bays) g.add(chip(BOX.l + 0.004, 0.012, beam * 0.86, C.steel, x, DECK + 0.001, 0))
  if (grade >= 1) for (const side of [-1, 1]) {
    const [from, to] = [stern + 0.05, l * 0.42]
    g.add(chip(to - from, 0.004, 0.004, C.white, (from + to) / 2, DECK + 0.034, side * (half - 0.006)))
    for (let x = from; x <= to; x += 0.1) g.add(chip(0.004, 0.036, 0.004, C.white, x, DECK + 0.017, side * (half - 0.006)))
  }
  if (grade >= 2) for (let i = 1; i < bays.length; i++) {
    if (bays[i] - bays[i - 1] > BAY_PITCH + 0.02) continue
    const [x, high] = [(bays[i] + bays[i - 1]) / 2, BOX.h * (grade >= 3 ? 2 : 1)]
    for (const side of [-1, 1]) g.add(chip(age > 3 ? 0.012 : 0.008, high, 0.012, age > 3 ? C.white : C.signalYellow, x, DECK + high / 2, side * (half - 0.012)))
    g.add(chip(0.008, 0.008, beam - 0.02, C.steel, x, DECK + high, 0))
  }
  if (grade >= 3) {
    for (const x of [stern + 0.6, 0, l * 0.4]) for (const side of [-1, 1]) g.add(bulb(0.007, C.lampWhite, x, DECK + 0.045, side * (half - 0.006)))
  }
  if (grade >= 4) {
    // Solar panels on arms over the sides of the stern.
    for (const side of [-1, 1]) for (let k = 0; k < 3; k++) g.add(chip(0.05, 0.004, beam * 0.15, C.navy, stern + 0.17 + k * 0.056, DECK + 0.07, side * beam * 0.4), chip(0.004, 0.066, 0.004, C.white, stern + 0.17 + k * 0.056, DECK + 0.034, side * beam * 0.4))
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) {
      const tank = cyl(0.02, 0.02, 0.09, C.white, stern + 0.06, DECK + 0.03 + k * 0.045, side * beam * 0.24, 12)
      tank.rotation.z = Math.PI / 2
      g.add(tank)
    }
  }
  if (grade >= 5) {
    const pad = cyl(0.085, 0.085, 0.01, C.green, l - 0.13, castleTop + 0.05, 0, 24)
    g.add(pad, cyl(0.06, 0.06, 0.004, C.white, l - 0.13, castleTop + 0.056, 0, 24), cyl(0.05, 0.05, 0.006, C.green, l - 0.13, castleTop + 0.056, 0, 24), chip(0.03, 0.003, 0.008, C.white, l - 0.13, castleTop + 0.0605, 0))
    for (const side of [-1, 1]) g.add(chip(0.008, 0.003, 0.034, C.white, l - 0.13 + side * 0.014, castleTop + 0.0605, 0))
  }

  // Lamps along the rail, and one at the stern.
  const rail: number[] = []
  for (let x = stern + 0.1; x < l * 0.45; x += 0.24) rail.push(x)
  for (const x of rail) for (const side of [-1, 1]) g.add(chip(0.004, 0.03, 0.004, C.white, x, DECK + 0.015, side * (half - 0.008)), bulb(0.0045, C.lampWarm, x, DECK + 0.033, side * (half - 0.008)))
  g.add(bulb(0.006, C.lampWhite, stern - 0.004, DECK + 0.02, 0))

  const body = trim(fuse(g))
  const shine = gleam(body, { extra: streaks(rail, half, C.lampWarm) })
  if (shine) body.add(shine)
  const radar = rbox(0.07, 0.008, 0.012, C.rope, radarAt.x, radarAt.y, radarAt.z, 0.003)
  radar.name = 'radar'
  body.add(radar)
  // Where the smoke comes out.
  body.userData.stack = stack
  return body
}

const protos = new Map<string, THREE.Group>()

// The hull, house and gear of a ship, without cargo. `paint` are a ship's own two colours;
// without them the copy keeps the stand-ins, which is all a blueprint needs.
export function shipBody(
  spec: ShipClass, rig: Rig = rigFor(spec), paint?: { line: THREE.Material; trim: THREE.Material },
): THREE.Group {
  if (!protos.has(rig.key)) protos.set(rig.key, build(spec, rig))
  const body = protos.get(rig.key)!.clone(true)
  if (paint) {
    body.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.material === LINE) mesh.material = paint.line
      if (mesh.material === TRIM) mesh.material = paint.trim
    })
  }
  return body
}
