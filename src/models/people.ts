// The people of the port, in plain clothes. A figure stands on y = 0, looks along +z and is one unit tall until it is scaled.
// The ones that stand about are built from ordinary painted parts; the ones that walk are drawn all at once from the same parts,
// with every one's clothes written beside its place (`src/folk.ts`).
import * as THREE from 'three/webgpu'
import { abs, attribute, cos, float, normalGeometry, positionGeometry, sin, transformNormalToView, varying, vec3, vec4 } from 'three/tsl'
import { mat } from '../kit'
import { C, FINISH } from '../style'

type Num = THREE.Node<'float'>
type Vec3 = THREE.Node<'vec3'>
type Vec4 = THREE.Node<'vec4'>

// What a part is coloured by: something of the wearer's, or a colour of its own.
type Role = 'skin' | 'top' | 'low' | 'hair'
const ROLES: Role[] = ['skin', 'top', 'low', 'hair']
// `joint` is the height and depth it swings about, how far, and at what point of the stride.
interface Piece { shape: THREE.BufferGeometry; role?: Role; own?: string; joint?: [number, number, number, number] }

export const CLOTHES = ['plain', 'dress', 'summer', 'dungarees', 'worker'] as const
export type Clothes = (typeof CLOTHES)[number]
export interface Dress { clothes: Clothes; skin: string; top: string; low: string; hair: string }

const SKINS = [C.skinPale, C.skinTan, C.skinBrown, C.skinDark, C.skinPale, C.skinTan]
const HAIRS = [C.timberDark, C.ink, C.timber, C.ochre, C.ink, C.brick, C.gullGrey, C.timberDark]
const TOPS = [C.signalBlue, C.faluRed, C.ochre, C.teal, C.violet, C.cream, C.berry, C.green, C.white, C.mint, C.pink, C.paleBlue, C.coral, C.navy]
const LOWS = [C.navy, C.timber, C.slate, C.sand, C.tealDeep, C.iron, C.brick, C.stone]
export function outfit(chance: () => number, clothes?: Clothes): Dress {
  const one = <T>(list: readonly T[]): T => list[Math.floor(chance() * list.length) % list.length]
  return { clothes: clothes ?? CLOTHES[Math.floor(chance() * 4)], skin: one(SKINS), top: one(TOPS), low: one(LOWS), hair: one(HAIRS) }
}

// Set while the pieces for those in the distance are made.
let coarse = false
const lathe = (points: [number, number][], squash = 0.68): THREE.BufferGeometry =>
  new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), coarse ? 6 : 8).scale(1, 1, squash)
// A limb from one point to another, round at the lower end.
function limb(a: [number, number, number], b: [number, number, number], ra: number, rb: number): THREE.BufferGeometry {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = to.clone().sub(from)
  return new THREE.CylinderGeometry(rb, ra, way.length(), coarse ? 4 : 6, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
    .translate(...from.add(to).multiplyScalar(0.5).toArray())
}
const blob = (rx: number, ry: number, rz: number, x: number, y: number, z: number, round = 8): THREE.BufferGeometry =>
  new THREE.SphereGeometry(1, coarse ? Math.min(6, round) : round, coarse ? 4 : Math.max(5, round - 2)).scale(rx, ry, rz).translate(x, y, z)

const fine = (shape: THREE.BufferGeometry): THREE.BufferGeometry => {
  shape.userData.fine = true
  return shape
}

const HIP = 0.47
const SHOULDER = 0.755
const known = new Map<string, Piece[]>()
function pieces(clothes: Clothes, plain = false): Piece[] {
  const key = `${clothes}${plain}`
  let list = known.get(key)
  if (list) return list
  coarse = plain
  list = []
  const bare = clothes === 'dress' || clothes === 'summer'
  for (const s of [-1, 1]) {
    // Each leg swings against the other, and each arm against the leg on its own side.
    const leg: Piece['joint'] = [HIP, 0, s * 0.52, 0]
    const arm: Piece['joint'] = [SHOULDER, 0, s * -0.42, 0]
    const knee = clothes === 'summer' ? 0.29 : 0.05
    if (clothes !== 'dress') list.push({ shape: limb([s * 0.056, HIP + 0.02, 0], [s * 0.056, knee, 0], 0.06, clothes === 'summer' ? 0.056 : 0.045), role: 'low', joint: leg })
    if (bare) list.push({ shape: limb([s * 0.054, 0.4, 0], [s * 0.054, 0.04, 0], 0.042, 0.03), role: 'skin', joint: leg })
    list.push({ shape: blob(0.04, 0.034, 0.07, s * 0.056, 0.032, 0.024, 7), own: clothes === 'worker' ? C.timber : bare ? C.white : C.timberDark, joint: leg })
    const [elbow, hand]: [number, number, number][] = [[s * 0.165, 0.61, 0.005], [s * 0.172, 0.45, 0.03]]
    list.push(
      { shape: limb([s * 0.118, SHOULDER + 0.012, 0], elbow, 0.044, 0.036), role: 'top', joint: arm },
      { shape: limb(elbow, hand, 0.032, 0.026), role: bare ? 'skin' : 'top', joint: arm },
      { shape: blob(0.03, 0.036, 0.03, ...hand, 6), role: 'skin', joint: arm },
      { shape: fine(blob(0.05, 0.045, 0.045, s * 0.112, SHOULDER + 0.002, 0, 7)), role: 'top' },
      { shape: blob(0.011, 0.014, 0.008, s * 0.034, 0.915, 0.083, 5), own: C.ink },
    )
  }
  list.push(
    { shape: lathe([[0, 0.44], [0.098, 0.45], [0.1, 0.52]]), role: clothes === 'dress' ? 'top' : 'low' },
    { shape: lathe([[0.1, 0.5], [0.088, 0.6], [0.11, 0.7], [0.116, 0.765], [0.05, 0.815], [0, 0.82]]), role: 'top' },
    { shape: fine(limb([0, 0.79, 0], [0, 0.87, 0.004], 0.036, 0.034)), role: 'skin' },
    { shape: blob(0.083, 0.097, 0.086, 0, 0.92, 0.006, 10), role: 'skin' },
    { shape: fine(blob(0.013, 0.013, 0.014, 0, 0.898, 0.093, 5)), role: 'skin' },
  )
  // Hair: a cap set back over the head, and more of it down the neck with a dress.
  const cap = new THREE.SphereGeometry(1, coarse ? 7 : 10, coarse ? 3 : 6, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.094, 0.1, 0.097).rotateX(-0.42).translate(0, 0.933, -0.005)
  list.push({ shape: cap, role: 'hair' })
  if (clothes === 'dress') {
    list.push(
      { shape: lathe([[0, 0.275], [0.16, 0.262], [0.17, 0.272], [0.125, 0.4], [0.098, 0.52]], 0.85), role: 'top' }, { shape: lathe([[0.103, 0.512], [0.103, 0.545]]), role: 'low' },
      { shape: blob(0.082, 0.12, 0.045, 0, 0.86, -0.062), role: 'hair' },
    )
  }
  if (clothes === 'summer') {
    list.push(
      { shape: lathe([[0, 0.992], [0.17, 0.982], [0.172, 0.99], [0.098, 1.0], [0.085, 1.06], [0, 1.07]], 1), own: C.straw }, { shape: lathe([[0.101, 0.998], [0.096, 1.022]], 1), role: 'low' },
      { shape: blob(0.035, 0.06, 0.07, -0.19, 0.44, 0), own: C.straw }, { shape: limb([-0.19, 0.48, 0], [-0.13, 0.78, 0], 0.008, 0.008), own: C.timber },
    )
  }
  if (clothes === 'dungarees') {
    list.push({ shape: new THREE.BoxGeometry(0.13, 0.17, 0.03).translate(0, 0.61, 0.066), role: 'low' })
    for (const s of [-1, 1]) list.push({ shape: limb([s * 0.05, 0.68, 0.078], [s * 0.06, 0.805, 0.012], 0.013, 0.013), role: 'low' })
  }
  if (clothes === 'worker') {
    list.push(
      { shape: lathe([[0.106, 0.5], [0.098, 0.6], [0.119, 0.7], [0.121, 0.76], [0.07, 0.805]], 0.72), own: C.orange }, { shape: lathe([[0.106, 0.565], [0.107, 0.595]], 0.74), own: C.signalYellow },
      { shape: new THREE.SphereGeometry(1, coarse ? 7 : 10, coarse ? 3 : 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.106, 0.09, 0.11).translate(0, 0.945, 0), own: C.signalYellow }, { shape: lathe([[0.1, 0.948], [0.132, 0.944], [0.13, 0.953], [0.1, 0.96]], 1), own: C.signalYellow },
    )
  }
  coarse = false
  // From far off nobody sees a nose.
  if (plain) list = list.filter(({ shape, own }) => own !== C.ink && !shape.userData.fine)
  known.set(key, list)
  return list
}

// Someone standing still. `stance` puts a little life into it: how far one foot is before the other. `plain` is for a figure that
// is only seen from some way off.
export function figure(dress: Dress, tall: number, stance = 0, plain = false): THREE.Group {
  const g = new THREE.Group()
  for (const { shape, role, own, joint } of pieces(dress.clothes, plain)) {
    const mesh = new THREE.Mesh(shape, mat(own ?? dress[role!]))
    mesh.receiveShadow = true
    // Eyes and the like are too small to throw one.
    mesh.castShadow = own !== C.ink
    if (joint && stance) {
      const turn = joint[2] * stance
      mesh.rotation.x = turn
      mesh.position.set(0, joint[0] * (1 - Math.cos(turn)), -joint[0] * Math.sin(turn))
    }
    g.add(mesh)
  }
  g.scale.setScalar(tall)
  return g
}

// ---------------------------------------------------------------- on the move

// Bends a shape at its joints and sets it down. `joint` is written at each corner, `gait` for each one that walks: where it is in
// its stride, how far it steps out, how it leans, and its size. `spot` is its place and which way it goes.
export const bent = (joint: Vec4, gait: Vec4, bob: number, spot: Vec4 | null): { place: Vec3; face: Vec3 } => {
  const turn = joint.z.mul(sin(gait.x.add(joint.w))).mul(gait.y)
  const lean = gait.z
  const roll = (v: Vec3, about: Vec3, angle: Num): Vec3 => {
    const d = v.sub(about)
    return vec3(d.x, d.y.mul(cos(angle)).sub(d.z.mul(sin(angle))), d.y.mul(sin(angle)).add(d.z.mul(cos(angle)))).add(about) as unknown as Vec3
  }
  const none = vec3(0, 0, 0) as unknown as Vec3
  let place = roll(positionGeometry as unknown as Vec3, vec3(0, joint.x, joint.y) as unknown as Vec3, turn as unknown as Num)
  let face = roll(normalGeometry as unknown as Vec3, none, turn as unknown as Num)
  place = roll(place.add(vec3(0, abs(cos(gait.x)).mul(gait.y).mul(bob), 0)) as unknown as Vec3, none, lean as unknown as Num).mul(gait.w) as unknown as Vec3
  face = roll(face, none, lean as unknown as Num)
  if (!spot) return { place, face }
  const [c, s] = [cos(spot.w), sin(spot.w)]
  const round = (v: Vec3): Vec3 => vec3(v.x.mul(c).add(v.z.mul(s)), v.y, v.z.mul(c).sub(v.x.mul(s))) as unknown as Vec3
  return { place: round(place).add(spot.xyz) as unknown as Vec3, face: round(face) }
}

const four = (name: string): Vec4 => attribute(name, 'vec4') as unknown as Vec4
const cloth = new THREE.MeshStandardNodeMaterial({ roughness: FINISH.matte })
{
  const { place, face } = bent(four('joint'), four('gait'), 0.02, four('spot'))
  cloth.positionNode = place
  cloth.normalNode = transformNormalToView(face)
  const [part, own] = [four('part'), four('own')]
  const [skin, top, low, hair] = ROLES.map((role) => four(role).xyz)
  // Colours are kept as their square roots, as in every painted model.
  const root = own.xyz.mul(float(1).sub(part.x.add(part.y).add(part.z).add(part.w))).add(skin.mul(part.x)).add(top.mul(part.y)).add(low.mul(part.z)).add(hair.mul(part.w))
  cloth.colorNode = varying(vec4(root.mul(root) as unknown as Vec3, 1))
}

const shade = new THREE.Color()
const rooted = (color: string): number[] => {
  shade.set(color)
  return [shade.r, shade.g, shade.b].map(Math.sqrt)
}
const paints = new Map<string, number[]>()
const paintOf = (color: string): number[] => paints.get(color) ?? (paints.set(color, rooted(color)), paints.get(color)!)

const ROW = 24
// Everyone who walks about in clothes of one kind.
export class Troupe {
  readonly mesh: THREE.Mesh
  // A graphics chip takes only eight lists at once, so all there is to say about one walker stands in a single row of one list.
  private rows: THREE.InstancedInterleavedBuffer
  private geometry = new THREE.InstancedBufferGeometry()

  constructor(clothes: Clothes, private most: number) {
    const [position, normal, joint, part, own, index]: number[][] = [[], [], [], [], [], []]
    for (const { shape, role, own: color, joint: bend } of pieces(clothes)) {
      const first = position.length / 3
      const corners = shape.attributes.position.count
      position.push(...(shape.attributes.position.array as Float32Array))
      normal.push(...(shape.attributes.normal.array as Float32Array))
      for (let k = 0; k < corners; k++) {
        joint.push(...(bend ?? [0, 0, 0, 0]))
        part.push(...ROLES.map((one) => (one === role ? 255 : 0)))
        own.push(...(color ? paintOf(color).map((v) => Math.round(v * 255)) : [0, 0, 0]), 255)
      }
      for (const k of shape.index!.array as unknown as number[]) index.push(first + k)
    }
    const g = this.geometry
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    g.setAttribute('joint', new THREE.Float32BufferAttribute(joint, 4))
    g.setAttribute('part', new THREE.BufferAttribute(new Uint8Array(part), 4, true))
    g.setAttribute('own', new THREE.BufferAttribute(new Uint8Array(own), 4, true))
    g.setIndex(index)
    this.rows = new THREE.InstancedInterleavedBuffer(new Float32Array(most * ROW), ROW, 1)
    this.rows.setUsage(THREE.DynamicDrawUsage)
    for (const [k, name] of ['spot', 'gait', ...ROLES].entries()) g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.rows, 4, k * 4))
    g.instanceCount = 0
    this.mesh = new THREE.Mesh(g, cloth)
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    // Nobody in the crowd is there to be pressed.
    this.mesh.raycast = () => {}
  }

  begin(): void {
    this.geometry.instanceCount = 0
  }
  add(dress: Dress, x: number, y: number, z: number, turn: number, phase: number, step: number, tall: number): void {
    const n = this.geometry.instanceCount
    if (n >= this.most) return
    const row = this.rows.array as Float32Array
    const at = n * ROW
    row[at] = x
    row[at + 1] = y
    row[at + 2] = z
    row[at + 3] = turn
    row[at + 4] = phase
    row[at + 5] = step
    row[at + 6] = 0
    row[at + 7] = tall
    for (let k = 0; k < 4; k++) row.set(paintOf(dress[ROLES[k]]), at + 8 + k * 4)
    this.geometry.instanceCount = n + 1
  }
  end(): void {
    this.mesh.visible = this.geometry.instanceCount > 0
    this.rows.needsUpdate = true
  }
}
