import * as THREE from 'three/webgpu'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { dark, type Lamp } from './gleam'
import { C, FINISH, FORM } from './style'

// One unit is about 32 metres: a box is 0.08 high, a storey about 0.1, a car 0.135 long, someone out walking 0.055.
// The ground the port sits on. The quay runs west from the town, long enough for four berths, and past the
// last of them to the goods yard. The terminal's own roads and buildings lie between TERMINAL_X0 and TERMINAL_X1.
// The town and the goods yard reach further back than the terminal does.
export const BLOCK = { x0: -19, x1: 14.4, z0: -1.2, z1: 1.3 }
export const TOWN_Z0 = -2.7
// The town has built its quay out into the water, for a promenade.
export const TOWN_FRONT = 0.2
export const GOODS_Z0 = -1.75
export const QUAY_Z = 0
export const QUAY_TOP = 0.14
export const SEABED = -0.25
// How far down the quay wall goes, below the deepest dredging.
export const FOOT = -0.6
export const TERMINAL_X0 = -14.6
export const TERMINAL_X1 = 3.9

export const BOX = { l: 0.18, h: 0.08, w: 0.08 }
export const LIVERIES: string[] = [
  C.signalRed, C.signalBlue, C.amber, C.green, C.cream,
  C.violet, C.orange, C.navy, C.teal, C.berry,
]
// How many of those ordinary boxes come in. After them come the boxes of the better goods, one colour each, so
// that a box is known for what it is wherever it stands.
export const PLAIN = LIVERIES.length
LIVERIES.push(C.steel, C.mint, C.signalYellow, C.rubber)
// Last come the wares with a risk to them (`sim/wares.ts`), which have a shape of their own as well.
export const WARES_FROM = LIVERIES.length
LIVERIES.push(C.wrasse, C.brick, C.white, C.paleBlue, C.coral, C.jellyGlow, C.ochre, C.maroon)

// Every rounded box is one shape with its corners pushed further apart, so the shape is worked out once for each roundness:
// for every corner, which of the box's eight it belongs to and which way it faces.
const roundings = new Map<number, { side: Float32Array; facing: Float32Array; index: THREE.BufferAttribute }>()
function rounding(segments: number): { side: Float32Array; facing: Float32Array; index: THREE.BufferAttribute } {
  const known = roundings.get(segments)
  if (known) return known
  const { position } = new RoundedBoxGeometry(4, 4, 4, segments, 1).attributes
  const seen = new Map<string, number>()
  const side: number[] = []
  const facing: number[] = []
  const index: number[] = []
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)]
    const key = at.map((x) => x.toFixed(4)).join()
    if (!seen.has(key)) {
      seen.set(key, side.length / 3)
      side.push(...at.map(Math.sign))
      facing.push(...at.map((x) => x - Math.sign(x)))
    }
    index.push(seen.get(key)!)
  }
  const made = { side: new Float32Array(side), facing: new Float32Array(facing), index: new THREE.BufferAttribute(new Uint16Array(index), 1) }
  roundings.set(segments, made)
  return made
}
function rounded(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  const { side, facing, index } = rounding(segments)
  const r = Math.min(w / 2, h / 2, d / 2, radius)
  const reach = [w / 2 - r, h / 2 - r, d / 2 - r]
  const place = new Float32Array(side.length)
  for (let i = 0; i < place.length; i++) place[i] = side[i] * reach[i % 3] + facing[i] * r
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(facing.slice(), 3))
  geometry.setIndex(index.clone())
  return geometry
}

export const BOX_GEO = new RoundedBoxGeometry(BOX.l, BOX.h, BOX.w, FORM.cornerSegments, 0.012)

const materials = new Map<string, THREE.MeshStandardMaterial>()
// Materials from mat(): plain paint, which fuse() can bake into vertex colours.
const plain = new WeakSet<THREE.Material>()

export function mat(color: string, roughness = FINISH.matte, metalness = 0): THREE.MeshStandardMaterial {
  const key = `${color}|${roughness}|${metalness}`
  let m = materials.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness })
    materials.set(key, m)
    plain.add(m)
  }
  return m
}

// White and warm lamps are lighting, which comes up at dusk. Coloured lamps are signals and always burn.
const lighting: { material: THREE.MeshStandardMaterial; full: number }[] = []
// Windows light up in two lots, one after the other, as it gets dark.
const windows = [0, 1].map(() => new THREE.MeshStandardMaterial({
  color: C.glass, emissive: C.windowGlow, emissiveIntensity: 0, roughness: FINISH.matte,
}))

// Every glowing material, with its colour: `fuse()` notes down where its lamps are, for the glow round them (`gleam.ts`).
const glowing = new WeakMap<THREE.Material, string>()

export function glow(color: string, intensity = 1.5): THREE.MeshStandardMaterial {
  const key = `glow|${color}|${intensity}`
  let m = materials.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity })
    materials.set(key, m)
    glowing.set(m, color)
    if (color === C.lampWarm || color === C.lampWhite) lighting.push({ material: m, full: intensity })
  }
  return m
}

// A window that is lit at night. `late` ones come on after the rest.
export function pane(w: number, h: number, d: number, x = 0, y = 0, z = 0, late = false): THREE.Mesh {
  const mesh = new THREE.Mesh(rounded(w, h, d, 1, Math.min(w, h, d) * 0.22), windows[late ? 1 : 0])
  mesh.receiveShadow = true
  mesh.position.set(x, y, z)
  return mesh
}

// How dark it is, from 0 by day to 1 at night: sets every lamp and lit window.
export function nightfall(night: number): void {
  dark.value = smooth((night - 0.3) / 0.5)
  for (const { material, full } of lighting) material.emissiveIntensity = full * (0.45 + 0.75 * night)
  windows[0].emissiveIntensity = 1.3 * smooth((night - 0.25) / 0.3)
  windows[1].emissiveIntensity = 1.3 * smooth((night - 0.5) / 0.3)
}

// A small lamp: the one kind of thing that glows.
export function bulb(r: number, color: string, x = 0, y = 0, z = 0, intensity = 1.5): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), glow(color, intensity))
  mesh.position.set(x, y, z)
  return mesh
}

function lit<T extends THREE.Mesh>(mesh: T): T {
  mesh.castShadow = true
  mesh.receiveShadow = true
  return mesh
}

export function rbox(
  w: number, h: number, d: number, color: string,
  x = 0, y = 0, z = 0, radius?: number,
): THREE.Mesh {
  const r = radius ?? Math.min(w, h, d) * FORM.cornerRatio
  const mesh = lit(new THREE.Mesh(rounded(w, h, d, FORM.cornerSegments, r), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

// A small rounded box for details a few pixels across: the same soft corners with far fewer faces.
export function chip(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const r = Math.min(w, h, d) * 0.22
  const mesh = lit(new THREE.Mesh(rounded(w, h, d, 1, r), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

export function slab(
  x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string,
): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat(color, FINISH.ground)))
  mesh.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return mesh
}

export function cyl(
  rTop: number, rBottom: number, h: number, color: string,
  x = 0, y = 0, z = 0, segments = FORM.curveSegments,
): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, segments), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

export function ball(r: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

export function cone(r: number, h: number, color: string, x = 0, y = 0, z = 0, segments = FORM.curveSegments): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(new THREE.ConeGeometry(r, h, segments), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

export function torus(r: number, thickness: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(new THREE.TorusGeometry(r, thickness, 8, 16), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

// Lays a unit-high cylinder between two points.
export function stretch(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
  const dir = b.clone().sub(a)
  mesh.position.copy(a).addScaledVector(dir, 0.5)
  mesh.scale.set(1, dir.length(), 1)
  mesh.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, dir.normalize())
}

// A round bar from a to b: struts, braces, masts, jibs.
export function bar(a: [number, number, number], b: [number, number, number], r: number, color: string, segments = 8): THREE.Mesh {
  const mesh = cyl(r, r, 1, color, 0, 0, 0, segments)
  stretch(mesh, new THREE.Vector3(...a), new THREE.Vector3(...b))
  return mesh
}

// An outline in x and y, pushed out along z and bevelled: gables, roofs, wedges.
export function prism(points: [number, number][], depth: number, color: string, bevel = 0.006): THREE.Mesh {
  const shape = new THREE.Shape()
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
  })
  geo.translate(0, 0, -depth / 2 + bevel)
  return lit(new THREE.Mesh(geo, mat(color)))
}

const paints = new Map<string, THREE.MeshStandardMaterial>()

// Writes many shapes, each set down by its matrix, straight into one geometry. A port has tens of thousands of parts when it
// opens, so none is copied on the way. Corners stay shared: a smooth shape costs one vertex a corner and not one a triangle.
function joined(parts: { shape: THREE.BufferGeometry; into: THREE.Matrix4; paint: THREE.Color | null }[], colored: boolean): THREE.BufferGeometry {
  let corners = 0
  let turns = 0
  for (const { shape } of parts) {
    if (!shape.attributes.normal) shape.computeVertexNormals()
    corners += shape.attributes.position.count
    turns += shape.index?.count ?? shape.attributes.position.count
  }
  const place = new Float32Array(corners * 3)
  const facing = new Float32Array(corners * 3)
  const tint = colored ? new Float32Array(corners * 3) : null
  const index = corners > 65535 ? new Uint32Array(turns) : new Uint16Array(turns)
  const turned = new THREE.Matrix3()
  let v = 0
  let t = 0
  for (const { shape, into, paint } of parts) {
    const { position, normal, color } = shape.attributes as Record<string, THREE.BufferAttribute>
    const [m, n] = [into.elements, turned.getNormalMatrix(into).elements]
    const [p, q] = [position.array, normal.array]
    for (let i = 0; i < position.count; i++) {
      const [k, o] = [i * 3, (v + i) * 3]
      const [x, y, z] = [p[k], p[k + 1], p[k + 2]]
      place[o] = m[0] * x + m[4] * y + m[8] * z + m[12]
      place[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
      place[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
      const [a, b, c] = [q[k], q[k + 1], q[k + 2]]
      const [nx, ny, nz] = [n[0] * a + n[3] * b + n[6] * c, n[1] * a + n[4] * b + n[7] * c, n[2] * a + n[5] * b + n[8] * c]
      const size = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
      facing[o] = nx / size
      facing[o + 1] = ny / size
      facing[o + 2] = nz / size
      if (!tint) continue
      tint[o] = paint ? paint.r : color.getX(i)
      tint[o + 1] = paint ? paint.g : color.getY(i)
      tint[o + 2] = paint ? paint.b : color.getZ(i)
    }
    const order = shape.index?.array
    const count = shape.index?.count ?? position.count
    for (let i = 0; i < count; i++) index[t + i] = v + (order ? order[i] : i)
    v += position.count
    t += count
  }
  const whole = new THREE.BufferGeometry()
  whole.setAttribute('position', new THREE.BufferAttribute(place, 3))
  whole.setAttribute('normal', new THREE.BufferAttribute(facing, 3))
  if (tint) whole.setAttribute('color', new THREE.BufferAttribute(tint, 3))
  whole.setIndex(new THREE.BufferAttribute(index, 1))
  return whole
}

// Bakes a finished model that has no moving parts into a handful of meshes: every plainly painted part becomes
// one mesh coloured by its vertices, and the parts sharing any other material become one mesh each.
// The detail then costs a few draw calls however many pieces went into it. Fused models can be fused again.
export function fuse(source: THREE.Object3D): THREE.Group {
  source.updateMatrixWorld(true)
  const toLocal = source.matrixWorld.clone().invert()
  interface Part { shape: THREE.BufferGeometry; into: THREE.Matrix4; paint: THREE.Color | null }
  const lots = new Map<THREE.Material, { parts: Part[]; shadow: boolean; creased: boolean; lamps: Lamp[] }>()
  source.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || mesh.userData.gleam || (object as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) return
    const material = mesh.material as THREE.MeshStandardMaterial
    const into = new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld)
    let target: THREE.Material = material
    const painted = plain.has(material)
    if (painted) {
      const key = `${material.roughness}|${mesh.castShadow}`
      if (!paints.has(key)) paints.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: material.roughness }))
      target = paints.get(key)!
    }
    if (!lots.has(target)) lots.set(target, { parts: [], shadow: mesh.castShadow, creased: false, lamps: [] })
    const lot = lots.get(target)!
    lot.parts.push({ shape: mesh.geometry, into, paint: painted ? material.color : null })
    const burns = glowing.get(material)
    if (burns) {
      const size = into.getMaxScaleOnAxis()
      const known = mesh.userData.lamps as Lamp[] | undefined
      if (known) for (const [x, y, z, r] of known) lot.lamps.push([...new THREE.Vector3(x, y, z).applyMatrix4(into).toArray(), r * size, burns] as Lamp)
      else {
        const { center, radius } = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(into).getBoundingSphere(new THREE.Sphere())
        // A ball's box has corners well outside it.
        lot.lamps.push([center.x, center.y, center.z, radius / Math.sqrt(3), burns])
      }
    }
    lot.creased ||= mesh.geometry.type === 'ExtrudeGeometry' || mesh.geometry.userData.creased === true
  })
  const fused = new THREE.Group()
  for (const [material, lot] of lots) {
    const mesh = new THREE.Mesh(joined(lot.parts, (material as THREE.MeshStandardMaterial).vertexColors), material)
    // Hard edges from extruded parts: an outline drawn round this mesh has to smooth them first.
    mesh.geometry.userData.creased = lot.creased
    mesh.castShadow = lot.shadow
    mesh.receiveShadow = true
    if (lot.lamps.length) mesh.userData.lamps = lot.lamps
    fused.add(mesh)
  }
  fused.position.copy(source.position)
  fused.quaternion.copy(source.quaternion)
  fused.scale.copy(source.scale)
  return fused
}

export function hull(
  length: number, beam: number, freeboard: number, draft: number,
  topColor: string, bottomColor: string,
): THREE.Group {
  const shape = new THREE.Shape()
  const l = length / 2
  const b = beam / 2
  shape.moveTo(-l, -b * 0.8)
  shape.lineTo(l * 0.35, -b)
  shape.quadraticCurveTo(l * 0.85, -b, l, 0)
  shape.quadraticCurveTo(l * 0.85, b, l * 0.35, b)
  shape.lineTo(-l, b * 0.8)
  shape.quadraticCurveTo(-l * 1.06, 0, -l, -b * 0.8)

  const bevel = Math.min(beam, freeboard) * 0.12
  const part = (depth: number, color: string, y: number) => {
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12,
    })
    geo.rotateX(-Math.PI / 2)
    const mesh = lit(new THREE.Mesh(geo, mat(color, FINISH.hull)))
    mesh.position.y = y
    return mesh
  }
  const group = new THREE.Group()
  group.add(part(freeboard, topColor, 0), part(draft, bottomColor, -draft))
  return group
}

export function rand(seed: number): () => number {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

export function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
