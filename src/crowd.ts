// Draws everything in a group that is the same fused model in one go. A full port has some two dozen tractors, as many
// trucks and a dozen cranes, and each one drawn by itself costs the same whether it is a tug or a spreader. They stay
// ordinary objects that are moved, hidden and pointed at as ever: once a frame this looks where they stand.
import * as THREE from 'three/webgpu'
import { SMALL } from './gleam'
import { PAINT } from './kit'

// The layer of what is drawn through a crowd. The cameras do not see it, the pointer does.
export const STAND_IN = 2
// How far past the edge of the picture something may stand and still reach into it, or throw its shadow there.
const REACH = 2.5

export class Crowd {
  private lots = new Map<THREE.BufferGeometry, { mesh: THREE.InstancedMesh; count: number; idle: number }>()

  constructor(private root: THREE.Object3D) {}

  // Everything has to know its place in the world by now. `x` is where the picture is centred and `half` how far it reaches to either side.
  update(x: number, half: number): void {
    for (const lot of this.lots.values()) lot.count = 0
    for (const child of this.root.children) this.collect(child, x - half - REACH, x + half + REACH)
    for (const [geometry, lot] of this.lots) {
      lot.mesh.count = lot.count
      lot.mesh.visible = lot.count > 0
      if (lot.count) {
        lot.idle = 0
        lot.mesh.instanceMatrix.needsUpdate = true
      } else if (++lot.idle > 3000) {
        // A model nobody uses any more.
        lot.mesh.removeFromParent()
        lot.mesh.dispose()
        this.lots.delete(geometry)
      }
    }
  }

  private collect(object: THREE.Object3D, from: number, to: number): void {
    if (!object.visible || (object as THREE.InstancedMesh).isInstancedMesh || (object as THREE.ClippingGroup).isClippingGroup) return
    const mesh = object as THREE.Mesh
    // What is mirrored would be drawn inside out.
    if (mesh.isMesh && mesh.material === PAINT && mesh.matrixWorld.determinant() > 0) {
      mesh.layers.set(STAND_IN)
      const at = mesh.matrixWorld.elements[12]
      if (at > from && at < to) this.add(mesh)
    }
    for (const child of object.children) this.collect(child, from, to)
  }

  private add(mesh: THREE.Mesh): void {
    let lot = this.lots.get(mesh.geometry)
    if (!lot || lot.count === lot.mesh.instanceMatrix.count) {
      const old = lot?.mesh
      const more = new THREE.InstancedMesh(mesh.geometry, PAINT, old ? old.instanceMatrix.count * 2 : 4)
      more.castShadow = mesh.castShadow
      more.receiveShadow = true
      more.frustumCulled = false
      if (!mesh.castShadow) more.layers.set(SMALL)
      if (old) {
        more.instanceMatrix.array.set(old.instanceMatrix.array)
        old.removeFromParent()
        old.dispose()
      }
      this.root.add(more)
      lot = { mesh: more, count: lot?.count ?? 0, idle: 0 }
      this.lots.set(mesh.geometry, lot)
    }
    lot.mesh.setMatrixAt(lot.count++, mesh.matrixWorld)
  }
}
