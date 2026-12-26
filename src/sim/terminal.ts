import * as THREE from 'three/webgpu'
import { BLOCK, BOX, LAND_Z0, QUAY_TOP, TERMINAL_X0, TERMINAL_X1, discard, rbox } from '../kit'
import { DRIVES, GANTRIES } from '../models/cranes'
import { BOOTHS, RIGS, TRACTORS, barrier, booth, docker, signalMast } from '../models/vehicles'
import { C } from '../style'
import type { Water } from '../water'
import { callOf, workCall, type Scene } from './quiet'
import { BoxPool } from './boxes'
import { Crane, type CraneTask, type Pick } from './crane'
import { pace, type Worker } from './crew'
import { Dredger } from './dredger'
import { CARGO, GATE_INTERVAL, GOODS, MAX_QUEUE, PACE, PAYDAY, STAGE_PAY, STEP, TOWN, WORKS, type CargoId, type ChainStage, type Job, type Works, type Contract, type Game, type Offer, type Port, type GoodsId, type TownId, type UpgradeId } from './game'
import { Gantry, type Lift } from './gantry'
import { blueprint, outline, pulse } from './ghost'
import { DROPS, HEFTY, wareIn } from './wares'
import {
  APRON_Z, BAY_Z, BERTH_X, CLASSES, GATE_STOP_X, GATE_X, GROUND_Y, LANE_EAST, LANE_WEST, LANE_Z, ROAD,
  SIZES, TOWN_IN_Z, TRUCK_SPAWN_X, TUG_QUAY, afloat, deckOf, deepest, type ClassId,
} from './layout'
import { shipBody } from '../models/ships'
import { LIFT, yardFixture, type Fixture } from '../models/vessels'
import { stormMast, tidePole } from '../models/signals'
import { Smoke } from '../models/smoke'
import { hourAt } from './clock'
import { Ship, berthZ, type Call } from './ship'
import { Tug, type Station } from './tug'
import { BAY_PITCH, Carrier, Truck, tour, type Spot, type Vehicle } from './vehicles'
import { YARD, Yard, YARD_SIZE, type StackRef, type Stored } from './yard'
import { ROLL, SAIL, YARD_LIFT } from './motion'
import { random } from './random'
import { riseOf } from './rates'

// Ships with no contract ask for a berth now and then. A request stands for a while, then goes elsewhere.
export const ASKING = { gap: [150, 300], stands: 150, most: 2 }
// What a ship off the timetable pays over the port's going rate, and what share of that comes as her bonus.
const SPOT = { premium: 1.25, bonus: 0.8, fee: { goods: 1, food: 1.35, machines: 1.6 } }
// A ship's deadline: a start, and so long for every box.
const WINDOW = { base: 240, perBox: 4 }
const TRAMPS = ['WANDERER', 'OSPREY', 'DRIFTWOOD', 'CORMORANT', 'SALTWIND', 'LODESTAR', 'HALCYON', 'MARLIN', 'TERN', 'BRIGHTWATER']
const TRAMP_HULLS = [C.berry, C.navy, C.tealDeep, C.maroon, C.iron]
// How many boxes a ship of each size brings when she comes off the timetable, least and most.
const TRAMP_LOAD: Record<ClassId, [number, number]> = {
  coaster: [5, 9], feeder: [8, 16], panamax: [20, 40], neo: [40, 70], mega: [70, 110], malacca: [100, 150], titan: [140, 200],
}
// Rush jobs: a ship with boxes to be landed by the hour, for a port with a second berth. She pays nothing by the box:
// all of it comes as she leaves in time, `times` over what as many boxes have lately been bringing in here, and the
// port puts up a stake for it, `stake` times that sum, which is lost if she is late. The better the pay, the tighter
// the time: a start, and so long for every box.
export const URGENT = {
  gap: [360, 660], stands: 180, stake: 1.5, trust: 60,
  terms: [{ times: 3, base: 110, perBox: 4 }, { times: 4, base: 90, perBox: 3.2 }, { times: 5, base: 70, perBox: 2.6 }],
}
const RUNNERS = ['SWIFTSURE', 'MERCURY', 'HOTSPUR', 'COMET', 'GREYHOUND', 'KESTREL', 'FIREFLY', 'ARROW']
const ERRANDS: Record<CargoId, string[]> = {
  goods: ['stage lights for a concert tonight', 'costumes for a carnival', 'blankets for a flooded town', 'fireworks for the harbour fair'],
  food: ['flowers for a wedding', 'ice cream for a heatwave', 'lobsters for a banquet', 'strawberries for the tennis'],
  machines: ['pumps for a flooded town', 'a big wheel for the harbour fair', 'a mirror for a new telescope', 'generators for a hospital'],
}
const FADE = 90
const POP_TIME = 0.45
const BOOTH_PITCH = 0.125
// A truck stops this far short of its booth, with its nose at the barrier.
const BOOTH_STOP = 0.15
// A quay crane's sill reaches this far either side of it: no crossing the rails there.
const CRANE_REACH = 0.34
// Imports ready and uncollected: beyond this the gate is falling behind.
const GATE_BACKLOG = 20
// Seconds ships have lately spent ready to move with the channel taken: beyond this, tugs are worth it.
const CHANNEL_WAIT = 20
// Seconds ships have lately spent waiting for the tide: beyond this, deeper dredging is worth it.
const TIDE_WAIT = 30
const BOOTH_Z = -0.905
// How far either side of its centre a berth reaches along the quay.
const BERTH_REACH = 1.62
// Where the pointer stops meaning the quay and starts meaning the yard road, and where the gate area begins.
const ROAD_EDGE = ROAD.z1
const GATE_AREA = 2.97
const OFFICE = { x: 3.52, z: -1.2, w: 0.7, d: 0.34 }
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND_Y)
const SEA = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)

// Something in the port the player can point at and build on or improve.
export type Target =
  | { kind: 'berth'; berth: number }
  | { kind: 'site'; berth: number }
  | { kind: 'channel' }
  | { kind: 'block'; block: number }
  | { kind: 'plot'; block: number }
  | { kind: 'tractors' }
  | { kind: 'gate' }
  | { kind: 'office' }
  | { kind: 'town' }
  | { kind: 'goods' }

// Drawn, and inside nothing hidden.
function shown(object: THREE.Object3D | null): boolean {
  for (let o = object; o; o = o.parent) if (!o.visible) return false
  return true
}
// Berths busier than this have no room for another line.
export const ROOM_TO_GROW = 0.6
const BUSY_FADE = 240
const PACE_FADE = 600
// Berth-seconds a box, assumed until enough boxes have been moved to measure it.
const UNKNOWN_PACE = 10
// Where crews wait outside the terminal office.
const CREW_ROOM = { x: 3.27, z: -0.98, pitch: 0.05 }
const CRANE_COLORS = [C.signalRed, C.signalBlue, C.signalYellow, C.teal]
// A crane sent to the next berth stops this far from its middle, on the side it came from.
const MOVED_TO = 1.15
// A berth's signal mast stands on the quay edge by the bows of its ships, clear of the bollards.
const MAST = { x: 1.45, z: -0.022 }
// Which generation of machine a level has reached, by the levels at which each new one comes in.
const tierOf = (level: number, from: readonly number[]) => from.filter((first) => level >= first).length
// How high the first quay cranes carry a box, and the least air under what they carry over the boxes on deck.
const FIRST_CRANES = { carry: 0.66, air: 0.03 }
// Berth-seconds a box at a port with the first machines all bought. A quicker port is asked for quicker rush jobs.
const RUSH_PACE = 4
// How far the water stands above and below its mean at high and low tide.
const TIDE_RANGE = 0.04
// Where the storm signal mast stands on the quay, and the tide pole in the water off it.
const STORM_MAST = { x: 3.25, z: -0.14 }
const TIDE_POLE = { x: 0.95, z: 0.045 }

// A ship asking to call, and when she gives up and goes elsewhere.
export interface Request {
  id: number
  call: Call
  until: number
}

export type Cause = 'tractors' | 'yardCranes' | 'yard' | 'exports' | 'gate' | 'channel' | 'queue'

export interface Diagnosis {
  cause: Cause | null
  stage: ChainStage | null
  // Where the answer lies when it is not in a link of the chain: hiring, the lines signed, or nothing to be done but wait.
  act?: 'crew' | 'lines' | 'wait'
  text: string
  // Nothing within reach would help.
  full?: boolean
}

function boothAt(lane: number, tier: number): THREE.Group {
  const group = booth(tier)
  group.position.set(GATE_STOP_X + 0.02 - lane * BOOTH_PITCH, GROUND_Y, BOOTH_Z)
  return group
}

// One docker stands outside the office for every crew waiting for a machine.
function dockerAt(place: number): THREE.Group {
  const group = docker()
  group.position.set(CREW_ROOM.x + place * CREW_ROOM.pitch, GROUND_Y, CREW_ROOM.z)
  return group
}

export class Terminal {
  readonly group = new THREE.Group()
  readonly yard = new Yard()
  // For those who only wander about here (`folk.ts`), and whom nobody at work gives way to: the ships being worked, and whether the
  // road stays clear between two points along it for so many seconds.
  get worked(): Ship[] {
    return this.ships.filter(({ stage }) => stage === 'work')
  }
  roadClear(x0: number, x1: number, seconds: number): boolean {
    const [from, to] = [Math.min(x0, x1) - 0.24, Math.max(x0, x1) + 0.24]
    return !this.onRoad.some((vehicle) => {
      if (!vehicle.group.visible) return false
      const { x, z, reach } = vehicle
      // Westbound traffic keeps to the back of the road.
      return z < (LANE_WEST + LANE_EAST) / 2 ? x > from && x < to + reach * seconds : x < to && x > from - reach * seconds
    })
  }
  readonly queue: Call[] = []
  // Ships off the timetable asking for a berth.
  readonly requests: Request[] = []
  // A rush job on offer.
  urgent: Request | null = null
  // Seconds lost to each cause, fading over a couple of minutes.
  readonly lost = { tractors: 0, yard: 0, yardCranes: 0, exports: 0, channel: 0, queue: 0, working: 0, home: 0, tide: 0 }
  // Every box that has crossed the quay or the gate, in each direction.
  readonly flow = { landed: 0, shipped: 0, gateIn: 0, gateOut: 0 }
  // Hooks for the interface: a box was paid for, a ship left, something new was built.
  onPay: (at: THREE.Vector3, amount: number) => void = () => {}
  // Something fragile was dropped, and the port has paid for it.
  onLoss: (at: THREE.Vector3, amount: number) => void = () => {}
  onDeparture: (at: THREE.Vector3, bonus: number, onTime: boolean, permit: boolean, note: string) => void = () => {}
  onBuilt: (at: THREE.Vector3) => void = () => {}
  // The model of one step in the town, for its blueprint. The town is scenery, so the terminal has to ask for it.
  townPart: (place: TownId | GoodsId, step: number) => THREE.Object3D | null = () => null
  onPayday: (at: THREE.Vector3, amount: number) => void = () => {}
  // One of the player's own ships has put to sea, and what the voyage costs.
  onVoyage: (at: THREE.Vector3, cost: number) => void = () => {}
  private ships: Ship[]
  private cranes: Crane[] = []
  private carriers: Carrier[] = []
  private trucks: Truck[] = []
  // Every vehicle on this port's roads, so each can keep clear of the others.
  private onRoad: Vehicle[] = []
  // Places promised to vehicles, so that no two are ever sent to the same one.
  private claims = new Map<Vehicle, Spot[]>()
  // Idle tractors that have been given a quay bay to wait in.
  private resting = new Set<Carrier>()
  private booths: THREE.Group[] = []
  private boothTier = 0
  // The barriers across the way in and the way out, each with the lane it guards.
  private barriers: { arm: THREE.Object3D; x: number; z: number }[] = []
  private tugs: Tug[] = []
  // Who works each machine, and the yard blocks with nobody on their crane.
  private hands = new Map<object, Worker>()
  private unworked = new Set<number>()
  private nextAsk = 0
  private asked = 0
  private nextUrgent = 0
  private luck = 0
  // This harbour's own weather and water: when the next typhoon strikes, until when it blows, and the signal
  // mast and tide pole that show how things stand.
  private nextBlow = Infinity
  private blowUntil = 0
  private stormMast: ReturnType<typeof stormMast> | null = null
  private tidePole: ReturnType<typeof tidePole> | null = null
  // What stands on each yard that is not a container berth, and when each next has work to do.
  private fixtures = new Map<number, { works: Works; fixture: Fixture }>()
  private nextJob = new Map<number, number>()
  private planned: Works | null = null
  // The dredger at work, and how deep it has made the channel so far.
  private dredger: Dredger | null = null
  private dredged: number
  private seaway = new THREE.Group()
  private masts = new THREE.Group()
  private mastKey = ''
  readonly roadside = new THREE.ClippingGroup()
  private smoke = new Smoke()
  private puffClock = 0
  private dockers: THREE.Group[] = []
  private payClock = 0
  private busy = 0
  // Berth-seconds used and boxes moved lately, both fading, so their ratio is the going pace per box.
  private berthTime = 0
  private moved = 0
  // What those boxes brought in, fees and bonuses together.
  private grossed = 0
  private gantries = new Map<number, Gantry>()
  private pool = new BoxPool()
  private nextCall = new Map<string, number>()
  private gateClock = 0
  private truckSerial = 0
  private exportsInbound = 0
  private live = false
  // Being got ready behind the loading screen.
  private opening = false
  private pops: { object: THREE.Object3D; t: number; base: number }[] = []
  private wanted: Offer | null = null
  private marked: Target | null = null
  private markKey = ''
  private markRims: THREE.Mesh[] = []
  private pads = new THREE.Group()
  // Set while many steps are run for one drawn frame: what only matters to the eye is left out.
  hasty = false
  private glance = 0
  private previewKey = ''
  private ghosts = new THREE.Group()
  private spot: THREE.Vector3 | null = null
  private rims: THREE.Mesh[] = []

  // With a `scene` the port opens in the middle of things, and else with nobody in.
  constructor(private game: Game, readonly port: Port, private water: Water, scene?: Scene) {
    this.ships = BERTH_X.map((x) => new Ship(x, water, (liveries) => port.paint(liveries, random)))
    for (const ship of this.ships) this.group.add(ship.group)
    // Trucks drive on into the hill, so they are cut off at the mouth of the tunnel.
    this.roadside.clippingPlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), BLOCK.x1)]
        this.dredged = port.levels.dredge
    this.group.add(this.yard.mesh, this.ghosts, this.pads, this.roadside, this.seaway, this.masts, this.smoke.mesh)
    this.yard.load = (block) => this.gantries.get(block)?.pending ?? 0
    for (const [x, z, side, lane] of [[TERMINAL_X1 - 0.02, BAY_Z - 0.068, 1, BAY_Z], [TERMINAL_X1, LANE_EAST + 0.063, -1, LANE_EAST]]) {
      const gate = barrier()
      gate.position.set(x, GROUND_Y, z)
      gate.scale.z = side
      this.group.add(gate)
      this.barriers.push({ arm: gate.getObjectByName('arm')!, x, z: lane })
    }
    this.luck = (game.ports.indexOf(port) + 1) * 7919
    // Only a tide ever moves it.
    water.level = 0
    this.nextAsk = ASKING.gap[1]
    // A rush job the game was closed on starts over, with her whole time to run.
    if (port.urgent && !scene) this.queue.push({ ...port.urgent, arrivedAt: game.time })
    const rules = port.def.rules
    if (rules?.typhoon) {
      const [least, most] = rules.typhoon.every
      this.nextBlow = game.time + least + this.roll() * (most - least)
      this.stormMast = stormMast()
      this.stormMast.group.position.set(STORM_MAST.x, QUAY_TOP, STORM_MAST.z)
      this.group.add(this.stormMast.group)
    }
    if (rules?.tide) {
      this.tidePole = tidePole()
      this.tidePole.group.position.set(TIDE_POLE.x, 0, TIDE_POLE.z)
      this.group.add(this.tidePole.group)
    }
    this.configure()
    this.yard.seed(scene?.imports ?? port.yardImports, scene?.exports ?? port.yardExports, this.anyBox)
    if (scene) this.take(scene)
    this.live = true
  }

  private take({ ships, queue, due }: Scene): void {
    this.queue.push(...queue)
    for (const [line, at] of due) this.nextCall.set(line, at)
    for (const { berth, call, done } of ships) {
      this.ships[berth].moor(call, done)
      if (call.work) this.nextJob.set(berth, call.work.built ? Infinity : this.game.time + 60)
    }
    // A hull for the player's own fleet lies where she was left.
    for (const berth of Object.keys(this.port.keels)) this.nextJob.set(Number(berth), this.game.time)
  }

  // How things stand, for a port that is about to be left. Whoever has let go of the quay is as good as gone.
  leave(): Scene {
    this.snapshot()
    return {
      ships: this.ships.flatMap((ship, berth) => {
        if (!ship.call || ship.call.work?.own || ship.stage === 'away' || ship.stage === 'cast' || ship.stage === 'depart') return []
        return [{ berth, call: ship.call, done: ship.call.work ? ship.done : ship.share }]
      }),
      queue: [...this.queue], due: [...this.nextCall], imports: this.port.yardImports, exports: this.port.yardExports,
    }
  }

  dispose(): void {
    for (const ship of this.ships) ship.dispose()
    discard(this.group)
  }

  // Lets the port find its feet before anyone sees it: tractors spread out, lorries come in, cranes get a box on the hook. The clock stands
  // still meanwhile, nobody is paid and no ship moves, so that opening a port is never worth anything.
  rehearse(seconds: number): void {
    const kept = this.hasty
    const { trucks } = this.port.stats
    this.opening = this.hasty = true
    for (let t = 0; t < seconds; t += 0.05) this.update(0.05)
    this.opening = false
    this.hasty = kept
    this.port.stats.trucks = trucks
  }

  get waiting(): number {
    return this.queue.length
  }
  // Container berths with a ship at them, or on her way in or out.
  get occupied(): number {
    return this.port.quays.filter((berth) => this.ships[berth].stage !== 'away').length
  }

  get yardFill(): number {
    return this.yard.capacity ? this.yard.committed / this.yard.capacity : 0
  }

  // Pairs of vehicles standing on the same ground right now. There should never be any.
  get overlaps(): number {
    const out = this.onRoad.filter((vehicle) => vehicle.group.visible)
    let pairs = 0
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        if (Math.abs(out[i].x - out[j].x) < 0.27 && Math.abs(out[i].z - out[j].z) < 0.07) pairs++
      }
    }
    return pairs
  }

  get storm(): boolean {
    return this.game.time < this.port.stormUntil
  }

  get held(): boolean {
    return this.game.time < this.port.holdUntil
  }

  // How deep the channel is, in steps of dredging, part of a step while the dredger is at it.
  get depth(): number {
    return this.dredged + (this.dredger?.share ?? 0)
  }

  get dredging(): boolean {
    return this.dredger !== null
  }

  // A typhoon is overhead: nothing works and nothing moves.
  get typhoon(): boolean {
    return this.game.time < this.blowUntil
  }

  // Seconds until the typhoon that has been signalled strikes, or null with no signal up.
  get signal(): number | null {
    const typhoon = this.port.def.rules?.typhoon
    const left = this.nextBlow - this.game.time
    return typhoon && left <= typhoon.warning ? Math.max(0, left) : null
  }

  // Brings the next typhoon this near, for looking at it.
  hasten(seconds: number): void {
    if (this.port.def.rules?.typhoon) this.nextBlow = this.game.time + seconds
  }

  // The tide, from -1 at low water to 1 at high. A harbour without one stands at 0.
  get tide(): number {
    const tide = this.port.def.rules?.tide
    return tide ? Math.cos((this.game.time / tide.period) * Math.PI * 2) : 0
  }

  // Whether there is water for the deepest ships now, and the seconds until that changes. Null with no tide.
  get tideTurn(): { open: boolean; turns: number } | null {
    const tide = this.port.def.rules?.tide
    if (!tide) return null
    const phase = ((this.game.time / tide.period) % 1) * Math.PI * 2
    const ebb = Math.acos(tide.sill)
    const seconds = (angle: number) => (angle / (Math.PI * 2)) * tide.period
    if (phase < ebb) return { open: true, turns: seconds(ebb - phase) }
    if (phase < Math.PI * 2 - ebb) return { open: false, turns: seconds(Math.PI * 2 - ebb - phase) }
    return { open: true, turns: seconds(Math.PI * 2 - phase + ebb) }
  }

  // The sizes of ship that have to wait for the tide: those that need all the depth the channel has.
  get tideBound(): ClassId[] {
    if (!this.port.def.rules?.tide) return []
    return SIZES.filter((size) => CLASSES[size].dredge > 0 && CLASSES[size].dredge === this.dredged)
  }

  // Whether the state of the tide keeps a ship from moving.
  private ebbed(call: Call): boolean {
    return !call.work && this.tideBound.includes(call.ship) && this.tideTurn?.open === false
  }

  // Whether trucks are held up on the road at this hour.
  get rush(): boolean {
    const hour = hourAt(this.game.time)
    return this.port.def.rules?.rush?.hours.some(([from, to]) => hour >= from && hour < to) ?? false
  }

  // The harbour's own weather and water: a typhoon strikes when its warning has run out, and the tide turns.
  private season(): void {
    const g = this.game
    const rules = this.port.def.rules
    if (rules?.typhoon && g.time >= this.nextBlow) {
      const { every, blow } = rules.typhoon
      this.blowUntil = g.time + blow
      this.port.holdUntil = Math.max(this.port.holdUntil, this.blowUntil)
      this.port.stormUntil = Math.max(this.port.stormUntil, this.blowUntil)
      this.nextBlow = this.blowUntil + every[0] + this.roll() * (every[1] - every[0])
    }
    if (this.stormMast) this.stormMast.shapes.visible = this.signal !== null || this.typhoon
    if (this.tidePole) {
      this.water.level = this.tide * TIDE_RANGE
      const open = this.tideTurn!.open
      this.tidePole.open.visible = open
      this.tidePole.shut.visible = !open
    }
  }

  // The ship at a berth or on her way to it, as the call she is making, or null.
  visiting(berth: number): Call | null {
    const ship = this.ships[berth]
    return ship.stage === 'away' ? null : ship.call
  }

  // The line whose ship that is, or null.
  calling(berth: number): string | null {
    return this.visiting(berth)?.contract ?? null
  }

  // Where each of a berth's cranes stands along the quay.
  cranesAt(berth: number): number[] {
    return this.cranes.filter((crane) => crane.berth === berth).map((crane) => crane.x)
  }

  enqueue(call: Call): void {
    this.queue.push(call)
  }

  // Chance of the terminal's own, so that ships asking to call do not disturb the rest of the simulation.
  private roll(): number {
    this.luck = (this.luck * 1664525 + 1013904223) % 4294967296
    return this.luck / 4294967296
  }

  // A ship off the timetable asks for a berth: any size the channel takes, with any cargo.
  private ask(): void {
    const g = this.game
    const port = this.port
    const sizes = afloat(port.levels.dredge)
    const ship = sizes[Math.floor(this.roll() ** 1.6 * sizes.length)]
    const cargo = (Object.keys(CARGO) as CargoId[])[Math.floor(this.roll() * 3)]
    const [least, most] = TRAMP_LOAD[ship]
    const unload = Math.round(least + this.roll() * (most - least))
    const load = Math.round(unload * (0.5 + this.roll() * 0.4))
    const fee = Math.round(port.fee * SPOT.premium * SPOT.fee[cargo])
    const boxes = unload + load
    this.requests.push({
      id: ++this.asked,
      until: g.time + ASKING.stands,
      call: {
        name: TRAMPS[Math.floor(this.roll() * TRAMPS.length)], ship, cargo, unload, load, fee,
        hull: TRAMP_HULLS[Math.floor(this.roll() * TRAMP_HULLS.length)],
        bonus: Math.round((boxes * fee * SPOT.bonus) / 10) * 10,
        window: WINDOW.base + WINDOW.perBox * boxes * CARGO[cargo].heft, arrivedAt: g.time, contract: null,
      },
    })
  }

  // Lets a ship that asked come in. She joins the queue offshore, and her deadline starts now.
  accept(id: number): boolean {
    const i = this.requests.findIndex((request) => request.id === id)
    if (i < 0 || this.queue.length >= MAX_QUEUE) return false
    const [{ call }] = this.requests.splice(i, 1)
    this.queue.push({ ...call, arrivedAt: this.game.time })
    return true
  }

  // What a box has been bringing in lately, with its share of the bonuses. Until enough have crossed the quay to
  // tell, what a ship off the timetable would pay.
  private get perBox(): number {
    const { port } = this
    return this.moved > 10 ? this.grossed / this.moved
      : port.fee * SPOT.premium * (port.worth + SPOT.bonus) * port.appeal
  }

  // A rush job comes up, if the port can take one on: never two at once, nor one that a typhoon or the tide would spoil.
  private hurry(now = false): void {
    const { game: g, port } = this
    if (!now && g.time < this.nextUrgent) return
    // The first look only sets the time of the first one.
    const again = now || this.nextUrgent > 0
    this.nextUrgent = g.time + (URGENT.gap[0] + this.roll() * (URGENT.gap[1] - URGENT.gap[0])) / port.errands
    if (!again || !port.levels.berth || port.reliability < URGENT.trust || port.urgent || this.urgent) return
    const sizes = afloat(port.levels.dredge).filter((size) => size !== 'coaster' && !this.tideBound.includes(size))
    const ship = sizes[Math.floor(this.roll() ** 0.7 * sizes.length)]
    const cargo = (Object.keys(CARGO) as CargoId[])[Math.floor(this.roll() * 3)]
    const [least, most] = TRAMP_LOAD[ship]
    const unload = Math.round(least + this.roll() * (most - least))
    const { times, base, perBox } = URGENT.terms[Math.floor(this.roll() * URGENT.terms.length)]
    // The faster boxes have been crossing this quay, the less time she gives for each.
    const brisk = this.moved > 10 ? Math.min(1, this.berthTime / this.moved / RUSH_PACE) : 1
    const window = Math.round((base + perBox * brisk * unload) / 5) * 5
    if (g.time + URGENT.stands + window > this.nextBlow) return
    const pay = Math.round((unload * this.perBox * times) / 10) * 10
    this.urgent = {
      id: ++this.asked,
      until: g.time + URGENT.stands,
      call: {
        name: RUNNERS[Math.floor(this.roll() * RUNNERS.length)], ship, cargo, unload, load: 0, fee: 0, bonus: 0, window,
        hull: TRAMP_HULLS[Math.floor(this.roll() * TRAMP_HULLS.length)], arrivedAt: g.time, contract: null,
        urgent: {
          times, pay, stake: Math.round((pay * URGENT.stake) / 10) * 10,
          what: ERRANDS[cargo][Math.floor(this.roll() * ERRANDS[cargo].length)],
        },
      },
    }
  }

  waveOff(): void {
    this.urgent = null
  }

  // Takes the rush job on offer. The stake is paid, her time starts, and she goes ahead of every ship waiting.
  hurryIn(): boolean {
    if (!this.urgent || this.port.urgent || !this.game.wager(this.port, this.urgent.call)) return false
    this.port.urgent!.arrivedAt = this.game.time
    this.queue.unshift({ ...this.port.urgent! })
    this.urgent = null
    return true
  }

  // The rush job under way: the seconds she has left, and how many of her boxes are ashore. Null with none.
  get dash(): { call: Call; left: number; landed: number } | null {
    const ship = this.ships.find((s) => s.stage !== 'away' && s.call?.urgent)
    const call = ship?.call ?? this.queue.find((c) => c.urgent)
    if (!call || !this.port.urgent) return null
    return { call, left: Math.max(0, call.arrivedAt + call.window - this.game.time), landed: ship?.unloaded ?? 0 }
  }

  // Brings a rush job up now, for looking at it.
  summonUrgent(): void {
    this.hurry(true)
  }

  // How long a ship would take from now until she lets go of the quay, at the pace ships have been going lately:
  // the wait for the berth that is clear first, and then her own boxes.
  reckon(call: Call): number {
    const { port } = this
    const pace = this.moved > 10 ? this.berthTime / this.moved : UNKNOWN_PACE
    const quays = port.quays
    const team = quays.reduce((sum, berth) => sum + port.cranes[berth], 0) / quays.length
    const each = (berth: number) => (pace * team) / Math.max(1, port.cranes[berth])
    // About half the time a box takes is on the crane, which is the half that slow cargo draws out.
    const slow = 1 + (CARGO[call.cargo].heft - 1) / 2
    const waits = quays.map((berth) => {
      const ship = this.ships[berth]
      const left = ship.stage === 'away' ? 0 : ship.stage === 'depart' || ship.stage === 'cast' ? 15
        : 20 + (ship.importsLeft + ship.loadTarget - ship.loaded) * each(berth)
      return { left, own: 40 + 0.5 * (call.unload + call.load) * each(berth) * slow }
    })
    const next = waits.sort((a, b) => a.left - b.left || a.own - b.own)[0]
    return next.left + next.own
  }

  // Whether a ship asking to call could be turned round inside her deadline at the pace ships have been
  // going lately, if a berth were free for her now.
  fits(call: Call): boolean {
    const pace = this.moved > 10 ? this.berthTime / this.moved : UNKNOWN_PACE
    return (call.unload + call.load) * pace * CARGO[call.cargo].heft < call.window * 0.8
  }

  decline(id: number): void {
    const i = this.requests.findIndex((request) => request.id === id)
    if (i >= 0) this.requests.splice(i, 1)
  }

  // Share of the time the open berths have had a ship on them lately, from 0 to 1.
  get load(): number {
    return this.busy
  }

  // How much busier the berths would get with this line, judged by how long ships have been taking here.
  forecast(contract: Contract): number {
    const pace = this.moved > 10 ? this.berthTime / this.moved : UNKNOWN_PACE
    return ((contract.unload + contract.load) * pace) / this.port.every(contract) / this.port.quays.length
  }

  // Seconds until a contract's next ship arrives offshore.
  nextIn(contract: string): number | null {
    const due = this.nextCall.get(contract)
    return due === undefined ? null : Math.max(0, due - this.game.time)
  }

  // The slowest link right now, and what to do about it.
  // A step the port could not pay for within the hour is no advice while something nearer would help: it is looked at
  // only when the answer would otherwise be that there is nothing to be done.
  diagnosis(): Diagnosis {
    const near = this.judge((id) => this.game.god || this.game.cost(this.port, id) <= this.port.money + this.port.rate * 3600)
    return near.full ? this.judge(() => true) : near
  }

  private judge(within: (id: UpgradeId) => boolean): Diagnosis {
    const l = this.lost
    const port = this.port
    // Only advise what can actually be built: not something still waiting on something else.
    const room = (id: UpgradeId) => port.levels[id] < port.maxLevel(id) && port.needs({ id }) === null && within(id)
    const some = (...ids: UpgradeId[]) => ids.some(room)
    const quicker = some('truckSpeed', 'truckLoad')
    const backlog = this.yard.ready(this.game.time)
    if (this.held) {
      const text = this.typhoon ? 'Everything is lashed down until the typhoon has blown over.'
        : this.storm ? 'Cranes are stopped for the storm.' : 'Work is stopped.'
      return { cause: null, stage: null, act: 'wait', text }
    }
    if (this.dredger) return { cause: null, stage: null, act: 'wait', text: 'The channel is shut while the dredger deepens it.' }
    const idle = port.vacancies().length
    if (idle) {
      return {
        cause: null, stage: null, act: 'crew',
        text: `${idle === 1 ? 'A machine stands' : `${idle} machines stand`} idle with nobody to work ${idle === 1 ? 'it' : 'them'}. Take someone on.`,
      }
    }
    if (l.yard > 6 && l.yard >= l.tractors) {
      // A full yard is the gate's doing when boxes sit ready with no truck to take them.
      if (backlog > 12 && room('gate')) {
        return { cause: 'gate', stage: 'Gate', text: 'The yard is full of imports waiting for trucks. Add gate lanes.' }
      }
      if (backlog > 12 && quicker) {
        return { cause: 'gate', stage: 'Gate', text: 'The yard is full of imports. Get faster trucks, or bigger loads.' }
      }
      if (!some('yardBlock', 'stackHeight')) {
        return {
          cause: 'yard', stage: null, act: 'lines', full: true,
          text: 'The yard is full and there is no more ground. Ask the biggest lines for fewer sailings.',
        }
      }
      return {
        cause: 'yard', stage: 'Yard',
        text: 'Cranes are waiting for space in the yard. Add yard blocks or stack higher.',
      }
    }
    if (l.yardCranes > 30 && l.yardCranes > l.working * 0.5) {
      if (!some('yardCrane', 'yardBlock', 'yardSpreader')) {
        return {
          cause: 'yardCranes', stage: null, act: 'lines', full: true,
          text: 'Queues at the yard cranes, and no room to grow. Ask a line for fewer sailings.',
        }
      }
      return {
        cause: 'yardCranes', stage: 'Yard',
        text: room('yardBlock') ? 'Queues at the yard cranes. Speed them up, or add yard blocks.'
          : 'Queues at the yard cranes. Speed them up, or have them lift more at once.',
      }
    }
    if (l.tractors > l.working * 0.3 && l.tractors > 6) {
      // With plenty standing idle, more of them would not help: it is the driving that takes the time.
      const spare = this.carriers.filter((carrier) => carrier.idle).length > this.carriers.length / 3
      if (room('carrier') && !spare) {
        return { cause: 'tractors', stage: 'Yard', text: 'Cranes are waiting for tractors. Add tractors or make them faster.' }
      }
      if (some('carrierSpeed', 'trailer', 'dispatch')) {
        return { cause: 'tractors', stage: 'Yard', text: 'Cranes are waiting for tractors. Make them faster, or let them carry more.' }
      }
      if (room('carrier')) return { cause: 'tractors', stage: 'Yard', text: 'Cranes are waiting for tractors. Add tractors.' }
    }
    if (l.exports > 10 && room('gate')) {
      return { cause: 'exports', stage: 'Gate', text: 'Ships are waiting for export boxes. Add gate lanes to bring them in faster.' }
    }
    if (l.exports > 10 && quicker) {
      return { cause: 'exports', stage: 'Gate', text: 'Ships are waiting for export boxes. Get faster trucks, or bigger loads.' }
    }
    if (backlog > GATE_BACKLOG && !room('gate') && quicker) {
      return { cause: 'gate', stage: 'Gate', text: 'Imports are piling up. Get faster trucks, or bigger loads.' }
    }
    if (backlog > GATE_BACKLOG && room('gate')) {
      return { cause: 'gate', stage: 'Gate', text: 'Imports are piling up faster than trucks collect them. Add gate lanes.' }
    }
    if (l.tide > TIDE_WAIT) {
      const text = 'Deep ships are waiting for high water. '
      return room('dredge')
        ? { cause: 'channel', stage: 'Berth', text: text + 'Dredge deeper and they can use any tide.' }
        : { cause: 'channel', stage: null, act: 'wait', text: text + 'The dredger is on its way.' }
    }
    if (l.channel > CHANNEL_WAIT && room('tug')) {
      return {
        cause: 'channel', stage: 'Berth',
        text: 'Ships are waiting for the channel to clear. Tugs move them faster.',
      }
    }
    if (l.queue > 40) {
      const text = 'Ships are queuing offshore. '
      // Late ships earn no stamps, so a port that cannot keep up cannot wait for a permit to save it.
      const drop = port.reliability < 50 && port.contracts.length > 1 ? ' Or drop a line.' : ''
      if (l.home > 20) {
        return {
          cause: 'queue', stage: 'Berth',
          text: text + 'Let the lines with a berth of their own take any berth.',
        }
      }
      if (some('crane', 'craneSpeed', 'spreader')) {
        return { cause: 'queue', stage: 'Cranes', text: text + (room('crane') ? 'Add cranes or speed them up.' : 'Speed the cranes up.') + drop }
      }
      if (room('berth')) {
        return { cause: 'queue', stage: 'Berth', text: text + 'The cranes are at their limit: open a berth.' + drop }
      }
      if (room('tug')) return { cause: 'queue', stage: 'Berth', text: text + 'Tugs would clear the channel sooner.' + drop }
      return { cause: 'queue', stage: null, act: 'lines', full: true, text: text + 'This port is at its limit.' + drop }
    }
    if (this.busy < ROOM_TO_GROW) {
      const left = port.def.contracts.filter((c) => !port.contracts.includes(c.id))
      if (left.length && room('dredge') && left.every((c) => port.blocker(c.id) === 'Needs dredging')) {
        return { cause: null, stage: 'Berth', text: 'There is room for another line. The next ones need deeper water: dredge.' }
      }
      if (!left.length) return { cause: null, stage: null, act: 'lines', text: 'Every line calls here, with room to spare. Ask for more sailings.' }
      return { cause: null, stage: null, act: 'lines', text: 'There is room for another line.' + this.tip() }
    }
    // Nothing is wrong, but another line would not fit. Point at what would make room.
    const text = `The berths are busy ${Math.round(this.busy * 100)}% of the time. `
    if (some('crane', 'craneSpeed', 'spreader')) {
      return { cause: null, stage: 'Cranes', text: text + 'More or faster cranes would make room for another line.' }
    }
    if (room('berth')) return { cause: null, stage: 'Berth', text: text + 'Another berth would make room for another line.' }
    return { cause: null, stage: null, act: 'lines', full: true, text: text + 'This port is close to its limit.' }
  }

  // With nothing wrong, a word on where a better arrangement would pay: the richest line whose last ship
  // left on time but not early, when it has no berth of its own to be fitted out for it.
  private tip(): string {
    const port = this.port
    if (!port.levels.berth) return ''
    const slow = port.contracts
      .filter((id) => port.last[id] && port.last[id].used <= 1 && port.last[id].used > PACE[0].within && port.home(id) === null)
      .map((id) => port.contract(id))
      .sort((a, b) => b.bonus - a.bonus)[0]
    return slow ? ` ${slow.line} would pay more with a berth of its own.` : ''
  }

  // The advice in one line. A typhoon on its way is said first.
  hint(): string {
    const { text } = this.diagnosis()
    return this.signal === null ? text
      : `Typhoon signal is up: it strikes in ${Math.floor(this.signal / 60)}:${String(Math.floor(this.signal % 60)).padStart(2, '0')}. ${text}`
  }

  // How bad each kind of delay has been lately, from 0 to 1.
  delays(): Record<Cause, number> {
    const l = this.lost
    const craneTime = FADE * this.cranes.length * 0.6
    const share = (seconds: number, full: number) => Math.min(1, seconds / full)
    return {
      tractors: share(l.tractors, craneTime),
      yardCranes: share(l.yardCranes, FADE * this.gantries.size * 1.2),
      yard: share(l.yard, craneTime),
      exports: share(l.exports, craneTime),
      gate: share(this.yard.ready(this.game.time), GATE_BACKLOG * 1.5),
      channel: share(l.channel, CHANNEL_WAIT * 2.5),
      queue: share(l.queue, FADE * 3),
    }
  }

  // Where a small blueprint is, so the interface can point at it. Null for big ones and when nothing is shown.
  get previewSpot(): THREE.Vector3 | null {
    return this.spot
  }

  // Show what an offer would build, as a blueprint in the world. Null clears it.
  preview(offer: Offer | null): void {
    this.wanted = offer
  }

  // Show what founding a yard on the next stretch of quay would build. Null clears it.
  plan(works: Works | null): void {
    this.planned = works
  }

  // What a yard is working on: the ship, what she is, and how far along the work is, from 0 to 1.
  job(berth: number): { call: Call; done: number } | null {
    const ship = this.ships[berth]
    return ship.stage !== 'away' && ship.call?.work ? { call: ship.call, done: ship.done } : null
  }

  // Outline the thing the player is pointing at or has picked. Null clears it.
  mark(target: Target | null): void {
    this.marked = target
  }

  // What in the port lies under a ray from the camera: first anything solid, then the ground or water.
  pick(raycaster: THREE.Raycaster): Target | null {
    const port = this.port
    const owners = new Map<THREE.Object3D, Target>()
    for (const crane of this.cranes) owners.set(crane.group, { kind: 'berth', berth: crane.berth })
    for (const carrier of this.carriers) owners.set(carrier.group, { kind: 'tractors' })
    for (const [block, gantry] of this.gantries) owners.set(gantry.group, { kind: 'block', block })
    for (const lane of this.booths) owners.set(lane, { kind: 'gate' })
    for (const truck of this.trucks) if (truck.active) owners.set(truck.group, { kind: 'gate' })
    for (const waiting of this.dockers) owners.set(waiting, { kind: 'office' })
    for (const ship of this.ships) if (ship.model) owners.set(ship.model, { kind: 'channel' })
    for (const tug of this.tugs) owners.set(tug.boat, { kind: 'channel' })
    if (this.dredger) owners.set(this.dredger.boat, { kind: 'channel' })
    for (const mast of this.masts.children) owners.set(mast, { kind: 'berth', berth: mast.userData.berth as number })
    for (const [berth, { fixture }] of this.fixtures) owners.set(fixture.group, { kind: 'berth', berth })
    owners.set(this.yard.mesh, { kind: 'block', block: -1 })
    for (const hit of raycaster.intersectObjects([...owners.keys()], true)) {
      let object: THREE.Object3D | null = hit.object
      if (!shown(object)) continue
      while (object && !owners.has(object)) object = object.parent
      if (object === this.yard.mesh) return { kind: 'block', block: this.blockAt(hit.point.x) ?? port.blocks[0] }
      return owners.get(object!)!
    }

    const at = new THREE.Vector3()
    if (raycaster.ray.intersectPlane(GROUND, at) && at.z <= 0 && at.z >= LAND_Z0 && at.x > TERMINAL_X1 + 0.5 && at.x <= BLOCK.x1) return { kind: 'town' }
    if (raycaster.ray.intersectPlane(GROUND, at) && at.z <= 0 && at.z >= BLOCK.z0 && at.x >= BLOCK.x0 && at.x < TERMINAL_X0) return { kind: 'goods' }
    if (raycaster.ray.intersectPlane(GROUND, at) && at.z <= 0 && at.z >= BLOCK.z0 && at.x >= BLOCK.x0 && at.x <= TERMINAL_X1) {
      if (at.z < YARD.rowZ0 + 0.05) {
        const block = this.blockAt(at.x)
        if (block !== null && !port.plots.includes(block)) return null
        if (block !== null) return port.blocks.includes(block) ? { kind: 'block', block } : { kind: 'plot', block }
        if (at.x < GATE_AREA) return null
        const inOffice = Math.abs(at.x - OFFICE.x) < OFFICE.w / 2 && Math.abs(at.z - OFFICE.z) < OFFICE.d / 2
        return { kind: inOffice ? 'office' : 'gate' }
      }
      if (at.z < ROAD_EDGE) return { kind: at.x > GATE_AREA ? 'gate' : 'tractors' }
      const berth = this.berthAt(at.x)
      if (berth === null) return null
      return berth <= port.levels.berth ? { kind: 'berth', berth } : { kind: 'site', berth }
    }
    if (raycaster.ray.intersectPlane(SEA, at) && at.z > 0 && at.z < BLOCK.z1 && at.x > BLOCK.x0 && at.x < BLOCK.x1) {
      const berth = this.berthAt(at.x)
      if (berth !== null && berth > port.levels.berth && at.z < LANE_Z - 0.1) return { kind: 'site', berth }
      return { kind: 'channel' }
    }
    return null
  }

  private blockAt(x: number): number | null {
    for (let block = 0; block < YARD.blocks; block++) {
      if (Math.abs(x - this.yard.blockX(block)) <= YARD_SIZE.x / 2 + 0.1) return block
    }
    return null
  }

  private berthAt(x: number): number | null {
    const berth = BERTH_X.findIndex((center) => Math.abs(x - center) <= BERTH_REACH)
    return berth < 0 ? null : berth
  }

  // Where on the quay a new crane for this berth would stand: the spot clearest of the cranes already there.
  private craneSpot(berth: number): number {
    let best = BERTH_X[berth]
    let room = -1
    for (const offset of [0, -1.15, 1.15, -0.58, 0.58]) {
      const x = BERTH_X[berth] + offset
      const clear = this.cranes.reduce((least, crane) => Math.min(least, Math.abs(crane.x - x)), Infinity)
      if (clear > room) {
        room = clear
        best = x
      }
    }
    return best
  }

  // Whether a place is promised to, or stood on by, any vehicle but this one.
  private taken(spot: Spot, by: Vehicle | null): boolean {
    for (const [vehicle, spots] of this.claims) {
      if (vehicle !== by && spots.some((s) => s.place === spot.place && Math.abs(s.x - spot.x) < BAY_PITCH - 1e-6)) return true
    }
    const z = spot.place === 'bay' ? BAY_Z : APRON_Z
    return this.onRoad.some((v) => v !== by && v.group.visible && Math.abs(v.z - z) < 0.05 && Math.abs(v.x - spot.x) < BAY_PITCH - 1e-6)
  }

  // The nearest quay bay to x that nothing is using and no crane is working over.
  private parking(x: number, by: Vehicle | null, clearOf = Infinity): number {
    const working = (at: number) => Math.abs(at - clearOf) < BAY_PITCH
      || this.cranes.some((crane) => [crane.task?.x, crane.wants].some((x) => x != null && Math.abs(x - at) < BAY_PITCH))
    const west = BERTH_X[BERTH_X.length - 1] - 1.4
    const east = BERTH_X[0] + 3.6
    const from = Math.min(east, Math.max(west, x))
    // On a quay with hardly a bay to spare, one that a crane may want later will do, but never one promised to another:
    // whatever was promised it could not pull in, and would go round and round.
    for (const spare of [true, false]) {
      for (let k = 0; k < 200; k++) {
        const at = from + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * (spare ? BAY_PITCH : BAY_PITCH / 4)
        if (at >= west && at <= east && !(spare && working(at)) && !this.taken({ x: at, place: 'quay' }, by)) return at
      }
    }
    return from
  }

  // An idle tractor goes and waits under the quay cranes, in a bay nobody needs.
  private park(carrier: Carrier, clearOf = Infinity): void {
    const spot: Spot = { x: this.parking(carrier.x, carrier, clearOf), place: 'quay' }
    this.claims.set(carrier, [spot])
    this.resting.add(carrier)
    carrier.go(spot)
  }

  // The idle tractor to send to a quay crane at x, once the bay under the crane is free. A tractor
  // resting in the way is moved on.
  private summon(x: number): Carrier | null {
    const carrier = this.idleCarrier(x)
    return carrier && this.clear(x, carrier) ? carrier : null
  }

  // Whether the bay under a crane at x is free for this tractor to pull into.
  private clear(x: number, carrier: Carrier): boolean {
    if (!this.taken({ x, place: 'quay' }, carrier)) return true
    for (const other of this.resting) {
      if (other !== carrier && other.idle && Math.abs(this.claims.get(other)![0].x - x) < BAY_PITCH) this.park(other, x)
    }
    return false
  }

  private assign(carrier: Carrier, x: number, stackX: number): void {
    this.resting.delete(carrier)
    this.claims.set(carrier, [{ x, place: 'quay' }, { x: stackX, place: 'bay' }])
  }

  // Bring the physical port in line with what the player owns.
  private configure(): void {
    this.port.settle()
    const { levels } = this.port
    // Speed upgrades are new machines: the faster tractor, truck and crane look the part.
    const tractorTier = tierOf(levels.carrierSpeed, TRACTORS)
    const gantryTier = tierOf(levels.yardCrane, GANTRIES)
    const driveTier = tierOf(levels.craneSpeed, DRIVES)
    const boothTier = tierOf(levels.truckSpeed, BOOTHS)
    // Cranes are raised when ships stacked higher can call, and for every box more on the hook.
    const reach = this.reach
    const straddle = BOX.h * (Math.max(0, levels.stackHeight - 2) + levels.yardSpreader)
    const owned = this.port.cranes.reduce((sum, n) => sum + n, 0)
    const standing = (berth: number) => this.cranes.filter((c) => c.berth === berth)
    // A crane sent to the next berth is the one standing nearest it. It sets off along the rails once
    // its lift is done. Berths are numbered westwards.
    for (let berth = 0; berth < BERTH_X.length; berth++) {
      while (standing(berth).length > this.port.cranes[berth]) {
        const to = [berth - 1, berth + 1].find((b) => b >= 0 && standing(b).length < this.port.cranes[b])
        const team = standing(berth)
        const crane = to !== undefined && to > berth ? team[0] : team[team.length - 1]
        if (to === undefined || crane.task || crane.next) break
        crane.berth = to
        crane.rest = BERTH_X[to] + (to > berth ? MOVED_TO : -MOVED_TO)
      }
    }
    // A berth turned over to other work loses its cranes, and each yard has what its work needs standing on it.
    for (let i = this.cranes.length - 1; i >= 0; i--) {
      const crane = this.cranes[i]
      if (this.port.yards[crane.berth] === 'boxes' || crane.task || crane.next) continue
      crane.group.removeFromParent()
      this.cranes.splice(i, 1)
    }
    for (let berth = 0; berth < BERTH_X.length; berth++) {
      const works = this.port.worksAt(berth)
      const standingNow = this.fixtures.get(berth)
      if ((standingNow?.works ?? null) === works) continue
      standingNow?.fixture.group.removeFromParent()
      this.fixtures.delete(berth)
      if (!works) continue
      const fixture = yardFixture(works)
      fixture.group.position.x = BERTH_X[berth]
      this.group.add(fixture.group)
      this.fixtures.set(berth, { works, fixture })
      this.appear(fixture.group)
    }
    // A crane belongs to a berth and works only that berth's ships.
    for (let berth = 0; berth < BERTH_X.length; berth++) {
      while (this.cranes.length < owned && standing(berth).length < this.port.cranes[berth]) {
        const crane = new Crane(this.craneSpot(berth), berth, CRANE_COLORS[this.cranes.length % CRANE_COLORS.length], this.pool, driveTier, reach)
        crane.onMove = (task, colors) => this.paid(task, crane, colors)
        this.cranes.push(crane)
        this.group.add(crane.group)
        this.appear(crane.group)
      }
    }
    while (this.carriers.length < 1 + levels.carrier) {
      const carrier = new Carrier(tractorTier)
      const x = this.parking(BERTH_X[0], null)
      carrier.place(x, APRON_Z)
      this.claims.set(carrier, [{ x, place: 'quay' }])
      this.resting.add(carrier)
      this.join(carrier)
      this.carriers.push(carrier)
      this.group.add(carrier.group)
      this.appear(carrier.group)
    }
    if (this.boothTier !== boothTier) {
      this.boothTier = boothTier
      for (const lane of this.booths.splice(0)) lane.removeFromParent()
    }
    while (this.booths.length < 1 + levels.gate) {
      const lane = boothAt(this.booths.length, boothTier)
      this.booths.push(lane)
      this.group.add(lane)
      this.appear(lane)
    }
    while (this.dockers.length < this.port.crews) {
      const waiting = dockerAt(this.dockers.length)
      this.dockers.push(waiting)
      this.group.add(waiting)
      this.appear(waiting)
    }
    while (this.dockers.length > this.port.crews) this.dockers.pop()!.removeFromParent()
    // Each berth's cranes share its ships out between them, west to east.
    this.cranes.sort((a, b) => a.x - b.x)
    for (let berth = 0; berth < BERTH_X.length; berth++) {
      const team = this.cranes.filter((c) => c.berth === berth)
      team.forEach((crane, k) => (crane.zone = [k / team.length, (k + 1) / team.length]))
    }
    // Every machine goes at the pace of whoever works it, and one with nobody on it takes no new work.
    this.hands.clear()
    const vigour = this.port.vigour(this.game.time)
    for (let berth = 0; berth < BERTH_X.length; berth++) {
      const drivers = this.port.crew('crane', berth)
      standing(berth).forEach((crane, k) => drivers[k] && this.hands.set(crane, drivers[k]))
    }
    const drivers = this.port.crew('tractor')
    this.carriers.forEach((carrier, k) => drivers[k] && this.hands.set(carrier, drivers[k]))
    for (const crane of this.cranes) {
      const driver = this.hands.get(crane)
      crane.manned = driver !== undefined
      crane.speed = (1 + STEP.crane * levels.craneSpeed) * (driver ? pace(driver, 'crane') : 1) * vigour
      if (crane.restyle(driveTier, reach)) this.appear(crane.group, false)
    }
    for (const carrier of this.carriers) {
      const driver = this.hands.get(carrier)
      carrier.manned = driver !== undefined
      carrier.speed = ROLL.tractor * (1 + STEP.tractor * levels.carrierSpeed) * (driver ? pace(driver, 'tractor') : 1) * vigour
      if (carrier.restyle(tractorTier)) this.appear(carrier.group, false)
    }
    // Past the third there is no room for more tugs: the ones there are get stronger.
    while (this.tugs.length < Math.min(TUG_QUAY.room, levels.tug)) {
      const tug = new Tug(this.tugs.length)
      this.tugs.push(tug)
      this.group.add(tug.boat)
      this.appear(tug.boat)
    }
    if (this.dredged < levels.dredge && !this.dredger) {
      this.dredger = new Dredger()
      this.seaway.add(this.dredger.boat)
    }
    this.yard.setBlocks(this.port.blocks)
    this.yard.tiers = 2 + levels.stackHeight
    this.unworked.clear()
    for (const block of this.yard.blocks) {
      let gantry = this.gantries.get(block)
      if (!gantry) {
        gantry = new Gantry(this.yard.blockX(block), gantryTier, straddle)
        this.gantries.set(block, gantry)
        this.group.add(gantry.group)
        this.appear(gantry.group)
      }
      const driver = this.port.crew('yard', block)[0]
      if (driver) this.hands.set(gantry, driver)
      else this.unworked.add(block)
      gantry.speed = (1 + STEP.yard * levels.yardCrane) * (driver ? pace(driver, 'yard') : 1) * vigour
      if (gantry.restyle(gantryTier, straddle)) this.appear(gantry.group, false)
    }
  }

  // How much taller than the first ones the quay cranes have to stand.
  private get reach(): number {
    return riseOf(this.port.levels)
  }

  // The most boxes a tractor takes on one trip, and a quay crane and a yard crane on one lift.
  private get capacity(): { trip: number; hook: number; yard: number; truck: number } {
    const { levels } = this.port
    const trip = 1 + levels.trailer
    return { trip, hook: Math.min(trip, 1 + levels.spreader), yard: 1 + levels.yardSpreader, truck: 1 + levels.truckLoad }
  }

  private join(vehicle: Vehicle): void {
    vehicle.traffic = this.onRoad
    vehicle.shut = this.craneOver
    this.onRoad.push(vehicle)
  }

  // Something the player just bought rises out of the ground.
  private appear(object: THREE.Object3D, announce = true): void {
    if (!this.live) return
    this.pops.push({ object, t: 0, base: object.position.y })
    if (announce) this.onBuilt(new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3()))
  }

  private animate(dt: number): void {
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const pop = this.pops[i]
      pop.t += dt
      const k = Math.min(1, pop.t / POP_TIME)
      const s = k < 1 ? Math.max(0.02, 1 + 2.70158 * (k - 1) ** 3 + 1.70158 * (k - 1) ** 2) : 1
      pop.object.scale.y = s
      pop.object.position.y = GROUND_Y + (pop.base - GROUND_Y) * s
      if (k >= 1) this.pops.splice(i, 1)
    }
  }

  // Keeps the blueprint and the outline in the world in step with what the interface asked for.
  private showPreview(): void {
    const port = this.port
    const built = [this.cranes.length, this.carriers.length, this.gantries.size, this.booths.length, this.dockers.length,
      ...this.ships.map((ship) => ship.model?.id ?? 0)].join()
    const offer = this.wanted
    const site = port.levels.berth + 1
    const key = this.planned && site < BERTH_X.length ? ['plan', this.planned, site].join()
      : offer && port.level(offer) < port.max(offer)
        ? [offer.id, port.where(offer), port.levels[offer.id], port.levels.dredge, built].join() : ''
    if (key !== this.previewKey) {
      this.previewKey = key
      for (const ghost of [...this.ghosts.children, ...this.rims]) discard(ghost, true)
      this.rims = []
      this.spot = null
      if (key.startsWith('plan')) {
        const { group } = yardFixture(this.planned!)
        group.position.x = BERTH_X[site]
        this.ghosts.add(blueprint(group, false))
      } else if (offer && key) this.drawPreview(offer)
      if (offer && key && (offer.id === 'carrier' || offer.id === 'gate' || [...TOWN, ...GOODS].some((u) => u.id === offer.id)) && this.ghosts.children.length) {
        // Things standing well apart have nothing in the middle to point at.
        const box = new THREE.Box3().setFromObject(this.ghosts)
        if (box.max.x - box.min.x < 0.6) this.spot = box.getCenter(new THREE.Vector3())
      }
    }
    const markKey = this.marked ? [JSON.stringify(this.marked), built].join() : ''
    if (markKey !== this.markKey) {
      this.markKey = markKey
      for (const pad of [...this.pads.children, ...this.markRims]) discard(pad, true)
      this.markRims = []
      if (this.marked) this.drawMark(this.marked)
    }
    const mastKey = JSON.stringify([port.contracts, port.homes, port.first, port.cranes])
    if (mastKey !== this.mastKey) {
      this.mastKey = mastKey
      this.masts.clear()
      for (let berth = 0; berth <= port.levels.berth; berth++) {
        const kept = port.contracts.filter((id) => port.home(id) === berth)
        if (!kept.length && port.first !== berth) continue
        const mast = signalMast(kept.map((id) => port.contract(id).hull), port.first === berth)
        mast.position.set(BERTH_X[berth] + MAST.x, QUAY_TOP, MAST.z)
        mast.userData.berth = berth
        this.masts.add(mast)
      }
    }
    pulse(performance.now() / 1000)
  }

  private drawMark(target: Target): void {
    const rim = (object: THREE.Object3D) => this.markRims.push(...outline(object))
    const pad = (x: number, z: number, width: number, depth: number) =>
      this.pads.add(blueprint(rbox(width, 0.014, depth, C.white, x, GROUND_Y + 0.009, z, 0.006), false))
    switch (target.kind) {
      case 'berth':
        for (const crane of this.cranes) if (crane.berth === target.berth) rim(crane.group)
        if (this.fixtures.has(target.berth)) rim(this.fixtures.get(target.berth)!.fixture.group)
        break
      case 'site':
        pad(BERTH_X[target.berth], APRON_Z, BERTH_REACH * 2 - 0.3, 0.4)
        break
      case 'channel':
        for (const ship of this.ships) if (ship.model) rim(ship.model)
        break
      case 'block':
        if (this.gantries.has(target.block)) rim(this.gantries.get(target.block)!.group)
        break
      case 'plot':
        pad(this.yard.blockX(target.block), YARD_SIZE.centerZ, YARD_SIZE.x, YARD_SIZE.z)
        break
      case 'tractors':
        for (const carrier of this.carriers) rim(carrier.group)
        break
      case 'gate':
        for (const lane of this.booths) rim(lane)
        break
      case 'office':
        for (const waiting of this.dockers) rim(waiting)
        break
    }
  }

  private drawPreview(offer: Offer): void {
    const { yard } = this
    const id = offer.id
    const at = this.port.where(offer)
    // Machines show through whatever is in front of them; ground and hulls are big enough not to need it.
    const ghost = (object: THREE.Object3D, overlay = true) => this.ghosts.add(blueprint(object, overlay))
    const mark = (object: THREE.Object3D) => this.rims.push(...outline(object))
    const hullAt = (size: ClassId, x: number, z: number) => {
      const body = shipBody(CLASSES[size])
      body.position.set(x, 0, z)
      ghost(body, false)
    }
    switch (id) {
      case 'berth': {
        const size = deepest(this.port.levels.dredge).id
        hullAt(size, BERTH_X[at], berthZ(CLASSES[size]))
        ghost(new Crane(BERTH_X[at], at, C.white, this.pool, 0, this.reach).group)
        break
      }
      case 'dredge': {
        const size = deepest(this.port.levels.dredge + 1).id
        hullAt(size, BERTH_X[0], berthZ(CLASSES[size]))
        break
      }
      case 'crane':
        ghost(new Crane(this.craneSpot(at), at, C.white, this.pool, 0, this.reach).group)
        break
      case 'carrier': {
        const carrier = new Carrier()
        carrier.place(this.parking(BERTH_X[0], null), APRON_Z)
        ghost(carrier.group)
        break
      }
      case 'yardBlock': {
        if (at < 0) break
        const x = yard.blockX(at)
        ghost(new Gantry(x).group)
        ghost(rbox(YARD_SIZE.x, 0.016, YARD_SIZE.z, C.white, x, GROUND_Y + 0.01, YARD_SIZE.centerZ, 0.006), false)
        break
      }
      case 'stackHeight':
        for (const block of yard.blocks) {
          ghost(rbox(
            YARD_SIZE.x, BOX.h, YARD_SIZE.z, C.white,
            yard.blockX(block), GROUND_Y + BOX.h * (yard.tiers + 0.5), YARD_SIZE.centerZ, 0.012,
          ), false)
        }
        break
      case 'gate':
        ghost(boothAt(this.booths.length, this.boothTier))
        break
      case 'tug':
        for (const ship of this.ships) if (ship.model) mark(ship.model)
        break
      case 'craneSpeed':
      case 'spreader':
        for (const crane of this.cranes) mark(crane.group)
        break
      case 'carrierSpeed':
      case 'trailer':
        for (const carrier of this.carriers) mark(carrier.group)
        break
      case 'yardCrane':
      case 'yardSpreader':
        for (const gantry of this.gantries.values()) mark(gantry.group)
        break
      case 'truckSpeed':
      case 'truckLoad':
        for (const lane of this.booths) mark(lane)
        break
      case 'tools':
        for (const { fixture } of this.fixtures.values()) mark(fixture.group)
        break
      default: {
        const part = this.townPart(id as TownId | GoodsId, this.port.levels[id] + 1)
        if (part) ghost(part)
      }
    }
  }

  // What is in a box that comes in by road, or stood in the yard when the port opened.
  private anyBox = (): number => this.port.paint(CARGO.goods.liveries, random, 'out')

  private paid(task: CraneTask, crane: Crane, colors: number[]): void {
    if (this.opening) return
    const each = task.ship.call!.fee * this.port.appeal * (task.ship.call!.cargo === 'food' ? 1 + this.port.boost('atarazanas') : 1)
    let amount = 0
    let lost = 0
    for (const color of colors) {
      const pays = each * this.port.worthOf(color)
      const risk = wareIn(color)?.risk
      if (risk === 'breaks' && random() < 1 / DROPS.one) lost += pays * DROPS.costs
      else if (risk === 'late') task.ship.held += pays
      else amount += pays
    }
    if (lost) {
      // No accident ever puts a port in debt.
      lost = Math.min(lost, Math.max(0, this.port.money))
      this.game.earn(-lost, this.port)
      this.grossed -= lost
      this.onLoss(crane.hook, lost)
    }
    const own = this.game.fleet.find((vessel) => vessel.id === task.ship.call!.own)
    if (own) own.earned += amount
    this.game.earn(amount, this.port)
    this.port.stats.boxes += colors.length
    this.moved += colors.length
    this.grossed += amount
    if (task.kind === 'unload') this.flow.landed += colors.length
    else this.flow.shipped += colors.length
    if (amount) this.onPay(crane.hook, amount)
  }

  // Records what is in the yard, so a saved port reopens about as full as it was left.
  snapshot(): void {
    this.port.yardImports = this.yard.count('import')
    this.port.yardExports = this.yard.count('export')
    // Work done on a ship of the player's own is kept, so that closing the game does not lose it.
    for (const [berth, keel] of Object.entries(this.port.keels)) {
      const ship = this.ships[Number(berth)]
      if (ship.stage === 'work' && ship.call?.work?.own) keel.done = ship.progress
    }
  }

  update(dt: number): void {
    this.season()
    if (!this.opening) {
      this.port.train(dt)
      this.payClock += dt
      this.port.trade.clock += dt
    }
    if (this.payClock >= PAYDAY) {
      this.payClock -= PAYDAY
      const { wages, retainers } = this.game.payday(this.port)
      this.onPayday(new THREE.Vector3(CREW_ROOM.x + 0.13, GROUND_Y + 0.12, CREW_ROOM.z), wages)
      for (const { berth, amount } of retainers) this.onPay(new THREE.Vector3(BERTH_X[berth], QUAY_TOP + 0.3, -0.1), amount)
    }
    // The roster and the machines are looked over less often, which costs a new machine a moment at most.
    this.glance += dt
    if (!this.hasty || this.glance > 0.24) {
      this.glance = 0
      this.configure()
    }
    if (!this.opening) {
      this.arrivals()
      this.traffic(dt)
    }
    if (!this.held) this.dispatch(dt)

    this.cranes.forEach((crane, i) => {
      const stage = this.ships[crane.berth].stage
      crane.boomUp = stage === 'away' || stage === 'arrive' || stage === 'depart'
      crane.update(dt, this.cranes, i, this.held)
    })
    if (!this.hasty) this.puffClock += dt
    if (this.puffClock > 0.22) {
      this.puffClock = 0
      for (const ship of this.ships) {
        const from = ship.exhaust
        if (from) this.smoke.emit(from)
      }
    }
    this.smoke.update(dt)
    if (!this.held) {
      for (const carrier of this.carriers) this.runCarrier(carrier, dt)
      for (const gantry of this.gantries.values()) gantry.update(dt)
    }
    this.gate(dt)
    for (const truck of this.trucks) truck.update(dt)
    // A barrier lifts for a truck coming up to it and drops behind it.
    for (const { arm, x, z } of this.barriers) {
      const near = this.trucks.some((t) => t.active && Math.abs(t.x - x) < 0.5 && Math.abs(t.z - z) < 0.1)
      arm.rotation.x += ((near ? -1.25 : 0) - arm.rotation.x) * Math.min(1, dt * 7)
    }
    if (!this.opening) this.labour(dt)
    if (!this.hasty) this.yard.sync()
    this.animate(dt)
    if (!this.hasty) this.showPreview()
    this.experience(dt)

    // How busy the port is, for judging whether another line would fit, is a matter of its container berths.
    const { occupied } = this
    this.busy += (occupied / this.port.quays.length - this.busy) * (1 - Math.exp(-dt / BUSY_FADE))
    this.port.busy = this.ships.map((ship, berth) => ship.stage !== 'away'
      || this.queue.some((call) => (call.work ? call.work.yard === this.port.yards[berth] : this.port.home(call.contract) === berth)))
    const slow = Math.exp(-dt / PACE_FADE)
    this.berthTime = this.berthTime * slow + occupied * dt
    this.moved *= slow
    this.grossed *= slow

    const fade = Math.exp(-dt / FADE)
    for (const key of Object.keys(this.lost) as (keyof typeof this.lost)[]) this.lost[key] *= fade
    this.lost.queue += this.queue.length * dt
    // Ships kept waiting while a rush job is in are given the time back: the stake is all that rides on it, and not
    // the run of ships on time as well.
    if (this.port.urgent) for (const call of this.queue) if (!call.urgent) call.arrivedAt += dt
    for (const gantry of this.gantries.values()) this.lost.yardCranes += Math.max(0, gantry.pending - 1) * dt
  }

  // Time at work counts towards a promotion: a crane with a lift on, a tractor on a run, a yard crane with
  // lifts waiting, a gate with trucks in the port.
  private experience(dt: number): void {
    if (this.held || this.opening) return
    const port = this.port
    for (const [machine, worker] of this.hands) {
      const busy = machine instanceof Crane ? machine.task !== null
        : machine instanceof Carrier ? !machine.idle : (machine as Gantry).pending > 0
      if (busy) port.credit(worker, dt)
    }
    if (this.trucks.some((truck) => truck.active)) for (const clerk of port.crew('gate')) port.credit(clerk, dt)
  }

  // A call at a yard for work: the vessel, what the work pays, and a deadline to turn her round by.
  private jobCall(works: Works, job: Job, gangs: number, built: boolean): Call {
    const { names } = WORKS[works]
    return workCall(works, job, gangs, built, names[Math.floor(this.roll() * names.length)], this.game.time)
  }

  // Work for the yards that do something other than containers. A shipyard lays its next keel once the slip
  // is clear, a repair dock is sent a ship when it is free, and the navy and the ferry keep to their own times.
  private jobs(): void {
    const g = this.game
    const port = this.port
    for (const berth of [...this.nextJob.keys()]) if (port.worksAt(berth) === null) this.nextJob.delete(berth)
    for (const berth of port.works) {
      const works = port.yards[berth] as Works
      const def = WORKS[works]
      const ship = this.ships[berth]
      const due = this.nextJob.get(berth)
      if (due === undefined) {
        this.nextJob.set(berth, g.time + 15 + this.roll() * 20)
        continue
      }
      if (g.time < due) continue
      const gangs = Math.max(1, port.crew('fitter', berth).length)
      if (!def.every) {
        if (ship.stage !== 'away') continue
        // A ship ordered for the player's own fleet takes the slip before any customer's.
        const keel = port.keels[berth]
        if (keel) {
          const { design } = keel
          ship.lay({
            name: design.name, ship: design.size, hull: design.hull, unload: 0, load: 0, fee: 0, bonus: 0, window: Infinity,
            arrivedAt: g.time, contract: null, cargo: design.fit,
            work: { yard: 'shipyard', vessel: 'coaster', need: g.shipWork(design), built: true, own: true },
          })
          ship.progress = keel.done
        } else {
          ship.lay(this.jobCall(works, def.jobs[port.products[berth] ?? 0] ?? def.jobs[0], gangs, true))
        }
        this.nextJob.set(berth, Infinity)
        continue
      }
      if (!def.booked && (ship.stage !== 'away' || this.queue.some((call) => call.work?.yard === works))) continue
      this.nextJob.set(berth, g.time + def.every[0] + this.roll() * (def.every[1] - def.every[0]))
      if (this.queue.length >= MAX_QUEUE) {
        // A booked ship that finds no room offshore goes away again, and that is noticed.
        if (def.booked) {
          port.score(false)
          port.stamp(false)
          port.stats.diverted++
        }
        continue
      }
      this.queue.push(this.jobCall(works, def.jobs[Math.floor(this.roll() * def.jobs.length)], gangs, false))
    }
  }

  // The gangs at each yard work on whatever lies there, each at their own pace. A ship lift brings its ship
  // clear of the water first and sets her down afterwards; a hull on the slip is paid for at each quarter.
  private labour(dt: number): void {
    const port = this.port
    for (const berth of port.works) {
      const ship = this.ships[berth]
      const work = ship.stage === 'work' ? ship.call?.work : undefined
      const lifts = port.yards[berth] === 'repair'
      if (work) {
        const due = ship.progress >= work.need
        if (lifts) ship.raise = due ? 0 : LIFT.up
        if (!due && !this.held && (!lifts || ship.lift >= LIFT.up - 1e-3)) {
          const gang = port.crew('fitter', berth)
          ship.progress += gang.reduce((sum, worker) => sum + pace(worker, 'fitter'), 0)
            * (1 + STEP.tools * port.levels.tools) * port.vigour(this.game.time) * dt
          for (const worker of gang) port.credit(worker, dt)
          const stage = Math.min(3, Math.floor(ship.done * 4))
          if (work.built && stage > ship.stagesPaid) {
            ship.stagesPaid = stage
            const sum = Math.round(ship.call!.fee * STAGE_PAY * port.appeal)
            if (sum) {
              this.game.earn(sum, port)
              this.onPay(ship.deck, sum)
            }
          }
        }
      }
      const moving = this.fixtures.get(berth)?.fixture.moving
      if (!moving) continue
      if (lifts) {
        const to = ship.stage === 'away' ? 0 : (ship.lift / LIFT.up - 1) * LIFT.down
        moving.position.y += Math.sign(to - moving.position.y) * Math.min(Math.abs(to - moving.position.y), dt * 0.05)
      } else {
        // The gantry stands over the section being built.
        const to = work ? (ship.done - 0.5) * ship.length : 0
        moving.position.x += Math.sign(to - moving.position.x) * Math.min(Math.abs(to - moving.position.x), dt * 0.2)
      }
    }
  }

  private arrivals(): void {
    const g = this.game
    const port = this.port
    this.jobs()
    for (let i = this.requests.length - 1; i >= 0; i--) if (g.time >= this.requests[i].until) this.requests.splice(i, 1)
    if (g.time >= this.nextAsk) {
      this.nextAsk = g.time + (ASKING.gap[0] + this.roll() * (ASKING.gap[1] - ASKING.gap[0])) / port.callers
      if (this.requests.length < ASKING.most) this.ask()
    }
    if (this.urgent && g.time >= this.urgent.until) this.urgent = null
    this.hurry()
    // The player's own ships come in when their passage is done, and wait at sea if there is no room offshore.
    for (const vessel of g.fleet) {
      if (vessel.at !== port.def.id || vessel.calling || g.time < vessel.due || this.queue.length >= MAX_QUEUE) continue
      vessel.calling = true
      const hold = g.capacity(vessel)
      this.queue.push({
        name: vessel.name, ship: vessel.size, hull: vessel.hull, unload: vessel.aboard, load: hold, fee: g.freight(vessel, port), bonus: 0,
        window: WINDOW.base + WINDOW.perBox * (vessel.aboard + hold) * CARGO[vessel.fit].heft, arrivedAt: g.time, contract: null,
        cargo: vessel.fit, own: vessel.id,
      })
    }
    for (const id of [...this.nextCall.keys()]) {
      if (!port.contracts.includes(id)) this.nextCall.delete(id)
    }
    for (const id of port.contracts) {
      const contract = port.contract(id)
      const due = this.nextCall.get(id)
      if (due === undefined) {
        this.nextCall.set(id, g.time + 4 + random() * 10)
        continue
      }
      if (g.time < due) continue
      this.nextCall.set(id, g.time + port.every(contract) * (0.8 + random() * 0.4))
      if (this.queue.length >= MAX_QUEUE) {
        port.score(false)
        port.stamp(false)
        port.stats.diverted++
        continue
      }
      this.queue.push(callOf(contract, g.time, random))
    }
  }

  // Where a tug stands for a ship that is moving: ahead of her in the channel, or pushing on her
  // seaward side once she has moved in far enough to leave room there.
  private station(ship: Ship, slot: number): Station | null {
    const ahead = ship.length / 2 + 0.45 + 0.5 * slot
    const side = ship.z + ship.beam / 2 + 0.09
    if (ship.stage === 'berth' && side < BLOCK.z1 - 0.12) return { x: ship.x + [0.3, -0.3, 0][slot % 3] * ship.length, z: side, side: true }
    const x = (ship.stage === 'depart' ? ship.x : ship.berthX) + ahead
    // A ship that is leaving is let go as she comes up to the tug quay.
    return x > TUG_QUAY.x - 0.3 ? null : { x, z: LANE_Z, side: false }
  }

  // One ship moves in the channel at a time; departures go first to free a berth.
  private traffic(dt: number): void {
    const port = this.port
    const moving = this.ships.find((ship) => ship.channelBusy) ?? null
    const power = port.levels.tug / Math.max(1, this.tugs.length)
    const passing = this.ships.some((ship) => ship.stage === 'depart' && Math.abs(ship.x - TUG_QUAY.x - 0.5) < ship.length / 2 + 1.2)
    this.tugs.forEach((tug, slot) => tug.update(dt * Math.max(1, power), moving ? this.station(moving, slot) : null, passing, this.water))
    for (const ship of this.ships) {
      const tugs = ship === moving ? this.tugs.filter((tug) => tug.attending).length : 0
      const guided = port.boost('farola') > 1 && (ship.stage === 'arrive' || ship.stage === 'berth') ? 4 / 3 : 1
      if (ship.update(dt, (1 + STEP.tug * tugs * power) * guided) === 'gone') port.stats.ships++
    }
    // The dredger has the channel to itself. It sets off once the last ship under way has cleared it.
    if (this.dredger) {
      if ((this.dredger.started || !this.ships.some((ship) => ship.channelBusy)) && this.dredger.update(dt, this.water)) {
        this.dredger.boat.removeFromParent()
        this.dredger = null
        this.dredged = port.levels.dredge
      }
      return
    }
    // Nothing sets out in a typhoon, and a ship that needs the tide waits for it where she is.
    const next = this.typhoon ? null : this.allot()
    if (this.queue.some((call) => this.ebbed(call)) || this.ships.some((ship) => this.finished(ship) && this.ebbed(ship.call!))) {
      this.lost.tide += dt
    }
    const homed = this.queue.some((call) => !call.work && port.home(call.contract) !== null)
    if (!next && homed && this.free().some((berth) => port.yards[berth] === 'boxes')) this.lost.home += dt
    if (this.ships.some((s) => s.channelBusy)) {
      // Someone is ready to move and cannot.
      if (this.ships.some((ship) => this.finished(ship)) || next) this.lost.channel += dt
      return
    }
    const leaving = this.typhoon ? undefined : this.ships.find((ship) => this.finished(ship) && !this.ebbed(ship.call!))
    if (leaving) {
      // A tug on its way back along the channel has to be past her before she moves out into it.
      if (this.tugs.every((tug) => tug.atHome || tug.x > leaving.x + leaving.length / 2 + 0.2)) this.release(leaving)
      return
    }
    if (next) this.ships[next.berth].dispatch(this.queue.splice(next.call, 1)[0])
  }

  // Open berths with no ship: container berths that have a crane, and yards for other work.
  private free(): number[] {
    return this.ships.map((_, berth) => berth).filter((berth) =>
      berth <= this.port.levels.berth && this.ships[berth].stage === 'away'
      && (this.port.yards[berth] !== 'boxes' || this.cranes.some((c) => c.berth === berth)))
  }

  // The next ship to bring in, and the berth for her. A line with a berth of its own waits for that berth.
  // Any other ship takes a berth that is kept for nobody, or failing that one whose line has no ship waiting.
  private allot(): { call: number; berth: number } | null {
    const port = this.port
    const open = this.free()
    if (!open.length) return null
    const free = open.filter((berth) => port.yards[berth] === 'boxes')
    const homes = this.queue.map((call) => port.home(call.contract))
    const kept = new Set(port.contracts.map((id) => port.home(id)))
    for (let call = 0; call < this.queue.length; call++) {
      if (this.ebbed(this.queue[call])) continue
      // A ship that comes for work goes to a yard that does it, and nowhere else.
      const work = this.queue[call].work
      if (work) {
        const berth = open.find((b) => port.yards[b] === work.yard)
        if (berth !== undefined) return { call, berth }
        continue
      }
      // A rush job takes the clear berth with the most cranes, whoever it is kept for.
      if (this.queue[call].urgent) {
        if (free.length) return { call, berth: [...free].sort((a, b) => port.cranes[b] - port.cranes[a])[0] }
        continue
      }
      const home = homes[call]
      if (home !== null) {
        if (free.includes(home)) return { call, berth: home }
        continue
      }
      const berth = free.find((b) => !kept.has(b)) ?? free.find((b) => !homes.includes(b))
      if (berth !== undefined) return { call, berth }
    }
    return null
  }

  // The berth to set an export down beside. Each line's share of the exports goes to its own berth, and
  // the rest is spread over the berths that are kept for nobody.
  private staging(): number {
    const port = this.port
    const open = 1 + port.levels.berth
    const pick = random()
    const kept = new Set(port.contracts.map((id) => port.home(id)))
    kept.delete(null)
    if (!kept.size) return Math.floor(pick * open)
    const shared = Array.from({ length: open }, (_, berth) => berth).filter((berth) => !kept.has(berth))
    const wanted = new Array<number>(open).fill(0)
    for (const id of port.contracts) {
      const contract = port.contract(id)
      const home = port.home(id)
      const among = home !== null ? [home] : shared.length ? shared : wanted.map((_, berth) => berth)
      for (const berth of among) wanted[berth] += contract.load / port.every(contract) / among.length
    }
    let left = pick * wanted.reduce((sum, w) => sum + w, 0)
    return Math.max(0, wanted.findIndex((w) => (left -= w) < 0))
  }

  // Unloaded, loaded (or out of exports to wait for) and with no crane still over her.
  private finished(ship: Ship): boolean {
    // A ship in for work is done when the work is, and once a lift has set her back in the water.
    const work = ship.call?.work
    if (work) return ship.stage === 'work' && ship.progress >= work.need && (work.built === true || ship.lift < 1e-3)
    if (ship.stage !== 'work' || ship.importsLeft > 0 || ship.pendingLoads > 0) return false
    if (this.cranes.some((c) => c.task?.ship === ship || (c.next && this.ships[c.berth] === ship))) return false
    return ship.loaded >= ship.loadTarget || ship.starved > SAIL.starve
  }

  // A ship is judged, and its bonus paid, as it lets go of the quay.
  private release(ship: Ship): void {
    const g = this.game
    const call = ship.call!
    const used = (g.time - call.arrivedAt) / call.window
    const onTime = used <= 1
    const reward = this.port.reward(call.bonus, used)
    const ovation = onTime && reward.sum > 0 ? this.port.ovation : 1
    if (ovation > 1) {
      reward.sum *= ovation
      reward.note = `La Malagueta ×${ovation}`
    }
    // A ship that came for work pays for it as she leaves: the whole price, or what the stage payments left.
    const fee = call.work ? Math.round(call.fee * (1 - ship.stagesPaid * STAGE_PAY) * this.port.appeal) : 0
    if (fee) g.earn(fee, this.port)
    const own = g.fleet.find((vessel) => vessel.id === call.own)
    // What was to be paid for only if she left on time.
    const fresh = onTime ? Math.round(ship.held) : 0
    const spoilt = !onTime && ship.held > 0
    if (fresh) {
      g.earn(fresh, this.port)
      this.grossed += fresh
      if (own) own.earned += fresh
    }
    if (onTime) {
      g.earn(reward.sum, this.port)
      if (!call.work) this.grossed += reward.sum
      this.port.stats.best = Math.max(this.port.stats.best, reward.sum)
    }
    // Where the lines run to the minute, a late ship costs the port a share of the bonus she did not earn.
    const fine = !onTime && !call.work ? Math.round((call.bonus * (this.port.def.rules?.fine ?? 0)) / 10) * 10 : 0
    if (fine) g.earn(-fine, this.port)
    const won = call.urgent ? g.settleUp(this.port, call, onTime) : 0
    if (call.contract) this.port.last[call.contract] = { used, paid: onTime ? reward.sum : -fine }
    // A ship built for the player joins the fleet as she leaves the slip; one of the fleet goes back to sea.
    const keel = call.work?.own ? this.port.keels[this.ships.indexOf(ship)] : undefined
    if (keel) {
      g.commission(this.port, keel.design)
      delete this.port.keels[this.ships.indexOf(ship)]
    }
    if (own) {
      this.onVoyage(ship.deck, g.putToSea(own, this.port, ship.loaded))
    }
    if (call.work) {
      this.port.stats.jobs++
      // The slip is cleared before the next keel is laid; a dock is sent its next ship after a while.
      const berth = this.ships.indexOf(ship)
      if (!WORKS[call.work.yard].booked) this.nextJob.set(berth, g.time + (call.work.built ? 25 : 40 + this.roll() * 60))
    }
    // A late ship that is let off leaves the port's good name, its run and its stamps as they were.
    const pardoned = !onTime && this.port.pardon(g.time)
    if (pardoned) this.port.stats.late++
    else this.port.score(onTime)
    if (fee && !onTime) this.onPay(ship.deck, fee)
    const note = !call.urgent ? (onTime ? reward.note : spoilt ? 'Cargo spoilt' : '') : onTime ? `Rush ×${call.urgent.times}` : 'Stake lost'
    const permit = !pardoned && this.port.stamp(onTime)
    this.onDeparture(ship.deck, (won || (onTime ? reward.sum : -fine) + fee) + fresh, onTime, permit, pardoned && !call.urgent && !spoilt ? 'Late, but forgiven' : note)
    ship.castOff()
  }

  // The idle tractor with the shortest drive to a quay crane at x.
  private idleCarrier(x: number): Carrier | null {
    let best: Carrier | null = null
    let least = Infinity
    for (const carrier of this.carriers) {
      if (!carrier.idle || !carrier.manned) continue
      const far = carrier.distanceTo({ x, place: 'quay' })
      if (far < least) {
        least = far
        best = carrier
      }
    }
    return best
  }

  private dispatch(dt: number): void {
    // Tractors are handed out crane by crane, so the cranes of the berth that comes first are served first.
    const first = this.port.first
    const order = this.cranes.map((_, i) => i).sort((a, b) =>
      Number(this.cranes[b].berth === first) - Number(this.cranes[a].berth === first) || a - b)
    for (const i of order) this.work(this.cranes[i], i, dt)
  }

  private work(crane: Crane, i: number, dt: number): void {
    {
      const ship = this.ships[crane.berth]
      if (ship.stage !== 'work' || (!crane.manned && !crane.task && !crane.next)) return
      // Something heavy on the hook slows the whole lift.
      const weight = (colors: number[]) => Math.max(CARGO[ship.call!.cargo].heft, colors.some((color) => wareIn(color)?.risk === 'heavy') ? HEFTY : 1)
      const reachable = (x: number) => crane.canStart(x, this.cranes, i)

      if (crane.task) {
        this.lost.working += dt
        const task = crane.task
        if (task.kind === 'unload' && !task.carrier) {
          const carrier = this.summon(task.x)
          const count = task.picks.reduce((sum, pick) => sum + pick.count, 0)
          const slots = carrier ? this.yard.reserveSlots('import', count, this.haul(task.x), this.bayOpen(carrier)) : null
          if (carrier && slots) {
            const stackX = this.yard.colX(slots[0].col)
            task.carrier = carrier
            this.assign(carrier, task.x, stackX)
            carrier.fetchImport(task.x, slots, stackX)
          } else if (crane.waitingForCarrier) {
            if (carrier) this.lost.yard += dt
            else this.lost.tractors += dt
          }
        } else if (crane.waitingForCarrier) {
          this.lost.tractors += dt
        }
        this.callAhead(crane, ship)
        return
      }

      const unload = ship.nextUnload(crane.zone[0], crane.zone[1], reachable) ?? ship.nextUnload(0, 1, reachable)
      if (unload !== null) {
        const { trip, hook } = this.capacity
        const picks = this.bay(ship, unload, trip, hook, (col) => ship.importsOn(col))
        crane.start({ kind: 'unload', ship, picks, x: ship.colX(unload), carrier: null, heft: weight(picks.flatMap(({ col, count }) => ship.topmost(col, count))) })
        return
      }
      crane.wants = null
      if (!crane.next && ship.loaded + ship.pendingLoads >= ship.loadTarget) return
      const load = ship.nextLoad(crane.zone[0], crane.zone[1], reachable) ?? ship.nextLoad(0, 1, reachable)
      if (load === null) return
      const x = ship.colX(load)
      crane.wants = x
      if (crane.next) {
        // What was called up ahead is here, or on its way: to the crane with it as soon as the bay is clear. One that
        // had more aboard than the last bay had room for is under the crane already.
        const next = crane.next
        if (!(next.holding || next.ready) || !this.clear(x, next)) {
          this.lost.tractors += dt
          return
        }
        const picks = this.bay(ship, load, next.cargo.length, this.capacity.hook, (col) => ship.roomOn(col))
        this.claims.set(next, [{ x, place: 'quay' }])
        next.bring(x)
        crane.start({ kind: 'load', ship, picks, x, carrier: next, heft: weight(next.cargo.map((box) => box.userData.color as number)) })
        if (picks.reduce((sum, { count }) => sum + count, 0) === next.cargo.length) crane.next = null
        return
      }
      const carrier = this.summon(x)
      const { trip, hook } = this.capacity
      const space = Math.min(trip, ship.loadTarget - ship.loaded - ship.pendingLoads)
      const room = this.bay(ship, load, space, hook, (col) => ship.roomOn(col)).reduce((sum, { count }) => sum + count, 0)
      const found = carrier ? this.yard.reserveBoxes('export', room, this.haul(x), Infinity, this.bayOpen(carrier)) : null
      if (!carrier) {
        this.lost.tractors += dt
        return
      }
      if (!found) {
        this.lost.exports += dt
        if (ship.pendingLoads === 0) ship.starved += dt
        return
      }
      ship.starved = 0
      ship.pendingLoads += found.length
      const stackX = this.yard.colX(found[0].ref.col)
      this.assign(carrier, x, stackX)
      carrier.fetchExport(x, found, stackX)
      crane.start({ kind: 'load', ship, picks: this.bay(ship, load, found.length, hook, (col) => ship.roomOn(col)), x, carrier, heft: weight(found.map(({ box }) => box.color)) })
    }
  }

  // Sends a tractor for the next exports while the crane is still busy, where the port plans that far ahead.
  private callAhead(crane: Crane, ship: Ship): void {
    if (!this.port.levels.dispatch || crane.next || ship.importsLeft > 0) return
    // Not while another crane over her still holds a box with no tractor coming for it. With the last tractor sent for exports the two
    // would wait for each other for good: this crane for the other to move out of its way, and the other for the tractor.
    if (this.cranes.some(({ task }) => task?.ship === ship && task.kind === 'unload' && !task.carrier)) return
    const count = Math.min(this.capacity.trip, ship.loadTarget - ship.loaded - ship.pendingLoads)
    if (count <= 0) return
    const carrier = this.idleCarrier(crane.x)
    const found = carrier && this.yard.reserveBoxes('export', count, this.haul(crane.x), Infinity, this.bayOpen(carrier))
    if (!carrier || !found) return
    ship.pendingLoads += found.length
    const stackX = this.yard.colX(found[0].ref.col)
    this.resting.delete(carrier)
    this.claims.set(carrier, [{ x: stackX, place: 'bay' }])
    carrier.fetchExport(null, found, stackX)
    crane.next = carrier
  }

  // The lifts that fill one tractor: so many boxes in all, from the stack picked and then from others across the same
  // bay, with no more on the hook at once than it can take. `has` is how many a stack can give or has room for.
  private bay(ship: Ship, col: number, trip: number, hook: number, has: (col: number) => number): Pick[] {
    const picks: Pick[] = []
    let left = trip
    for (const from of [col, ...ship.abreast(col).sort((a, b) => has(b) - has(a))]) {
      for (let here = has(from); here > 0 && left > 0;) {
        const count = Math.min(here, left, hook)
        picks.push({ col: from, count })
        here -= count
        left -= count
      }
    }
    return picks
  }

  private craneOver = (x: number): boolean => this.cranes.some((crane) => Math.abs(crane.x - x) < CRANE_REACH)

  // How far a tractor working a quay crane at x has to drive to each column of the yard and back.
  private haul(x: number): (col: number) => number {
    return (col) => tour(x, this.yard.colX(col), this.craneOver)
  }

  private near(x: number): (col: number) => number {
    return (col) => Math.abs(this.yard.colX(col) - x)
  }

  // Whether a vehicle could pull in beside a column of the yard and be served there: the bay has to be
  // free and the block's crane has to have someone on it.
  private bayOpen(by: Vehicle | null): (col: number) => boolean {
    return (col) => !this.unworked.has(this.yard.blockOf(col)) && !this.taken({ x: this.yard.colX(col), place: 'bay' }, by)
  }

  private lift(col: number, lifts: Lift[]): void {
    for (const lift of lifts) this.gantries.get(this.yard.blockOf(col))!.request(lift)
  }

  // Off a vehicle and onto the stacks: a lift for every few boxes bound for the same stack.
  private stow(vehicle: Carrier | Truck, slots: StackRef[], kind: 'import' | 'export', emptied: () => void, done: () => void): Lift[] {
    const { yard } = this
    const hook = this.capacity.yard
    const lifts: { slot: StackRef; count: number }[] = []
    for (const slot of slots) {
      const last = lifts.at(-1)
      if (last && last.slot.row === slot.row && last.count < hook) last.count++
      else lifts.push({ slot, count: 1 })
    }
    return lifts.map(({ slot, count }, i) => ({
      from: () => vehicle.deckWorld(vehicle.cargo.length - 1),
      to: () => yard.slotPos(slot, yard.height(slot) + count - 1),
      dig: () => 0,
      pick: () => {
        const meshes = vehicle.unmount(count)
        if (i === lifts.length - 1) emptied()
        return meshes
      },
      drop: (meshes) => {
        for (const mesh of [...meshes].reverse()) {
          // How long an import waits for its truck depends on what is in it.
          const [soonest, latest] = CARGO[(mesh.userData.cargo as CargoId | undefined) ?? 'goods'].dwell
          const slow = this.port.def.rules?.dwell ?? 1
          const ready = kind === 'import' ? this.game.time + (soonest + random() * (latest - soonest)) * slow : 0
          yard.deposit(slot, mesh.userData.color as number, kind, ready)
          this.pool.release(mesh)
        }
        if (i === lifts.length - 1) done()
      },
    }))
  }

  // Out of the stacks and onto a vehicle: a lift for every few boxes that lie one on another.
  private fetch(vehicle: Carrier | Truck, picks: Stored[], done: () => void): Lift[] {
    const { yard } = this
    const hook = this.capacity.yard
    const lifts: Stored[][] = []
    for (const pick of picks) {
      const last = lifts.at(-1)
      if (last && last.length < hook && last[0].ref.row === pick.ref.row
        && yard.above(pick.ref, pick.box) === yard.above(last.at(-1)!.ref, last.at(-1)!.box) + 1) last.push(pick)
      else lifts.push([pick])
    }
    return lifts.map((group, i) => ({
      from: () => yard.posOf(group[0].ref, group[0].box),
      to: () => vehicle.deckWorld(vehicle.cargo.length + group.length - 1),
      dig: () => YARD_LIFT.dig * yard.above(group[0].ref, group[0].box),
      pick: () => group.map(({ ref, box }) => {
        yard.extract(ref, box)
        return this.pool.get(box.color)
      }),
      drop: (meshes) => {
        for (const mesh of [...meshes].reverse()) vehicle.mount(mesh)
        if (i === lifts.length - 1) done()
      },
    }))
  }

  private runCarrier(carrier: Carrier, dt: number): void {
    // Done, and nothing new for it yet: off to the idle strip.
    if (carrier.idle && !this.resting.has(carrier)) this.park(carrier)
    if (!carrier.advance(dt)) return
    const job = carrier.job!
    if (job.kind === 'import') this.lift(job.slots[0].col, this.stow(carrier, job.slots, 'import', () => carrier.finish(), () => {}))
    else this.lift(job.picks[0].ref.col, this.fetch(carrier, job.picks, () => carrier.toApron()))
  }

  private gate(dt: number): void {
    const g = this.game
    const port = this.port
    // A lane works only with a clerk in its booth, and at the clerk's pace.
    const clerks = port.crew('gate')
    const lanes = clerks.length
    // Customs can slow the gate, and so can the road: in the rush only some of the trucks get through.
    const slow = (g.time < port.gateSlowUntil ? 2 : 1) / (this.rush ? port.def.rules!.rush!.crawl : 1)
    this.gateClock += dt
    if (!lanes || this.gateClock < (GATE_INTERVAL * slow) / this.hustle / port.vigour(g.time) / clerks.reduce((sum, clerk) => sum + pace(clerk, 'gate'), 0)) return
    if (this.trucks.filter((t) => t.active).length >= lanes * ROLL.perLane) return

    let wanted = 0
    for (const id of port.contracts) wanted += port.contract(id).load * 1.5
    for (const call of this.queue) wanted += call.load
    // The player's own ships that trade here need their exports waiting too.
    for (const vessel of g.fleet) if (vessel.home === port.def.id || vessel.away === port.def.id) wanted += g.capacity(vessel) * 1.2
    wanted = Math.min(wanted, this.yard.capacity * 0.4)
    const needExport = this.yard.count('export') + this.exportsInbound < wanted
    // The road in from town has to be clear where a truck would appear.
    if (this.trucks.some((t) => t.active && t.x > TRUCK_SPAWN_X - 0.6 && Math.abs(t.z - TOWN_IN_Z) < 0.05)) return
    const berthX = BERTH_X[this.staging()]
    const open = this.bayOpen(null)
    const { truck } = this.capacity
    const drop = needExport ? this.yard.reserveSlots('export', truck, this.near(berthX), open) : null
    const pick = this.yard.reserveBoxes('import', truck, this.near(drop ? this.yard.colX(drop[0].col) : GATE_STOP_X), g.time, open)
    if (!drop && !pick) return
    this.gateClock = 0
    this.sendTruck(drop, pick, this.truckSerial++ % lanes)
  }

  // How many times faster than the first ones trucks drive, and are dealt with at the gate.
  private get hustle(): number {
    return 1 + STEP.truck * this.port.levels.truckSpeed
  }

  private sendTruck(drop: StackRef[] | null, pick: Stored[] | null, lane: number): void {
    const tier = tierOf(this.port.levels.truckSpeed, RIGS)
    let truck = this.trucks.find((t) => !t.active)
    if (!truck) {
      truck = new Truck()
      this.join(truck)
      this.trucks.push(truck)
      this.roadside.add(truck.group)
    }
    const t = truck
    t.restyle(tier)
    const yard = this.yard
    const bay = (col: number): Spot => ({ x: yard.colX(col), place: 'bay' })
    this.claims.set(t, [...(drop ? [bay(drop[0].col)] : []), ...(pick ? [bay(pick[0].ref.col)] : [])])
    // Ask the block's yard crane for a lift, then wait until it is done.
    const lifted = (col: number, make: (done: () => void) => Lift[]) => {
      let state = 0
      return () => {
        if (state === 0) {
          state = 1
          this.lift(col, make(() => (state = 2)))
        }
        return state === 2
      }
    }
    t.speed = ROLL.lorry * this.hustle
    t.place(TRUCK_SPAWN_X, TOWN_IN_Z, Math.PI)
    const stopX = GATE_STOP_X + BOOTH_STOP - lane * BOOTH_PITCH
    const steps = [
      // It waits back from the junction until it can turn in through the gate in one go,
      // so that it never stands in the way of trucks coming out.
      t.trip(() => t.follow([
        { x: GATE_X + 0.7, z: TOWN_IN_Z }, { x: GATE_X, z: TOWN_IN_Z, chain: true }, { x: GATE_X, z: BAY_Z }, { x: stopX, z: BAY_Z },
      ])),
      t.wait(() => ROLL.booth / this.hustle),
    ]
    if (drop) {
      for (const _ of drop) t.mount(this.pool.get(this.anyBox()))
      this.exportsInbound += drop.length
      steps.push(
        t.trip(() => t.go(bay(drop[0].col))),
        lifted(drop[0].col, (done) => this.stow(t, drop, 'export', () => {}, () => {
          this.exportsInbound -= drop.length
          this.flow.gateIn += drop.length
          done()
        })),
      )
    }
    if (pick) {
      steps.push(
        t.trip(() => t.go(bay(pick[0].ref.col))),
        lifted(pick[0].ref.col, (done) => this.fetch(t, pick, done)),
      )
    }
    steps.push(
      t.trip(() => {
        this.claims.delete(t)
        t.leave()
      }),
      () => {
        this.flow.gateOut += t.cargo.length
        for (const mesh of t.unmount(t.cargo.length)) this.pool.release(mesh)
        this.port.stats.trucks++
        return true
      },
    )
    t.run(steps)
  }
}
