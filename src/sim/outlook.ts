// What a port comes to in the long run, worked out from what it has and not by running it: how many ships are likely to lie at the
// berths, how long each stays, how many wait offshore and what it all brings in. A few hundred sums, so fifty ports cost nothing.
//
// Two flows meet. The lines bring so many boxes an hour, by their timetables. The port can move so many: the cranes at a berth, and
// what the berths share, which is tractors, yard cranes and the gate. The slowest counts for most, but each of the others that is
// nearly as slow holds things up as well (`SHARP`). From the two follows how long a ship lies at a berth, and from that how many berths
// are taken at any one time. The numbers in `FIT` were found by running real ports of every size without a window and are checked against
// them by `test/outlook.test.ts`: fit them again if cranes, tractors, the yard or the gate come to work in another way.
import { DAY } from './clock'
import { pace, type Trade } from './crew'
import {
  CARGO, GATE_INTERVAL, MAX_QUEUE, PACE, STEP, STREAK, WORKS, type CargoId, type Contract, type Game, type Port, type Rules, type Works,
} from './game'
import { CLASSES } from './layout'

export const FIT = {
  // Seconds a quay crane takes over one lift, and over each tractor whatever is on it.
  lift: 8.3, turn: 1.78,
  // Seconds of driving a trip, at the pace of an unhurried tractor, and of waiting for a yard crane.
  drive: 1.88, stow: 1.32,
  // Seconds a yard crane takes over one lift, and the share of the blocks that are of use at once.
  dig: 5.5, blocks: 0.775,
  // Lorries that really come through, against what the booths could take, and how much bigger and faster ones add: they still have to find
  // a stack to go to.
  gate: 0.95, bulk: 0.225, haste: 0.8,
  // How much the slowest link counts over the rest, and how much a second and a third crane at a berth add.
  sharp: 6.4, crew: 0.865, radio: 0.21,
  // Seconds a ship takes to come and go, how much of that a tug saves, and how much ships are in each other's way.
  moor: 47.5, tug: 0.05, channel: 0.26,
  // How evenly the berths fill; how rare a queue is while there are berths enough, most of all with one line, which keeps to its
  // timetable; and how full the queue gets, and how soon, when there are not.
  even: 1.34, lone: 2.1, orderly: 30, brim: 1.31, spill: 3.6,
  // How far the time a ship takes strays from the usual, as a share of it.
  stray: 0.113,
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

export function outlook(game: Game, port: Port): Outlook {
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
  const stow = Math.min(trip, 1 + levels.yardSpreader)
  const lorry = Math.min(1 + levels.truckLoad, 1 + levels.yardSpreader)
  const quays = port.quays.filter((berth) => port.cranes[berth] > 0)
  const berths = Math.max(1, quays.length)
  const team = sum(quays.map((berth) => port.cranes[berth] ** FIT.crew)) / berths
  // Boxes a second that all berths have to share.
  const drive = (FIT.drive / tractor) / (1 + FIT.radio * levels.dispatch) + (FIT.stow * trip) / stow / gantry + FIT.turn
  const shared = [
    (hands('tractor').length * trip) / drive,
    (port.blocks.length * FIT.blocks) / ((FIT.dig / gantry) * (1 / stow + 1 / lorry)),
    ((2 * hands('gate').length * (1 + levels.truckLoad) ** FIT.bulk * (1 + STEP.truck * levels.truckSpeed) ** FIT.haste) / GATE_INTERVAL) * FIT.gate * skill('gate') * go * road,
  ]
  const rate = (heft: number, working: number) => {
    const own = (team * trip) / (((trip / hook) * FIT.lift * heft) / crane + FIT.turn)
    return Math.max(1e-6, sum([own, ...shared.map((all) => all / working)].map((one) => Math.max(1e-6, one) ** -FIT.sharp)) ** (-1 / FIT.sharp))
  }

  // Low water keeps the deepest ships from coming in and from going out.
  const shut = rules.tide ? 1 - Math.acos(rules.tide.sill) / Math.PI : 0
  const ebb = rules.tide ? (shut * shut * rules.tide.period) / 2 : 0
  const lines = port.contracts.map((id) => port.contract(id))
  const deep = lines.map(({ ship }) => (ebb && CLASSES[ship].dredge > 0 && CLASSES[ship].dredge === levels.dredge ? ebb : 0))
  const often = lines.map((line) => 1 / port.every(line))
  const boxes = lines.map(({ unload, load }) => unload + load)
  // The player's own ships that trade here take up berths like the rest.
  const own = game.fleet.filter(({ home, away }) => home === port.def.id || away === port.def.id).map((vessel) => ({
    often: 1 / (game.seaTime(vessel) * (vessel.away === null ? 1 : 2) + 200), boxes: 2 * game.capacity(vessel), heft: CARGO[vessel.fit].heft,
  }))
  const calls = [...lines.map((line, k) => ({ often: often[k], boxes: boxes[k], heft: CARGO[line.cargo ?? 'goods'].heft, wait: deep[k] })),
    ...own.map((ship) => ({ ...ship, wait: 0 }))]
  const callers = sum(calls.map((call) => call.often))
  const orderly = FIT.orderly * (1 + FIT.lone / Math.max(1, calls.length))

  // How many ships are worked at once decides what each gets of the shared machines, and the other way round: a few rounds settle it.
  const quick = FIT.moor / (1 + STEP.tug * levels.tug * FIT.tug) + 5
  let [working, room, moor, crowd, load] = [Math.max(0.5, 0.6 * berths), 1, quick, [1], 0]
  let stays: number[] = []
  if (calls.length) for (let k = 0; k < 12; k++) {
    moor = quick * (1 + (berths > 1 ? FIT.channel : 0) * Math.min(1.5, callers * room * quick))
    const work = calls.map((call) => call.boxes / rate(call.heft, Math.max(0.5, working)))
    stays = work.map((time, n) => time + moor + calls[n].wait)
    load = sum(calls.map((call, n) => call.often * stays[n]))
    crowd = settle(load, berths, FIT.even, orderly)
    const busy = Math.min(load, taken(crowd, berths))
    room = busy / load
    working = (working + (busy * sum(calls.map((call, n) => call.often * work[n]))) / load) / 2
  }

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
  const cap = port.blocks.length * 48 * (2 + levels.stackHeight)
  const allow = sum(lines.map((line) => line.load))
  return {
    pays: lines$ + sum(yards.map((yard) => yard.pays)),
    boxes: sum(lines.map((_, k) => often[k] * room * boxes[k])),
    prompt: sum(lines.map((_, k) => often[k] * room * onTime[k])),
    late: sum(lines.map((_, k) => often[k] * room * (1 - onTime[k]))),
    diverted: sum(often) * (1 - room),
    trips: lines.map((line, k) => ({ line, often: often[k], stay: stays[k], onTime: onTime[k] })),
    crowd, queue, turn, moor, yards,
    berths: Math.min(load, taken(crowd, berths)),
    each: { goods: 1 / rate(CARGO.goods.heft, Math.max(0.5, working)), food: 1 / rate(CARGO.food.heft, Math.max(0.5, working)), machines: 1 / rate(CARGO.machines.heft, Math.max(0.5, working)) },
    imports: Math.round(sum(lines.map((line, k) => (landed[k] * sum(CARGO[line.cargo ?? 'goods'].dwell)) / 2)) * (rules.dwell ?? 1)),
    exports: Math.round(Math.min(cap * 0.4, allow * 1.5 + (queue * allow) / Math.max(1, lines.length)) * (lines.length > 1 ? 1 : 0.8)),
    busy: Math.min(1, working / berths),
  }
}
