// The port's one road: a lane each way behind the quay cranes, straight on through the town and into the tunnel. The lanes the
// vehicles keep to are in `sim/layout.ts`, and this is how the ground under them is drawn.
import * as THREE from 'three/webgpu'
import { fuse, mat, slab } from './kit'
import { LANE_EAST, LANE_WEST, ROAD } from './sim/layout'
import { C } from './style'

const PAINT = 0.0016
const MIDDLE = (LANE_EAST + LANE_WEST) / 2

// An arrow on the road, pointing the way the lane goes.
function arrow(x: number, y: number, z: number, way: number): THREE.Mesh {
  const shape = new THREE.Shape()
  const points: [number, number][] = [[-0.085, 0.006], [0.02, 0.006], [0.02, 0.022], [0.075, 0], [0.02, -0.022], [0.02, -0.006], [-0.085, -0.006]]
  points.forEach(([px, pz], i) => (i ? shape.lineTo(px * way, pz) : shape.moveTo(px * way, pz)))
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), mat(C.white, 0.95))
  // Mirrored, it would face the ground.
  if (way < 0) (mesh.geometry.index!.array as Uint16Array).reverse()
  mesh.position.set(x, y + PAINT, z)
  mesh.receiveShadow = true
  return mesh
}

// The carriageway from x0 to x1 on ground of height y: asphalt, a yellow line down the middle, white edge lines, and arrows. In
// the terminal the line is broken, since vehicles go across there; in the town it is a double one, and there are kerbs. `back` is
// how far back the group it goes into has been set.
export function carriageway(x0: number, x1: number, y: number, town = false, back = 0): THREE.Group {
  const g = new THREE.Group()
  const strip = (from: number, to: number, z: number, w: number, color: string, h = PAINT) => g.add(slab(from, to, y, y + h, z - w / 2 - back, z + w / 2 - back, color))
  g.add(slab(x0, x1, y - 0.004, y, ROAD.z0 - back, ROAD.z1 - back, C.asphalt))
  for (const z of [ROAD.z0 + 0.014, ROAD.z1 - 0.014]) strip(x0, x1, z, 0.006, C.white)
  if (town) {
    for (const z of [ROAD.z0 - 0.006, ROAD.z1 + 0.006]) strip(x0, x1, z, 0.012, C.stone, 0.005)
    for (const side of [-1, 1]) strip(x0, x1, MIDDLE + side * 0.007, 0.006, C.signalYellow)
  } else for (let x = x0 + 0.05; x < x1 - 0.16; x += 0.26) strip(x, x + 0.16, MIDDLE, 0.009, C.signalYellow)
  for (let x = x0 + 0.5; x < x1 - 0.2; x += 1.352) g.add(arrow(x, y, LANE_EAST - back, 1), arrow(x + 0.676, y, LANE_WEST - back, -1))
  return fuse(g, 4)
}
