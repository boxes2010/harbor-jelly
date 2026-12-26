import * as THREE from 'three/webgpu'
import { BOX_GEO, Model, WARES_FROM } from '../kit'
import { COATS, CRATE, crate, crates } from '../models/crate'
import { wareModel } from '../models/wares'

// A box of each livery, painted for good, for those that are on the move.
const boxes = new Map<number, THREE.BufferGeometry>()
function boxOf(color: number): THREE.BufferGeometry {
  let one = boxes.get(color)
  if (!one) boxes.set(color, (one = crate(color)))
  return one
}

export class BoxPool {
  private free: THREE.Mesh[] = []

  get(color: number): THREE.Mesh {
    const mesh = this.free.pop() ?? new Model(BOX_GEO)
    if (color < WARES_FROM) {
      mesh.geometry = boxOf(color)
      mesh.material = CRATE
    } else Object.assign(mesh, wareModel(color))
    mesh.userData.color = color
    mesh.userData.cargo = undefined
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.quaternion.identity()
    return mesh
  }

  release(mesh: THREE.Mesh): void {
    mesh.removeFromParent()
    this.free.push(mesh)
  }
}

// Boxes standing still, on a deck or in the yard: ordinary ones drawn all together, tinted one by one, and each ware
// in a lot of its own that is made when the first of it comes.
export class Stock {
  readonly mesh: THREE.InstancedMesh
  private readonly wares = new Map<number, THREE.InstancedMesh>()
  private readonly most: number
  private readonly counts = new Map<THREE.InstancedMesh, number>()
  private readonly at = new THREE.Matrix4()
  private readonly tints: THREE.InstancedBufferAttribute

  constructor(most: number) {
    this.most = Math.max(1, most)
    const { geometry, tints } = crates(this.most)
    this.tints = tints
    this.mesh = this.lot(geometry, CRATE)
  }

  private lot(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
    const lot = new THREE.InstancedMesh(geometry, material, this.most)
    lot.count = 0
    lot.castShadow = lot.receiveShadow = true
    lot.frustumCulled = false
    return lot
  }

  // Redraws everything: `each` calls back with the contents and the place of every box there is.
  redraw(each: (add: (color: number, at: THREE.Vector3) => void) => void): void {
    this.counts.clear()
    each((color, { x, y, z }) => {
      let lot = this.mesh
      if (color >= WARES_FROM) {
        lot = this.wares.get(color)!
        if (!lot) {
          const { geometry, material } = wareModel(color)
          lot = this.lot(geometry, material)
          this.wares.set(color, lot)
          this.mesh.add(lot)
        }
      }
      const n = this.counts.get(lot) ?? 0
      lot.setMatrixAt(n, this.at.makeTranslation(x, y, z))
      if (lot === this.mesh) this.tints.array.set(COATS[color], n * 4)
      this.counts.set(lot, n + 1)
    })
    for (const lot of [this.mesh, ...this.wares.values()]) {
      lot.count = this.counts.get(lot) ?? 0
      // The pointer finds boxes by this sphere, which three only works out once.
      lot.boundingSphere = null
      lot.instanceMatrix.needsUpdate = true
    }
    this.tints.needsUpdate = true
  }
}
