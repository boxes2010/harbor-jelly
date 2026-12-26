import { trim } from '../trim'
import * as THREE from 'three/webgpu'
import { BOX, stretch, strand } from '../kit'
import { CRANE_FAMILIES, drivePack, quayCrane, spreader, trolley } from '../models/cranes'
import { C } from '../style'
import type { BoxPool } from './boxes'
import { APRON_Z, VEHICLE_BOX_Y } from './layout'
import { QUAY, glide } from './motion'
import type { Ship } from './ship'
import type { Carrier } from './vehicles'

export const GRIP = BOX.h / 2 + 0.006
// How far the boom lifts when the berth is empty, and how fast it moves.
const LUFF = { angle: 0.85, speed: 0.6 }
const ACROSS = new THREE.Vector3(1, 0, 0)
export const CRANE_GAP = 0.52

// So many boxes off or onto one stack on deck, lifted together.
export interface Pick { col: number; count: number }

export interface CraneTask {
  kind: 'unload' | 'load'
  ship: Ship
  // The lifts it takes to fill or empty one tractor, all of them in the same bay of the ship.
  picks: Pick[]
  x: number
  carrier: Carrier | null
  // How much slower this cargo is to handle: 1 for an ordinary box.
  heft: number
}

const approach = (current: number, target: number, maxSpeed: number, dt: number, brisk = 1) => glide(QUAY, current, target, maxSpeed, dt, brisk)

export class Crane {
  readonly group = new THREE.Group()
  task: CraneTask | null = null
  // The tractor bringing up what it loads next, where the port plans ahead.
  next: Carrier | null = null
  // The bay it is waiting to have cleared, so that nothing is told to go and rest there.
  wants: number | null = null
  zone: [number, number] = [0, 0]
  speed = 1
  // Someone is at the controls. Without a driver it finishes the lift in hand and takes no more.
  manned = true
  waitingForCarrier = false
  // Boxes have changed hands. `colors` says what is in them.
  onMove: (task: CraneTask, colors: number[]) => void = () => {}
  // How much taller it stands than the first cranes, for ships stacked higher and for more boxes on the hook.
  rise = 0
  private steps: (() => boolean)[] = []
  private index = 0
  private dt = 0
  // What hangs from the spreader, the top box first.
  private held: THREE.Mesh[] = []
  private tz = APRON_Z
  private sy = QUAY.top
  // Set by the port: no ship is alongside, so the boom may lift clear of the water.
  boomUp = false
  // Where a crane sent to the next berth is making for along the rails, until it gets there or is given work.
  rest: number | null = null
  private lift = 0
  private trolley = trolley(0.13, 0.07)
  private spreader = spreader()
  private falls: THREE.Mesh[] = []
  private frame: THREE.Group
  private boom: THREE.Group
  private stay = strand(0.005, C.iron)
  private apex: THREE.Vector3
  private hang: THREE.Vector3
  private drive: THREE.Group | null = null
  private tier = 0

  // The berth decides the generation of crane: each berth was fitted out in its own time.
  constructor(public x: number, public berth: number, private color: string, private pool: BoxPool, tier = 0, rise = 0) {
    const g = this.group
    this.tier = tier
    this.rise = rise
    const model = quayCrane(berth % CRANE_FAMILIES, color, tier, rise)
    this.frame = model.frame
    this.boom = model.boom
    this.apex = model.apex
    this.hang = model.hang
    this.sy = this.top
    g.add(this.frame, this.boom, this.stay, this.trolley, this.spreader)
    if (tier) g.add((this.drive = drivePack(tier)))
    for (let i = 0; i < 4; i++) {
      const fall = strand(0.0025, C.iron)
      this.falls.push(fall)
      g.add(fall)
    }
    this.pose()
  }

  // Fits the drives of a speed tier, and raises the crane on longer legs. Returns true if anything changed. A box
  // on the hook is finished with first.
  restyle(tier: number, rise: number): boolean {
    if ((tier === this.tier && rise === this.rise) || this.held.length) return false
    this.tier = tier
    this.rise = rise
    for (const part of [this.drive, this.frame, this.boom]) part?.removeFromParent()
    const model = quayCrane(this.berth % CRANE_FAMILIES, this.color, tier, rise)
    this.frame = model.frame
    this.boom = model.boom
    this.apex = model.apex
    this.hang = model.hang
    this.drive = drivePack(tier)
    this.group.add(this.frame, this.boom, this.drive)
    trim(this.frame)
    trim(this.drive)
    return true
  }

  // Where the spreader hangs while it travels.
  private get top(): number {
    return QUAY.top + this.rise
  }

  // Much faster machines pull up as smartly as they run.
  private get brisk(): number {
    return Math.max(1, this.speed / QUAY.usual)
  }

  get hook(): THREE.Vector3 {
    return new THREE.Vector3(this.x, this.sy, this.tz)
  }

  // Every crane between this one and a working crane needs a gap of its own.
  private limits(cranes: Crane[], index: number): [number, number] {
    let lo = -Infinity
    let hi = Infinity
    cranes.forEach((crane, j) => {
      if (!crane.task || j === index) return
      if (j < index) lo = Math.max(lo, crane.task.x + (index - j) * CRANE_GAP)
      else hi = Math.min(hi, crane.task.x - (j - index) * CRANE_GAP)
    })
    return [lo, hi]
  }

  canStart(x: number, cranes: Crane[], index: number): boolean {
    const [lo, hi] = this.limits(cranes, index)
    return x >= lo - 1e-6 && x <= hi + 1e-6
  }

  start(task: CraneTask): void {
    this.wants = null
    this.rest = null
    this.task = task
    this.index = 0
    this.steps = task.kind === 'unload' ? this.unloadSteps(task) : this.loadSteps(task)
  }

  private travel(x: number, z: () => number, left: Crane | null, right: Crane | null): boolean {
    const lo = left ? left.x + CRANE_GAP : -Infinity
    const hi = right ? right.x - CRANE_GAP : Infinity
    this.x = Math.min(hi, Math.max(lo, approach(this.x, x, QUAY.run * this.speed, this.dt, this.brisk)))
    const pace = this.speed / (this.task?.heft ?? 1)
    // A neighbour standing exactly one gap away must not hold it a rounding error short.
    if (Math.abs(this.x - x) < 1e-6) this.x = x
    this.tz = approach(this.tz, z(), QUAY.trolley * pace, this.dt, this.brisk)
    this.hoist(this.top)
    return this.x === x && this.tz === z()
  }

  private hoist(y: number): boolean {
    this.sy = approach(this.sy, y, (QUAY.hoist * this.speed) / (this.task?.heft ?? 1), this.dt, this.brisk)
    return this.sy === y
  }

  private pause(seconds: number): () => boolean {
    let left = seconds
    return () => (left -= this.dt * this.brisk) <= 0
  }

  private neighbours: [Crane | null, Crane | null] = [null, null]

  private carrierReady(task: CraneTask): boolean {
    this.waitingForCarrier = !task.carrier?.ready
    return !this.waitingForCarrier
  }

  private unloadSteps(task: CraneTask): (() => boolean)[] {
    const { ship } = task
    // Boxes already on the tractor when each lift comes down on it.
    let aboard = 0
    return task.picks.flatMap(({ col, count }) => {
      const under = aboard
      aboard += count
      return [
        () => this.travel(task.x, () => ship.topPos(col).z, ...this.neighbours),
        () => {
          const top = ship.topPos(col)
          this.tz = top.z
          if (!this.hoist(top.y + GRIP)) return false
          this.grab(ship.takeImports(col, count).map((color) => {
            const box = this.pool.get(color)
            // What comes on a rush job is wanted at once: trucks are sent for it as they are for chilled food.
            box.userData.cargo = ship.call!.urgent ? 'food' : ship.call!.cargo
            return box
          }))
          return true
        },
        this.pause(QUAY.grip),
        () => this.hoist(this.top),
        () => this.travel(task.x, () => APRON_Z, ...this.neighbours),
        () => this.carrierReady(task),
        () => {
          if (!this.hoist(VEHICLE_BOX_Y + BOX.h * (under + count - 1) + GRIP)) return false
          const colors = this.held.map((box) => box.userData.color as number)
          const last = under + count === task.picks.reduce((sum, pick) => sum + pick.count, 0)
          task.carrier!.receive(this.held.reverse(), last)
          this.held = []
          this.onMove(task, colors)
          return true
        },
        this.pause(QUAY.grip),
        () => this.hoist(this.top),
      ]
    })
  }

  private loadSteps(task: CraneTask): (() => boolean)[] {
    const { ship } = task
    let left = task.picks.reduce((sum, pick) => sum + pick.count, 0)
    return task.picks.flatMap(({ col, count }) => {
      const stacked = left
      left -= count
      return [
        () => this.travel(task.x, () => APRON_Z, ...this.neighbours),
        () => this.carrierReady(task),
        () => {
          if (!this.hoist(VEHICLE_BOX_Y + BOX.h * (stacked - 1) + GRIP)) return false
          this.grab(task.carrier!.give(count))
          return true
        },
        this.pause(QUAY.grip),
        () => this.hoist(this.top),
        () => this.travel(task.x, () => ship.freePos(col).z, ...this.neighbours),
        () => {
          const free = ship.freePos(col)
          this.tz = free.z
          if (!this.hoist(free.y + BOX.h * (count - 1) + GRIP)) return false
          const colors = this.held.map((box) => box.userData.color as number)
          ship.placeExports(col, colors.reverse())
          for (const box of this.held) this.pool.release(box)
          this.held = []
          this.onMove(task, colors)
          return true
        },
        this.pause(QUAY.grip),
        () => this.hoist(this.top),
      ]
    })
  }

  // The top box first; the rest hang beneath it.
  private grab(meshes: THREE.Mesh[]): void {
    meshes.forEach((mesh, k) => {
      this.spreader.add(mesh)
      mesh.position.set(0, -GRIP - BOX.h * k, 0)
      mesh.quaternion.identity()
    })
    this.held = meshes
  }

  update(dt: number, cranes: Crane[], index: number, held: boolean): void {
    this.dt = dt
    this.neighbours = [cranes[index - 1] ?? null, cranes[index + 1] ?? null]
    this.waitingForCarrier = false
    const lift = this.boomUp && !this.task && this.tz <= 0 ? LUFF.angle : 0
    this.lift += Math.sign(lift - this.lift) * Math.min(Math.abs(lift - this.lift), LUFF.speed * dt)
    if (held) return this.pose()
    if (this.task) {
      if (this.steps[this.index]()) this.index++
      if (this.index >= this.steps.length) this.task = null
    } else {
      const [lo, hi] = this.limits(cranes, index)
      let to = Math.min(hi, Math.max(lo, this.x))
      if (this.rest !== null) {
        const [left, right] = this.neighbours
        to = Math.min(hi, right ? right.x - CRANE_GAP : Infinity, Math.max(lo, left ? left.x + CRANE_GAP : -Infinity, this.rest))
        if (this.x === to) this.rest = null
      }
      this.x = approach(this.x, to, QUAY.run * this.speed, dt)
      this.tz = approach(this.tz, APRON_Z, QUAY.trolley, dt)
      this.hoist(this.top)
    }
    this.pose()
  }

  private pose(): void {
    this.group.position.x = this.x
    this.boom.rotation.x = -this.lift
    stretch(this.stay, this.apex, this.hang.clone().applyAxisAngle(ACROSS, -this.lift).add(this.boom.position))
    // Over a ship the spreader rides the waves with her, the more so the nearer it is to her boxes.
    const low = this.top - this.sy
    const y = this.task && this.tz > 0 ? this.sy + this.task.ship.bob * Math.min(1, low / 0.12) : this.sy
    this.trolley.position.set(0, 0.745 + this.rise, this.tz)
    this.spreader.position.set(0, y, this.tz)
    this.falls.forEach((fall, i) => {
      const fx = (i % 2 ? 1 : -1) * 0.05
      const fz = this.tz + (i < 2 ? 1 : -1) * 0.025
      stretch(fall, new THREE.Vector3(fx, 0.73 + this.rise, fz), new THREE.Vector3(fx, y, fz))
    })
  }
}
