import { expect, test } from 'vitest'
import { UPGRADES, type Game, type Port } from '../src/sim/game'
import { outlook } from '../src/sim/outlook'
import { PICTURES, Quiet } from '../src/sim/quiet'
import { chance, reseed } from '../src/sim/random'
import { quayLift, riseOf } from '../src/sim/rates'
import { Terminal } from '../src/sim/terminal'
import type { Water } from '../src/water'
import { firstMachines, maxOut, sim, type Sim } from './harness'

const flat = { height: () => 0, disturb: () => {} } as unknown as Water
const young = (port: Port) => Object.assign(port.levels, { crane: 1, carrier: 3, craneSpeed: 1, carrierSpeed: 1 })
const middling = (port: Port) => {
  firstMachines(port)
  port.contracts = port.def.contracts.slice(0, 5).map((c) => c.id)
}
const finished = (port: Port) => {
  maxOut(port)
  for (const { id } of UPGRADES) port.levels[id] = port.maxLevel(id)
  port.contracts = port.def.contracts.slice(0, 10).map((c) => c.id)
}
// A port that has been at work for a while.
function working(seed: number, build: (port: Port) => void, seconds = 1200): Sim {
  reseed(seed)
  const s = sim((game: Game) => build(game.ports[0]))
  s.terminal.hasty = true
  s.run(seconds)
  return s
}
// Lets a port go by on its numbers alone.
function rest(game: Game, quiet: Quiet, seconds: number, each = () => {}): void {
  for (let t = 0; t < seconds; t++) {
    game.tick(1)
    quiet.tick(1)
    each()
  }
}

for (const [name, build, seconds] of [['young', young, 3600], ['middling', middling, 2400], ['finished', finished, 1500]] as const) {
  test(`the numbers of a ${name} port agree with what it does when it is run`, () => {
    const { game, port, terminal, run } = working(11, build)
    const { earned, boxes } = port.stats
    let berths = 0
    let queue = 0
    run(seconds, () => {
      berths += terminal.occupied / seconds
      queue += terminal.waiting / seconds
    })
    const view = outlook(game, port)
    const ratio = (view.pays * seconds) / (port.stats.earned - earned)
    expect(ratio).toBeGreaterThan(0.8)
    expect(ratio).toBeLessThan(1.25)
    expect((view.boxes * seconds) / (port.stats.boxes - boxes)).toBeCloseTo(1, 0)
    expect(Math.abs(view.berths - berths)).toBeLessThan(0.6)
    expect(Math.abs(view.queue - queue)).toBeLessThan(1.5)
  }, 120000)
}

// Ports nobody would build. The laws have to hold for them as well: one slow link holds up everything else.
const odd: [string, (port: Port) => void][] = [
  ['one tractor at a finished port', (port) => { finished(port); port.levels.carrier = 0 }],
  ['two yard blocks at a finished port', (port) => { finished(port); port.levels.yardBlock = 0 }],
  ['the slowest cranes at a finished port', (port) => { finished(port); port.levels.craneSpeed = 0 }],
  ['four berths and one tractor at a young port', (port) => { young(port); port.levels.berth = port.levels.crane = 3; port.levels.carrier = 0 }],
]
for (const [name, build] of odd) {
  test(`the numbers hold for ${name}`, () => {
    const { game, port, run } = working(17, build)
    const { boxes, earned } = port.stats
    run(1500)
    const view = outlook(game, port)
    for (const ratio of [(view.boxes * 1500) / (port.stats.boxes - boxes), (view.pays * 1500) / (port.stats.earned - earned)]) {
      expect(ratio).toBeGreaterThan(0.65)
      expect(ratio).toBeLessThan(1.5)
    }
  }, 120000)
}

test('one tractor and radios do not bring a finished port to a stop', () => {
  const { port, run } = working(17, (port) => { finished(port); port.levels.carrier = 0 }, 1100)
  const boxes = port.stats.boxes
  run(400)
  expect(port.stats.boxes - boxes).toBeGreaterThan(60)
}, 120000)

test('a quay crane takes as long over a box as its speeds and distances say', () => {
  const { game, port, terminal } = working(19, young, 60)
  const crane = terminal['cranes'][0]
  const times: number[] = []
  let began: number | null = null
  for (let t = 0; t < 900 / 0.05; t++) {
    game.tick(0.05)
    terminal.update(0.05)
    if (crane.task?.kind === 'unload') began ??= game.time
    else if (began !== null) {
      times.push(game.time - began)
      began = null
    }
  }
  const levels = port.levels
  const { fetch, across, set } = quayLift('coaster', 6, riseOf(levels), crane.speed, 1, 1)
  // From one that follows straight on another no end is seen, so the shortest are the single lifts.
  expect(Math.min(...times)).toBeGreaterThan(0.75 * (fetch + 2 * across + set))
  expect(Math.min(...times)).toBeLessThan(1.35 * (fetch + 2 * across + set))
}, 60000)

test('behind a slow gate the yard fills up, and only then does the port feel it', () => {
  const { game, port } = working(23, (port) => { middling(port); port.levels.gate = 0 }, 60)
  const quiet = new Quiet(game, port)
  const { pays, piling, space } = quiet.outlook
  expect(piling).toBeGreaterThan(0)
  rest(game, quiet, (0.5 * space) / piling)
  expect(quiet.outlook.pays / pays).toBeGreaterThan(0.95)
  rest(game, quiet, (0.8 * space) / piling)
  expect(quiet.outlook.pays / pays).toBeLessThan(0.7)
  expect(port.yardImports).toBeLessThanOrEqual(space)
})

test('a port out of sight earns its average, pays its hands and earns its stamps', () => {
  const { game, port } = working(3, middling, 300)
  const quiet = new Quiet(game, port)
  const { earned, wages, onTime } = port.stats
  const permits = port.permits * 10 + port.stamps
  rest(game, quiet, 1800)
  expect((port.stats.earned - earned) / 1800).toBeCloseTo(quiet.outlook.pays, 0)
  expect(port.stats.wages - wages).toBe(game.payroll(port) * 30)
  expect(port.stats.onTime).toBeGreaterThan(onTime)
  expect(port.permits * 10 + port.stamps).toBeGreaterThan(permits)
})

test('the pictures of a port are few, stay the same, and change with what is bought', () => {
  const { game, port } = working(5, middling, 120)
  const look = (visit: number) => {
    const { ships, queue } = new Quiet(game, port).picture(visit)
    return JSON.stringify([ships.map(({ berth, call, done }) => [berth, call.contract, done]), queue.map((call) => call.contract)])
  }
  const all = Array.from({ length: PICTURES }, (_, k) => look(k))
  expect(new Set(all).size).toBeGreaterThan(1)
  expect(look(PICTURES)).toBe(all[0])
  port.levels.craneSpeed++
  expect(Array.from({ length: PICTURES }, (_, k) => look(k))).not.toEqual(all)
  // Between them they hold about as many ships as there usually are.
  const quiet = new Quiet(game, port)
  const here = Array.from({ length: PICTURES }, (_, k) => quiet.picture(k).ships.length + quiet.picture(k).queue.length)
  const usual = quiet.outlook.berths + quiet.outlook.queue
  expect(Math.abs(here.reduce((sum, n) => sum + n, 0) / PICTURES - usual)).toBeLessThan(0.8)
})

test('a port opens on a picture and goes on from there', () => {
  const { game, port } = working(7, finished, 200)
  const scene = new Quiet(game, port).picture(2)
  const before = { money: port.money, company: game.company, stats: { ...port.stats }, stamps: port.stamps }
  const terminal = new Terminal(game, port, flat, scene)
  terminal.rehearse(20)
  // Opening it is worth nothing by itself.
  expect({ money: port.money, company: game.company, stats: { ...port.stats }, stamps: port.stamps }).toEqual(before)
  expect(terminal.occupied).toBe(scene.ships.length)
  expect(terminal.waiting).toBe(scene.queue.length)
  terminal.hasty = true
  for (let t = 0; t < 600 / 0.05; t++) {
    game.tick(0.05)
    terminal.update(0.05)
  }
  expect(port.stats.ships - before.stats.ships).toBeGreaterThan(5)
  expect(terminal.overlaps).toBe(0)
}, 60000)

test('whoever comes straight back finds the same ships, further on', () => {
  const { game, port, terminal } = working(9, middling, 900)
  const left = terminal.leave()
  expect(left.ships.length).toBeGreaterThan(0)
  const quiet = new Quiet(game, port, left)
  rest(game, quiet, 10)
  const back = quiet.scene(0)
  const names = (ships: typeof left.ships) => ships.map(({ berth, call }) => `${berth} ${call.name} ${call.arrivedAt}`)
  for (const name of names(back.ships.filter(({ call }) => call.arrivedAt < game.time - 10))) {
    expect([...names(left.ships), ...left.queue.map((call) => name.slice(0, 2) + `${call.name} ${call.arrivedAt}`)]).toContain(name)
  }
  for (const ship of back.ships) {
    const was = left.ships.find(({ call }) => call === ship.call)
    if (was) expect(ship.done).toBeGreaterThan(was.done)
  }
  // After a round of ships nobody keeps count any more.
  rest(game, quiet, 1000)
  expect(quiet.scene(1)).toEqual(quiet.picture(1))
})

test('a rush job left behind is still won or lost, once', () => {
  const { game, port, terminal } = working(13, finished, 900)
  port.money = 1e9
  terminal.summonUrgent()
  expect(terminal.hurryIn()).toBe(true)
  const quiet = new Quiet(game, port, terminal.leave())
  rest(game, quiet, 900)
  expect(port.urgent).toBeNull()
})

test('the same save plays out the same, whatever the waves do', () => {
  const play = (waves: () => number) => {
    reseed(31)
    const { game, port } = sim((game: Game) => finished(game.ports[0]))
    const terminal = new Terminal(game, port, { height: waves, disturb: () => {} } as unknown as Water)
    for (let t = 0; t < 400 * 30; t++) {
      game.tick(1 / 30)
      terminal.update(1 / 30)
    }
    return [port.money, port.stats, chance()]
  }
  const still = play(() => 0)
  let turn = 0
  expect(play(() => 0.012 * Math.sin(turn++ * 1.7))).toEqual(still)
}, 90000)
