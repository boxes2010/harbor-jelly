// Bodies in one soft skin: rounded lumps melted into each other, then covered with a fine mesh and painted by place.
import * as THREE from 'three/webgpu'
import { FINISH } from '../style'
import type { P3 } from './fine'

// A lump is an ellipsoid at `a`, or runs from `a` to `b` getting thinner from r to r2. `s` squashes it, `k` is how far it melts.
export interface Lump { a: P3; b?: P3; r?: number; r2?: number; s?: P3; k?: number }
const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: FINISH.matte })

const lumpAt = (l: Lump, x: number, y: number, z: number): number => {
  let [px, py, pz] = [x - l.a[0], y - l.a[1], z - l.a[2]]
  if (!l.b) {
    const [a, b, c] = l.s!
    const k0 = Math.hypot(px / a, py / b, pz / c)
    const k1 = Math.hypot(px / (a * a), py / (b * b), pz / (c * c))
    return k1 < 1e-9 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1
  }
  let [bx, by, bz] = [l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]]
  let least = 1
  if (l.s) {
    const [a, b, c] = l.s
    ;[px, py, pz, bx, by, bz] = [px / a, py / b, pz / c, bx / a, by / b, bz / c]
    least = Math.min(a, b, c)
  }
  const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)))
  return (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (l.r! + ((l.r2 ?? l.r!) - l.r!) * t)) * least
}

export class Soft {
  private place: Float32Array
  private normal: Float32Array
  private index: number[] = []
  constructor(private lumps: Lump[], from: P3, to: P3, step: number) {
    const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((to[i] - from[i]) / step) + 1)
    const field = new Float32Array(nx * ny * nz)
    const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[id(i, j, k)] = this.at(from[0] + i * step, from[1] + j * step, from[2] + k * step)
    const cell = new Int32Array(nx * ny * nz).fill(-1)
    const place: number[] = []
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const v = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => field[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))])
      let [sx, sy, sz, n] = [0, 0, 0, 0]
      for (const [a, b] of edges) {
        if (v[a] < 0 === v[b] < 0) continue
        const t = v[a] / (v[a] - v[b])
        const mix = (shift: number) => ((a >> shift) & 1) + (((b >> shift) & 1) - ((a >> shift) & 1)) * t
        ;[sx, sy, sz, n] = [sx + mix(0), sy + mix(1), sz + mix(2), n + 1]
      }
      if (!n) continue
      cell[id(i, j, k)] = place.length / 3
      place.push(from[0] + (i + sx / n) * step, from[1] + (j + sy / n) * step, from[2] + (k + sz / n) * step)
    }
    // Two triangles wherever the skin crosses an edge of the grid.
    const quad = (a: number, b: number, c: number, d: number, out: boolean) => this.index.push(...(out ? [a, b, c, a, c, d] : [a, c, b, a, d, c]))
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const here = field[id(i, j, k)] < 0
      if (here !== field[id(i + 1, j, k)] < 0) quad(cell[id(i, j - 1, k - 1)], cell[id(i, j, k - 1)], cell[id(i, j, k)], cell[id(i, j - 1, k)], here)
      if (here !== field[id(i, j + 1, k)] < 0) quad(cell[id(i - 1, j, k - 1)], cell[id(i - 1, j, k)], cell[id(i, j, k)], cell[id(i, j, k - 1)], here)
      if (here !== field[id(i, j, k + 1)] < 0) quad(cell[id(i - 1, j - 1, k)], cell[id(i, j - 1, k)], cell[id(i, j, k)], cell[id(i - 1, j, k)], here)
    }
    this.place = new Float32Array(place)
    this.normal = new Float32Array(place.length)
    for (let v = 0; v < place.length; v += 3) {
      for (let turn = 0; turn < 2; turn++) {
        const [x, y, z] = this.place.subarray(v, v + 3)
        const [d, n] = [this.at(x, y, z), this.slope(x, y, z)]
        for (let i = 0; i < 3; i++) this.place[v + i] -= n[i] * d
      }
      this.normal.set(this.slope(this.place[v], this.place[v + 1], this.place[v + 2]), v)
    }
  }
  // How far a point is outside the skin.
  at(x: number, y: number, z: number): number {
    let d = 1e9
    for (const l of this.lumps) {
      const e = lumpAt(l, x, y, z)
      const k = l.k ?? 4
      const h = Math.max(k - Math.abs(d - e), 0) / k
      d = Math.min(d, e) - (h * h * k) / 4
    }
    return d
  }
  private slope(x: number, y: number, z: number): P3 {
    const e = 0.15
    const n: P3 = [this.at(x + e, y, z) - this.at(x - e, y, z), this.at(x, y + e, z) - this.at(x, y - e, z), this.at(x, y, z + e) - this.at(x, y, z - e)]
    const long = Math.hypot(...n) || 1
    return [n[0] / long, n[1] / long, n[2] / long]
  }
  // Where the skin is, coming from outside along a line.
  touch(from: P3, way: P3, out = 0): P3 {
    const p: P3 = [...from]
    for (let k = 0; k < 60; k++) {
      const d = this.at(...p) - out
      if (Math.abs(d) < 0.02) break
      for (let i = 0; i < 3; i++) p[i] += way[i] * d * 0.8
    }
    return p
  }
  front = (x: number, y: number, out = 0): P3 => this.touch([x, y, 40], [0, 0, -1], out)
  // A line round the body at a height, for collars and belts.
  girdle(y: number, z: number, out = 0, n = 22, tilt = 0): P3[] {
    return [...Array(n)].map((_, k) => {
      const a = (k / n) * Math.PI * 2
      const [sx, sz, h] = [Math.sin(a), Math.cos(a), y - Math.cos(a) * tilt]
      let far = 0
      for (let step = 4; step > 0.05; step /= 2) while (this.at(sx * (far + step), h, z + sz * (far + step)) < out) far += step
      return [sx * far, h, z + sz * far]
    })
  }
  mesh(paint: (p: P3, n: P3) => string): THREE.Mesh {
    const colors = new Float32Array(this.place.length)
    const known = new Map<string, THREE.Color>()
    for (let v = 0; v < colors.length; v += 3) {
      const token = paint([this.place[v], this.place[v + 1], this.place[v + 2]], [this.normal[v], this.normal[v + 1], this.normal[v + 2]])
      if (!known.has(token)) known.set(token, new THREE.Color(token))
      known.get(token)!.toArray(colors, v)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(this.place.slice(), 3))
    geo.setAttribute('normal', new THREE.BufferAttribute(this.normal.slice(), 3))
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.setIndex(this.index)
    const mesh = new THREE.Mesh(geo, skin)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}
