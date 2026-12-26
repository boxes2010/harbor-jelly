// Draws everything in a group that is painted and moves in three goes: the solid parts, the slight ones, and the boxes. A full port has
// some two dozen tractors, as many trucks and a dozen cranes, made of a hundred different parts, and each kind of part drawn by itself
// costs the processor the same whether it is a tug or a spreader. They stay ordinary objects that are moved, hidden and pointed at as
// ever: once a frame this looks where they stand.
import * as THREE from 'three/webgpu'
import { SMALL } from './gleam'
import { PAINT, STAND_IN } from './kit'
import { CRATE } from './models/crate'

export { STAND_IN } from './kit'
// How far past the edge of the picture something may stand and still reach into it, or throw its shadow there.
const REACH = 2.5

// All that is drawn in one go: many shapes laid end to end in one list, and a list of who stands where in which shape.
class Batch {
  mesh: THREE.BatchedMesh | null = null
  private shapes = new Map<THREE.BufferGeometry, number>()
  private here = new Map<THREE.BufferGeometry, THREE.Matrix4[]>()
  private total = 0
  // Who was drawn last time, so that nothing is sent again that has not changed.
  private order: THREE.BufferGeometry[] = []
  private kept = new Float32Array(0)

  constructor(private root: THREE.Object3D, private material: THREE.Material, private solid: boolean) {}

  begin(): void {
    for (const list of this.here.values()) list.length = 0
    this.total = 0
  }
  add(geometry: THREE.BufferGeometry, at: THREE.Matrix4): void {
    let list = this.here.get(geometry)
    if (!list) this.here.set(geometry, (list = []))
    list.push(at)
    this.total++
  }
  end(): void {
    if (!this.total) {
      if (this.mesh) this.mesh.visible = false
      return
    }
    if (!this.mesh || this.total > this.mesh.maxInstanceCount || ![...this.here].every(([geometry, { length }]) => !length || this.know(geometry))) this.rebuild()
    const mesh = this.mesh!
    mesh.visible = true
    let slot = 0
    let changed = false
    for (const [geometry, list] of this.here) for (const at of list) {
      if (this.order[slot] !== geometry) {
        mesh.setGeometryIdAt(slot, this.shapes.get(geometry)!)
        this.order[slot] = geometry
        changed = true
      }
      const [now, from] = [at.elements, slot * 16]
      for (let k = 0; k < 15; k++) if (this.kept[from + k] !== Math.fround(now[k])) {
        this.kept.set(now, from)
        mesh.setMatrixAt(slot, at)
        changed = true
        break
      }
      slot++
    }
    for (let k = 0; k < mesh.maxInstanceCount; k++) if (mesh.getVisibleAt(k) !== k < slot) {
      mesh.setVisibleAt(k, k < slot)
      changed = true
    }
    if (changed) mesh.userData.version = (mesh.userData.version ?? 0) + 1
  }

  dispose(): void {
    this.mesh?.removeFromParent()
    this.mesh?.dispose()
    this.mesh = null
  }

  // Takes in a shape that has not been seen before, if there is still room for it.
  private know(geometry: THREE.BufferGeometry): boolean {
    if (this.shapes.has(geometry)) return true
    const mesh = this.mesh!
    if (mesh.unusedVertexCount < geometry.attributes.position.count || mesh.unusedIndexCount < geometry.index!.count) return false
    this.shapes.set(geometry, mesh.addGeometry(geometry))
    return true
  }
  // Starts over with what is about now and room for as much again. Shapes that nobody has any more are left behind.
  private rebuild(): void {
    const used = [...this.here].filter(([, { length }]) => length)
    this.here = new Map(used)
    const room = (of: (geometry: THREE.BufferGeometry) => number) => Math.ceil(used.reduce((sum, [geometry]) => sum + of(geometry), 0) * 2 + 2000)
    if (this.mesh) {
      this.mesh.removeFromParent()
      this.mesh.dispose()
    }
    const mesh = new THREE.BatchedMesh(Math.max(32, this.total * 2), room((g) => g.attributes.position.count), room((g) => g.index!.count), this.material)
    this.mesh = mesh
    mesh.perObjectFrustumCulled = mesh.sortObjects = mesh.frustumCulled = false
    mesh.castShadow = this.solid
    mesh.receiveShadow = true
    // The pointer finds the things themselves.
    mesh.raycast = () => {}
    if (!this.solid) mesh.layers.set(SMALL)
    this.shapes.clear()
    this.order = []
    this.kept = new Float32Array(mesh.maxInstanceCount * 16)
    for (const [geometry] of used) this.shapes.set(geometry, mesh.addGeometry(geometry))
    const first = this.shapes.get(used[0][0])!
    for (let k = 0; k < mesh.maxInstanceCount; k++) mesh.addInstance(first)
    this.root.add(mesh)
  }
}

export class Crowd {
  private solid: Batch
  private slight: Batch
  private crates: Batch

  constructor(private root: THREE.Object3D) {
    this.solid = new Batch(root, PAINT, true)
    this.slight = new Batch(root, PAINT, false)
    this.crates = new Batch(root, CRATE, true)
  }

  // Everything has to know its place in the world by now. `x` is where the picture is centred and `half` how far it reaches to either side.
  update(x: number, half: number): void {
    const batches = [this.solid, this.slight, this.crates]
    for (const batch of batches) batch.begin()
    for (const child of this.root.children) this.collect(child, x - half - REACH, x + half + REACH)
    for (const batch of batches) batch.end()
  }

  dispose(): void {
    for (const batch of [this.solid, this.slight, this.crates]) batch.dispose()
  }

  private collect(object: THREE.Object3D, from: number, to: number): void {
    if (!object.visible || (object as THREE.InstancedMesh).isInstancedMesh || (object as THREE.BatchedMesh).isBatchedMesh || (object as THREE.ClippingGroup).isClippingGroup) return
    const mesh = object as THREE.Mesh
    // What is mirrored would be drawn inside out.
    if (mesh.isMesh && (mesh.material === PAINT || mesh.material === CRATE) && mesh.matrixWorld.determinant() > 0) {
      mesh.layers.set(STAND_IN)
      const at = mesh.matrixWorld.elements[12]
      if (at > from && at < to) (mesh.material === CRATE ? this.crates : mesh.castShadow ? this.solid : this.slight).add(mesh.geometry, mesh.matrixWorld)
    }
    for (const child of object.children) this.collect(child, from, to)
  }
}
