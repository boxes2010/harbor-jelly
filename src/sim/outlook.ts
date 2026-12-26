// What a port comes to in the long run, worked out from what it has and not by running it: how many ships are likely to lie at the
// berths, how long each stays, how many wait offshore and what it all brings in. A few thousand sums, so fifty ports cost nothing.
//
// The laws are these. A crane works through one tractor load at a time, and waits for the tractor where it has to. All the ships together have
// to share the tractors, the yard cranes, the places beside the stacks and the room in the yard, and the slowest of these sets the
// pace. As many boxes lie in the yard as are landed in the time each waits there. As many berths are taken as ships come in the time each
// stays. How long each single job takes is known exactly (`rates.ts`). What is left over, how things get in each other's way, are
// the few numbers in `FIT`. They were found by running ordinary ports of every size without a window, and hold as well for ports nobody would
// build, which were not used to find them: `test/quiet.test.ts` checks some of both.
import { DAY } from './clock'
import { pace, type Trade } from './crew'
import {
  CARGO, GATE_INTERVAL, MAX_QUEUE, PACE, STEP, STREAK, WORKS, type CargoId, type Contract, type Game, type Port, type Rules, type Works,
} from './game'
import { BOX } from '../kit'
import { CLASSES, type ClassId } from './layout'
import { ROLL, SAIL } from './motion'
import { atWork, cargo, hauls, lorryTime, passage, quayLift, riseOf, yardLift, type Reach, type Stow } from './rates'
import { YARD } from './yard'

export const FIT = {
  // How much farther a block has to be before tractors use it a good deal less, and how much longer than the drive itself traffic makes it.
  near: 0.958, jam: 0.06,
  // Boxes put aside for every one that is fetched, for each box the stacks are high on average, and how many vehicles find a place at once
  // beside a block.
  dig: 0.12, bays: 2.615,
  // How much the slowest link counts over the rest.
  sharp: 6.147,
  // The part of the way that tugs are at her side.
  tug: 0.661,
  // How evenly the berths fill; how rare a queue is while there are berths enough, most of all with one line, which keeps to its
  // timetable; and how full the queue gets, and how soon, when there are not.
  even: 1.428, lone: 1.707, orderly: 23.269, brim: 1.389, spill: 2.72,
  // How far the time a ship takes strays from the usual, as a share of it.
  stray: 0.167,
}

// One line's ships, on average.
export interface Trip {
  line: Contract
  // Ships a second, seconds each is at a berth, and the share of them that leaves in time.
  often: number
  stay: number
  onTime: number
}

export interface Outlook {
  // What comes in a second, the company's cut and wages still in it. The player's own ships are paid for one by one, and not counted.
  pays: number
  boxes: number
  // Ships a second that leave in time, that leave late, and that find no room and turn away.
  prompt: number
  late: number
  diverted: number
  trips: Trip[]
  // How likely it is that so many container ships are here, waiting ones counted in: none, one, two…
  crowd: number[]
  berths: number
  queue: number
  // Seconds until the next berth comes free, on average, when all are taken.
  turn: number
  // Seconds to come and go, and for each box of a cargo.
  moor: number
  each: Record<CargoId, number>
  imports: number
  exports: number
  // Boxes a second that are landed and not collected because the gate cannot keep up, and how many the yard has room for.
  piling: number
  space: number
  // The share of their time that hands have something to do.
  busy: number
  // For each yard of another kind: gang-seconds a second, the share of the time a ship is there, and money a second.
  yards: { berth: number; works: Works; speed: number; taken: number; pays: number }[]
}

const sum = (list: number[]) => list.reduce((total, one) => total + one, 0)

// How likely each number of ships is. `press` sets how the berths fill, and `line` how much rarer each further ship offshore is.
function crowdOf(press: number, line: number, berths: number, even: number): number[] {
  const logs = [0]
  for (let n = 1; n <= berths + MAX_QUEUE; n++) logs.push(logs[n - 1] + (n > berths ? line : even * Math.log(Math.max(press, 1e-6) / n)))
  const most = Math.max(...logs)
  const odds = logs.map((log) => Math.exp(log - most))
  const all = sum(odds)
  return odds.map((odd) => odd / all)
}
const taken = (crowd: number[], berths: number) => sum(crowd.map((odd, n) => odd * Math.min(n, berths)))

// The same for `load` berths' worth of work: as many berths are taken on average as that comes to, as far as there is room. Ships that
// keep to their timetable hardly ever meet until there is nearly more work than berths, and then the queue fills up.
function settle(load: number, berths: number, even: number, orderly: number): number[] {
  const full = 0.99 * berths
  const over = Math.log(load / berths)
  const line = Math.min(FIT.brim, over * (over < 0 ? orderly : FIT.spill))
  let [low, high] = [-6, 6]
  for (let k = 0; k < 16; k++) {
    const middle = (low + high) / 2
    if (taken(crowdOf(Math.exp(middle), line, berths, even), berths) < Math.min(load, full)) low = middle
    else high = middle
  }
  return crowdOf(Math.exp(high), line, berths, even)
}

// The chance that something usually `usual` long takes less than `limit`.
function within(limit: number, usual: number): number {
  const z = Math.log(limit / usual) / FIT.stray
  return 1 / (1 + Math.exp(-1.7 * z))
}

// `stock` is how many imports lie in the yard now. It matters only where the gate is too slow: until the yard is full nobody notices.
export function outlook(game: Game, port: Port, stock = port.yardImports): Outlook {
  const { levels } = port
  const rules: Partial<Rules> = port.def.rules ?? {}
  const hands = (trade: Trade) => port.workers.filter((worker) => worker.post?.trade === trade)
  const skill = (trade: Trade) => {
    const crew = hands(trade)
    return crew.length ? sum(crew.map((worker) => pace(worker, trade))) / crew.length : 1
  }
  // By day and by night, and the time typhoons take.
  const vigour = sum(Array.from({ length: 24 }, (_, hour) => port.vigour((hour / 24) * DAY))) / 24
  const blown = rules.typhoon ? rules.typhoon.blow / (rules.typhoon.blow + sum(rules.typhoon.every) / 2) : 0
  const go = vigour * (1 - blown)
  const crane = (1 + STEP.crane * levels.craneSpeed) * skill('crane') * go
  const tractor = 1.4 * (1 + STEP.tractor * levels.carrierSpeed) * skill('tractor') * go
  const gantry = (1 + STEP.yard * levels.yardCrane) * skill('yard') * go
  const road = rules.rush ? 1 - (sum(rules.rush.hours.map(([from, to]) => to - from)) / 24) * (1 - rules.rush.crawl) : 1

  const trip = 1 + levels.trailer
  const hook = Math.min(trip, 1 + levels.spreader)
  const stow = 1 + levels.yardSpreader
  const lorry = 1 + levels.truckLoad
  const quays = port.quays.filter((berth) => port.cranes[berth] > 0)
  const berths = Math.max(1, quays.length)
  const tractors = Math.max(0.01, hands('tractor').length)
  const tiers = 2 + levels.stackHeight
  const cap = port.blocks.length * YARD.blockCols * YARD.rows * tiers

  // Low water keeps the deepest ships from coming in and from going out.
  const shut = rules.tide ? 1 - Math.acos(rules.tide.sill) / Math.PI : 0
  const ebb = rules.tide ? (shut * shut * rules.tide.period) / 2 : 0
  const lines = port.contracts.map((id) => port.contract(id))
  const deep = lines.map(({ ship }) => (ebb && CLASSES[ship].dredge > 0 && CLASSES[ship].dredge === levels.dredge ? ebb : 0))
  const often = lines.map((line) => 1 / port.every(line))
  // The player's own ships that trade here take up berths like the rest.
  const own = game.fleet.filter(({ home, away }) => home === port.def.id || away === port.def.id).map((vessel) => ({
    often: 1 / (game.seaTime(vessel) * (vessel.away === null ? 1 : 2) + 200), unload: game.capacity(vessel), load: game.capacity(vessel),
    ship: vessel.size, cargo: vessel.fit, wait: 0,
  }))
  const calls = [...lines.map((line, k) => ({ often: often[k], unload: line.unload, load: line.load, ship: line.ship, cargo: line.cargo ?? 'goods', wait: deep[k] })), ...own]
  const callers = sum(calls.map((call) => call.often))
  const orderly = FIT.orderly * (1 + FIT.lone / Math.max(1, calls.length))
  const idle = (kind: CargoId) => (sum(CARGO[kind].dwell) / 2) * (rules.dwell ?? 1)

  // What the machines need for each job, from their speeds and the distances.
  const rise = riseOf(levels)
  const extra = BOX.h * (Math.max(0, levels.stackHeight - 2) + levels.yardSpreader)
  const ways = quays.map((berth) => hauls(berth, port.blocks, port.cranes, FIT.near))
  const passages = quays.map(passage)
  const mean = (list: number[]) => sum(list) / Math.max(1, list.length)
  const pace$ = tractor / (1 + FIT.jam)
  // Lorries a second: as many as the booths can take, and as the road in and out has room for.
  const clerks = hands('gate').length
  const hustle = 1 + STEP.truck * levels.truckSpeed
  const about = (lifting: number) => lorryTime(port.blocks, hustle, lifting)
  const lorries = Math.max(1e-6, Math.min((clerks * hustle * skill('gate') * go * road) / GATE_INTERVAL,
    (clerks * ROLL.perLane) / about(6)))
  // Boxes for export are asked for ahead, and take up part of the yard. The rest is for imports.
  const wanted = Math.min(cap * 0.4, 1.5 * sum(lines.map(({ load }) => load)))
  // Where lorries are too few there are never so many.
  const asked = sum(calls.map((call) => call.often * call.load))
  const space = cap - wanted * Math.min(1, (lorries * lorry) / Math.max(1e-6, asked))
  const full = Math.min(1, Math.max(0, stock / space - 0.94) * 20)

  // What each ship asks of the quay cranes does not change from one of the rounds below to the next.
  type Job = { ship: ClassId; unload: number; load: number; cargo: CargoId; quay: { team: number; lift: Reach }[] }
  const job = (ship: ClassId, unload: number, load: number, kind: CargoId): Job => ({
    ship, unload, load, cargo: kind, quay: quays.map((berth) => {
      const team = atWork(ship, port.cranes[berth])
      return { team, lift: quayLift(ship, unload, rise, crane, CARGO[kind].heft, team) }
    }),
  })
  const asks = calls.map((call) => job(call.ship, call.unload, call.load, call.cargo))
  const yardAt = (high: number) => [5, 1].map((row) => yardLift(gantry, tiers, extra, FIT.dig * high, row))

  // Seconds of work on a ship while so many are worked on at once, the yard cranes being busy so much of their time (`rush`) and only a
  // share `fed` of her exports being there.
  const work = (call: Job, working: number, rush: number, fed: number, [inward, outward]: Stow[]) => {
    const load = call.load * fed
    const { trips: [off, on], lifts } = cargo(call.ship, call.unload, load, trip, hook)
    const [some, more] = [call.unload / Math.max(1, off), load / Math.max(1, on)]
    const [stores, fetches] = [Math.ceil(some / stow - 1e-6), Math.ceil(more / stow - 1e-6)]
    const queue = (Math.min(rush, 0.9) / (1 - Math.min(rush, 0.9)) / 2) * inward.store
    let driven = 0
    const alone = call.quay.map(({ team, lift }, at) => {
      const again = lift.fetch + 2 * lift.across + lift.set
      const [out, back] = ways[at].map((far) => far / pace$)
      // Off the ship: the crane has the first boxes up while the tractor is still on its way, and one waits for the other.
      const ready = Math.max(lift.fetch + lift.across + Math.max(lift.across, lift.along), back)
      const rest = (lifts[0] / Math.max(1, off) - 1) * again
      const landing = ready + lift.set + rest
      // Onto it: the tractor is sent to the stacks first, and the crane stands idle until it is back. A port with radios sends for the
      // next load while the crane is still at the last.
      const gather = out + queue + fetches * outward.fetch
      const place = lift.set + lift.across + lift.fetch + (lifts[1] / Math.max(1, on) - 1) * again
      const loading = levels.dispatch ? Math.max(Math.max(back, lift.across, lift.along) + place, gather) : gather + back + place
      // Where tractors are short the boxes hang ready before one comes, so it never waits for the first.
      driven += (off * (back + lift.set + rest + out + queue + stores * inward.clear) + on * (gather + back + place - lift.across - lift.fetch)) / berths
      return (off * landing + on * loading) / team + ((team - 1) / (2 * team)) * landing
    })
    const lifted = off * stores * inward.store + on * fetches * outward.fetch + (call.unload / Math.min(lorry, stow)) * inward.fetch + (load / Math.min(lorry, stow)) * outward.store
    // A place beside the stacks is kept for a vehicle from the moment it is sent.
    const [picks, drops] = [call.unload / lorry, load / lorry]
    const held = driven + (picks + drops) * (about(inward.fetch + outward.store) * 0.6 + queue)
    // What all the ships have to share: tractors, yard cranes, places beside the stacks, room for boxes until they are collected, and lorries once there is none.
    const links = [
      berths / sum(alone.map((time) => 1 / time)), (working * driven) / tractors, (working * lifted) / port.blocks.length,
      (working * held) / (port.blocks.length * FIT.bays),
      (working * call.unload * idle(call.cargo)) / space, (full * working * call.unload) / (lorries * lorry),
    ]
    return { time: sum(links.map((link) => link ** FIT.sharp)) ** (1 / FIT.sharp) + (fed < 1 ? SAIL.starve : 0), lifted }
  }

  // How many ships are worked at once decides what each gets of the shared machines, and the other way round: a few rounds settle it.
  const quick = 1 + STEP.tug * levels.tug * FIT.tug
  const guided = port.boost('farola') > 1 ? 4 / 3 : 1
  const come = mean(passages.map((one) => one.come)) / quick / guided
  const cast = SAIL.side / quick
  const away = cast + mean(passages.map((one) => one.out))
  const block = come + cast + mean(passages.map((one) => one.clear))
  let [working, room, moor, crowd, load, rush, fed, high] = [Math.max(0.5, 0.6 * berths), 1, come + away, [1], 0, 0, 1, 1]
  let stays: number[] = []
  if (calls.length && quays.length) for (let k = 0; k < 20; k++) {
    // One ship at a time has the channel. The wait for it is that of any queue with one server whose jobs all take the same time.
    const taken$ = Math.min(0.9, callers * room * block)
    moor = come + away + (taken$ * block) / 2 / (1 - taken$)
    const was = [working, room, fed, high]
    const yard = yardAt(high)
    const jobs = asks.map((ask) => work(ask, Math.max(0.5, working), rush, fed, yard))
    stays = jobs.map(({ time }, n) => time + moor + calls[n].wait)
    load = sum(calls.map((call, n) => call.often * stays[n]))
    crowd = settle(load, berths, FIT.even, orderly)
    const busy = Math.min(load, taken(crowd, berths))
    room = busy / load
    working = (working + (busy * sum(calls.map((call, n) => call.often * jobs[n].time))) / load) / 2
    rush = (rush + (room * sum(calls.map((call, n) => call.often * jobs[n].lifted))) / port.blocks.length) / 2
    // In a yard full of imports there is no room to set an export down.
    fed = (fed + Math.min(1, (lorries * lorry) / Math.max(1e-6, room * asked)) * (1 - full)) / 2
    if (fed > 0.995) fed = 1
    const lying = Math.min(space, room * sum(calls.map((call) => call.often * call.unload * idle(call.cargo)))) * (1 - full) + space * full + wanted * fed
    high = (high + lying / (port.blocks.length * YARD.blockCols * YARD.rows)) / 2
    if ([working, room, fed, high].every((one, n) => Math.abs(one - was[n]) < 0.002)) break
  }

  const boxes = lines.map((line) => line.unload + line.load * fed)
  const usual = calls.length ? load / callers : 0
  const turn = usual / berths
  const met = crowd.slice(0, -1)
  const seen = sum(met) || 1
  // The chance to be away before a share of the time allowed is up, over every length the queue may have. Who finds no queue has hardly
  // any wait, however busy the berths are: a line's own ships do not run into each other. Who does waits for those ahead and for a berth.
  const before = (k: number, share: number) =>
    sum(met.map((odd, n) => (odd / seen) * within(share * lines[k].window, stays[k] + deep[k] + (n > berths ? n - berths + 1 : 0) * turn)))
  const onTime = lines.map((_, k) => before(k, 1))
  const kept = lines.length ? sum(onTime.map((share, k) => share * often[k])) / sum(often) : 0
  const row = 1 + STREAK.step * sum(Array.from({ length: STREAK.most }, (_, k) => kept ** (k + 1)))
  const show = [0, 10, 5][port.boost('malagueta')]
  const ovation = show ? 1 + 2 / show : 1
  const [fee, larder] = [port.worth * port.appeal, 1 + port.boost('atarazanas')]
  const lines$ = sum(lines.map((line, k) => {
    let bonus = onTime[k]
    for (const [n, step] of PACE.entries()) bonus += before(k, step.within) * (step.pays - (PACE[n + 1]?.pays ?? 1))
    const paid = boxes[k] * line.fee * fee * (line.cargo === 'food' ? larder : 1)
    return often[k] * room * (paid + line.bonus * (bonus * row * ovation * port.appeal - (rules.fine ?? 0) * (1 - onTime[k])))
  }))

  const yards = port.works.map((berth) => {
    const works = port.yards[berth] as Works
    const def = WORKS[works]
    const crew = port.crew('fitter', berth)
    const speed = sum(crew.map((worker) => pace(worker, 'fitter'))) * (1 + STEP.tools * levels.tools) * go
    const jobs = def.every ? def.jobs : [def.jobs[port.products[berth] ?? 0] ?? def.jobs[0]]
    const need = sum(jobs.map((job) => job.work)) / jobs.length
    const time = need / Math.max(1e-6, speed)
    // Built here, she needs no time to come in. A dock waits a while for its next ship, and a booked one keeps to her own days.
    const there = time + (def.every ? moor : moor / 2)
    const cycle = def.booked ? Math.max(there, sum(def.every!) / 2) : there + (def.every ? 70 : 25)
    const window = (need / (def.booked ? 1 : Math.max(1, crew.length))) * def.slack + def.transit
    const early = there > window ? 0 : PACE.find((step) => there <= step.within * window)?.pays ?? 1
    const money = sum(jobs.map((job) => (job.fee + job.bonus * early * row) * port.appeal)) / jobs.length
    return { berth, works, speed, taken: crew.length ? there / cycle : 0, pays: crew.length ? money / cycle : 0 }
  })

  const landed = lines.map((line, k) => often[k] * room * line.unload)
  const queue = sum(crowd.map((odd, n) => odd * Math.max(0, n - berths)))
  const allow = sum(lines.map((line) => line.load))
  const each = (kind: CargoId) => work(job('feeder', 20, 16, kind), Math.max(0.5, working), rush, fed, yardAt(high)).time / 36
  return {
    pays: lines$ + sum(yards.map((yard) => yard.pays)),
    boxes: sum(lines.map((_, k) => often[k] * room * boxes[k])),
    prompt: sum(lines.map((_, k) => often[k] * room * onTime[k])),
    late: sum(lines.map((_, k) => often[k] * room * (1 - onTime[k]))),
    diverted: sum(often) * (1 - room),
    trips: lines.map((line, k) => ({ line, often: often[k], stay: stays[k], onTime: onTime[k] })),
    crowd, queue, turn, moor, yards,
    berths: Math.min(load, taken(crowd, berths)),
    each: { goods: each('goods'), food: each('food'), machines: each('machines') },
    piling: sum(landed) - Math.min(sum(landed), lorries * lorry), space,
    imports: Math.round(sum(lines.map((line, k) => (landed[k] * sum(CARGO[line.cargo ?? 'goods'].dwell)) / 2)) * (rules.dwell ?? 1)),
    exports: Math.round(Math.min(cap * 0.4, allow * 1.5 + (queue * allow) / Math.max(1, lines.length)) * (lines.length > 1 ? 1 : 0.8)),
    busy: Math.min(1, working / berths),
  }
}
