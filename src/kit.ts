import * as THREE from 'three/webgpu'
import { attribute, float, mix, uniform, varying, vec4 } from 'three/tsl'
import { SMALL, darken, type Lamp } from './gleam'
import { sharedly, steady } from './steady'
import { C, FINISH, FORM } from './style'

// One unit is about 32 metres: a box is 0.08 high, a storey about 0.1, a car 0.135 long, someone out walking 0.055.
// The ground the port sits on. The quay runs west from the town, long enough for four berths, and past the
// last of them to the goods yard. The terminal's own roads and buildings lie between TERMINAL_X0 and TERMINAL_X1.
// It is as deep all along: a flat stretch from the water to the foot of a terrace, at `z0`, and the terrace behind that, as far as LAND_Z0.
export const BLOCK = { x0: -19, x1: 14.4, z0: -1.72, z1: 1.3 }
export const LAND_Z0 = -2.95
// The town is laid out in measures of its own, about a road nearer the water, and set back by this much so that its road meets
// the terminal's. Its back edge and its quay, in those measures.
export const TOWN_BACK = -0.33
export const TOWN_Z0 = LAND_Z0 - TOWN_BACK
export const TOWN_FRONT = -TOWN_BACK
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
// for every point, which of the box's eight corners it belongs to and which way it faces. A corner is an eighth of a ball in
// `steps` steps, an edge a quarter of a pipe and a side one flat piece: 44 triangles with one step, 92 with two, 156 with three.
interface Rounding { side: Float32Array; facing: Float32Array; index: THREE.BufferAttribute }
const roundings = new Map<number, Rounding>()
function rounding(steps: number): Rounding {
  const known = roundings.get(steps)
  if (known) return known
  const side: number[] = []
  const facing: number[] = []
  const index: number[] = []
  const ids = new Map<string, number>()
  const share = (i: number) => Math.sin((i / steps) * Math.PI / 2)
  // The point of a corner that leans this many steps towards each axis; they add up to `steps`.
  const point = (corner: number[], lean: number[]): number => {
    const key = `${corner}|${lean}`
    if (!ids.has(key)) {
      ids.set(key, side.length / 3)
      const long = Math.hypot(...lean.map(share))
      side.push(...corner)
      facing.push(...lean.map((i, axis) => (share(i) / long) * corner[axis]))
    }
    return ids.get(key)!
  }
  // Wound so that it faces outwards, whichever corner it lies on.
  const face = (...at: number[]): void => {
    const [a, b, c] = at.map((k) => new THREE.Vector3(side[k * 3] * 2 + facing[k * 3], side[k * 3 + 1] * 2 + facing[k * 3 + 1], side[k * 3 + 2] * 2 + facing[k * 3 + 2]))
    const out = b.clone().sub(a).cross(c.clone().sub(a)).dot(a.add(b).add(c)) > 0
    index.push(at[0], at[out ? 1 : 2], at[out ? 2 : 1])
  }
  const signs = [-1, 1]
  for (const x of signs) for (const y of signs) for (const z of signs) {
    const corner = [x, y, z]
    for (let i = 0; i < steps; i++) for (let j = 0; j < steps - i; j++) {
      const k = steps - i - j
      face(point(corner, [i, j, k]), point(corner, [i + 1, j, k - 1]), point(corner, [i, j + 1, k - 1]))
      if (k > 1) face(point(corner, [i + 1, j, k - 1]), point(corner, [i + 1, j + 1, k - 2]), point(corner, [i, j + 1, k - 1]))
    }
  }
  for (const axis of [0, 1, 2]) {
    const [b, c] = [(axis + 1) % 3, (axis + 2) % 3]
    const set = (along: number, m: number, n: number): number[] => {
      const v = [0, 0, 0]
      ;[v[axis], v[b], v[c]] = [along, m, n]
      return v
    }
    for (const m of signs) for (const n of signs) for (let i = 0; i < steps; i++) {
      const [p, q, r, t] = [[-1, i], [1, i], [-1, i + 1], [1, i + 1]].map(([along, k]) => point(set(along, m, n), set(0, k, steps - k)))
      face(p, q, r)
      face(q, t, r)
    }
    for (const along of signs) {
      const [p, q, r, t] = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([m, n]) => point(set(along, m, n), set(steps, 0, 0)))
      face(p, q, r)
      face(q, t, r)
    }
  }
  const made = { side: new Float32Array(side), facing: new Float32Array(facing), index: new THREE.BufferAttribute(new Uint16Array(index), 1) }
  roundings.set(steps, made)
  return made
}
// How finely a curve of this radius is worth drawing: at the close view a unit is some 570 pixels of a sharp screen.
const steps = (radius: number): number => (radius < 0.005 ? 1 : radius < 0.02 ? 2 : FORM.cornerSegments)
const sides = (radius: number, most: number): number => Math.min(most, Math.max(5, Math.round(6 + radius * 600)))
// Posts, cones and balls likewise: three.js works each one out corner by corner, and a port is built of tens of thousands. So each kind is
// worked out once, and stretched from then on. What does not differ is shared, so turn the mesh and not its shape.
const kinds = new Map<string, THREE.BufferGeometry>()
function kindOf(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let kind = kinds.get(key)
  if (!kind) kinds.set(key, (kind = make()))
  return kind
}
export function post(rTop: number, rBottom: number, h: number, segments: number): THREE.BufferGeometry {
  const [top, bottom] = [Number(rTop > 0), Number(rBottom > 0)]
  const kind = kindOf(`${segments}|${top}|${bottom}`, () => new THREE.CylinderGeometry(top, bottom, 1, segments))
  const [from, facing] = [kind.attributes.position.array, kind.attributes.normal.array]
  const [place, normal] = [new Float32Array(from.length), new Float32Array(from.length)]
  const slope = (rBottom - rTop) / h
  const size = 1 / Math.sqrt(1 + slope * slope)
  for (let i = 0; i < place.length; i += 3) {
    const r = from[i + 1] > 0 ? rTop : rBottom
    place[i] = from[i] * r
    place[i + 1] = from[i + 1] * h
    place[i + 2] = from[i + 2] * r
    const [x, y, z] = [facing[i], facing[i + 1], facing[i + 2]]
    const round = Math.sqrt(x * x + z * z)
    // The two ends are flat.
    normal[i] = round ? (x / round) * size : 0
    normal[i + 1] = round ? slope * size : y
    normal[i + 2] = round ? (z / round) * size : 0
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3))
  geometry.setAttribute('uv', kind.attributes.uv)
  return geometry.setIndex(kind.index)
}
export function round(r: number, across: number, down: number): THREE.BufferGeometry {
  const kind = kindOf(`${across}|${down}`, () => new THREE.SphereGeometry(1, across, down))
  const from = kind.attributes.position.array
  const place = new Float32Array(from.length)
  for (let i = 0; i < place.length; i++) place[i] = from[i] * r
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3))
  geometry.setAttribute('normal', kind.attributes.normal)
  geometry.setAttribute('uv', kind.attributes.uv)
  return geometry.setIndex(kind.index)
}
export function rounded(w: number, h: number, d: number, radius: number, fine = steps(radius)): THREE.BufferGeometry {
  const r = Math.min(w / 2, h / 2, d / 2, radius)
  const { side, facing, index } = rounding(fine)
  const reach = [w / 2 - r, h / 2 - r, d / 2 - r]
  const place = new Float32Array(side.length)
  for (let i = 0; i < place.length; i++) place[i] = side[i] * reach[i % 3] + facing[i] * r
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(place, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(facing.slice(), 3))
  geometry.setIndex(index.clone())
  return geometry
}

export const BOX_GEO = rounded(BOX.l, BOX.h, BOX.w, 0.012)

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

// Every glowing material, with its colour and strength: `fuse()` notes down where its lamps are, for the glow round them (`gleam.ts`).
const glowing = new WeakMap<THREE.Material, { color: string; strength: number; dusk: boolean }>()

// The layer of what is drawn through a crowd. The cameras do not see it, the pointer does.
export const STAND_IN = 2

// The one paint of every fused model. All that parts of it differ in is written at their corners: `tint` holds the colour (its
// square root, which keeps dark tones exact in a byte) and the roughness; `shine` holds how strongly a lamp burns, whether the
// dusk brings it up, and which lot of windows a pane belongs to. So a model is one thing to draw, whatever it is made of.
const BRIGHTEST = 4
const lampLevel = sharedly(uniform(1))
const windowLevel = [sharedly(uniform(0)), sharedly(uniform(0))]
const tint = attribute('tint', 'vec4') as unknown as THREE.Node<'vec4'>
const painting = tint.xyz.mul(tint.xyz)
const shining = attribute('shine', 'vec4') as unknown as THREE.Node<'vec4'>
export const PAINT = steady(new THREE.MeshStandardNodeMaterial())
PAINT.shadowSide = THREE.FrontSide
PAINT.colorNode = varying(vec4(painting, 1))
PAINT.roughnessNode = varying(tint.w)
// The light a fused model gives off by itself.
export const shineOf = varying(
  painting.mul(shining.x.mul(BRIGHTEST)).mul(mix(float(1), lampLevel, shining.y))
    .add((sharedly(uniform(new THREE.Color(C.windowGlow))) as unknown as THREE.Node<'vec3'>).mul(shining.z.mul(windowLevel[0]).add(shining.w.mul(windowLevel[1])))),
) as unknown as THREE.Node<'vec3'>
PAINT.emissiveNode = shineOf
// The colour of a fused model at a point, for a paint made from this one.
export const paintOf = PAINT.colorNode as unknown as THREE.Node<'vec4'>

export function glow(color: string, intensity = 1.5): THREE.MeshStandardMaterial {
  const key = `glow|${color}|${intensity}`
  let m = materials.get(key)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity })
    materials.set(key, m)
    const dusk = color === C.lampWarm || color === C.lampWhite
    glowing.set(m, { color, strength: intensity, dusk })
    if (dusk) lighting.push({ material: m, full: intensity })
  }
  return m
}

// A window that is lit at night. `late` ones come on after the rest.
export function pane(w: number, h: number, d: number, x = 0, y = 0, z = 0, late = false): THREE.Mesh {
  const mesh = new THREE.Mesh(rounded(w, h, d, Math.min(w, h, d) * 0.22, 1), windows[late ? 1 : 0])
  mesh.receiveShadow = true
  mesh.position.set(x, y, z)
  return mesh
}

// How dark it is, from 0 by day to 1 at night: sets every lamp and lit window.
export function nightfall(night: number): void {
  darken(smooth((night - 0.3) / 0.5))
  lampLevel.value = 0.45 + 0.75 * night
  for (const { material, full } of lighting) material.emissiveIntensity = full * lampLevel.value
  ;[0.25, 0.5].forEach((from, lot) => {
    windows[lot].emissiveIntensity = windowLevel[lot].value = 1.3 * smooth((night - from) / 0.3)
  })
}

// A small lamp: the one kind of thing that glows.
export function bulb(r: number, color: string, x = 0, y = 0, z = 0, intensity = 1.5): THREE.Mesh {
  const mesh = new THREE.Mesh(round(r, 8, 6), glow(color, intensity))
  mesh.position.set(x, y, z)
  return mesh
}

// A wire or a rope one unit long, to be laid with `stretch`. All of a kind are one shape, so that they are drawn together.
const strands = new Map<string, THREE.BufferGeometry>()
export function strand(r: number, color: string): THREE.Mesh {
  const key = `${r}|${color}`
  if (!strands.has(key)) {
    const one = cyl(r, r, 1, color, 0, 0, 0, 5)
    one.castShadow = false
    strands.set(key, (fuse(new THREE.Group().add(one)).children[0] as THREE.Mesh).geometry)
  }
  const mesh = new Model(strands.get(key), PAINT)
  mesh.receiveShadow = true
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
  const mesh = lit(new THREE.Mesh(rounded(w, h, d, r), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

// A small rounded box for details a few pixels across: the same soft corners with far fewer faces.
export function chip(w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const r = Math.min(w, h, d) * 0.22
  const mesh = lit(new THREE.Mesh(rounded(w, h, d, r, 1), mat(color)))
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
  const mesh = lit(new THREE.Mesh(post(rTop, rBottom, h, sides(Math.max(rTop, rBottom), segments)), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

export function ball(r: number, color: string, x = 0, y = 0, z = 0): THREE.Mesh {
  const across = Math.min(20, Math.max(8, Math.round(8 + r * 300)))
  const mesh = lit(new THREE.Mesh(round(r, across, Math.round(across * 0.7)), mat(color)))
  mesh.position.set(x, y, z)
  return mesh
}

// Something too slight to throw a shadow worth drawing: a rail, a rung, a painted stripe. It costs a third of what a solid part does.
export function slight<T extends THREE.Object3D>(part: T): T {
  part.castShadow = false
  return part
}

export function cone(r: number, h: number, color: string, x = 0, y = 0, z = 0, segments = FORM.curveSegments): THREE.Mesh {
  const mesh = lit(new THREE.Mesh(post(0, r, h, sides(r, segments)), mat(color)))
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
    depth: Math.max(0.001, depth - bevel * 2), bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: bevel > 0.004 ? 2 : 1,
  })
  geo.translate(0, 0, -depth / 2 + bevel)
  return lit(new THREE.Mesh(geo, mat(color)))
}

// What one part of a model is painted with once it is fused.
interface Coat { color: THREE.Color; rough: number; shine: [strength: number, dusk: number, early: number, late: number] }
interface Part { shape: THREE.BufferGeometry; into: THREE.Matrix4; coat: Coat | null }
const DULL: Coat['shine'] = [0, 0, 0, 0]
const windowTone = new THREE.Color(C.glass)

// The things a ray from the pointer meets first are looked for part by part: a street of lamps is half a million triangles, but
// no more than a few of its parts lie under the pointer. Each part is six numbers: the middle and size of the ball round it,
// and where its triangles begin and end.
const PART = 6
const ballAt = new THREE.Sphere()
const back = new THREE.Matrix4()
const local = new THREE.Ray()
const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
// Every triangle of a shape, with those that are never drawn (`trim.ts`).
export const wholeOf = (geometry: THREE.BufferGeometry): THREE.BufferAttribute => (geometry.userData.whole ?? geometry.index) as THREE.BufferAttribute

export class Model extends THREE.Mesh {
  override raycast(ray: THREE.Raycaster, hits: THREE.Intersection[]): void {
    const { geometry } = this
    const parts = geometry.userData.parts as Float32Array | undefined
    if (!parts) return super.raycast(ray, hits)
    if (!geometry.boundingSphere) geometry.computeBoundingSphere()
    if (!ray.ray.intersectsSphere(ballAt.copy(geometry.boundingSphere!).applyMatrix4(this.matrixWorld))) return
    local.copy(ray.ray).applyMatrix4(back.copy(this.matrixWorld).invert())
    const [index, place] = [wholeOf(geometry).array, geometry.attributes.position.array]
    const [a, b, c] = corners
    const found = new THREE.Vector3()
    let best: THREE.Intersection | null = null
    for (let k = 0; k < parts.length; k += PART) {
      ballAt.center.set(parts[k], parts[k + 1], parts[k + 2])
      ballAt.radius = parts[k + 3]
      if (!local.intersectsSphere(ballAt)) continue
      for (let i = parts[k + 4]; i < parts[k + 5]; i += 3) {
        a.fromArray(place, index[i] * 3)
        b.fromArray(place, index[i + 1] * 3)
        c.fromArray(place, index[i + 2] * 3)
        if (!local.intersectTriangle(a, b, c, true, found)) continue
        const point = found.clone().applyMatrix4(this.matrixWorld)
        const distance = ray.ray.origin.distanceTo(point)
        if (distance >= ray.near && distance <= ray.far && distance < (best?.distance ?? Infinity)) best = { distance, point, object: this }
      }
    }
    if (best) hits.push(best)
  }
}

// How a material can be written into the common paint, or null if it has to stay a material of its own.
function coatOf(material: THREE.MeshStandardMaterial): Coat | null {
  const burns = glowing.get(material)
  if (burns) return { color: material.color, rough: material.roughness, shine: [burns.strength / BRIGHTEST, Number(burns.dusk), 0, 0] }
  const lot = windows.indexOf(material)
  if (lot >= 0) return { color: windowTone, rough: material.roughness, shine: [0, 0, Number(lot === 0), Number(lot === 1)] }
  // Skins coloured corner by corner (`malaga/soft.ts`) carry their own colours.
  if (plain.has(material) || (material.vertexColors && material.isMeshStandardMaterial && !(material as unknown as { isNodeMaterial?: boolean }).isNodeMaterial)) return { color: material.color, rough: material.roughness, shine: DULL }
  return null
}

const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255)
// Writes many shapes, each set down by its matrix, straight into one geometry. A port has tens of thousands of parts when it
// opens, so none is copied on the way. Corners stay shared: a smooth shape costs one vertex a corner and not one a triangle.
// A corner takes 24 bytes with its paint and 16 without.
function joined(parts: Part[], painted: boolean): THREE.BufferGeometry {
  let corners = 0
  let turns = 0
  for (const { shape } of parts) {
    if (!shape.attributes.normal) shape.computeVertexNormals()
    corners += shape.attributes.position.count
    turns += shape.index ? wholeOf(shape).count : shape.attributes.position.count
  }
  const place = new Float32Array(corners * 3)
  const facing = new Int8Array(corners * 4)
  const tint = painted ? new Uint8Array(corners * 4) : null
  const shine = painted ? new Uint8Array(corners * 4) : null
  const index = corners > 65535 ? new Uint32Array(turns) : new Uint16Array(turns)
  const turned = new THREE.Matrix3()
  const found: number[] = []
  let v = 0
  let t = 0
  for (const { shape, into, coat } of parts) {
    const { position, normal, color } = shape.attributes as Record<string, THREE.BufferAttribute>
    const [m, n] = [into.elements, turned.getNormalMatrix(into).elements]
    const [p, q] = [position.array, normal.array]
    const across = normal.itemSize
    // Already fused once: its paint is copied as it is.
    const [known, burning] = [shape.attributes.tint?.array, shape.attributes.shine?.array]
    if (tint && shine) {
      if (known) {
        tint.set(known, v * 4)
        shine.set(burning, v * 4)
      } else {
        const { color: tone, rough, shine: light } = coat!
        const [a, b, c, d] = [byte(Math.sqrt(tone.r)), byte(Math.sqrt(tone.g)), byte(Math.sqrt(tone.b)), byte(rough)]
        const [e, f, g, h] = light.map(byte)
        for (let i = 0, o = v * 4; i < position.count; i++, o += 4) {
          tint[o] = color ? byte(Math.sqrt(color.getX(i))) : a
          tint[o + 1] = color ? byte(Math.sqrt(color.getY(i))) : b
          tint[o + 2] = color ? byte(Math.sqrt(color.getZ(i))) : c
          tint[o + 3] = d
          shine[o] = e
          shine[o + 1] = f
          shine[o + 2] = g
          shine[o + 3] = h
        }
      }
    }
    let [x0, y0, z0, x1, y1, z1] = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]
    for (let i = 0; i < position.count; i++) {
      const [k, o] = [i * 3, (v + i) * 3]
      const [x, y, z] = [p[k], p[k + 1], p[k + 2]]
      place[o] = m[0] * x + m[4] * y + m[8] * z + m[12]
      place[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
      place[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
      const [px, py, pz] = [place[o], place[o + 1], place[o + 2]]
      if (px < x0) x0 = px
      if (px > x1) x1 = px
      if (py < y0) y0 = py
      if (py > y1) y1 = py
      if (pz < z0) z0 = pz
      if (pz > z1) z1 = pz
      const [a, b, c] = [q[i * across], q[i * across + 1], q[i * across + 2]]
      const [nx, ny, nz] = [n[0] * a + n[3] * b + n[6] * c, n[1] * a + n[4] * b + n[7] * c, n[2] * a + n[5] * b + n[8] * c]
      const size = 127 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1)
      const f = (v + i) * 4
      facing[f] = Math.round(nx * size)
      facing[f + 1] = Math.round(ny * size)
      facing[f + 2] = Math.round(nz * size)
    }
    const order = shape.index && wholeOf(shape).array
    const count = order?.length ?? position.count
    for (let i = 0; i < count; i++) index[t + i] = v + (order ? order[i] : i)
    const inner = shape.userData.parts as Float32Array | undefined
    if (inner) {
      const size = into.getMaxScaleOnAxis()
      for (let k = 0; k < inner.length; k += PART) {
        ballAt.center.set(inner[k], inner[k + 1], inner[k + 2]).applyMatrix4(into)
        found.push(...ballAt.center.toArray(), inner[k + 3] * size, inner[k + 4] + t, inner[k + 5] + t)
      }
    } else found.push((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, t, t + count)
    v += position.count
    t += count
  }
  const whole = new THREE.BufferGeometry()
  whole.setAttribute('position', new THREE.BufferAttribute(place, 3))
  whole.setAttribute('normal', new THREE.BufferAttribute(facing, 4, true))
  if (tint && shine) {
    whole.setAttribute('tint', new THREE.BufferAttribute(tint, 4, true))
    whole.setAttribute('shine', new THREE.BufferAttribute(shine, 4, true))
  }
  whole.setIndex(new THREE.BufferAttribute(index, 1))
  whole.userData.parts = new Float32Array(found)
  return whole
}

// Bakes a finished model that has no moving parts into one mesh, or two if some of it throws no shadow: every painted
// part, lamp and window goes into the common paint, and only parts of a material of their own (a ship's livery) stay apart.
// The detail then costs a draw call or two however many pieces went into it. Fused models can be fused again.
// Lets go of something for good. The renderer keeps hold of everything it has ever drawn until it is told, so taking a model
// out of the scene frees nothing by itself. `shared` leaves alone the shapes, for a model that others are drawn from as well.
export function discard(object: THREE.Object3D, shared = false): void {
  object.removeFromParent()
  object.traverse((part) => {
    const mesh = part as THREE.Mesh
    if (!mesh.geometry) return
    if (!shared) mesh.geometry.dispose()
    ;(mesh as unknown as { dispatchEvent: (event: { type: 'dispose' }) => void }).dispatchEvent({ type: 'dispose' })
  })
}

// With `cut`, something that runs on past the edge of the screen is made in lengths of about that many units, so that only
// those in view are drawn.
export function fuse(source: THREE.Object3D, cut = 0): THREE.Group {
  source.updateMatrixWorld(true)
  const toLocal = source.matrixWorld.clone().invert()
  interface Lot { material: THREE.Material; parts: Part[]; shadow: boolean; creased: boolean; lamps: Lamp[] }
  const lots = new Map<string, Lot>()
  const box = new THREE.Box3()
  source.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || mesh.userData.gleam || (object as THREE.InstancedMesh).isInstancedMesh || Array.isArray(mesh.material)) return
    const material = mesh.material as THREE.MeshStandardMaterial
    const into = new THREE.Matrix4().multiplyMatrices(toLocal, mesh.matrixWorld)
    const coat = coatOf(material)
    const target: THREE.Material = coat ? PAINT : material
    let length = ''
    if (cut) {
      box.setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(into)
      // What is longer than that goes in a lot of its own, which is always drawn.
      length = box.max.x - box.min.x > cut ? 'long' : `${Math.floor((box.min.x + box.max.x) / 2 / cut)}`
    }
    const key = `${target.id}|${mesh.castShadow}|${length}`
    if (!lots.has(key)) lots.set(key, { material: target, parts: [], shadow: mesh.castShadow, creased: false, lamps: [] })
    const lot = lots.get(key)!
    lot.parts.push({ shape: mesh.geometry, into, coat })
    const known = mesh.userData.lamps as Lamp[] | undefined
    const burns = glowing.get(material)
    if (known) {
      const size = into.getMaxScaleOnAxis()
      for (const [x, y, z, r, color] of known) lot.lamps.push([...new THREE.Vector3(x, y, z).applyMatrix4(into).toArray(), r * size, color] as Lamp)
    } else if (burns) {
      const { center, radius } = new THREE.Box3().setFromBufferAttribute(mesh.geometry.attributes.position as THREE.BufferAttribute).applyMatrix4(into).getBoundingSphere(new THREE.Sphere())
      // A ball's box has corners well outside it.
      lot.lamps.push([center.x, center.y, center.z, radius / Math.sqrt(3), burns.color])
    }
    lot.creased ||= mesh.geometry.type === 'ExtrudeGeometry' || mesh.geometry.userData.creased === true
  })
  const fused = new THREE.Group()
  // What throws a shadow comes first: it is the body of the thing.
  for (const { material, parts, shadow, creased, lamps } of [...lots.values()].sort((a, b) => Number(b.shadow) - Number(a.shadow))) {
    const mesh = new Model(joined(parts, material === PAINT), material)
    // Hard edges from extruded parts: an outline drawn round this mesh has to smooth them first.
    mesh.geometry.userData.creased = creased
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    if (lamps.length) mesh.userData.lamps = lamps
    if (!shadow) mesh.layers.set(SMALL)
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
