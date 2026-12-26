// Where there is room to walk. The open ground of the whole strip is read off what really stands there: anything that crosses the
// height of a shin blocks the squares it covers. So people and cats keep clear of a house wherever the player has put it.
import * as THREE from 'three/webgpu'
import { BLOCK, LAND_Z0, wholeOf } from './kit'

const CELL = 0.04
const X0 = BLOCK.x0 + 0.1
const COLS = Math.floor((BLOCK.x1 - 0.1 - X0) / CELL)
const ROWS = Math.floor(-LAND_Z0 / CELL)
// What is lower than a kerb is stepped over, and what is higher than a head is passed under.
const LOW = 0.02
const HIGH = 0.06

export interface Point { x: number; y: number; z: number; leap?: boolean; road?: boolean }
export interface Lie {
  // The height of the ground at a point.
  level: (x: number, z: number) => number
  // Whether there is traffic at a point.
  road: (x: number, z: number) => boolean
  // Ground that is taken by what is not in the scenery, such as stacks of boxes.
  taken: (x: number, z: number) => boolean
  // The two ends of a flight of steps, for those who do not leap.
  steps: [Point, Point] | null
}

const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

export class Ground {
  private shut = new Uint8Array(COLS * ROWS)
  private next = new Uint8Array(COLS * ROWS)
  private high = new Float32Array(COLS * ROWS)
  private busy = new Uint8Array(COLS * ROWS)
  private cost = new Float32Array(COLS * ROWS)
  private from = new Int32Array(COLS * ROWS)
  private seen = new Uint32Array(COLS * ROWS)
  private closed = new Uint32Array(COLS * ROWS)
  private round = 0
  private queue: THREE.Mesh[] = []
  lie: Lie | null = null
  private scanning = false
  // Everywhere that can be reached from the street, on foot and by leaping as well.
  walks: number[] = []
  prowls: number[] = []
  ready = false

  private cell = (x: number, z: number): number => {
    const [i, j] = [Math.floor((x - X0) / CELL), Math.floor(-z / CELL)]
    return i < 0 || j < 0 || i >= COLS || j >= ROWS ? -1 : j * COLS + i
  }
  at(n: number): Point {
    return { x: X0 + ((n % COLS) + 0.5) * CELL, y: this.high[n], z: -(Math.floor(n / COLS) + 0.5) * CELL, road: this.busy[n] > 0 }
  }
  free(x: number, z: number): boolean {
    const n = this.cell(x, z)
    return n >= 0 && !this.shut[n]
  }
  level(x: number, z: number): number {
    const n = this.cell(x, z)
    return n < 0 ? 0 : this.high[n]
  }

  // Starts reading the ground afresh. It is done a little at a time (`work`), and the old map serves until the new one is whole.
  read(roots: THREE.Object3D[], lie: Lie, skip: (object: THREE.Object3D) => boolean): void {
    this.queue = []
    const collect = (object: THREE.Object3D): void => {
      if (skip(object)) return
      const mesh = object as THREE.Mesh
      if (mesh.isMesh && !(object as THREE.InstancedMesh).isInstancedMesh && !mesh.userData.gleam && mesh.geometry.index) this.queue.push(mesh)
      for (const child of object.children) collect(child)
    }
    roots.forEach(collect)
    this.lie = lie
    this.next.fill(0)
    this.scanning = true
    this.part = 0
  }
  private part = 0
  private corner = new Float32Array(9)
  // Goes on reading for so many milliseconds.
  work(ms: number): void {
    if (!this.scanning) return
    const until = performance.now() + ms
    const { lie, next, corner } = this
    while (this.queue.length) {
      const mesh = this.queue[this.queue.length - 1]
      const index = wholeOf(mesh.geometry).array
      const place = mesh.geometry.attributes.position.array
      const stride = (mesh.geometry.attributes.position as THREE.BufferAttribute).itemSize
      const scale = mesh.geometry.attributes.position.normalized ? 1 / 32767 : 1
      const m = mesh.matrixWorld.elements
      let k = this.part
      for (; k < index.length; k += 3) {
        if (k % 6000 === 0 && k > this.part && performance.now() > until) {
          this.part = k
          return
        }
        for (let c = 0; c < 3; c++) {
          const v = index[k + c] * stride
          const [x, y, z] = [place[v] * scale, place[v + 1] * scale, place[v + 2] * scale]
          corner[c * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]
          corner[c * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
          corner[c * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
        }
        const [z0, z1] = [Math.min(corner[2], corner[5], corner[8]), Math.max(corner[2], corner[5], corner[8])]
        if (z0 > 0) continue
        const [x0, x1] = [Math.min(corner[0], corner[3], corner[6]), Math.max(corner[0], corner[3], corner[6])]
        const [y0, y1] = [Math.min(corner[1], corner[4], corner[7]), Math.max(corner[1], corner[4], corner[7])]
        const floor = lie!.level((x0 + x1) / 2, (z0 + z1) / 2)
        if (y1 < floor + LOW || y0 > floor + HIGH) continue
        const [i0, i1] = [Math.max(0, Math.floor((x0 - X0) / CELL)), Math.min(COLS - 1, Math.floor((x1 - X0) / CELL))]
        const [j0, j1] = [Math.max(0, Math.floor(-z1 / CELL)), Math.min(ROWS - 1, Math.floor(-z0 / CELL))]
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) next[j * COLS + i] = 1
      }
      this.queue.pop()
      this.part = 0
      if (performance.now() > until) return
    }
    this.scanning = false
    ;[this.shut, this.next] = [this.next, this.shut]
    for (let n = 0; n < this.shut.length; n++) {
      const [x, z] = [X0 + ((n % COLS) + 0.5) * CELL, -(Math.floor(n / COLS) + 0.5) * CELL]
      this.high[n] = lie!.level(x, z)
      this.busy[n] = lie!.road(x, z) ? 1 : 0
      if (lie!.taken(x, z)) this.shut[n] = 1
    }
    this.steps = lie!.steps?.map(({ x, z }) => this.open(this.cell(x, z))) as [number, number] | undefined ?? null
    this.air()
    this.ready = true
  }
  // Marks what lies open to the sky. The floor of a house is as level as the street, but walled in, so it is a small piece by itself.
  private outside = new Uint8Array(COLS * ROWS)
  private air(): void {
    this.outside.fill(0)
    const round = ++this.round
    for (let n = 0; n < this.shut.length; n++) {
      if (this.shut[n] || this.seen[n] === round) continue
      const list = [n]
      this.seen[n] = round
      for (let k = 0; k < list.length; k++) this.around(list[k], null, (to) => {
        if (this.seen[to] === round) return
        this.seen[to] = round
        list.push(to)
      })
      if (list.length > 600) for (const one of list) this.outside[one] = 1
    }
  }
  private steps: [number, number] | null = null
  // The nearest free square to one, or -1.
  private open(n: number): number {
    if (n < 0) return -1
    for (let far = 0; far < 9; far++) for (let dj = -far; dj <= far; dj++) for (let di = -far; di <= far; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== far) continue
      const [i, j] = [(n % COLS) + di, Math.floor(n / COLS) + dj]
      if (i >= 0 && j >= 0 && i < COLS && j < ROWS && !this.shut[j * COLS + i]) return j * COLS + i
    }
    return -1
  }

  // Calls `go` for every square that can be stepped to from one, with what it costs.
  private around(n: number, leaps: boolean | null, go: (to: number, cost: number) => void): void {
    const [i, j] = [n % COLS, Math.floor(n / COLS)]
    for (const [di, dj] of NEAR) {
      const [a, b] = [i + di, j + dj]
      if (a < 0 || b < 0 || a >= COLS || b >= ROWS) continue
      const to = b * COLS + a
      if (this.shut[to] || Math.abs(this.high[to] - this.high[n]) > LOW) continue
      // No squeezing between two corners.
      if (di && dj && (this.shut[j * COLS + a] || this.shut[b * COLS + i])) continue
      go(to, (di && dj ? 1.414 : 1) * (this.busy[to] ? 5 : 1))
    }
    if (leaps) {
      // Up or down a wall that lies straight across.
      for (const way of [-1, 1]) for (let far = 1; far < 6; far++) {
        const b = j + way * far
        if (b < 0 || b >= ROWS) break
        const to = b * COLS + i
        if (this.shut[to]) continue
        if (Math.abs(this.high[to] - this.high[n]) > LOW && this.outside[to]) go(to, 14)
        break
      }
    } else if (leaps === false && this.steps && (n === this.steps[0] || n === this.steps[1])) go(n === this.steps[0] ? this.steps[1] : this.steps[0], 10)
  }

  // Works out everywhere that can be reached from a point. `within` leaves out ground that the walker has no business on.
  survey(x: number, z: number, leaps: boolean, within: (p: Point) => boolean): number[] {
    const start = this.open(this.cell(x, z))
    if (start < 0) return []
    const round = ++this.round
    const list = [start]
    this.seen[start] = round
    for (let k = 0; k < list.length; k++) this.around(list[k], leaps, (to) => {
      if (this.seen[to] === round || !within(this.at(to))) return
      this.seen[to] = round
      list.push(to)
    })
    return list.filter((n) => !this.busy[n])
  }

  // The shortest way from one place to another, or null. It gives up on what lies too far round.
  way(a: Point, b: Point, leaps: boolean, within: (p: Point) => boolean): Point[] | null {
    const [start, goal] = [this.open(this.cell(a.x, a.z)), this.open(this.cell(b.x, b.z))]
    if (start < 0 || goal < 0) return null
    const round = ++this.round
    const [gi, gj] = [goal % COLS, Math.floor(goal / COLS)]
    const guess = (n: number): number => Math.hypot((n % COLS) - gi, Math.floor(n / COLS) - gj)
    // A heap of squares with the most promising on top.
    const heap: number[] = [start]
    const rank: number[] = [guess(start)]
    const push = (n: number, r: number): void => {
      let k = heap.length
      for (; k > 0; k = (k - 1) >> 1) {
        const up = (k - 1) >> 1
        if (rank[up] <= r) break
        heap[k] = heap[up]
        rank[k] = rank[up]
      }
      heap[k] = n
      rank[k] = r
    }
    const pop = (): number => {
      const top = heap[0]
      const [n, r] = [heap.pop()!, rank.pop()!]
      const size = heap.length
      if (!size) return top
      let k = 0
      for (let child = 1; child < size; child = k * 2 + 1) {
        if (child + 1 < size && rank[child + 1] < rank[child]) child++
        if (rank[child] >= r) break
        heap[k] = heap[child]
        rank[k] = rank[child]
        k = child
      }
      heap[k] = n
      rank[k] = r
      return top
    }
    this.seen[start] = round
    this.cost[start] = 0
    this.from[start] = -1
    let found = false
    for (let tries = 0; heap.length && tries < 14000; tries++) {
      const n = pop()
      if (n === goal) {
        found = true
        break
      }
      if (this.closed[n] === round) continue
      this.closed[n] = round
      this.around(n, leaps, (to, cost) => {
        const all = this.cost[n] + cost
        if (this.seen[to] === round && this.cost[to] <= all) return
        if (!within(this.at(to))) return
        this.seen[to] = round
        this.cost[to] = all
        this.from[to] = n
        push(to, all + guess(to))
      })
    }
    if (!found) return null
    const squares: number[] = []
    for (let n = goal; n >= 0; n = this.from[n]) squares.push(n)
    squares.reverse()
    // Straight lines wherever nothing is in the way: only the corners are kept, and where a road or a leap begins and ends.
    const path: Point[] = []
    for (let k = 0; k < squares.length - 1;) {
      let far = k + 1
      while (far + 1 < squares.length && far - k < 60 && this.clear(squares[k], squares[far + 1])) far++
      const to = this.at(squares[far])
      to.leap = leaps && Math.abs(this.high[squares[far]] - this.high[squares[k]]) > LOW
      to.road = this.busy[squares[far]] > 0
      path.push(to)
      k = far
    }
    return path
  }
  private clear(a: number, b: number): boolean {
    const [ai, aj, bi, bj] = [a % COLS, Math.floor(a / COLS), b % COLS, Math.floor(b / COLS)]
    const count = Math.max(Math.abs(bi - ai), Math.abs(bj - aj)) * 2
    for (let k = 0; k <= count; k++) {
      const n = Math.round(aj + ((bj - aj) * k) / count) * COLS + Math.round(ai + ((bi - ai) * k) / count)
      if (this.shut[n] || this.busy[n] !== this.busy[a] || Math.abs(this.high[n] - this.high[a]) > LOW) return false
    }
    return true
  }
}
