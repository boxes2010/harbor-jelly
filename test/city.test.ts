import { expect, test } from 'vitest'
import { CATALOG, build } from '../src/malaga/catalog'
import { CATS, LEVELS, LEVEL_KINDS, SIGHTS, SIGHT_STAGES, thing } from '../src/sim/city'
import { DAY } from '../src/sim/clock'
import { Events } from '../src/sim/events'
import { GOODS, Game, TOWN, type Port } from '../src/sim/game'
import { sim } from './harness'

const malaga = (game: Game): Port => game.ports.find(({ def }) => def.id === 'malaga')!
const stand = (port: Port, id: string, stage = 1) => port.city!.things.push(thing('sights', 0, id, stage))

test('a town of its own is bought in levels, and a new name for it brings a permit', () => {
  const game = new Game()
  const port = malaga(game)
  expect(game.ports.filter(({ city }) => city).length).toBe(1)
  expect(port.appeal).toBe(1)
  port.money = 1e12
  const permits = port.permits
  for (const kind of LEVEL_KINDS) while (game.level(port, kind));
  for (const kind of LEVEL_KINDS) expect(port.city!.levels[kind]).toBe(LEVELS[kind].max)
  expect(port.townSteps).toBe(port.ranks.at(-1)!.from)
  expect(port.permits).toBe(permits + port.ranks.length - 1)
  // About what a whole town of the plainer kind is worth.
  expect(port.appeal).toBeGreaterThan(1.5)
  expect(port.appeal).toBeLessThan(1.6)
  // The plainer town cannot be bought here too.
  for (const { id } of TOWN) expect(game.canBuy(port, id)).toBe(false)
})

test('nothing in the town can be had without the money, and god mode spends none', () => {
  const game = new Game()
  const port = malaga(game)
  port.money = 0
  expect(game.level(port, 'homes') || game.raise(port, 'farola') || game.adopt(port, 'rey')).toBe(false)
  game.god = true
  expect(game.level(port, 'homes') && game.raise(port, 'farola') && game.adopt(port, 'rey')).toBe(true)
  expect(port.money).toBe(0)
  // A cat has one home, a sight three stages, and the last castle waits for the whole town.
  expect(game.adopt(port, 'rey')).toBe(false)
  expect(game.raise(port, 'farola') && game.raise(port, 'farola')).toBe(true)
  expect(game.raise(port, 'farola')).toBe(false)
  expect(game.raise(port, 'gibralfaro')).toBe(false)
})

test('an older town keeps every level and cat, is paid back for the rest, and pays no less', () => {
  const old = new Game()
  const levels = { ...malaga(old).levels, homes: 8, gardens: 6, lamps: 5, market: 4, cafes: 5, promenade: 5, jetty: 4, landmarks: 4, cats: 8 }
  const save = { ...JSON.parse(JSON.stringify(malaga(old))), levels, money: 1000, city: undefined }
  const port = malaga(new Game())
  port.restore(JSON.parse(JSON.stringify(save)))
  expect(port.city!.levels).toEqual({ homes: 8, gardens: 5, lamps: 5, cafes: 5, promenade: 5, boats: 4 })
  expect(port.city!.things.map(({ style }) => style)).toEqual(CATS.slice(0, 8))
  expect(port.refunded).toBeGreaterThan(500_000)
  expect(port.money).toBe(1000 + port.refunded)
  expect(port.appeal).toBeGreaterThanOrEqual(1.49)
  // Once saved it is not paid back again, and how it has been dressed is kept.
  port.city!.things.push({ ...thing('homes', 0, 'larios'), paint: { wall: 'x' }, extras: ['pots'] })
  const again = malaga(new Game())
  again.restore(JSON.parse(JSON.stringify(port)))
  expect(again.city).toEqual(port.city)
  expect(again.money).toBe(port.money)
})

test('each part of the town does its job', () => {
  const port = malaga(new Game())
  const bare = malaga(new Game())
  const night = 14 / 24 * DAY
  expect([port.vigour(0), port.vigour(night), port.errands, port.callers]).toEqual([1, 1, 1, 1])
  Object.assign(port.city!.levels, { homes: 8, cafes: 5, gardens: 5, boats: 5, lamps: 5, promenade: 5 })
  expect(port.vigour(0)).toBeGreaterThan(1)
  expect(port.vigour(night)).toBeGreaterThan(port.vigour(0))
  expect(port.errands).toBeGreaterThan(1)
  expect(port.callers).toBeGreaterThan(1)
  port.score(false)
  bare.score(false)
  expect(port.reliability).toBeGreaterThan(bare.reliability)
  expect(port.reliability).toBeLessThan(70)
  const stars = (one: Port) => {
    one.applicants = []
    for (let k = 0; k < 400; k++) {
      one.train(1e6)
      if (one.applicants.length > 2) one.applicants.shift()
      sums.push(Object.values(one.applicants.at(-1)!.skill).reduce((sum, n) => sum + n, 0))
    }
    return sums.splice(0).reduce((sum, n) => sum + n, 0)
  }
  const sums: number[] = []
  expect(stars(port)).toBeGreaterThan(stars(bare) * 1.1)
})

test('each sight does what its card says', () => {
  const game = new Game()
  const port = malaga(game)
  const price = game.price(port, 'crane').cash
  stand(port, 'alcazaba', 1)
  expect(game.price(port, 'crane').cash / price).toBeCloseTo(0.85, 1)
  port.city!.things[0].stage = 3
  expect(game.price(port, 'crane').cash / price).toBeCloseTo(0.7, 1)

  stand(port, 'gibralfaro', 1)
  expect(port.appeal).toBeCloseTo(1.5)
  port.city!.things[1].stage = 2
  expect(port.appeal).toBeCloseTo(2)

  stand(port, 'catedral', 1)
  expect([port.pardon(10), port.pardon(20), port.pardon(10 + DAY)]).toEqual([true, false, true])
  port.city!.things[2].stage = 2
  expect(port.pardon(20 + DAY)).toBe(true)

  port.stats.onTime = 9
  expect(port.ovation).toBe(1)
  stand(port, 'malagueta', 1)
  expect(port.ovation).toBe(3)
  port.stats.onTime = 4
  expect(port.ovation).toBe(1)
  port.city!.things[3].stage = 2
  expect(port.ovation).toBe(3)

  // The better goods never fill more boxes than there are, and the yard is worth more with the Cube than without.
  for (const { id, max } of GOODS) port.levels[id] = max
  const worth = port.worth
  stand(port, 'cubo', 1)
  expect(port.share('luxury')).toBeCloseTo(0.4)
  const more = port.worth
  expect(more).toBeGreaterThan(worth)
  port.city!.things[4].stage = 2
  expect(port.worth).toBeGreaterThan(more)
  expect(GOODS.reduce((sum, { id }) => sum + port.share(id), 0)).toBeLessThanOrEqual(1 + 1e-9)
})

test('with La Farola no storm comes, and the theatre offers a third way out of everything', () => {
  const { game, port, terminal } = sim((g) => {
    g.ports.forEach((one) => (one.owned = one.def.id === 'malaga'))
    stand(malaga(g), 'farola')
    stand(malaga(g), 'teatro', 2)
  })
  void port
  const events = new Events(game, () => [{ port: malaga(game), terminal }], true)
  const seen = new Set<string>()
  for (let k = 0; k < 120; k++) {
    game.time += 1000
    events.update()
    if (!events.current) continue
    seen.add(events.current.title)
    expect(events.current.choices.length).toBe(3)
    events.choose(2)
  }
  expect(seen.size).toBe(4)
  expect([...seen].some((title) => title.includes('Storm'))).toBe(false)
  expect(game.wageLevel).toBe(1)
})

test('a port with its whole town runs, and earns more than one without', () => {
  const earned = [false, true].map((full) => {
    const { game, terminal, run } = sim((g) => {
      g.ports.forEach((one) => (one.owned = one.def.id === 'malaga'))
      const port = malaga(g)
      port.contracts = port.def.contracts.slice(0, 2).map(({ id }) => id)
      port.reliability = 90
      if (!full) return
      for (const kind of LEVEL_KINDS) port.city!.levels[kind] = LEVELS[kind].max
      for (const { id } of SIGHTS) stand(port, id, SIGHT_STAGES)
    })
    run(900)
    expect(terminal.overlaps).toBe(0)
    return malaga(game).stats.earned
  })
  expect(earned[1]).toBeGreaterThan(earned[0] * 1.5)
})

test('every sight and cat for sale has a design, and every design can be built', () => {
  const ids = (kind: string) => CATALOG.find(({ id }) => id === kind)!.designs.map(({ id }) => id)
  expect(ids('sights').sort()).toEqual(SIGHTS.map(({ id }) => id as string).sort())
  expect(ids('cats').sort()).toEqual([...CATS].sort())
  for (const kind of LEVEL_KINDS) {
    const { designs } = CATALOG.find(({ id }) => id === kind)!
    // Every level opens something.
    for (let level = 1; level <= LEVELS[kind].max; level++) expect(designs.some(({ from }) => from === level), `${kind} ${level}`).toBe(true)
  }
  for (const { id: kind, designs } of CATALOG) for (const { id, paint } of designs) expect(build(kind, id, paint).children.length, id).toBeGreaterThan(0)
}, 60000)
