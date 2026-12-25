import * as THREE from 'three/webgpu'
import { float, mx_worley_noise_float, positionWorld, time, uniform, vec2, vec3, vertexColor } from 'three/tsl'
import { FINISH } from '../../style'

export type Point = [number, number]

// How strongly the sun draws its net of light on the bottom of the sea: 1 at noon, next to nothing at night.
export const sunnet = uniform(1)
// And the light that moves in the water after dark, in the art's own colour, already as strong as it is to shine.
export const nightnet = uniform(new THREE.Color(0, 0, 0))

// Flat shapes let into a wall or a floor, each a little above the last: tiles, paving, murals. However many there are
// they make one mesh, coloured by its corners.
export class Inlay {
  private at: number[] = []
  private tint: number[] = []
  private index: number[] = []
  private color = new THREE.Color()

  // A wall stands at depth `base` and is drawn in x and y; a floor lies at height `base` and is drawn in x and z.
  constructor(private plane: 'wall' | 'floor', private base: number) {}

  poly(points: Point[], color: string, layer = 0): this {
    const contour = points.map(([x, y]) => new THREE.Vector2(x, y))
    if (THREE.ShapeUtils.area(contour) < 0) contour.reverse()
    const first = this.at.length / 3
    this.color.set(color)
    const up = this.base + layer * 0.0012
    for (const { x, y } of contour) {
      this.at.push(...(this.plane === 'wall' ? [x, y, up] : [x, up, y]))
      this.tint.push(this.color.r, this.color.g, this.color.b)
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      this.index.push(first + a, ...(this.plane === 'wall' ? [first + b, first + c] : [first + c, first + b]))
    }
    return this
  }

  box(x0: number, x1: number, y0: number, y1: number, color: string, layer = 0): this {
    return this.poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], color, layer)
  }

  disc(x: number, y: number, r: number, color: string, layer = 0, squash = 1, sides = 24): this {
    return this.poly(ring(sides, r).map(([a, b]) => [x + a, y + b * squash]), color, layer)
  }

  // A stroke of even width through some points.
  line(points: Point[], width: number, color: string, layer = 0): this {
    const half = width / 2
    const left: Point[] = []
    const right: Point[] = []
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)]
      const [bx, by] = points[Math.min(points.length - 1, i + 1)]
      const long = Math.hypot(bx - ax, by - ay) || 1
      const nx = (-(by - ay) / long) * half
      const ny = ((bx - ax) / long) * half
      left.push([x + nx, y + ny])
      right.unshift([x - nx, y - ny])
    })
    return this.poly([...left, ...right], color, layer)
  }

  // `lit` lets the sun's net play over it, for what lies under water.
  build(lit = false): THREE.Mesh {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.tint, 3))
    const normal = this.plane === 'wall' ? [0, 0, 1] : [0, 1, 0]
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.at.map((_, i) => normal[i % 3]), 3))
    geo.setIndex(this.index)
    const mesh = new THREE.Mesh(geo, lit ? underwater() : painted())
    mesh.receiveShadow = true
    return mesh
  }
}

let paint: THREE.MeshStandardMaterial | null = null
const painted = () => (paint ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.ground }))

// The water takes the red out of the light. What is warm down there gives some of it back, so that a red dress is still
// red under the surface and an octopus is still an octopus.
const warmth = (below: THREE.Node<'float'>): THREE.Node<'vec3'> => {
  const paint = vertexColor().xyz
  const red = paint.x.sub(paint.y.max(paint.z)).max(0)
  return vec3(red, red.mul(0.1), red.mul(0.04)).mul(sunnet.mul(2.2).add(0.9)).mul(below) as unknown as THREE.Node<'vec3'>
}
const depth = () => positionWorld.y.negate().mul(22).clamp(0, 1) as unknown as THREE.Node<'float'>

let wet: THREE.MeshStandardNodeMaterial | null = null
function underwater(): THREE.MeshStandardNodeMaterial {
  if (wet) return wet
  wet = new THREE.MeshStandardNodeMaterial({ roughness: FINISH.ground })
  const at = vec2(positionWorld.x, positionWorld.z.add(positionWorld.y.mul(1.4))).mul(5.5)
  const drift = time.mul(0.22)
  const one = mx_worley_noise_float(vec3(at, drift))
  const two = mx_worley_noise_float(vec3(at.mul(1.35).add(7.3), drift.mul(1.2).add(4)))
  const net = one.max(two.mul(0.9)).pow(3.2).mul(0.95)
  // Only below the surface.
  const below = depth()
  wet.colorNode = vertexColor().mul(float(1).add(net.mul(sunnet).mul(below)))
  wet.emissiveNode = vertexColor().xyz.mul(0.16).mul(sunnet.add(0.25)).add((nightnet as unknown as THREE.Node<'vec3'>).mul(net)).mul(below).add(warmth(below))
  return wet
}

// Gives the solid things on the bottom of the sea, already fused, the same warmth.
export function submerge(group: THREE.Group): THREE.Group {
  const sunk = new Map<THREE.Material, THREE.MeshStandardNodeMaterial>()
  for (const mesh of group.children as THREE.Mesh[]) {
    const dry = mesh.material as THREE.MeshStandardMaterial
    if (!dry.vertexColors) continue
    if (!sunk.has(dry)) {
      const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: dry.roughness })
      material.emissiveNode = warmth(depth())
      sunk.set(dry, material)
    }
    mesh.material = sunk.get(dry)!
  }
  return group
}

export const ring = (sides: number, r: number, turn = 0): Point[] =>
  Array.from({ length: sides }, (_, k) => [Math.cos(turn + (k / sides) * Math.PI * 2) * r, Math.sin(turn + (k / sides) * Math.PI * 2) * r])
// A star of so many points, its hollows at a share of its reach. Eight points with hollows at 0.765 are two squares crossed.
export const star = (x: number, y: number, r: number, points = 8, hollow = 0.765, turn = 0, squash = 1): Point[] =>
  Array.from({ length: points * 2 }, (_, k) => {
    const reach = k % 2 ? r * hollow : r
    const angle = turn + (k / (points * 2)) * Math.PI * 2
    return [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach * squash]
  })
export const move = (points: Point[], x: number, y: number, size = 1, turn = 0): Point[] =>
  points.map(([a, b]) => [x + (a * Math.cos(turn) - b * Math.sin(turn)) * size, y + (a * Math.sin(turn) + b * Math.cos(turn)) * size])
export const cut = (points: Point[]): THREE.BufferGeometry =>
  new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))))
