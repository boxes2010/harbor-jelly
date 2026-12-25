import * as THREE from 'three/webgpu'
import { positionGeometry, positionLocal, sin, time, vec3 } from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BLOCK, SEABED, ball, fuse, mat, rand } from '../../kit'
import { BANK } from '../../seabed'
import { COAST } from '../../shore'
import { cut, move, ring, type Point } from './inlay'

export const WEST = BLOCK.x0
export const EAST = BLOCK.x1
// The sea floor runs on past the ends of the block, and out to the bank.
export const SEA = { x0: WEST - COAST, x1: EAST + COAST, z1: BANK.edge + 0.1 }
// Between the berths, where the ladders are.
export const SEAMS = [1.15, -2.65, -5.95, -9.25, -12.6, -15.4, 6.6, 9.2, 11.8]

// A slow wander from 0 to 1 over the ground, for where things grow and gather.
export const drift = (x: number, z: number, seed = 0): number =>
  0.5 + 0.22 * Math.sin(x * 1.7 + seed) + 0.17 * Math.sin(x * 0.61 + z * 3.1 + seed * 2.3) + 0.13 * Math.sin(x * 3.9 - z * 5.3 + seed)

export function lathe(outline: Point[], color: string, sides = 18): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(outline.map(([x, y]) => new THREE.Vector2(x, y)), sides), mat(color))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function tube(points: [number, number, number][], r: number, color: string, sides = 7): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 4, r, sides), mat(color))
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// A Roman jar, the shape that went out of this harbour full of fish sauce and oil. About 0.17 long.
export function amphora(clay: string, band: string): THREE.Group {
  const g = new THREE.Group()
  g.add(
    lathe([[0, 0], [0.006, 0.004], [0.022, 0.045], [0.033, 0.085], [0.034, 0.105], [0.026, 0.125], [0.012, 0.136], [0.011, 0.16], [0.017, 0.166], [0.015, 0.172]], clay),
    lathe([[0.0342, 0.092], [0.0352, 0.098], [0.0342, 0.106]], band),
  )
  for (const s of [-1, 1]) g.add(tube([[s * 0.012, 0.158, 0], [s * 0.032, 0.154, 0], [s * 0.034, 0.128, 0], [s * 0.028, 0.118, 0]], 0.0038, clay, 6))
  return g
}

// Sets something down on the bottom of the sea, rolled on its side and sunk in as asked.
export function sink(object: THREE.Object3D, x: number, z: number, { lean = 0, turn = 0, roll = 0, deep = 0, size = 1 } = {}): THREE.Object3D {
  object.position.set(x, SEABED - deep, z)
  object.rotation.set(roll, turn, lean, 'YXZ')
  object.scale.setScalar(size)
  return object
}

export function urchin(color: string, r = 0.022): THREE.Group {
  const g = new THREE.Group()
  const random = rand(3)
  g.add(ball(r * 0.55, color))
  for (let k = 0; k < 26; k++) {
    const spine = new THREE.Mesh(new THREE.ConeGeometry(r * 0.07, r, 5), mat(color))
    const up = random() * 1.5 - 0.3
    const turn = k * 2.4
    const dir = new THREE.Vector3(Math.cos(turn) * Math.sqrt(1 - Math.min(1, up * up)), up, Math.sin(turn) * Math.sqrt(1 - Math.min(1, up * up))).normalize()
    spine.position.copy(dir).multiplyScalar(r * 0.8)
    spine.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    g.add(spine)
  }
  return fuse(g)
}

// A sea fan or a branching coral: flat, forking a few times.
export function branching(color: string, height: number, forks = 4, spread = 0.5, thick = 0.0055): THREE.Group {
  const g = new THREE.Group()
  const random = rand(Math.round(height * 1000) + forks)
  const grow = (x: number, y: number, angle: number, long: number, left: number, r: number) => {
    const nx = x + Math.sin(angle) * long
    const ny = y + Math.cos(angle) * long
    g.add(tube([[x, y, 0], [(x + nx) / 2 + 0.002, (y + ny) / 2, 0.002], [nx, ny, 0]], r, color, 5), ball(r * 1.15, color, nx, ny, 0))
    if (!left) return
    for (const s of [-1, 1]) grow(nx, ny, angle + s * spread * (0.6 + random() * 0.6), long * (0.68 + random() * 0.2), left - 1, r * 0.82)
  }
  grow(0, 0, 0, height * 0.36, forks - 1, thick)
  return fuse(g)
}

// Paint that keeps some of its colour down where the water has taken the red out of the light.
export function vivid(color: string): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.8 })
}

// Sea grass that sways: blades in clumps wherever `where` says there is a meadow.
export function meadow(colors: string[], blades: number, tall: [number, number], where: (x: number, z: number) => boolean, wide = 0.009): THREE.InstancedMesh {
  const blade = new THREE.PlaneGeometry(1, 1, 1, 5).translate(0, 0.5, 0)
  const at = blade.attributes.position
  for (let i = 0; i < at.count; i++) {
    const y = at.getY(i)
    at.setX(i, at.getX(i) * (1 - y * y * 0.85))
    at.setZ(i, y * y * 0.16)
  }
  blade.computeVertexNormals()
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide })
  const high = positionGeometry.y
  material.positionNode = positionLocal.add(vec3(sin(time.mul(1.1).add(positionLocal.x.mul(2.6)).add(positionLocal.z.mul(4))).mul(high.mul(high)).mul(0.022), 0, 0))
  const mesh = new THREE.InstancedMesh(blade, material, blades)
  const random = rand(blades)
  const place = new THREE.Object3D()
  const color = new THREE.Color()
  let n = 0
  for (let tries = 0; n < blades && tries < blades * 40; tries++) {
    const x = SEA.x0 + 2 + random() * (SEA.x1 - SEA.x0 - 4)
    const z = 0.1 + random() * 1.75
    if (!where(x, z)) continue
    place.position.set(x, SEABED - 0.004, z)
    place.rotation.set((random() - 0.5) * 0.3, random() * 6.3, (random() - 0.5) * 0.5)
    place.scale.set(wide * (0.8 + random() * 0.6), tall[0] + random() * (tall[1] - tall[0]), 0.35 * tall[1])
    place.updateMatrix()
    mesh.setMatrixAt(n, place.matrix)
    mesh.setColorAt(n++, color.set(colors[Math.floor(random() * colors.length)]))
  }
  mesh.count = n
  mesh.receiveShadow = mesh.castShadow = true
  mesh.frustumCulled = false
  return mesh
}

// A fish from flat shapes, the later ones lying on both cheeks of the first. Looks along x; about 0.07 long at size 1.
export function fish(shapes: [Point[], string][], size = 1, thick = 0.012): THREE.BufferGeometry {
  const parts = shapes.map(([points, color], k) => {
    const deep = thick * (k ? 1.06 + k * 0.05 : 1)
    const geo = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: deep, bevelEnabled: !k, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1, curveSegments: 4,
    }).translate(0, 0, -deep / 2)
    geo.deleteAttribute('uv')
    const c = new THREE.Color(color)
    geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: geo.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
    return geo
  })
  return mergeGeometries(parts).scale(size, size, size)
}
// The outline of an ordinary fish, `high` of its length from back to belly.
export const body = (high: number): Point[] => [
  [0.036, 0], [0.024, 0.017 * high], [0.006, 0.023 * high], [-0.014, 0.015 * high], [-0.024, 0.008 * high], [-0.038, 0.017 * high],
  [-0.033, 0], [-0.038, -0.017 * high], [-0.024, -0.008 * high], [-0.014, -0.015 * high], [0.006, -0.022 * high], [0.024, -0.014 * high],
]
export const eye = (x = 0.024, y = 0.004, r = 0.0032): Point[] => move(ring(10, r), x, y)

// ---------------------------------------------------------------- the skyline

// How far the hills run to either side, in strip heights: past the edges of a very wide screen with the whole port shown.
const LAND = 12

// The hills behind the city, Gibralfaro with its walls down to the Alcazaba, and the cathedral with the one tower
// it was finished with.
export function skyline(): { far: THREE.BufferGeometry[]; near: THREE.BufferGeometry[]; pale: THREE.BufferGeometry[] } {
  const random = rand(23)
  const range = (low: number, high: number, step: number, seed: number): THREE.BufferGeometry => {
    const points: Point[] = [[-LAND, 0]]
    for (let x = -LAND; x <= LAND; x += step) {
      const wave = 0.5 + 0.28 * Math.sin(x * 1.9 + seed) + 0.16 * Math.sin(x * 4.3 + seed * 2) + 0.06 * Math.sin(x * 11 + seed)
      points.push([x, low + (high - low) * wave])
    }
    return cut([...points, [LAND, 0]])
  }
  const block = (x: number, w: number, y: number, top: number) => cut([[x, y], [x + w, y], [x + w, top], [x, top]])
  const castle: THREE.BufferGeometry[] = []
  {
    const cx = 0.95
    // The castle hill, and the walls climbing it with their teeth.
    const slope = (x: number) => 0.375 - Math.abs(x) ** 1.5 * 0.24
    castle.push(cut([[cx - 1.1, 0], ...Array.from({ length: 23 }, (_, k): Point => [cx - 1.1 + k * 0.1, slope(-1.1 + k * 0.1) - 0.02]), [cx + 1.1, 0]]))
    for (let x = -0.3; x < 0.62; x += 0.024) castle.push(block(cx + x, 0.0245, 0.1, slope(x + 0.012) + 0.012), block(cx + x, 0.012, 0.1, slope(x + 0.012) + 0.021))
    for (const [x, w, h] of [[-0.31, 0.05, 0.045], [-0.1, 0.042, 0.04], [0.12, 0.06, 0.055], [0.36, 0.045, 0.04], [0.6, 0.055, 0.045]]) {
      castle.push(block(cx + x, w, 0.1, slope(x + w / 2) + h))
      for (let k = 0; k < 3; k++) castle.push(block(cx + x + (k * w) / 2.6, w / 5, 0.1, slope(x + w / 2) + h + 0.011))
    }
  }
  const pale: THREE.BufferGeometry[] = []
  {
    const cx = -0.78
    pale.push(block(cx, 0.3, 0.1, 0.298), block(cx + 0.03, 0.2, 0.1, 0.315), block(cx + 0.22, 0.066, 0.1, 0.375), block(cx + 0.229, 0.048, 0.1, 0.405), block(cx - 0.002, 0.066, 0.1, 0.325))
    pale.push(cut(move(ring(16, 0.02), cx + 0.253, 0.41)), block(cx + 0.251, 0.004, 0.4, 0.45))
  }
  // The white town along the shore, house against house, with a gap here and there.
  for (let x = -LAND; x < LAND;) {
    const w = 0.03 + random() * 0.045
    pale.push(block(x, w, 0.195, 0.222 + random() * 0.045))
    x += w * 0.98 + (random() < 0.12 ? 0.03 : 0)
  }
  return { far: [range(0.26, 0.385, 0.05, 1)], near: castle, pale }
}
