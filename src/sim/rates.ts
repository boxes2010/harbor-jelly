// How long each job in a port takes, from the speeds and distances the machines themselves go by (`motion.ts`, `layout.ts`). Nothing here is
// measured: a crane's lift is so far across, so far down and a grip, and every part of that is known. What cannot be known this way, how
// much they get in each other's way, is in `outlook.ts`.
import { BOX } from '../kit'
import { GRIP as QUAY_GRIP, CRANE_GAP } from './crane'
import { CARRY_Y } from './gantry'
import {
  APRON_Z, BAY_PITCH, BAY_Z, BERTH_X, CLASSES, GATE_STOP_X, LANE_EAST, LANE_WEST, OFF_EAST, OFF_WEST, ROW_PITCH, TRUCK_SPAWN_X, VEHICLE_BOX_Y,
  GROUND_Y, deckOf, deepest, type ClassId,
} from './layout'
import { QUAY, ROLL, SAIL, YARD_LIFT, glideTime } from './motion'
import { seeded } from './random'
import { CLEAR, berthZ } from './ship'
import { OPEN_ROAD, drives } from './vehicles'
import { YARD, blockCenter } from './yard'

const sum = (list: number[]) => list.reduce((total, one) => total + one, 0)
const mean = (list: number[]) => sum(list) / Math.max(1, list.length)
// Every step of a job ends on a tick of the clock, half a tick late on average.
const LATE = 0.025

// How much taller than the first ones the quay cranes have to stand, for the ships that call and the boxes on the hook.
export function riseOf(levels: { dredge: number; spreader: number }): number {
  const ship = deepest(levels.dredge)
  return Math.max(0, Math.round((deckOf(ship) + ship.tiers * BOX.h + BOX.h * (1 + levels.spreader) + 0.03 - QUAY.top) * 100) / 100)
}

// How many handfuls of up to `size` it takes on average to clear a heap that holds `heap` boxes on average, when they fall where they will.
export function handfuls(heap: number, size: number): number {
  if (heap > 40) return heap / size + 0.5 * (1 - 1 / size)
  let [odds, all] = [Math.exp(-heap), 0]
  for (let n = 1; n < heap * 3 + 12; n++) {
    odds *= heap / n
    all += odds * Math.ceil(n / size)
  }
  return all
}

// One ship's cargo as the cranes find it: how many tractor loads and lifts it makes each way.
export interface Cargo { trips: [off: number, on: number]; lifts: [off: number, on: number] }
export function cargo(size: ClassId, unload: number, load: number, trip: number, hook: number): Cargo {
  const { bays, rows, tiers } = CLASSES[size]
  const stacks = bays * rows
  const off = bays * handfuls(unload / bays, trip)
  // Boxes for other ports leave a stack half the room it might have.
  const free = Math.max(1, (tiers + unload / stacks) / 2)
  const on = Math.ceil(load / trip)
  return {
    trips: [off, on], lifts: [Math.max(off, stacks * handfuls(unload / stacks, hook)), Math.max(on, load / Math.min(hook, free))],
  }
}

// How many of a berth's cranes are at work on a ship at once. They must stand `CRANE_GAP` apart, so on a short ship one of them has often
// nowhere to go. Each takes a bay in its own part of the ship, or any other it can reach, as `Terminal.work` has it: that is played through
// here with nothing but bays, once for every size of ship.
const teams = new Map<string, number>()
export function atWork(size: ClassId, cranes: number): number {
  if (cranes < 2) return 1
  const key = `${size} ${cranes}`
  const known = teams.get(key)
  if (known) return known
  const roll = seeded(cranes)
  const { bays } = CLASSES[size]
  const at: (number | null)[] = Array.from({ length: cranes }, () => null)
  const until = at.map(() => 0)
  let busy = 0
  const turns = 3000
  for (let turn = 0; turn < turns; turn++) {
    at.forEach((bay, k) => { if (bay !== null && turn >= until[k]) at[k] = null })
    at.forEach((bay, k) => {
      if (bay !== null) return
      const free = Array.from({ length: bays }, (_, n) => n).filter((n) => at.every((other, j) =>
        other === null || j === k || (j < k ? n - other : other - n) * BAY_PITCH >= Math.abs(j - k) * CRANE_GAP - 1e-6))
      const own = free.filter((n) => n >= Math.round((k / cranes) * bays) && n < Math.round(((k + 1) / cranes) * bays))
      const from = own.length ? own : free
      if (!from.length) return
      at[k] = from[Math.floor(roll() * from.length)]
      until[k] = turn + 7 + Math.floor(roll() * 7)
    })
    busy += at.filter((bay) => bay !== null).length
  }
  teams.set(key, busy / turns)
  return busy / turns
}

// A quay crane over a ship of this size, in seconds: from the quay to a box aboard and back up, across, down on a tractor and up again, and
// along the ship to the next bay.
export interface Reach { fetch: number; across: number; set: number; along: number }
export function quayLift(size: ClassId, unload: number, rise: number, speed: number, heft: number, cranes: number): Reach {
  const ship = CLASSES[size]
  const brisk = Math.max(1, speed / QUAY.usual)
  const top = QUAY.top + rise
  const down = (to: number) => glideTime(QUAY, top - to, (QUAY.hoist * speed) / heft, brisk) + LATE
  const across = mean(Array.from({ length: ship.rows }, (_, row) =>
    glideTime(QUAY, berthZ(ship) + (row - (ship.rows - 1) / 2) * ROW_PITCH - APRON_Z, (QUAY.trolley * speed) / heft, brisk))) + LATE
  const each = unload / (ship.bays * ship.rows)
  const aboard = down(deckOf(ship) + BOX.h * Math.max(0.5, (ship.tiers - each) / 2 + each / 2) + QUAY_GRIP)
  const grip = QUAY.grip / brisk + LATE
  const n = Math.max(1, ship.bays / cranes)
  return {
    fetch: 2 * aboard + grip, across, set: 2 * down(VEHICLE_BOX_Y + QUAY_GRIP) + grip,
    along: glideTime(QUAY, ((n * n - 1) / (3 * n)) * BAY_PITCH, QUAY.run * speed, brisk),
  }
}

// A yard crane over its block: seconds to get a box off a tractor (`clear`, when the tractor may go) and into the stacks, and to get one out,
// so many boxes above it put aside first.
export interface Stow { clear: number; store: number; fetch: number; done: number }
export function yardLift(speed: number, tiers: number, extra: number, dig: number, row: number): Stow {
  const brisk = Math.max(1, speed / YARD_LIFT.usual)
  const carry = CARRY_Y + extra
  const down = (to: number) => glideTime(YARD_LIFT, carry - to, YARD_LIFT.hoist * speed, brisk) + LATE
  const n = YARD.blockCols
  const over = Math.max(
    glideTime(YARD_LIFT, ((n * n - 1) / (3 * n)) * YARD.colPitch, YARD_LIFT.run * speed, brisk),
    glideTime(YARD_LIFT, BAY_Z - (YARD.rowZ0 - row * YARD.rowPitch), YARD_LIFT.trolley * speed, brisk)) + LATE
  const cross = glideTime(YARD_LIFT, BAY_Z - (YARD.rowZ0 - row * YARD.rowPitch), YARD_LIFT.trolley * speed, brisk) + LATE
  const [bed, stack] = [down(VEHICLE_BOX_Y + QUAY_GRIP), down(GROUND_Y + (BOX.h * tiers) / 2 + QUAY_GRIP)]
  const clear = over + bed + LATE
  const fetch = over + stack + (YARD_LIFT.dig * dig) / brisk + stack + cross + bed
  return { clear, store: clear + bed + cross + 2 * stack, fetch, done: fetch + bed }
}

// How far tractors drive between a berth and the stacks, there and back. The nearest blocks are used most: `near` is how much
// farther another has to be before it is used a good deal less.
export function hauls(berth: number, blocks: number[], cranes: number[], near: number): [out: number, back: number] {
  const over = cranes.flatMap((count, at) => Array.from({ length: count }, (_, k) => BERTH_X[at] + (k - (count - 1) / 2) * CRANE_GAP))
  const shut = (x: number) => over.some((crane) => Math.abs(crane - x) < 0.34)
  const ways = blocks.flatMap((block) => [-0.35, 0.35].map((side) => drives(BERTH_X[berth], blockCenter(block) + side, shut)))
  const least = Math.min(...ways.map(([out, back]) => out + back))
  const odds = ways.map(([out, back]) => Math.exp((least - out - back) / near))
  const all = sum(odds)
  return [sum(ways.map(([out], k) => out * odds[k])) / all, sum(ways.map(([, back], k) => back * odds[k])) / all]
}

// A ship's own time at a berth without a hand laid on her, seconds: coming in and moving to the quay, then from the quay
// until the berth is free and, sooner, until the channel is clear for the next.
export function passage(berth: number): { come: number; out: number; clear: number } {
  const run = CLEAR - BERTH_X[berth]
  const out = (to: number) => (Math.sqrt((to - BERTH_X[berth]) / run) * run) / SAIL.cruise
  const come = SAIL.settle + (BERTH_X[berth] - OFF_WEST) / SAIL.speed + SAIL.side
  return { come, out: out(OFF_EAST), clear: out(BERTH_X[0] + 3.2) }
}

// How long a lorry is about: in from the far end of the town, past its booth, to the stacks and out again, with the yard crane's work on it.
export function lorryTime(blocks: number[], hustle: number, work: number): number {
  const speed = ROLL.lorry * hustle
  const inside = mean(blocks.map((block) => GATE_STOP_X - blockCenter(block)))
  const town = TRUCK_SPAWN_X - OPEN_ROAD
  return (2 * town) / ROLL.open / speed + (2 * (OPEN_ROAD - GATE_STOP_X + inside) + 2 * (LANE_EAST - LANE_WEST) + 0.5) / speed + ROLL.booth / hustle + work
}
