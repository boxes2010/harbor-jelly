// A port nobody is looking at. Nothing in it moves, because there is nothing in it: no cranes, no lorries, no boxes, only numbers. What it
// earns is the long run of a port like it (`outlook.ts`), a second at a time. The user decided this, so that fifty ports cost what one does.
//
// Two things let the player walk back in. For one round of its ships after it is left, a port keeps a list of them (`Log`): who lies
// where, how many seconds each has to go, and when each line's next is due. So whoever comes straight back finds the same ships further on.
// After that the list is thrown away, and the port opens on one of a few likely pictures (`picture`), worked out from the same outlook.
import { MAX_QUEUE, PAYDAY, WORKS, type Contract, type Game, type Job, type Port, type Works } from './game'
import { outlook, type Outlook } from './outlook'
import { seeded } from './random'
import type { Call } from './ship'

// A ship at a berth as the port opens, and how much of what she came for is done.
export interface Moored {
  berth: number
  call: Call
  done: number
}
// Everything a port needs to know to open in the middle of things.
export interface Scene {
  ships: Moored[]
  queue: Call[]
  // When each line's next ship is due, on the game's clock.
  due: [line: string, at: number][]
  imports: number
  exports: number
}

// The same ships by the clock alone: seconds still to go, and in all.
interface Log {
  ships: (Moored & { left: number; whole: number })[]
  queue: Call[]
  due: Map<string, number>
  until: number
}

// Seconds between two looks at a port, and between two reckonings of what it is good for.
const BEAT = 1
const RECKON = 60
// How many likely pictures a port has.
export const PICTURES = 4
// How long a port's own ships are remembered: a round of them, between these.
const ROUND = { least: 180, most: 900 }

export class Quiet {
  private view: Outlook
  private reckoned: number
  private log: Log | null = null
  // Imports in the yard. Only where the gate cannot keep up do they matter: they pile up until there is no room to land any more.
  private stock: number
  private owing = 0
  private payClock = 0
  // Parts of ships and boxes that do not make a whole one yet.
  private carry = { boxes: 0, prompt: 0, late: 0, diverted: 0 }
  // The player's own ships that are in, and when each is done.
  private inPort = new Map<number, number>()
  // A permit has been earned.
  onPermit: () => void = () => {}

  // `left` is how things stood when the player went away. Without it nobody has been here since the game was opened.
  constructor(private game: Game, readonly port: Port, left?: Scene) {
    // A port that has never been opened has nobody at their posts yet.
    port.settle()
    this.stock = port.yardImports
    this.view = outlook(game, port, this.stock)
    // Not every port in the same breath.
    this.reckoned = game.time - (hash(port.def.id) % RECKON)
    if (left) this.note(left)
    else if (port.urgent) this.note({ ships: [], queue: [{ ...port.urgent, arrivedAt: game.time }], due: [], imports: 0, exports: 0 })
  }

  get outlook(): Outlook {
    return this.view
  }

  // Ships offshore, for the flag on the port's button.
  get waiting(): number {
    return this.log ? this.log.queue.length : Math.round(this.view.queue)
  }

  // Seconds a ship is alongside, coming and going counted in.
  private stay(call: Call): number {
    if (call.work) return this.view.moor + call.work.need / Math.max(1e-6, this.view.yards.find(({ works }) => works === call.work!.yard)?.speed ?? 1)
    return this.view.moor + (call.unload + call.load) * this.view.each[call.cargo]
  }

  private note({ ships, queue, due }: Scene): void {
    const round = Math.max(0, ...this.view.trips.map(({ stay }) => stay)) + this.view.queue * this.view.turn
    this.log = {
      ships: ships.map((ship) => {
        const whole = this.stay(ship.call)
        return { ...ship, whole, left: whole * (1 - ship.done) }
      }),
      queue: [...queue], due: new Map(due), until: this.game.time + Math.min(ROUND.most, Math.max(ROUND.least, round)),
    }
  }

  // One more ship for a port that is out of sight.
  enqueue(call: Call): void {
    if (!this.log) this.note(this.picture(0))
    this.log!.queue.push(call)
  }

  tick(dt: number): void {
    this.owing += dt
    if (this.owing < BEAT) return
    this.beat(this.owing)
    this.owing = 0
  }

  private beat(dt: number): void {
    const { game, port } = this
    if (game.time - this.reckoned >= RECKON) {
      this.view = outlook(game, port, this.stock)
      this.reckoned = game.time
    }
    port.train(dt)
    port.trade.clock += dt
    this.payClock += dt
    if (this.payClock >= PAYDAY) {
      this.payClock -= PAYDAY
      game.payday(port)
    }
    // A strike or a storm that the player left behind stops the work here too.
    if (game.time < port.holdUntil) return
    const { view, carry } = this
    this.stock = view.piling > 0 ? Math.min(view.space, this.stock + view.piling * dt) : view.imports
    port.yardImports = Math.round(this.stock)
    game.earn(view.pays * dt, port)
    for (const worker of port.workers) if (worker.post) port.credit(worker, view.busy * dt)
    carry.boxes += view.boxes * dt
    const boxes = Math.floor(carry.boxes)
    carry.boxes -= boxes
    port.stats.boxes += boxes
    for (const kind of ['prompt', 'late', 'diverted'] as const) {
      for (carry[kind] += view[kind] * dt; carry[kind] >= 1; carry[kind]--) this.judged(kind)
    }
    this.fit(dt)
    this.fleet()
    if (this.log) this.follow(this.log, dt)
  }

  private judged(kind: 'prompt' | 'late' | 'diverted'): void {
    const { port } = this
    if (kind === 'diverted') port.stats.diverted++
    else port.stats.ships++
    port.score(kind === 'prompt')
    if (port.stamp(kind === 'prompt')) this.onPermit()
  }

  // Ships being built for the player are worked on whether or not anyone looks.
  private fit(dt: number): void {
    for (const { berth, speed } of this.view.yards) {
      const keel = this.port.keels[berth]
      if (!keel) continue
      keel.done += speed * dt
      if (keel.done < this.game.shipWork(keel.design)) continue
      this.game.commission(this.port, keel.design)
      delete this.port.keels[berth]
    }
  }

  // The player's own ships come and go one by one, since each has somewhere to be.
  private fleet(): void {
    const { game, port, view } = this
    for (const vessel of game.fleet) {
      if (vessel.at !== port.def.id || vessel.calling || game.time < vessel.due) continue
      const done = this.inPort.get(vessel.id)
      const hold = game.capacity(vessel)
      if (done === undefined) this.inPort.set(vessel.id, game.time + view.moor + view.queue * view.turn + (vessel.aboard + hold) * view.each[vessel.fit])
      else if (game.time >= done) {
        this.inPort.delete(vessel.id)
        const earned = (vessel.aboard + hold) * game.freight(vessel, port) * port.appeal * port.worth
        game.earn(earned, port)
        vessel.earned += earned
        game.putToSea(vessel, port, hold)
      }
    }
  }

  // The ships that were here when the player left, by the clock.
  private follow(log: Log, dt: number): void {
    const { game, port } = this
    for (const [id, at] of log.due) {
      if (game.time < at) continue
      const line = port.contract(id)
      log.due.set(id, game.time + port.every(line))
      if (log.queue.length < MAX_QUEUE) log.queue.push(callOf(line, game.time))
    }
    for (let k = log.ships.length - 1; k >= 0; k--) {
      const ship = log.ships[k]
      const before = ship.done
      ship.left -= dt
      ship.done = 1 - Math.max(0, ship.left) / ship.whole
      this.freight(ship.call, ship.done - before)
      if (ship.left > 0) continue
      log.ships.splice(k, 1)
      this.leave(ship.call)
    }
    for (let k = 0; k < log.queue.length; k++) {
      const call = log.queue[k]
      const berth = this.room(log, call)
      if (berth === undefined) continue
      log.queue.splice(k--, 1)
      const whole = this.stay(call)
      log.ships.push({ berth, call, done: 0, whole, left: whole })
    }
    if (game.time < log.until || port.urgent) return
    // Whoever the averages do not count is not forgotten with the rest.
    for (const { call, done } of [...log.ships, ...log.queue.map((call) => ({ call, done: 0 }))]) {
      this.freight(call, 1 - done)
      this.leave(call)
    }
    this.log = null
  }

  private room(log: Log, call: Call): number | undefined {
    const { port } = this
    const home = port.home(call.contract)
    const open = call.work ? port.works.filter((berth) => port.yards[berth] === call.work!.yard) : home !== null ? [home] : port.quays
    return open.find((berth) => (call.work || port.cranes[berth] > 0) && !log.ships.some((ship) => ship.berth === berth))
  }

  // Lines and yards are paid for by the average. A rush job, one of the player's own and a ship off the timetable are paid for here:
  // the last two for their boxes as the work goes on, and all of them for what they bring as they leave.
  private freight(call: Call, share: number): void {
    if (call.contract || call.work || call.urgent) return
    const earned = share * (call.unload + call.load) * call.fee * this.port.appeal * this.port.worth
    this.game.earn(earned, this.port)
    const vessel = this.game.fleet.find(({ id }) => id === call.own)
    if (vessel) vessel.earned += earned
  }
  private leave(call: Call): void {
    const { game, port } = this
    const onTime = game.time - call.arrivedAt <= call.window
    if (call.urgent) return void game.settleUp(port, call, onTime)
    const vessel = call.own === undefined ? undefined : game.fleet.find(({ id }) => id === call.own)
    if (vessel) return void game.putToSea(vessel, port, game.capacity(vessel))
    if (call.contract || call.work) return
    const used = (game.time - call.arrivedAt) / call.window
    if (onTime) game.earn(port.reward(call.bonus, used).sum, port)
    this.judged(onTime ? 'prompt' : 'late')
  }

  // How the port looks as the player walks in. `visit` picks among its likely pictures, so that it is not the same one every time.
  scene(visit: number): Scene {
    const { log, view, port } = this
    if (!log) return this.picture(visit)
    return {
      ships: log.ships.map(({ berth, call, done }) => ({ berth, call, done })), queue: log.queue, due: [...log.due],
      imports: port.yardImports, exports: port.stats.boxes ? view.exports : port.yardExports,
    }
  }

  // One of the likely looks of a port like this one: as many ships as there usually are, of the lines that are usually in, each somewhere
  // in the middle of her stay. Between them the pictures cover the quieter and the busier moments as often as they come up. The same port with
  // the same upgrades always has the same few; anything bought changes them.
  picture(visit: number): Scene {
    const { game, port, view } = this
    const which = ((visit % PICTURES) + PICTURES) % PICTURES
    const roll = seeded(hash(`${port.def.id} ${which} ${JSON.stringify([port.levels, port.contracts, port.sailings, port.homes, port.yards])}`))
    const scene: Scene = { ships: [], queue: [], due: [], imports: 0, exports: 0 }
    // A port where nothing has ever happened opens empty.
    if (!port.stats.boxes) return { ...scene, imports: port.yardImports, exports: port.yardExports }
    Object.assign(scene, { imports: Math.round(this.stock), exports: view.exports })
    let here = 0
    for (let share = (which + roll()) / PICTURES; here < view.crowd.length - 1 && (share -= view.crowd[here]) > 0;) here++
    const berths = port.quays.filter((berth) => port.cranes[berth] > 0)
    // Every line is in port as large a share of the time as her stay is of the time between her ships, and has rarely two there at once.
    const seen = new Map<Contract, number>()
    const draw = (weigh: (trip: (typeof view.trips)[number]) => number): (typeof view.trips)[number] | null => {
      const odds = view.trips.map((trip) => weigh(trip) * 0.1 ** (seen.get(trip.line) ?? 0))
      let left = roll() * odds.reduce((sum, odd) => sum + odd, 0)
      const trip = view.trips[odds.findIndex((odd) => (left -= odd) < 0)] ?? null
      if (trip) seen.set(trip.line, (seen.get(trip.line) ?? 0) + 1)
      return trip
    }
    const { queue, turn } = view
    const free = [...berths].sort(() => roll() - 0.5)
    for (let n = 0; n < Math.min(here, berths.length); n++) {
      const trip = draw(({ line, often, stay }) => (port.home(line.id) === null || free.includes(port.home(line.id)!) ? often * stay : 0))
      if (!trip) break
      const home = port.home(trip.line.id)
      const berth = home ?? free.find((one) => !port.contracts.some((id) => port.home(id) === one)) ?? free[0]
      free.splice(free.indexOf(berth), 1)
      const done = 0.05 + 0.85 * roll()
      scene.ships.push({ berth, done, call: callOf(trip.line, game.time - done * trip.stay - (queue > 0.5 ? roll() * 2 * queue * turn : 0), roll) })
    }
    const outside = here - berths.length
    for (let n = 0; n < outside; n++) {
      const trip = draw(({ often }) => often)
      // Whoever is at the head of the queue has waited longest.
      if (trip) scene.queue.push(callOf(trip.line, game.time - (outside - n - roll()) * turn, roll))
    }
    for (const { line } of view.trips) {
      const last = [...scene.ships.map(({ call }) => call), ...scene.queue].filter(({ contract }) => contract === line.id).at(-1)
      const every = port.every(line)
      scene.due.push([line.id, last ? Math.max(game.time + 5, last.arrivedAt + every) : game.time + 5 + roll() * every])
    }
    for (const { berth, works, taken } of view.yards) {
      // A hull for the player lies on the slip as far as she has got, whatever is likely.
      if (port.keels[berth] || roll() >= taken) continue
      const def = WORKS[works]
      const job = def.every ? def.jobs[Math.floor(roll() * def.jobs.length)] : def.jobs[port.products[berth] ?? 0] ?? def.jobs[0]
      const done = 0.05 + 0.85 * roll()
      const call = workCall(works, job, Math.max(1, port.crew('fitter', berth).length), !def.every, def.names[Math.floor(roll() * def.names.length)], game.time)
      scene.ships.push({ berth, done, call: { ...call, arrivedAt: game.time - done * this.stay(call) } })
    }
    return scene
  }
}

function hash(text: string): number {
  let sum = 2166136261
  for (let k = 0; k < text.length; k++) sum = Math.imul(sum ^ text.charCodeAt(k), 16777619)
  return sum >>> 0
}

// A line's ship, come in at `arrivedAt`.
export function callOf(line: Contract, arrivedAt: number, roll: () => number = () => 0): Call {
  return {
    name: line.ships[Math.floor(roll() * line.ships.length)], ship: line.ship, hull: line.hull, unload: line.unload, load: line.load,
    fee: line.fee, bonus: line.bonus, window: line.window, arrivedAt, contract: line.id, cargo: line.cargo ?? 'goods',
  }
}

// A call at a yard for work: the vessel, what the work pays, and a deadline to turn her round by.
export function workCall(works: Works, job: Job, gangs: number, built: boolean, name: string, arrivedAt: number): Call {
  const def = WORKS[works]
  return {
    name, ship: 'feeder', hull: job.hull, unload: 0, load: 0, fee: job.fee, bonus: job.bonus,
    window: Math.round((job.work / (def.booked ? 1 : gangs)) * def.slack + def.transit),
    arrivedAt, contract: null, cargo: 'goods', work: { yard: works, vessel: job.vessel, need: job.work, built },
  }
}
