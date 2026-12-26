// Who is about on the strip: people who walk round the town, and the cats, which go wherever they like. Nobody here is part of the
// game: no box waits for them, and chance comes from `Math.random`, so that a seeded run of the simulation stays the same.
import * as THREE from 'three/webgpu'
import { TERMINAL_X1, TOWN_BACK, discard } from './kit'
import { Ground, type Lie, type Point } from './ground'
import { CLOTHES, Troupe, outfit, type Dress } from './models/people'
import type { Terminal } from './sim/terminal'
import type { Ship } from './sim/ship'
import type { StackRef } from './sim/yard'

// A cat as the town keeps it: `root` stands in the town's own measures, and holds the cat sitting up.
export interface Stray {
  root: THREE.Group
  // The same cat on its feet, made the first time it gets up.
  stroll: () => { model: THREE.Group; gait: THREE.Vector4 }
  // Being looked at or held, so that it keeps still.
  held: boolean
  // In the player's hand.
  carried: boolean
  // Changes with its looks.
  coat: string
}
interface Walker {
  dress: Dress
  x: number; y: number; z: number
  turn: number
  pace: number
  phase: number
  step: number
  tall: number
  // From 0 to 1 as it comes out of a door, and back to 0 as it goes in at another.
  here: number
  going: boolean
  path: Point[]
  rest: number
  waited: number
}
interface Prowler {
  stray: Stray
  spot: THREE.Vector3
  turn: number
  path: Point[]
  rest: number
  waited: number
  phase: number
  leap: { from: THREE.Vector3; to: THREE.Vector3; t: number; long: number } | null
  // What it is sitting on, or is on its way up to.
  aboard: { ship: Ship; dx: number; dy: number; dz: number } | null
  stack: { ref: StackRef; count: number } | null
  // What to jump up to at the end of its path.
  aim: (() => boolean) | null
  goal: { x: number; z: number } | null
  walk: { model: THREE.Group; gait: THREE.Vector4 } | null
}

type Mover = Pick<Walker, 'x' | 'y' | 'z' | 'turn' | 'phase' | 'path' | 'rest' | 'waited'> & { step?: number }

const TALL = 0.066
const STROLL = 0.075
const TROT = 0.17
const MOST = 14
const TAU = Math.PI * 2
const some = (from: number, to: number): number => from + Math.random() * (to - from)
const toward = (turn: number, to: number, share: number): number => turn + (((((to - turn) % TAU) + TAU * 1.5) % TAU) - Math.PI) * share
const inTown = (p: Point): boolean => p.x > TERMINAL_X1 + 0.06

export class Folk {
  readonly group = new THREE.Group()
  readonly ground = new Ground()
  private troupes = CLOTHES.slice(0, 4).map((clothes) => new Troupe(clothes, MOST))
  private walkers: Walker[] = []
  private prowlers = new Map<THREE.Group, Prowler>()
  private laidFor = ''
  private wanted = ''
  private settle = 0
  private surveyed = true
  private terminal!: Terminal
  // Only one of them may look for a way in any one picture.
  private thinking = false

  constructor() {
    this.group.add(...this.troupes.map(({ mesh }) => mesh))
  }

  // Everyone goes home: another port is on screen.
  leave(): void {
    this.walkers = []
    for (const { walk } of this.prowlers.values()) if (walk) {
      walk.model.removeFromParent()
      discard(walk.model)
    }
    this.prowlers.clear()
    this.laidFor = this.wanted = ''
    this.ground.ready = false
  }

  // Has one of each kind of walker stand about until the next `update`, for the picture behind the loading screen.
  rehearse(): void {
    for (const [k, troupe] of this.troupes.entries()) {
      troupe.begin()
      troupe.add(outfit(Math.random, CLOTHES[k]), 0, 0, 0, 0, 0, 0, TALL)
      troupe.end()
    }
  }

  // `state` changes with whatever stands on the ground; while it is '' the ground is being built on. `crowd` is how many people are out.
  update(dt: number, at: {
    state: string; roots: THREE.Object3D[]; lie: Lie; skip: (object: THREE.Object3D) => boolean
    terminal: Terminal; strays: Stray[]; crowd: number; from: number; to: number
  }): void {
    dt = Math.min(dt, 0.1)
    this.terminal = at.terminal
    if (at.state !== this.wanted) {
      this.wanted = at.state
      this.settle = 0
    }
    this.settle += dt
    if (at.state && at.state !== this.laidFor && this.settle > 0.8) {
      this.laidFor = at.state
      this.surveyed = false
      this.ground.read(at.roots, at.lie, at.skip)
    }
    this.ground.work(3)
    if (!this.ground.ready) return this.show(at.from, at.to)
    if (!this.surveyed) {
      this.surveyed = true
      const [x, z] = [TERMINAL_X1 + 2.2, -0.12]
      this.ground.walks = this.ground.survey(x, z, false, inTown)
      this.ground.prowls = this.ground.survey(x, z, true, () => true)
    }
    this.thinking = false
    const crowd = Math.min(at.crowd, Math.floor(this.ground.walks.length / 40), MOST * 3)
    while (this.walkers.filter(({ going }) => !going).length < crowd) this.walkers.push(this.arrive(this.walkers.length))
    let spare = this.walkers.filter(({ going }) => !going).length - crowd
    for (const one of this.walkers) if (spare > 0 && !one.going) {
      one.going = true
      spare--
    }
    for (const one of this.walkers) this.walk(one, dt)
    this.walkers = this.walkers.filter(({ here, going }) => !going || here > 0)
    this.show(at.from, at.to)

    for (const root of this.prowlers.keys()) if (!at.strays.some((one) => one.root === root)) this.prowlers.delete(root)
    for (const stray of at.strays) this.prowl(stray, dt)
  }

  // ---------------------------------------------------------------- people

  private arrive(n: number): Walker {
    const spot = this.ground.at(this.pick(this.ground.walks))
    const dress = outfit(Math.random)
    dress.clothes = CLOTHES[n % 4]
    return { dress, ...spot, turn: some(0, TAU), pace: STROLL * some(0.75, 1.25), phase: some(0, TAU), step: 0, tall: TALL * some(0.88, 1.06), here: 0, going: false, path: [], rest: some(0, 5), waited: 0 }
  }
  private pick = (list: number[]): number => list[Math.floor(Math.random() * list.length)]

  private walk(one: Walker, dt: number): void {
    one.here = Math.min(1, Math.max(0, one.here + (one.going ? -dt : dt) * 2.5))
    // Something has been put down on the very spot.
    if (!one.path.length && !this.ground.free(one.x, one.z) && this.ground.walks.length) Object.assign(one, this.ground.at(this.pick(this.ground.walks)), { here: 0 })
    const next = one.path[0]
    if (!next) {
      one.step *= Math.exp(-dt * 8)
      if ((one.rest -= dt) > 0 || this.thinking) return
      this.thinking = true
      // Mostly somewhere near by, and more often down by the water than anywhere else.
      let goal: Point | null = null
      for (let k = 0; k < 24; k++) {
        const p = this.ground.at(this.pick(this.ground.walks))
        const far = Math.hypot(p.x - one.x, p.z - one.z)
        if (far < 0.4 || far > 3.5) continue
        if (!goal || (p.z > goal.z && Math.random() < 0.6)) goal = p
        if (k > 5 && goal) break
      }
      one.path = (goal && this.ground.way(one, goal, false, inTown)) || []
      one.rest = one.path.length ? some(1, 14) : 2
      return
    }
    this.advance(one, next, dt, one.pace, 0.75 / one.tall)
  }

  // One step along a path, waiting at the kerb until the road is clear. Says when a corner of it has been reached.
  private advance(one: Mover, next: Point, dt: number, pace: number, stride: number): boolean {
    const here = this.ground.level(one.x, one.z)
    const crossing = next.road || this.onRoad(one)
    if (next.road && !this.onRoad(one)) {
      const until = one.path.findIndex(({ road }) => !road)
      const wide = Math.abs((one.path[until < 0 ? 0 : until]).z - one.z) + 0.1
      if (!this.terminal.roadClear(one.x, next.x, wide / (pace * 1.8))) {
        one.waited += dt
        if (one.step !== undefined) one.step *= Math.exp(-dt * 8)
        if (one.waited > 14) {
          one.path = []
          one.waited = 0
          one.rest = some(0.5, 3)
        }
        return false
      }
    }
    one.waited = 0
    const speed = pace * (crossing ? 1.8 : 1)
    const [dx, dz] = [next.x - one.x, next.z - one.z]
    const far = Math.hypot(dx, dz)
    const move = speed * dt
    one.turn = toward(one.turn, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9))
    if (one.step !== undefined) one.step += (1 - one.step) * (1 - Math.exp(-dt * 8))
    one.phase += move * stride * Math.PI
    const share = far > move ? move / far : 1
    one.x += dx * share
    one.z += dz * share
    // On the flat the ground says how high; on a flight of steps it goes evenly from one end to the other.
    one.y = Math.abs(next.y - one.y) > 0.02 || Math.abs(here - next.y) > 0.02 ? one.y + (next.y - one.y) * share : next.y
    if (share < 1) return false
    one.path.shift()
    return true
  }
  private onRoad = (p: { x: number; z: number }): boolean => this.lie?.road(p.x, p.z) ?? false
  private get lie(): Lie | null {
    return this.ground.lie
  }

  private show(from: number, to: number): void {
    for (const troupe of this.troupes) troupe.begin()
    if (this.ground.ready) for (const one of this.walkers) {
      if (one.x < from || one.x > to) continue
      this.troupes[CLOTHES.indexOf(one.dress.clothes)].add(one.dress, one.x, one.y, one.z, one.turn, one.phase, one.step, one.tall * one.here)
    }
    for (const troupe of this.troupes) troupe.end()
  }

  // ---------------------------------------------------------------- cats

  private prowl(stray: Stray, dt: number): void {
    const { root } = stray
    let one = this.prowlers.get(root)
    if (!one) {
      const spot = new THREE.Vector3(root.position.x, root.position.y, root.position.z + TOWN_BACK)
      one = { stray, spot, turn: root.rotation.y, path: [], rest: some(2, 18), waited: 0, phase: 0, leap: null, aboard: null, stack: null, aim: null, goal: null, walk: null }
      this.prowlers.set(root, one)
    }
    if (one.stray.coat !== stray.coat && one.walk) {
      one.walk.model.removeFromParent()
      discard(one.walk.model)
      one.walk = null
    }
    one.stray = stray
    if (stray.carried) one.aboard = one.stack = null
    if (stray.held) {
      // Where it is put down is where it stays for a while.
      if (one.leap) one.spot.copy(one.leap.to)
      else if (!one.aboard) one.spot.set(root.position.x, root.position.y, root.position.z + TOWN_BACK)
      Object.assign(one, { path: [], leap: null, aim: null, goal: null, rest: some(15, 40) })
    }
    const { spot } = one
    let lean = 0
    let up = false
    if (one.leap) {
      const { leap } = one
      up = true
      if (one.aboard) this.deck(one.aboard, leap.to)
      leap.t = Math.min(1, leap.t + dt / leap.long)
      const k = leap.t
      spot.lerpVectors(leap.from, leap.to, k)
      const high = 0.05 + Math.max(0, leap.to.y - leap.from.y) * 0.35 + Math.hypot(leap.to.x - leap.from.x, leap.to.z - leap.from.z) * 0.18
      spot.y += Math.sin(k * Math.PI) * high
      lean = -Math.atan2((leap.to.y - leap.from.y) + Math.cos(k * Math.PI) * Math.PI * high, 0.12 + leap.from.distanceTo(leap.to)) * 0.7
      one.turn = toward(one.turn, Math.atan2(leap.to.x - leap.from.x, leap.to.z - leap.from.z), 1 - Math.exp(-dt * 16))
      one.phase = Math.PI / 2
      if (k >= 1) {
        spot.copy(leap.to)
        one.leap = null
      }
    } else if (one.path.length) {
      up = true
      const next = one.path[0]
      if (next.leap) {
        one.path.shift()
        this.jump(one, new THREE.Vector3(next.x, next.y, next.z))
      } else {
        const body = Object.assign(one, { x: spot.x, y: spot.y, z: spot.z }) as unknown as Mover
        this.advance(body, next, dt, TROT, 26)
        spot.set(body.x, body.y, body.z)
        up = !one.waited
      }
      if (!one.path.length && !one.leap && one.aim) {
        const { aim } = one
        one.aim = null
        if (!aim()) one.rest = Math.min(one.rest, 3)
      }
    } else if (!stray.held) {
      if (one.aboard) {
        this.deck(one.aboard, spot)
        // Off again before she casts off.
        if (one.aboard.ship.stage !== 'work' || one.aboard.ship.closing) one.rest = 0
      } else if (one.stack) {
        const { yard } = this.terminal
        // Someone wants the box, or is bringing another.
        if (yard.wanted(one.stack.ref) || yard.height(one.stack.ref) !== one.stack.count) one.rest = 0
      } else if (this.ground.free(spot.x, spot.z)) spot.y += (this.ground.level(spot.x, spot.z) - spot.y) * (1 - Math.exp(-dt * 12))
      one.turn = toward(one.turn, 0.25 * Math.sin(spot.x * 7), 1 - Math.exp(-dt * 3))
      if ((one.rest -= dt) <= 0) this.choose(one)
    } else {
      if (one.aboard) this.deck(one.aboard, spot)
      one.turn = toward(one.turn, 0, 1 - Math.exp(-dt * 6))
    }
    this.pose(one, up, lean)
  }

  private jump(one: Prowler, to: THREE.Vector3): void {
    const far = one.spot.distanceTo(to)
    one.leap = { from: one.spot.clone(), to, t: 0, long: 0.28 + far * 0.75 }
  }
  private deck({ ship, dx, dy, dz }: NonNullable<Prowler['aboard']>, out: THREE.Vector3): void {
    out.set(ship.group.position.x + dx, ship.group.position.y + dy, ship.group.position.z + dz)
  }

  private choose(one: Prowler): void {
    if (this.thinking) return
    const { spot } = one
    // Down first, from whatever it was sitting on.
    if (one.aboard || one.stack) {
      const down = one.aboard ? new THREE.Vector3(spot.x, 0, -0.06) : this.foot(one.stack!.ref)
      const step = one.stack && this.beside(one, one.stack)
      if (step && Math.random() < 0.6) {
        this.settleOn(one, step)
        return
      }
      down.y = this.ground.level(down.x, down.z)
      one.aboard = one.stack = one.goal = null
      one.rest = some(0.3, 3)
      return this.jump(one, down)
    }
    this.thinking = true
    const luck = Math.random()
    if ((luck < 0.24 && this.board(one)) || (luck >= 0.24 && luck < 0.48 && this.climb(one))) return
    // Along the quay, through the town, or right across the strip once in a while.
    const reach = Math.random() < 0.2 ? 9 : 3.5
    for (let k = 0; k < 30; k++) {
      const goal = this.ground.at(this.pick(this.ground.prowls))
      if (Math.abs(goal.x - spot.x) > reach || Math.hypot(goal.x - spot.x, goal.z - spot.z) < 0.3) continue
      if (this.set(one, goal)) one.rest = some(6, 32)
      break
    }
    if (!one.path.length) one.rest = 3
  }
  // Whether another cat sits at a place already, or is on its way there.
  private taken(one: Prowler, x: number, z: number): boolean {
    return [...this.prowlers.values()].some((other) => {
      if (other === one) return false
      const to = other.goal ?? other.spot
      return Math.hypot(to.x - x, to.z - z) < 0.09
    })
  }
  private set(one: Prowler, goal: Point, end: { x: number; z: number } = goal): boolean {
    if (this.taken(one, end.x, end.z)) return false
    one.goal = end
    one.path = this.ground.way({ x: one.spot.x, y: one.spot.y, z: one.spot.z }, goal, true, () => true) ?? []
    return one.path.length > 0
  }

  // Up onto a ship that is being worked: the nearest one, at the bow or the stern, clear of her boxes.
  private ray = new THREE.Raycaster()
  private footing(ship: Ship, x: number, z: number): number | null {
    this.ray.set(new THREE.Vector3(x, 1.2, z), new THREE.Vector3(0, -1, 0))
    this.ray.layers.enableAll()
    const y = this.ray.intersectObject(ship.group, true)[0]?.point.y
    return y !== undefined && y > 0.05 && y < ship.top + 0.05 ? y : null
  }
  private board(one: Prowler): boolean {
    const { spot } = one
    const near = this.terminal.worked.filter((ship) => !ship.closing && Math.abs(ship.x - spot.x) < 9)
    const ship = near[Math.floor(Math.random() * near.length)]
    if (!ship) return false
    const ends = Math.random() < 0.5 ? [0.44, 0.4, 0.36, -0.47, -0.44] : [-0.47, -0.44, -0.4, 0.4, 0.36]
    const find = (): { x: number; y: number; z: number } | null => {
      for (const end of ends) for (const in_ of [0.05, 0.1, 0.16]) {
        const [x, z] = [ship.x + end * ship.length, 0.05 + in_]
        const y = this.footing(ship, x, z)
        // Level all round, or it would sit in a rail.
        if (y !== null && [[0.025, 0], [-0.025, 0]].every(([dx, dz]) => Math.abs((this.footing(ship, x + dx, z + dz) ?? 9) - y) < 0.012)) return this.taken(one, x, z) ? null : { x, y, z }
      }
      return null
    }
    const place = find()
    if (!place || !this.set(one, { x: place.x, y: 0, z: -0.06 }, place)) return false
    one.aim = () => {
      if (ship.stage !== 'work' || ship.closing || Math.hypot(place.x - one.spot.x, place.z - one.spot.z) > 0.6) return false
      const at = ship.group.position
      one.aboard = { ship, dx: place.x - at.x, dy: place.y - at.y, dz: place.z - at.z }
      one.rest = some(14, 45)
      this.jump(one, new THREE.Vector3(place.x, place.y, place.z))
      return true
    }
    return true
  }

  // Up onto a stack at the end of a block, from the crossing beside it.
  private foot(ref: StackRef): THREE.Vector3 {
    const p = this.terminal.yard.slotPos(ref, 0)
    const west = ref.col % 6 < 3
    const end = this.terminal.yard.colX(ref.col - (ref.col % 6) + (west ? 0 : 5))
    return new THREE.Vector3(end + (west ? -0.15 : 0.15), 0, p.z)
  }
  private climb(one: Prowler): boolean {
    const { yard } = this.terminal
    const low: StackRef[] = []
    for (const block of yard.blocks) for (const end of [0, 5]) {
      const col = block * 6 + end
      if (Math.abs(yard.colX(col) - one.spot.x) > 7) continue
      // Not the row by the road, where the trucks draw up.
      for (let row = 1; row < 8; row++) {
        const ref = { col, row }
        const high = yard.height(ref)
        if (high > 0 && high < 3 && !yard.wanted(ref)) low.push(ref)
      }
    }
    const ref = low[Math.floor(Math.random() * low.length)]
    if (!ref || !this.set(one, { ...this.foot(ref), y: 0 }, yard.slotPos(ref, 0))) return false
    one.aim = () => {
      const high = yard.height(ref)
      if (!high || high > 2 || yard.wanted(ref) || one.spot.distanceTo(this.foot(ref)) > 0.4) return false
      this.settleOn(one, ref)
      return true
    }
    return true
  }
  private settleOn(one: Prowler, ref: StackRef): void {
    const count = this.terminal.yard.height(ref)
    const to = this.terminal.yard.slotPos(ref, count - 0.5)
    one.stack = { ref, count }
    one.goal = to
    one.rest = some(5, 26)
    this.jump(one, to)
  }
  // A stack next to this one that is about as high.
  private beside(one: Prowler, { ref, count }: { ref: StackRef; count: number }): StackRef | null {
    const { yard } = this.terminal
    const list = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => ({ col: ref.col + a, row: ref.row + b }))
      .filter((to) => to.row >= 1 && to.row < 8 && to.col >= 0 && Math.floor(to.col / 6) === Math.floor(ref.col / 6))
      .filter((to) => yard.height(to) > 0 && yard.height(to) < 4 && Math.abs(yard.height(to) - count) < 2 && !yard.wanted(to) && !this.taken(one, yard.slotPos(to, 0).x, yard.slotPos(to, 0).z))
    return list[Math.floor(Math.random() * list.length)] ?? null
  }

  private pose(one: Prowler, up: boolean, lean: number): void {
    const { root } = one.stray
    if (!one.stray.held || one.aboard || one.stack) root.position.set(one.spot.x, one.spot.y, one.spot.z - TOWN_BACK)
    root.rotation.y = one.turn
    if (up) one.walk ??= one.stray.stroll()
    if (one.walk && one.walk.model.parent !== root) root.add(one.walk.model)
    for (const child of root.children) child.visible = (child === one.walk?.model) === up
    one.walk?.gait.set(one.phase, 1, lean, 1)
  }

  // Where on the strip somebody could stand, for a look at the map from a test.
  get about(): { people: number; cats: number; up: number; aboard: number; walks: number; prowls: number } {
    const cats = [...this.prowlers.values()]
    return { people: this.walkers.length, cats: cats.length, up: cats.filter(({ stack }) => stack).length, aboard: cats.filter(({ aboard }) => aboard).length, walks: this.ground.walks.length, prowls: this.ground.prowls.length }
  }
}
