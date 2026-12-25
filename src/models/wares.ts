import * as THREE from 'three/webgpu'
import { BOX, ball, chip, cyl, fuse, rbox } from '../kit'
import { C } from '../style'
import { WARES, type WareId } from '../sim/wares'

// What the wares with a risk to them travel in. Every one takes up exactly the room of a box, stands on its own
// middle like a box, and has corners that another can be set down on.
const { l, h, w } = BOX
const posts = (color: string, g: THREE.Group) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(chip(0.009, h, 0.009, color, x * (l / 2 - 0.005), 0, z * (w / 2 - 0.005)))
}
const floor = (color: string) => chip(l, 0.01, w, color, 0, -h / 2 + 0.005, 0)
const rails = (color: string, g: THREE.Group) => {
  for (const z of [-1, 1]) g.add(chip(l, 0.007, 0.007, color, 0, h / 2 - 0.0035, z * (w / 2 - 0.004)))
}

const BUILD: Record<WareId, () => THREE.Group> = {
  // Slatted crates, open at the top, heaped with fruit.
  peaches() {
    const g = new THREE.Group()
    g.add(floor(C.timber), chip(l - 0.012, 0.05, w - 0.012, C.timberDark, 0, -0.012, 0))
    posts(C.timber, g)
    for (const y of [-0.024, -0.004, 0.016]) for (const z of [-1, 1]) g.add(chip(l, 0.013, 0.006, C.ochre, 0, y, z * (w / 2 - 0.003)))
    for (const y of [-0.024, -0.004, 0.016]) for (const x of [-1, 1]) g.add(chip(0.006, 0.013, w, C.ochre, x * (l / 2 - 0.003), y, 0))
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) {
      const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0145, 1), ball(1, (i + k) % 3 ? C.wrasse : C.coral).material)
      fruit.castShadow = true
      fruit.position.set(-0.066 + i * 0.0265, 0.021 + ((i * 7 + k * 3) % 3) * 0.002, -0.024 + k * 0.024)
      g.add(fruit)
    }
    return g
  },
  // Sacks, two deep, on a pallet with a rail round it.
  coffee() {
    const g = new THREE.Group()
    g.add(floor(C.timberDark))
    posts(C.brick, g)
    rails(C.brick, g)
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 3; i++) for (const z of [-1, 1]) {
      g.add(rbox(0.05, 0.03, 0.034, layer ? C.cobble : C.stone, (i - 1) * 0.052, -0.013 + layer * 0.029, z * 0.018, 0.012))
    }
    for (let i = 0; i < 3; i++) g.add(chip(0.02, 0.002, 0.012, C.timberDark, (i - 1) * 0.052, 0.0315, 0.018))
    return g
  },
  // One great block, chained down on a flat rack.
  marble() {
    const g = new THREE.Group()
    g.add(floor(C.iron), rbox(0.12, 0.054, 0.062, C.white, 0, -0.003, 0, 0.004), chip(0.07, 0.002, 0.063, C.gullGrey, 0.01, 0.006, 0), chip(0.04, 0.002, 0.063, C.gullGrey, -0.03, -0.014, 0))
    for (const x of [-1, 1]) g.add(chip(0.01, h, w, C.signalRed, x * (l / 2 - 0.005), 0, 0), chip(0.005, 0.058, 0.066, C.iron, x * 0.034, -0.001, 0))
    return g
  },
  // Panes stood on edge in a white frame.
  glassware() {
    const g = new THREE.Group()
    g.add(floor(C.white))
    posts(C.white, g)
    rails(C.white, g)
    for (let i = 0; i < 7; i++) g.add(chip(0.012, 0.058, 0.064, i % 2 ? C.paleBlue : C.teal, -0.066 + i * 0.022, 0, 0))
    g.add(chip(0.03, 0.022, 0.003, C.signalRed, 0, 0, w / 2 - 0.002))
    return g
  },
  // Trays of blooms, tier on tier of colour.
  flowers() {
    const g = new THREE.Group()
    g.add(floor(C.white), rbox(l - 0.004, 0.042, w - 0.004, C.weed, 0, -0.014, 0, 0.006))
    posts(C.white, g)
    const tones = [C.pink, C.coral, C.signalYellow, C.white, C.violet]
    for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) {
      const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.0125, 1), ball(1, tones[(i + k * 2) % 5]).material)
      bloom.castShadow = true
      bloom.position.set(-0.069 + i * 0.023, 0.016, -0.024 + k * 0.024)
      g.add(bloom)
    }
    for (let i = 0; i < 5; i++) g.add(chip(0.022, 0.014, 0.003, tones[i], -0.064 + i * 0.032, -0.012, w / 2 - 0.001))
    return g
  },
  // A tank in a frame.
  perfume() {
    const g = new THREE.Group()
    posts(C.navy, g)
    rails(C.navy, g)
    const tank = cyl(0.034, 0.034, l - 0.03, C.jellyGlow, 0, 0, 0, 20)
    tank.rotation.z = Math.PI / 2
    g.add(tank)
    for (const x of [-1, 0, 1]) {
      const band = cyl(0.0352, 0.0352, 0.007, C.signalYellow, x * 0.048, 0, 0, 20)
      band.rotation.z = Math.PI / 2
      g.add(band)
    }
    for (const z of [-1, 1]) g.add(chip(l, 0.007, 0.007, C.navy, 0, -h / 2 + 0.0035, z * (w / 2 - 0.004)))
    g.add(cyl(0.009, 0.009, 0.006, C.white, 0, 0.0355, 0, 12))
    return g
  },
  // Two bells hung in a timber frame.
  bells() {
    const g = new THREE.Group()
    g.add(floor(C.timberDark))
    posts(C.timber, g)
    rails(C.timber, g)
    g.add(chip(l, 0.009, 0.012, C.timber, 0, h / 2 - 0.0045, 0))
    for (const x of [-0.042, 0.042]) {
      g.add(cyl(0.011, 0.02, 0.034, C.ochre, x, 0.008, 0, 18), cyl(0.02, 0.029, 0.014, C.ochre, x, -0.016, 0, 18), cyl(0.03, 0.03, 0.004, C.coinEdge, x, -0.0245, 0, 18), ball(0.007, C.iron, x, -0.028, 0))
    }
    return g
  },
  // A white case with gilt frames showing on its sides.
  paintings() {
    const g = new THREE.Group()
    g.add(rbox(l, h, w, C.white, 0, 0, 0, 0.008))
    const views: [string, string][] = [[C.signalBlue, C.leaf], [C.wrasse, C.maroon], [C.violet, C.signalYellow]]
    views.forEach(([sky, land], i) => {
      const x = (i - 1) * 0.053
      for (const z of [-1, 1]) g.add(chip(0.044, 0.056, 0.003, C.ochre, x, 0, z * w / 2), chip(0.034, 0.046, 0.004, sky, x, 0, z * w / 2), chip(0.034, 0.018, 0.0046, land, x, -0.014, z * w / 2))
    })
    g.add(chip(l - 0.02, 0.003, 0.012, C.ochre, 0, h / 2, 0))
    return g
  },
}

const made = new Map<number, { geometry: THREE.BufferGeometry; material: THREE.Material }>()
// The finished model of a ware, by the number its boxes go by.
export function wareModel(livery: number): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  let model = made.get(livery)
  if (!model) {
    const parts = fuse(BUILD[WARES.find((ware) => ware.livery === livery)!.id]()).children as THREE.Mesh[]
    if (parts.length !== 1) throw new Error('A ware has to be plain paint all over')
    model = { geometry: parts[0].geometry, material: parts[0].material as THREE.Material }
    made.set(livery, model)
  }
  return model
}
