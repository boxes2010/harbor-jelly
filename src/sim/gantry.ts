import { trim } from '../trim'
import * as THREE from 'three/webgpu'
import { BOX, stretch, strand } from '../kit'
import { YARD_CRANE, gantryFrame, spreader, trolley } from '../models/cranes'
import { C } from '../style'
import { BAY_Z, GROUND_Y } from './layout'

const GIRDER_Y = YARD_CRANE.girder
const CARRY_Y = GROUND_Y + 0.42
const GRIP = BOX.h / 2 + 0.006
// The best speed of the first yard cranes. Past it, pulling up and digging get quicker too.
const USUAL_SPEED = 1.8

function glide(current: number, target: number, maxSpeed: number, dt: number, brisk = 1): number {
  const diff = target - current
  const step = Math.min(maxSpeed, (Math.abs(diff) * 10 + 0.1) * brisk) * dt
  return Math.abs(diff) <= step ? target : current + Math.sign(diff) * step
}

// One move of a box, or of a few stacked together, between a vehicle and a stack. Positions are those of the top
// box, and are read late, because the stack may change while the lift waits its turn.
export interface Lift {
  from: () => THREE.Vector3
  to: () => THREE.Vector3
  dig: () => number
  // The boxes, the top one first.
  pick: () => THREE.Mesh[]
  drop: (meshes: THREE.Mesh[]) => void
}

// Yard crane: straddles one block and makes every lift in it, one at a time.
export class Gantry {
  readonly group = new THREE.Group()
  speed = 1
  // How much taller it stands than the first yard cranes, for higher stacks and more boxes on the hook.
  private rise = 0
  private queue: Lift[] = []
  private steps: (() => boolean)[] = []
  private index = 0
  private dt = 0
  private tz = BAY_Z
  private sy = CARRY_Y
  private trolley = trolley(0.25, 0.085)
  private spreader = spreader()
  private falls: THREE.Mesh[] = []
  private frame: THREE.Object3D | null = null
  private tier = -1

  constructor(public x: number, tier = 0, rise = 0) {
    const g = this.group
    g.add(this.trolley, this.spreader)
    for (let i = 0; i < 2; i++) {
      const fall = strand(0.0025, C.iron)
      this.falls.push(fall)
      g.add(fall)
    }
    this.restyle(tier, rise)
    this.sy = this.carry
    this.pose()
  }

  // Swap the frame for another generation of yard crane, or a taller one. Returns true if it changed.
  restyle(tier: number, rise: number): boolean {
    if (tier === this.tier && rise === this.rise) return false
    this.tier = tier
    this.rise = rise
    this.trolley.position.y = GIRDER_Y + rise + 0.02
    this.frame?.removeFromParent()
    this.frame = gantryFrame(tier, rise)
    this.group.add(this.frame)
    trim(this.frame)
    return true
  }

  private get carry(): number {
    return CARRY_Y + this.rise
  }

  private get brisk(): number {
    return Math.max(1, this.speed / USUAL_SPEED)
  }

  // Lifts waiting or under way.
  get pending(): number {
    return this.queue.length + (this.steps.length ? 1 : 0)
  }

  request(lift: Lift): void {
    this.queue.push(lift)
  }

  private travel(p: THREE.Vector3): boolean {
    this.x = glide(this.x, p.x, 0.5 * this.speed, this.dt, this.brisk)
    this.tz = glide(this.tz, p.z, 1.1 * this.speed, this.dt, this.brisk)
    this.hoist(this.carry)
    return this.x === p.x && this.tz === p.z
  }

  private hoist(y: number): boolean {
    this.sy = glide(this.sy, y, 0.7 * this.speed, this.dt, this.brisk)
    return this.sy === y
  }

  private plan(lift: Lift): (() => boolean)[] {
    let dig = -1
    let held: THREE.Mesh[] = []
    return [
      () => this.travel(lift.from()),
      () => this.hoist(lift.from().y + GRIP),
      () => {
        if (dig < 0) dig = lift.dig()
        return (dig -= this.dt * this.brisk) <= 0
      },
      () => {
        held = lift.pick()
        held.forEach((mesh, k) => {
          this.spreader.add(mesh)
          mesh.position.set(0, -GRIP - BOX.h * k, 0)
          mesh.quaternion.identity()
        })
        return true
      },
      () => this.hoist(this.carry),
      () => this.travel(lift.to()),
      () => {
        if (!this.hoist(lift.to().y + GRIP)) return false
        lift.drop(held)
        return true
      },
      () => this.hoist(this.carry),
    ]
  }

  update(dt: number): void {
    this.dt = dt
    if (!this.steps.length && this.queue.length) {
      this.steps = this.plan(this.queue.shift()!)
      this.index = 0
    }
    if (this.steps.length) {
      if (this.steps[this.index]()) this.index++
      if (this.index >= this.steps.length) this.steps = []
    } else {
      this.hoist(this.carry)
    }
    this.pose()
  }

  private pose(): void {
    this.group.position.x = this.x
    this.trolley.position.z = this.tz
    this.spreader.position.set(0, this.sy, this.tz)
    this.falls.forEach((fall, i) => {
      const fx = i ? 0.06 : -0.06
      stretch(fall, new THREE.Vector3(fx, GIRDER_Y + this.rise, this.tz), new THREE.Vector3(fx, this.sy, this.tz))
    })
  }
}
