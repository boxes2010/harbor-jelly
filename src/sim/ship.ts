import * as THREE from 'three/webgpu'
import { BLOCK, BOX, QUAY_TOP, TERMINAL_X1, cyl, smooth, stretch } from '../kit'
import { bayXs, rigFor, shipBody } from '../models/ships'
import { hurryFlags } from '../models/signals'
import { LIFT, VESSELS, vesselBody, type Size } from '../models/vessels'
import { C, FINISH } from '../style'
import type { Water } from '../water'
import { CARGO, type CargoId, type VesselId, type Works } from './game'
import { Stock } from './boxes'
import {
  BERTH_X, BOLLARDS, CLASSES, LANE_Z, OFF_EAST, OFF_WEST, ROW_PITCH, bollardNear, deckOf, type ClassId, type ShipClass,
} from './layout'
import { SAIL } from './motion'
import { random } from './random'

export interface Call {
  name: string
  ship: ClassId
  hull: string
  unload: number
  load: number
  fee: number
  bonus: number
  window: number
  arrivedAt: number
  contract: string | null
  cargo: CargoId
  // Set for a ship that comes to a yard for work rather than with boxes.
  work?: Work
  // Set for one of the player's own ships: her number in the fleet.
  own?: number
  // Set for a rush job.
  urgent?: Urgent
}

// The terms of a rush job: how many times an ordinary ship's money it pays, what that comes to if she is away in
// time, the cash put up for it, which is lost if she is late, and what she carries.
export interface Urgent {
  times: number
  pay: number
  stake: number
  what: string
}

export interface Work {
  yard: Works
  vessel: VesselId
  // Seconds of one gang's work.
  need: number
  // Built here: she starts on the slip instead of coming in from the sea, and is paid for in stages.
  built?: boolean
  // A container ship for the player's own fleet, rather than a customer's vessel.
  own?: boolean
}

export type Stage = 'away' | 'arrive' | 'berth' | 'work' | 'cast' | 'depart'

interface Column { through: number; imports: number; exports: number }

// Just past the terminal. How much farther it is to the end of the port makes no difference to how soon the channel is free.
export const CLEAR = TERMINAL_X1 + 5.7

export function berthZ(spec: { beam: number }): number {
  return 0.05 + spec.beam / 2
}

// One size class as a berth shows it: the bodies of its designs, a nameplate and the boxes on deck.
class Form {
  readonly group = new THREE.Group()
  readonly stock: Stock
  // The line's own colours, shared by every design of this class at this berth.
  readonly paint = {
    line: new THREE.MeshStandardMaterial({ roughness: FINISH.hull }),
    trim: new THREE.MeshStandardMaterial({ roughness: FINISH.matte }),
  }
  bays: number[] = []
  radar: THREE.Object3D | null = null
  stack = new THREE.Vector3()
  private bodies = new Map<string, THREE.Group>()
  private nameplate = document.createElement('canvas')
  private nameTexture: THREE.CanvasTexture

  dispose(): void {
    this.nameTexture.dispose()
  }

  // A size class of container ship, or with `vessel` one of the craft that come for other work.
  constructor(readonly spec: Size, private vessel: VesselId | null = null) {
    const g = this.group
    this.nameplate.width = 1024
    this.nameplate.height = 96
    this.nameTexture = new THREE.CanvasTexture(this.nameplate)
    this.nameTexture.colorSpace = THREE.SRGBColorSpace
    this.nameTexture.anisotropy = 8
    // Until something is begun on it, it is no picture and cannot be put on the chip.
    this.nameplate.getContext('2d')
    const width = Math.min(1.28, spec.length * 0.5)
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(width, width * 0.094),
      new THREE.MeshStandardMaterial({ map: this.nameTexture, alphaTest: 0.5, roughness: FINISH.hull }),
    )
    // A small craft carries her name lower, on a side that stands straight up.
    if (vessel && vessel !== 'coaster') plate.position.set(0, 0.052, spec.beam / 2 + 0.013)
    else plate.position.set(-spec.length * 0.04, spec.freeboard * 0.5, spec.beam / 2 + Math.min(spec.beam, spec.freeboard) * 0.12 + 0.0015)
    g.add(plate)

    this.stock = new Stock(spec.bays * spec.rows * spec.tiers)
    g.add(this.stock.mesh)
    g.visible = false
  }

  local(col: number, tier: number): THREE.Vector3 {
    const { rows } = this.spec
    return new THREE.Vector3(
      this.bays[Math.floor(col / rows)],
      deckOf(this.spec) + BOX.h * (tier + 0.5),
      ((col % rows) - (rows - 1) / 2) * ROW_PITCH,
    )
  }

  // Fit out for a call: the design that goes with the ship's name, in the line's colours.
  dress(name: string, color: string): void {
    // A coaster is a feeder's hull, so she has a design of her own like any container ship.
    const spec = this.vessel === null || this.vessel === 'coaster' ? (this.vessel ? CLASSES.feeder : (this.spec as ShipClass)) : null
    const rig = rigFor(spec ?? CLASSES.feeder, name)
    const key = spec ? rig.key : this.vessel!
    this.bays = this.vessel ? [] : bayXs(spec!, rig.plan)
    for (const body of this.bodies.values()) body.visible = false
    let body = this.bodies.get(key)
    if (!body) {
      body = this.vessel ? vesselBody(this.vessel, name, this.paint) : shipBody(spec!, rig, this.paint)
      this.bodies.set(key, body)
      this.group.add(body)
    }
    body.visible = true
    this.radar = body.getObjectByName('radar') ?? null
    this.stack.fromArray(body.userData.stack as number[])
    this.paint.line.color.set(color)
    this.paint.trim.color.set(rig.accent)

    const ctx = this.nameplate.getContext('2d')!
    ctx.clearRect(0, 0, 1024, 96)
    ctx.fillStyle = C.white
    ctx.font = '800 84px "Helvetica Neue", Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.letterSpacing = '10px'
    ctx.fillText(name, 512, 52)
    this.nameTexture.needsUpdate = true
  }
}

// How far past either end of the port a ship can still be seen.
const ENDS = 4.5

export class Ship {
  readonly group = new THREE.ClippingGroup()
  stage: Stage = 'away'
  call: Call | null = null
  unloaded = 0
  loaded = 0
  loadTarget = 0
  // Pay for boxes that is only paid out if she leaves on time.
  held = 0
  pendingLoads = 0
  starved = 0
  // Seconds of gang work done on a ship that came for work, and the stage payments made for one built here.
  progress = 0
  stagesPaid = 0
  // How far she should stand clear of the water: on a slip or a ship lift.
  raise = 0
  private lifted = 0
  private crafts = new Map<VesselId, Form>()
  // Cuts off the part of a hull not yet built. Kept far away for every other ship.
  private unbuilt = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6)
  // A form for each size of ship that has called here so far.
  private forms: Partial<Record<ClassId, Form>> = {}
  private form: Form
  private cols: Column[] = []
  // The livery of the box in every slot, whether or not a box is there now.
  private tints: number[][] = []
  // Head and stern lines, made fast to the quay while the ship is worked.
  private lines = [0, 1].map(() => {
    const line = cyl(0.004, 0.004, 1, C.rope, 0, 0, 0, 6)
    line.castShadow = false
    line.visible = false
    return line
  })
  // Flown on a rush job. Made the first time one comes here.
  private flags: THREE.Group | null = null
  private clock = 0
  private pose = { x: OFF_WEST, z: LANE_Z }
  private last = new THREE.Vector3()
  private pace = 0
  private tilt = { heave: 0, pitch: 0, roll: 0 }

  // `paint` picks what is in each box she brings, from the colours of her own cargo.
  constructor(readonly berthX: number, private water: Water, private paint: (liveries: number[]) => number) {
    this.group.clippingPlanes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), ENDS - BLOCK.x0),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), BLOCK.x1 + ENDS),
      this.unbuilt,
    ]
    this.form = this.sized('coaster')
    this.group.add(...this.lines)
  }

  private get spec(): Size {
    return this.form.spec
  }

  // How far out of the water she stands at this moment.
  get lift(): number {
    return this.lifted
  }

  // The share of the work on her that is done, from 0 to 1.
  get done(): number {
    return this.call?.work ? Math.min(1, this.progress / this.call.work.need) : 0
  }

  private get berthZ(): number {
    return berthZ(this.spec)
  }

  // The visible model, or null while the berth is empty.
  get model(): THREE.Object3D | null {
    return this.stage === 'away' ? null : this.form.group
  }

  // Lets go of the names painted on her sides. The rest goes with the scene (`discard`).
  dispose(): void {
    for (const form of [...Object.values(this.forms), ...this.crafts.values()]) form.dispose()
  }

  // Where smoke leaves the funnel while the ship is manoeuvring. At sea speed it is left behind unseen.
  get exhaust(): THREE.Vector3 | null {
    const manoeuvring = this.stage !== 'away' && this.stage !== 'work' && this.pace < 0.9
    if (!manoeuvring || this.pose.x < BLOCK.x0 + 0.3 || this.pose.x > BLOCK.x1 - 0.3) return null
    return this.form.group.localToWorld(this.form.stack.clone())
  }

  get deck(): THREE.Vector3 {
    return new THREE.Vector3(this.pose.x, deckOf(this.spec) + 0.25, this.pose.z)
  }

  private height(col: number): number {
    const c = this.cols[col]
    return c.through + c.imports + c.exports
  }

  // Redraw the boxes on deck after the load has changed.
  private draw(): void {
    this.form.stock.redraw((add) => this.cols.forEach((_, col) => {
      for (let tier = 0; tier < this.height(col); tier++) add(this.tints[col][tier], this.form.local(col, tier))
    }))
  }

  // What the boxes at the top of a stack are, before anyone lifts them.
  topmost(col: number, count: number): number[] {
    return this.tints[col].slice(Math.max(0, this.height(col) - count), this.height(col))
  }

  colX(col: number): number {
    return this.berthX + this.form.bays[Math.floor(col / this.spec.rows)]
  }

  get importsLeft(): number {
    return this.cols.reduce((n, c) => n + c.imports, 0)
  }

  // In the way of other ships: any manoeuvre, until a ship that is leaving has cleared the last berth.
  get channelBusy(): boolean {
    if (this.stage === 'depart') return this.pose.x < BERTH_X[0] + 3.2
    return this.stage !== 'away' && this.stage !== 'work'
  }

  get x(): number {
    return this.pose.x
  }

  get z(): number {
    return this.pose.z
  }

  // How high her deck is above the water she lies in, and whether she has all that she came for.
  get top(): number {
    return deckOf(this.spec) + this.group.position.y
  }
  get closing(): boolean {
    return this.importsLeft === 0 && this.loaded >= this.loadTarget
  }

  get length(): number {
    return this.spec.length
  }

  get beam(): number {
    return this.spec.beam
  }

  dispatch(call: Call): void {
    this.call = call
    this.unloaded = 0
    this.loaded = 0
    this.pendingLoads = 0
    this.starved = 0
    this.progress = 0
    this.stagesPaid = 0
    this.raise = 0
    this.unbuilt.constant = 1e6
    for (const form of [...Object.values(this.forms), ...this.crafts.values()]) form.group.visible = false
    this.form = call.work && !call.work.own ? this.craft(call.work.vessel) : this.sized(call.ship)
    this.form.group.visible = true
    this.form.dress(call.name, call.hull)
    if (call.urgent && !this.flags) this.group.add((this.flags = hurryFlags()))
    if (this.flags) {
      this.flags.visible = call.urgent !== undefined
      this.flags.position.set(this.spec.length / 2 - 0.2, deckOf(this.spec), this.spec.beam * 0.2)
    }
    const { bays, rows, tiers } = this.spec
    this.cols = Array.from({ length: bays * rows }, () => ({ through: 0, imports: 0, exports: 0 }))
    let left = Math.min(call.unload, bays * rows * tiers)
    while (left > 0) {
      const c = this.cols[Math.floor(random() * this.cols.length)]
      if (c.imports < tiers) {
        c.imports++
        left--
      }
    }
    let room = 0
    for (const c of this.cols) {
      // The player's own ship carries nothing for anyone else, and nor does one on a rush job.
      c.through = call.own !== undefined || call.urgent ? 0 : Math.floor(random() * (tiers - c.imports + 1))
      room += tiers - c.through
    }
    this.loadTarget = Math.min(call.load, room)
    // Her boxes come in the colours of what she carries.
    const { liveries } = CARGO[call.cargo]
    this.tints = this.cols.map(() => Array.from({ length: tiers }, () => this.paint(liveries)))
    this.draw()
    this.held = 0

    this.pose = { x: OFF_WEST, z: LANE_Z }
    this.stage = 'arrive'
    this.clock = 0
    this.group.visible = true
    this.place(0)
  }

  private sized(size: ClassId): Form {
    let form = this.forms[size]
    if (!form) {
      form = this.forms[size] = new Form(CLASSES[size])
      this.group.add(form.group)
    }
    return form
  }

  private craft(vessel: VesselId): Form {
    let form = this.crafts.get(vessel)
    if (!form) {
      form = new Form(VESSELS[vessel], vessel)
      this.crafts.set(vessel, form)
      this.group.add(form.group)
    }
    return form
  }

  // The share of her boxes that have been landed or taken on.
  get share(): number {
    return (this.unloaded + this.loaded) / Math.max(1, this.unloaded + this.importsLeft + this.loadTarget)
  }

  // Puts her at the quay with this much of the work on her done, as a port is opened in the middle of things.
  moor(call: Call, done: number): void {
    this.dispatch(call)
    this.pose = { x: this.berthX, z: this.berthZ }
    this.stage = 'work'
    if (call.work) {
      this.progress = done * call.work.need
      if (call.work.built) this.stagesPaid = Math.min(3, Math.floor(done * 4))
      if (call.work.built || call.work.yard === 'repair') this.raise = this.lifted = LIFT.up
    }
    let moves = Math.round(done * (this.importsLeft + this.loadTarget))
    const { liveries } = CARGO[call.cargo]
    while (moves > 0 && this.importsLeft) {
      moves--
      this.takeImports(this.nextUnload(0, 1, () => true)!, 1)
    }
    while (moves > 0 && this.loaded < this.loadTarget) {
      const col = this.nextLoad(0, 1, () => true)
      if (col === null) break
      moves--
      this.pendingLoads++
      this.placeExports(col, [this.paint(liveries)])
    }
    this.place(0)
  }

  // Lays a keel: she starts on the slip at her berth, with nothing of her built yet.
  lay(call: Call): void {
    this.dispatch(call)
    this.pose = { x: this.berthX, z: this.berthZ }
    this.stage = 'work'
    this.raise = this.lifted = LIFT.up
    this.place(0)
  }

  castOff(): void {
    this.stage = 'cast'
    this.clock = 0
    this.raise = 0
  }

  // from, to: the crane's share of the ship's length, as fractions.
  private span(from: number, to: number): [number, number] {
    const { bays, rows } = this.spec
    return [Math.round(from * bays) * rows, Math.round(to * bays) * rows]
  }

  // Tallest stack of imports first, among bays the crane may reach right now.
  nextUnload(from: number, to: number, reachable: (x: number) => boolean): number | null {
    const [c0, c1] = this.span(from, to)
    let best: number | null = null
    for (let col = c0; col < c1; col++) {
      if (this.cols[col].imports === 0 || !reachable(this.colX(col))) continue
      if (best === null || this.height(col) > this.height(best)) best = col
    }
    return best
  }

  nextLoad(from: number, to: number, reachable: (x: number) => boolean): number | null {
    const [c0, c1] = this.span(from, to)
    let best: number | null = null
    for (let col = c0; col < c1; col++) {
      const c = this.cols[col]
      if (c.imports > 0 || this.height(col) >= this.spec.tiers || !reachable(this.colX(col))) continue
      if (best === null || this.height(col) < this.height(best)) best = col
    }
    return best
  }

  // Where a box is for the crane that wants it: as if the water were still, at the height of the tide. How long a lift takes must not hang
  // on the waves, which are only there to be looked at. The crane draws itself `bob` higher.
  private still(col: number, tier: number): THREE.Vector3 {
    const at = this.form.local(col, tier)
    return at.set(this.pose.x + at.x, this.water.level + at.y, this.pose.z + at.z)
  }
  get bob(): number {
    return this.tilt.heave - this.water.level
  }

  topPos(col: number): THREE.Vector3 {
    return this.still(col, this.height(col) - 1)
  }

  freePos(col: number): THREE.Vector3 {
    return this.still(col, this.height(col))
  }

  // How many imports stand on a stack, and how many more boxes it has room for.
  importsOn(col: number): number {
    return this.cols[col].imports
  }

  roomOn(col: number): number {
    return this.cols[col].imports ? 0 : this.spec.tiers - this.height(col)
  }

  // The other stacks across the same bay.
  abreast(col: number): number[] {
    const { rows } = this.spec
    const first = Math.floor(col / rows) * rows
    return Array.from({ length: rows }, (_, k) => first + k).filter((other) => other !== col)
  }

  // Takes boxes off the top of a stack. Returns their colours, the top one first.
  takeImports(col: number, count: number): number[] {
    const top = this.height(col)
    this.cols[col].imports -= count
    this.unloaded += count
    this.draw()
    return Array.from({ length: count }, (_, k) => this.tints[col][top - 1 - k])
  }

  // Sets boxes down on a stack, the bottom one first.
  placeExports(col: number, colors: number[]): void {
    const from = this.height(col)
    colors.forEach((color, k) => (this.tints[col][from + k] = color))
    this.cols[col].exports += colors.length
    this.loaded += colors.length
    this.pendingLoads -= colors.length
    this.draw()
  }

  // Returns 'berthed' or 'gone' on the frame a manoeuvre ends.
  update(dt: number, tug: number): 'berthed' | 'gone' | null {
    if (this.stage === 'away') return null
    this.clock += dt * tug
    if (this.form.radar) this.form.radar.rotation.y += dt * 2.5
    let result: 'berthed' | 'gone' | null = null
    switch (this.stage) {
      case 'arrive': {
        const run = this.berthX - OFF_WEST
        const t = Math.min(1, this.clock / (SAIL.settle + run / SAIL.speed))
        this.pose.x = OFF_WEST + run * (1 - (1 - t) * (1 - t))
        if (t >= 1) this.next('berth')
        break
      }
      case 'berth':
        this.pose.z = LANE_Z + (this.berthZ - LANE_Z) * smooth(this.clock / SAIL.side)
        if (this.clock >= SAIL.side) {
          this.next('work')
          result = 'berthed'
        }
        break
      case 'cast':
        this.pose.z = this.berthZ + (LANE_Z - this.berthZ) * smooth(this.clock / SAIL.side)
        if (this.clock >= SAIL.side) this.next('depart')
        break
      case 'depart': {
        const run = CLEAR - this.berthX
        const t = this.clock / (run / SAIL.cruise)
        this.pose.x = Math.min(OFF_EAST, this.berthX + run * t * t)
        if (this.pose.x >= OFF_EAST) {
          this.next('away')
          this.group.visible = false
          result = 'gone'
        }
        break
      }
    }
    this.place(dt)
    return result
  }

  private next(stage: Stage): void {
    this.stage = stage
    this.clock = 0
  }

  private place(dt: number): void {
    const { x, z } = this.pose
    const half = this.spec.length / 2 - 0.15
    const side = this.spec.beam * 0.45
    const h = (dx: number, dz: number) => this.water.height(x + dx, z + dz)
    const hb = h(half, 0)
    const hs = h(-half, 0)
    const hp = h(0, side)
    const hq = h(0, -side)
    const ease = dt ? Math.min(1, dt * 4) : 1
    this.tilt.heave += ((hb + hs + hp + hq) / 4 - this.tilt.heave) * ease
    this.tilt.pitch += (Math.atan2(hb - hs, half * 2) - this.tilt.pitch) * ease
    this.tilt.roll += (Math.atan2(hp - hq, side * 2) * 0.5 - this.tilt.roll) * ease
    // On a slip or a lift she rises clear of the water; a hull under construction shows only what is built,
    // from the stern forward.
    this.lifted += Math.sign(this.raise - this.lifted) * Math.min(Math.abs(this.raise - this.lifted), dt * 0.035)
    const building = this.call?.work?.built && this.stage === 'work'
    this.unbuilt.constant = building ? x - this.spec.length / 2 + this.done * this.spec.length : 1e6
    // Cutting takes paints of her own for every ship, so only one that has something to cut does it: a hull half built, or one at
    // either end of the water.
    this.group.enabled = !!building || x - half < BLOCK.x0 - ENDS || x + half > BLOCK.x1 + ENDS
    const afloat = 1 - this.lifted / LIFT.up
    this.group.position.set(x, this.tilt.heave * afloat + this.lifted, z)
    this.group.rotation.set(this.tilt.roll * afloat, 0, this.tilt.pitch * afloat, 'YXZ')

    if (dt) {
      const speed = Math.hypot(x - this.last.x, z - this.last.z) / dt
      this.pace = speed
      if (speed > 0.01) {
        this.water.disturb(x + half, z, 0.22 * speed * dt, 0.14)
        this.water.disturb(x - half, z, -0.22 * speed * dt, 0.14)
      }
    }
    this.last.set(x, 0, z)
    this.group.updateMatrixWorld(true)

    // The mooring lines are only there to be looked at, and nobody can while the game runs fast.
    if (this.water.calm) return
    const fast = this.stage === 'work' && !this.call?.work?.built
    const end = this.spec.length / 2
    this.lines.forEach((line, bow) => {
      line.visible = fast
      if (!fast) return
      const from = new THREE.Vector3(bow ? end - 0.22 : -end + 0.04, deckOf(this.spec) + (bow ? 0.03 : 0), -this.spec.beam * (bow ? 0.12 : 0.36))
      const post = bollardNear(x + (bow ? end + 0.2 : -end - 0.3))
      stretch(line, from, this.group.worldToLocal(new THREE.Vector3(post, QUAY_TOP + 0.03, BOLLARDS.z)))
    })
  }
}
