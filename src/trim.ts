// The camera is moved about but never turned, so it only ever sees things from the front and above. The backs and undersides of
// whatever does not turn round are left out here: nearly half of what the graphics chip would have to go through, three times a frame.
import * as THREE from 'three/webgpu'
import { Model, STAND_IN } from './kit'

// The furthest to a side, and the lowest and highest, that anything can be seen from, for each step towards the viewer. Even at the
// ends of a very wide strip.
const SEEN = { side: 1.3, low: 0.26, high: 0.62 }
// The same for where the light comes from: what the sun or the moon can see throws a shadow (`Sky` says where they go).
const LIT = { side: 1.3, low: 0.26, high: 1.9 }

// Which triangles of a shape are worth drawing once it stands as `at` says. With `turns` it may face any way round, as a truck does,
// and only what looks straight down can go.
function kept(geometry: THREE.BufferGeometry, at: THREE.Matrix4, shadow: boolean, turns: boolean): THREE.BufferAttribute | null {
  const index = geometry.index!
  const [corners, place] = [index.array, geometry.attributes.position.array]
  const m = at.elements
  const { side, low, high } = shadow ? LIT : SEEN
  // What only just faces away is kept, for a ship that rolls a little.
  const slack = 0.04
  const tilt = Math.sqrt(1 + side * side)
  const left = new (corners.constructor as Uint32ArrayConstructor)(corners.length)
  let n = 0
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i] * 3, corners[i + 1] * 3, corners[i + 2] * 3]
    const [ux, uy, uz] = [place[b] - place[a], place[b + 1] - place[a + 1], place[b + 2] - place[a + 2]]
    const [vx, vy, vz] = [place[c] - place[a], place[c + 1] - place[a + 1], place[c + 2] - place[a + 2]]
    const [px, py, pz] = [m[0] * ux + m[4] * uy + m[8] * uz, m[1] * ux + m[5] * uy + m[9] * uz, m[2] * ux + m[6] * uy + m[10] * uz]
    const [qx, qy, qz] = [m[0] * vx + m[4] * vy + m[8] * vz, m[1] * vx + m[5] * vy + m[9] * vz, m[2] * vx + m[6] * vy + m[10] * vz]
    const [x, y, z] = [py * qz - pz * qy, pz * qx - px * qz, px * qy - py * qx]
    const up = y * (y > 0 ? high : low)
    // Roots by hand: this runs for every triangle of a port, and `Math.hypot` is many times slower.
    if (up + (turns ? tilt * Math.sqrt(x * x + z * z) : side * Math.abs(x) + z) <= -slack * Math.sqrt(x * x + y * y + z * z)) continue
    left[n++] = corners[i]
    left[n++] = corners[i + 1]
    left[n++] = corners[i + 2]
  }
  return n < corners.length * 0.97 ? new THREE.BufferAttribute(left.slice(0, n), 1) : null
}

const turned = new THREE.Matrix4()
// Leaves out what can never be seen of everything painted in a model that is where it belongs. The whole list of triangles is kept beside
// it (`userData.whole`) for the pointer, for outlines, which are drawn from the back, and for the map of the ground.
export function trim<T extends THREE.Object3D>(root: T, turns = false): T {
  root.updateWorldMatrix(true, true)
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!(object instanceof Model) || !mesh.geometry.index || (mesh.material as THREE.Material).side !== THREE.FrontSide) return
    const { geometry } = mesh
    const { userData } = geometry
    // A thing on its way up is flat for a moment, and what is mirrored is wound the other way.
    turned.extractRotation(mesh.matrixWorld)
    if (mesh.matrixWorld.determinant() <= 0) return
    const facing = turns ? 'any' : turned.elements.map((v) => v.toFixed(2)).join()
    if (userData.facing === facing) return
    const whole = (userData.whole as THREE.BufferAttribute | undefined) ?? geometry.index!
    // One shape that stands two ways round is drawn in full.
    if (userData.facing) {
      userData.facing = 'all'
      geometry.setIndex(whole)
      return
    }
    userData.facing = facing
    geometry.setIndex(whole)
    const left = kept(geometry, turned, mesh.castShadow, turns)
    if (!left) return
    userData.whole = whole
    // Shadows are thrown by the lit side of a thing, not by its back as three.js has it, since the back is gone.
    ;(mesh.material as THREE.Material).shadowSide = THREE.FrontSide
    geometry.setIndex(left)
    // Nothing of it can ever be seen: only the pointer still finds it.
    if (!left.count) mesh.layers.set(STAND_IN)
  })
  return root
}

// The same for a bare shape that always faces the front.
export function front(geometry: THREE.BufferGeometry): THREE.BufferAttribute {
  return kept(geometry, new THREE.Matrix4(), true, false) ?? geometry.index!
}
