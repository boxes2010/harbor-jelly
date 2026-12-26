// Spares the machine from saying the same thing over and over. Everything on screen is drawn up to three times a frame, and for each
// of those three.js works out afresh, and sends to the graphics chip again, all there is to know about a model whose paint is made of
// nodes, whether anything about it has changed or not. In a full port that was most of the work of a frame. The paints named here
// promise that a model in them differs from its last picture only in where it stands, so only that is looked at.
import * as THREE from 'three/webgpu'
import { renderGroup } from 'three/tsl'

const steadies = new WeakSet<THREE.Material>()
// Such a paint may use no value that differs from one model to the next, unless it is written at the corners. Values that change
// for all of them at once have to be `sharedly`.
export function steady<T extends THREE.Material>(material: T): T {
  steadies.add(material)
  return material
}
export function sharedly<T>(value: T): T {
  return (value as unknown as { setGroup: (group: unknown) => T }).setGroup(renderGroup)
}

// What three.js can be told: nothing to do, only what all models share, or everything.
const [NONE, SHARED, FULL] = [0, 1, 2]
// Now and then everything is gone over all the same, a few models a frame, in case something was missed.
const ROUND = 90

interface Drawn {
  object: THREE.Mesh & Partial<THREE.InstancedMesh>
  material: THREE.Material
  scene: THREE.Scene
  geometry: THREE.BufferGeometry
}
interface Seen { where: Float64Array; sent: number; version: number; light: number; epoch: number; left: number }
interface Observer { needsRefresh: (drawn: Drawn, frame: { renderId: number }) => number }

let epoch = 0
// Something about the picture as a whole has changed, such as its size: every model is gone over once.
export const unsettle = (): void => void epoch++

const versions = ({ geometry, object }: Drawn): number => {
  let sum = geometry.id * 1e6 + (object.instanceMatrix?.version ?? 0)
  // A crowd counts its own changes (`crowd.ts`).
  if ((object as unknown as THREE.BatchedMesh).isBatchedMesh) return sum + object.userData.version
  // Lists that are rewritten, such as the colours of the boxes in the yard.
  if (object.isInstancedMesh) for (const name in geometry.attributes) sum += (geometry.attributes[name] as THREE.BufferAttribute).version ?? 0
  return sum
}

const { prototype } = THREE.NodeMaterial as unknown as { prototype: { setupObserver: (builder: unknown) => Observer } }
const ordinary = prototype.setupObserver
prototype.setupObserver = function (builder) {
  const observer = ordinary.call(this, builder)
  const usual = observer.needsRefresh.bind(observer)
  const known = new WeakMap<Drawn, Seen>()
  let shared = -1
  observer.needsRefresh = (drawn, frame) => {
    const { object, scene } = drawn
    if (!steadies.has(object.material as THREE.Material)) return usual(drawn, frame)
    const at = object.matrixWorld.elements
    const version = versions(drawn)
    let seen = known.get(drawn)
    if (!seen) {
      known.set(drawn, (seen = { where: new Float64Array(at), sent: 0, version, light: scene.environmentIntensity, epoch, left: Math.floor(Math.random() * ROUND) }))
    }
    let same = seen.sent > 2 && seen.version === version && seen.epoch === epoch && seen.left-- > 0 && Math.abs(seen.light - scene.environmentIntensity) < 0.001
    if (same) for (let k = 0; k < 15; k++) if (seen.where[k] !== at[k]) {
      same = false
      break
    }
    const first = shared !== frame.renderId
    shared = frame.renderId
    if (same) return first ? SHARED : NONE
    seen.where.set(at)
    seen.sent++
    seen.version = version
    seen.light = scene.environmentIntensity
    seen.epoch = epoch
    if (seen.left <= 0) seen.left = ROUND
    return FULL
  }
  return observer
}
