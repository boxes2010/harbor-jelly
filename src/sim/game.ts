import {
  CITY_PAYS, CITY_RANKS, GONE, JOB, LEVELS, LEVEL_KINDS, SIGHTS, SIGHT_STAGES, carryOver, catCost, newCity, thing,
  type CityState, type LevelKind, type SightId, type Thing,
} from './city'
import { chance, reseed } from './random'
import { DAY, hourAt } from './clock'
import { PLAIN } from '../kit'
import { DROPS, WARES, WARES_AT_ONCE, WARE_SHARE, market, newTrade, wareIn, wareOf, type Dealings, type Ware, type WareId, type Way } from './wares'
import { C } from '../style'
import { GRADES, PAY, WAGE, applicant, hand, promotable, samePost, wage, type Post, type Trade, type Worker } from './crew'
import { BERTH_X, CLASSES, SIZES, deepest, type ClassId } from './layout'
import type { Call } from './ship'
import { UNLOCK_ORDER, YARD } from './yard'

const SAVE_KEY = 'harbor-jelly-save-v2'
const OLD_SAVE_KEY = 'harbor-jelly-save-v1'
const AWAY_CAP = 8 * 3600
const AWAY_SHARE = 0.5
const SAVE_EVERY = 10
export const SPEEDS = [1, 10, 50, 100, 500]

// The council stamps the port's record for every ship that leaves on time. This many stamps make a permit.
export const STAMPS_PER_PERMIT = 10
const STAMPS_LOST = 2
// Someone new comes looking for work every few minutes, until this many are waiting in the hall.
export const CREW_POOL = 3
export const TRAIN_TIME = 240
export { WAGE }

// The company's cut of everything a port takes in. It goes into a purse of its own, which founds new ports.
export const COMPANY_SHARE = 0.05
// What a new port opens with, before its size is counted.
const START_CASH = 600
// What the company pays for its next port of the smallest size, by how many it has already. A built-out port
// brings the company about $1 million over a working day and the night after it, with its goods yard and its town
// finished, and a tenth of that with only its quay. The first few come easily; from then on the price keeps step
// with the ports paying for it, so that the wait never shrinks to nothing.
const FOUNDING = [75_000, 2_000_000, 8_000_000, 30_000_000, 75_000_000]
const FOUNDING_STEP = 30_000_000
// Permits that come with a founded port, enough for its second berth. Without them a harbour with a hard rule of
// its own (Shanghai and its typhoons) can sit at one berth, too late with its ships to earn the permits for another.
export const FOUNDING_PERMITS = 2

// What a purchase takes: the port's own cash, council permits for anything that changes the port's footprint,
// and someone to work it for anything that needs a hand: an applicant, or a hand with no machine.
export interface Price {
  cash: number
  permits: number
  crews: number
}

export type UpgradeId =
  | 'berth' | 'dredge' | 'tug' | 'gang' | 'crane' | 'craneSpeed' | 'carrier' | 'carrierSpeed'
  | 'yardBlock' | 'stackHeight' | 'yardCrane' | 'gate'
  | 'spreader' | 'trailer' | 'yardSpreader' | 'truckSpeed' | 'truckLoad' | 'tools' | 'dispatch' | TownId | GoodsId
// What the town beside the port can be given.
export type TownId = 'homes' | 'gardens' | 'lamps' | 'market' | 'cafes' | 'promenade' | 'jetty' | 'landmarks' | 'cats'
// The better goods a port can learn to handle, each at a building of its own in the goods yard.
export type GoodsId = 'cars' | 'medicine' | 'electronics' | 'luxury'

// The four links of the port's chain, in the order a box passes through them.
export type ChainStage = 'Berth' | 'Cranes' | 'Yard' | 'Gate'

export interface Upgrade {
  id: UpgradeId
  // The link of the chain it belongs to, or the town or the goods yard, which are no links of it.
  stage: ChainStage | 'Town' | 'Goods'
  name: string
  // One short line for the card, then the full sentence, then what the next level changes.
  effect: (level: number) => string
  desc: string
  // `fill` is how many times its usual share of the boxes a better good takes here.
  delta: (level: number, fill?: number) => string
  max: number
  cost: (level: number) => number
  permits?: (level: number) => number
  crew?: boolean
}

// The share of its full price that each of an upgrade's first levels goes for, so that a new port has something
// to buy every minute or so. Berths and dredging, which wait on permits, and gangs are never cut.
const OPENING = [0.25, 0.4, 0.55, 0.7, 0.85]
const FULL_PRICE: UpgradeId[] = [
  'berth', 'dredge', 'gang', 'spreader', 'trailer', 'yardSpreader', 'truckSpeed', 'truckLoad', 'tools', 'dispatch',
  'homes', 'gardens', 'lamps', 'market', 'cafes', 'promenade', 'jetty', 'landmarks', 'cats',
  'cars', 'medicine', 'electronics', 'luxury',
]

// How much faster than the first machines each level makes them go, as a share.
export const STEP = { crane: 0.15, tractor: 0.15, yard: 0.2, tug: 0.25, truck: 0.15, tools: 0.15 }
// Most ladders come in two parts. The first levels build a young port; the later ones are for a full quay with good
// boxes crossing it, and start again at the price given, so that each is worth some hours of what such a port takes.
const ladder = (first: number, step: number, turn: number, later: number, on: number) =>
  (n: number) => (n < turn ? first * step ** n : later * on ** (n - turn))
export const CRANES_PER_BERTH = 3
// How many ships wait offshore at most, and the seconds a booth takes over a lorry.
export const MAX_QUEUE = 5
export const GATE_INTERVAL = 12
// Seconds between paydays.
export const PAYDAY = 60
export const GANGS_PER_YARD = 4
// A crane keeps about this many tractors busy; more would only stand idle on the payroll.
const TRACTORS_PER_CRANE = 3
const START_BLOCKS = 2
// What it costs to run a quay crane along the rails to the next berth.
export const CRANE_MOVE = 500

// Something on offer: an upgrade, and for a crane or a yard block the place the player picked for it.
export interface Offer {
  id: UpgradeId
  at?: number
}
// The trade of whoever works each kind of machine. A berth is built with a crane.
const TRADE_OF: Partial<Record<UpgradeId, Trade>> = {
  berth: 'crane', crane: 'crane', carrier: 'tractor', yardBlock: 'yard', gate: 'gate', gang: 'fitter',
}

// What a stretch of quay is given over to. A yard does one thing at a time: it is a container berth, or one
// of the works below. The first berth is always a container berth.
export type Works = 'shipyard' | 'repair' | 'navy' | 'ferry'
export type Industry = 'boxes' | Works
export type VesselId = 'tugboat' | 'trawler' | 'patrol' | 'ferry' | 'frigate' | 'coaster'

// One kind of work a yard takes: the vessel, the seconds of one gang's work in it, and what it pays.
export interface Job {
  vessel: VesselId
  name: string
  work: number
  fee: number
  bonus: number
  hull: string
}

export interface WorksDef {
  name: string
  short: string
  blurb: string
  // What founding one costs, against a container berth on the same site, and any permits on top.
  price: number
  permits: number
  // Seconds between ships for the yard, least and most. A shipyard makes its own work and has none.
  every: [number, number] | null
  // Booked ships come whether the yard is free or not and wait offshore. Others only come to a free yard.
  booked: boolean
  // Dollars a minute paid for keeping the yard ready, while the port's reliability holds up.
  retainer: number
  // A ship's deadline: the time the work takes, as much again as `slack`, and seconds to come and go. A booked
  // ship's is reckoned for one gang, so more gangs earn the bonus for an early turn; any other is quoted from
  // the gangs the yard has when she is taken on.
  slack: number
  transit: number
  jobs: Job[]
  names: string[]
}

export const RETAINER_FLOOR = 60
// Share of a newbuilding's price paid at each quarter of the work. The rest is paid on delivery.
export const STAGE_PAY = 0.15

export const WORKS: Record<Works, WorksDef> = {
  shipyard: {
    name: 'Shipyard', short: 'Shipyard', price: 1, permits: 0, every: null, booked: false, retainer: 0, slack: 1.25, transit: 0,
    blurb: 'Builds one vessel at a time, section by section under its gantry, and launches her sideways. '
      + 'The price is paid in stages as the hull grows, and the delivery date is quoted from the gangs on the slip.',
    jobs: [
      { vessel: 'tugboat', name: 'Harbour tug', work: 1500, fee: 2000, bonus: 400, hull: C.maroon },
      { vessel: 'trawler', name: 'Stern trawler', work: 2400, fee: 3300, bonus: 660, hull: C.tealDeep },
      { vessel: 'patrol', name: 'Patrol boat', work: 3600, fee: 5200, bonus: 1040, hull: C.slate },
      { vessel: 'ferry', name: 'Car ferry', work: 5400, fee: 8300, bonus: 1660, hull: C.navy },
    ],
    names: ['HULL 101', 'HULL 102', 'HULL 103', 'HULL 104', 'HULL 105', 'HULL 106', 'HULL 107', 'HULL 108'],
  },
  repair: {
    name: 'Repair dock', short: 'Dock', price: 0.8, permits: 0, every: [200, 380], booked: false, retainer: 0, slack: 1.4, transit: 100,
    blurb: 'A ship lift between two piers. Ships come in for hull cleaning, painting and engine work whenever '
      + 'the dock is free, are lifted clear of the water, and pay when they float off again.',
    jobs: [
      { vessel: 'tugboat', name: 'Tug refit', work: 260, fee: 340, bonus: 85, hull: C.maroon },
      { vessel: 'trawler', name: 'Trawler overhaul', work: 380, fee: 500, bonus: 125, hull: C.tealDeep },
      { vessel: 'coaster', name: 'Hull survey and paint', work: 700, fee: 920, bonus: 230, hull: C.iron },
      { vessel: 'ferry', name: 'Ferry dry-docking', work: 900, fee: 1200, bonus: 300, hull: C.navy },
    ],
    names: ['BULLDOG', 'SKUA', 'NORTHERN LIGHT', 'GANNET', 'ROSA', 'HAVSULA', 'TEAL', 'AURORA', 'BRISK', 'DUNLIN'],
  },
  navy: {
    name: 'Naval base', short: 'Navy', price: 0.7, permits: 1, every: [300, 420], booked: true, retainer: 60, slack: 1.5, transit: 120,
    blurb: 'The navy pays a standing retainer to keep the berth ready and sends its ships in on a rota to store, '
      + 'fuel and make good. They come whether the berth is free or not, and a port that keeps them waiting loses the retainer.',
    jobs: [
      { vessel: 'patrol', name: 'Patrol boat storing', work: 150, fee: 200, bonus: 100, hull: C.slate },
      { vessel: 'frigate', name: 'Frigate maintenance period', work: 300, fee: 420, bonus: 200, hull: C.slate },
    ],
    names: ['P281 KESTREL', 'P282 MERLIN', 'P283 HOBBY', 'F310 RESOLVE', 'F311 STEADFAST'],
  },
  ferry: {
    name: 'Ferry terminal', short: 'Ferry', price: 0.5, permits: 0, every: [170, 210], booked: true, retainer: 0, slack: 1.5, transit: 100,
    blurb: 'A car ferry runs to a timetable: she is alongside for a few minutes while the linesmen turn her round, '
      + 'and pays for every sailing that leaves on time.',
    jobs: [{ vessel: 'ferry', name: 'Ferry sailing', work: 45, fee: 130, bonus: 50, hull: C.navy }],
    names: ['SOUND LINK', 'ISLAND QUEEN'],
  },
}
// What converting a yard to another use costs, against founding it new.
const CONVERT = 0.5

// What ships carry, and what it asks of the port. `dwell` is how long an import waits for its truck,
// `heft` how much slower a quay crane handles it, and `liveries` the box colours it comes in.
export type CargoId = 'goods' | 'food' | 'machines'
export const CARGO: Record<CargoId, { name: string; note: string; dwell: [number, number]; heft: number; liveries: number[] }> = {
  goods: {
    name: 'Dry goods', note: 'Ordinary boxes. Nothing special is asked of the port.',
    dwell: [240, 600], heft: 1, liveries: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  },
  food: {
    name: 'Chilled food', note: 'Pays well and cannot wait: short deadlines, and trucks come for it within a couple of minutes.',
    dwell: [60, 150], heft: 1, liveries: [4, 8, 3],
  },
  machines: {
    name: 'Machinery', note: 'Heavy lifts at the best rates. Quay cranes handle them at two thirds of their speed.',
    dwell: [240, 600], heft: 1.5, liveries: [2, 6, 7],
  },
}

// How often a line's ships call, against its timetable. More sailings is more money if the port keeps up.
export const SAILINGS = [
  { name: 'Fewer sailings', every: 1.35 }, { name: 'Usual sailings', every: 1 }, { name: 'More sailings', every: 0.75 },
]
const USUAL = 1

const faster = (what: string, step: number) => (n: number) => `${what} ${100 + step * n}% → ${100 + step * (n + 1)}%`

export const UPGRADES: Upgrade[] = [
  {
    id: 'berth', stage: 'Berth', name: 'Container berth', max: BERTH_X.length - 1, cost: (n) => 6000 * 3.2 ** n,
    permits: (n) => 2 + 2 * n, crew: true,
    effect: () => 'One more ship at once',
    desc: 'Works one more ship at once. Comes with its first crane.',
    delta: (n) => `Berths ${n + 1} → ${n + 2}`,
  },
  {
    id: 'dredge', stage: 'Berth', name: 'Dredging', max: 5, cost: ladder(2500, 3.6, 2, 400_000, 22),
    permits: (n) => [1, 3, 6, 12, 20, 25][n],
    effect: () => 'Bigger ships call',
    desc: 'Bigger ships can call. The channel is shut meanwhile.',
    delta: (n) => (n < CLASSES[SIZES.at(-1)!].dredge ? `Largest ship ${deepest(n).name} → ${deepest(n + 1).name}` : 'The biggest ships no longer wait for high water'),
  },
  {
    id: 'tug', stage: 'Berth', name: 'Tugs', max: 8, cost: ladder(600, 2, 3, 60_000, 6),
    effect: () => 'Quicker berthing',
    desc: 'Ships berth and leave faster.',
    delta: faster('Manoeuvring speed', STEP.tug * 100),
  },
  {
    id: 'gang', stage: 'Berth', name: 'Yard gang', max: (GANGS_PER_YARD - 1) * (BERTH_X.length - 1), cost: (n) => 700 * 1.5 ** n,
    crew: true,
    effect: () => 'One more gang',
    desc: 'A dock works as fast as its gangs. Up to four each.',
    delta: () => 'One more gang at the yard',
  },
  {
    id: 'tools', stage: 'Berth', name: 'Power tools', max: 10, cost: (n) => 3000 * 2.8 ** n,
    effect: () => 'Gangs 15% faster',
    desc: 'Every yard gang works faster.',
    delta: faster('Gang speed', STEP.tools * 100),
  },
  {
    id: 'crane', stage: 'Cranes', name: 'Quay crane', max: CRANES_PER_BERTH * BERTH_X.length - 1, cost: (n) => 800 * 1.5 ** n,
    crew: true,
    effect: () => 'One more crane',
    desc: 'Works a berth\'s ships faster. Up to three each.',
    delta: (n) => `Quay cranes ${n + 1} → ${n + 2}`,
  },
  {
    id: 'craneSpeed', stage: 'Cranes', name: 'Crane drives', max: 15, cost: ladder(400, 1.8, 5, 150_000, 2.4),
    effect: () => 'Cranes 15% faster',
    desc: 'Every quay crane lifts faster.',
    delta: faster('Crane speed', STEP.crane * 100),
  },
  {
    id: 'spreader', stage: 'Cranes', name: 'Big spreaders', max: 2, cost: ladder(250_000, 1, 1, 80_000_000, 1),
    permits: (n) => 3 + 5 * n,
    effect: () => 'More boxes a lift',
    desc: 'Every quay crane lifts boxes stacked together.',
    delta: (n) => `Boxes on each crane lift ${n + 1} → ${n + 2}`,
  },
  {
    id: 'carrier', stage: 'Yard', name: 'Yard tractor', max: 23, cost: (n) => 300 * 1.25 ** n,
    crew: true,
    effect: () => 'One more tractor',
    desc: 'Carries boxes between the cranes and the stacks.',
    delta: (n) => `Tractors ${n + 1} → ${n + 2}`,
  },
  {
    id: 'carrierSpeed', stage: 'Yard', name: 'Tractor engines', max: 15, cost: ladder(350, 1.8, 5, 150_000, 2.4),
    effect: () => 'Drive 15% faster',
    desc: 'Every tractor drives faster.',
    delta: faster('Tractor speed', STEP.tractor * 100),
  },
  {
    id: 'trailer', stage: 'Yard', name: 'Stacked loads', max: 3, cost: ladder(100_000, 1, 1, 8_000_000, 25),
    permits: (n) => 2 + 3 * n,
    effect: () => 'More boxes a trip',
    desc: 'Every tractor carries boxes stacked up.',
    delta: (n) => `Boxes on each tractor trip ${n + 1} → ${n + 2}`,
  },
  {
    id: 'dispatch', stage: 'Yard', name: 'Radio dispatch', max: 1, cost: () => 20_000,
    effect: () => 'Loads called ahead',
    desc: 'The next export is on its way before the crane needs it.',
    delta: () => 'Tractors fetch the next load while the crane works',
  },
  {
    id: 'yardBlock', stage: 'Yard', name: 'Yard block', max: 10, cost: (n) => 500 * 1.45 ** n,
    // The first six blocks are land the port already has leave to use.
    permits: (n) => (n >= 4 ? 1 : 0), crew: true,
    effect: () => 'More stack space',
    desc: 'More ground for stacks, with its own yard crane.',
    delta: (n) => `Yard blocks ${n + 2} → ${n + 3}`,
  },
  {
    id: 'stackHeight', stage: 'Yard', name: 'Stack height', max: 4, cost: ladder(900, 2.2, 2, 500_000, 60),
    effect: () => 'One box higher',
    desc: 'More room, but buried boxes take longer to dig out.',
    delta: (n) => `Stacks ${n + 2} → ${n + 3} boxes high`,
  },
  {
    id: 'yardCrane', stage: 'Yard', name: 'Yard crane drives', max: 14, cost: ladder(450, 1.8, 4, 150_000, 2.4),
    effect: () => 'Lifts 20% faster',
    desc: 'Every yard crane lifts faster.',
    delta: faster('Yard crane speed', STEP.yard * 100),
  },
  {
    id: 'yardSpreader', stage: 'Yard', name: 'Yard spreaders', max: 2, cost: ladder(200_000, 1, 1, 50_000_000, 1),
    permits: (n) => 2 + 4 * n,
    effect: () => 'More boxes a lift',
    desc: 'Every yard crane lifts boxes stacked together.',
    delta: (n) => `Boxes on each yard lift ${n + 1} → ${n + 2}`,
  },
  {
    id: 'gate', stage: 'Gate', name: 'Gate lane', max: 5, cost: (n) => 450 * 1.9 ** n,
    crew: true,
    effect: () => 'More trucks',
    desc: 'More trucks take imports away and bring exports in.',
    delta: (n) => `Gate lanes ${n + 1} → ${n + 2}`,
  },
  {
    id: 'truckSpeed', stage: 'Gate', name: 'Faster trucks', max: 12, cost: ladder(2000, 2.2, 3, 60_000, 2.7),
    effect: () => 'Trucks 15% faster',
    desc: 'Trucks drive faster and are through the gate sooner.',
    delta: faster('Truck speed', STEP.truck * 100),
  },
  {
    id: 'truckLoad', stage: 'Gate', name: 'Bigger loads', max: 3, cost: ladder(100_000, 1, 1, 5_000_000, 30),
    permits: (n) => 2 + 3 * n,
    effect: () => 'More boxes a truck',
    desc: 'Every truck brings and takes boxes stacked up.',
    delta: (n) => `Boxes on each truck ${n + 1} → ${n + 2}`,
  },
]

// The town beside the port. Nothing here speeds a box up: every step puts something new in the streets, and a
// handsomer town makes ships pay the port more (`Port.appeal`). The first steps cost pocket money and the last
// ones the best part of a day's takings, so that a port has something to save for long after its quay is full.
const appeal = () => `Ships pay ${TOWN_PAYS * 100}% more`
export const TOWN: (Upgrade & { id: TownId })[] = ([
  ['homes', 'Homes', 8, 300, 3.2, 'Houses along the waterfront, then up on the terrace.'],
  ['gardens', 'Gardens', 6, 200, 5, 'Trees, hedges and flower beds.'],
  ['lamps', 'Street lamps', 5, 400, 6, 'Lamps along the street, lit from dusk.'],
  ['market', 'Market square', 5, 1000, 5.5, 'Stalls, a fountain and bunting on the square.'],
  ['cafes', 'Cafés', 5, 800, 5.5, 'Tables under parasols, and people to sit at them.'],
  ['promenade', 'Promenade', 5, 600, 6, 'Benches and people by the water.'],
  ['jetty', 'Town boats', 5, 1500, 5, 'Boats of the town\'s own, moored at the jetty.'],
  ['landmarks', 'Landmarks', 6, 3000, 3.6, 'What each harbour is known by.'],
  ['cats', 'Harbour cats', 8, 500, 3.2, 'Another stray given a home. Each picks a spot and stays there.'],
] as const).map(([id, name, max, first, step, desc]) => ({
  id, name, max, desc, stage: 'Town', cost: (n: number) => first * step ** n, effect: appeal,
  delta: (n: number) => `${name} ${n} → ${n + 1}`,
}))
// How much more ships pay for each step taken in the town, as a share.
export const TOWN_PAYS = 0.01
// What a town is called once it has taken so many steps. Each new name comes with a permit.
export const TOWN_RANKS = [
  { from: 0, name: 'Hamlet' }, { from: 8, name: 'Village' }, { from: 20, name: 'Town' }, { from: 36, name: 'City' },
  { from: 53, name: 'Pride of the coast' },
]

// The better goods. Nothing here moves a box faster either: a full port can only lift so many, so past that point
// it grows by what is in them. Every step of a building makes `GOODS_SHARE` more of the boxes on every ship its
// kind, and each of those pays `pays` times the ordinary fee. `livery` is the colour its boxes come in.
export const GOODS_SHARE = 0.025
export const GOODS_STEPS = 8
// How far the building before has to be along before the next can be started.
export const GOODS_READY = 4
export const GOODS: (Upgrade & { id: GoodsId; kind: string; pays: number; livery: number })[] = ([
  ['cars', 'Car hall', 'Cars', 4, 8000, 'A grey box of cars'],
  ['medicine', 'Cold store', 'Medicine', 8, 50_000, 'A green box of medicine'],
  ['electronics', 'Tech hall', 'Electronics', 16, 250_000, 'A yellow box of electronics'],
  ['luxury', 'Treasure house', 'Luxury goods', 32, 1_000_000, 'A black box of luxury goods'],
] as const).map(([id, name, kind, pays, first, desc], i) => ({
  id, name, kind, pays, livery: PLAIN + i, max: GOODS_STEPS, stage: 'Goods', cost: (n: number) => first * 1.35 ** n,
  desc: `${desc} pays ${pays} times an ordinary box.`,
  // Breaking the ground takes the council's leave. What is added to a building after that does not.
  permits: (n: number) => (n === 0 ? i + 1 : 0),
  effect: () => `${kind} in more boxes`,
  delta: (n: number, fill = 1) => `${kind} in ${percent(n * GOODS_SHARE * fill)} → ${percent((n + 1) * GOODS_SHARE * fill)} of boxes`,
}))
const percent = (share: number) => `${+(share * 100).toFixed(1)}%`
export const upgradeOf = (id: UpgradeId): Upgrade => [...UPGRADES, ...TOWN, ...GOODS].find((u) => u.id === id)!

export interface Contract {
  id: string
  line: string
  route: string
  every: number
  unload: number
  load: number
  fee: number
  bonus: number
  window: number
  minReliability: number
  ship: ClassId
  hull: string
  ships: string[]
  // What the line carries. Left out, it is dry goods.
  cargo?: CargoId
}

// Which scenery a port is built with.
export type Look = 'nordic' | 'sunbelt' | 'rotterdam' | 'yokohama' | 'losangeles' | 'shanghai'

// What is different about working one harbour. Anything left out is as it is everywhere else.
export interface Rules {
  name: string
  text: string
  // Dredging already done when the port opens, and how far it can be taken.
  depth?: number
  deepest?: number
  // The tide: seconds from one high water to the next, and the level, from -1 at low water to 1 at high,
  // under which a ship that needs all the channel's depth cannot move.
  tide?: { period: number; sill: number }
  // Typhoons: seconds between them, least and most, the warning given, and how long one blows.
  typhoon?: { every: [number, number]; warning: number; blow: number }
  // The yard blocks the port has ground for: the first and the last of them.
  plots?: [number, number]
  // The share of her bonus a ship that leaves late costs the port.
  fine?: number
  // Imports wait this many times as long for a truck, and in these hours of the day only `crawl` of the
  // trucks get through.
  dwell?: number
  rush?: { hours: [number, number][]; crawl: number }
  // Pay, against what the same hand earns anywhere else.
  wages?: number
}

export interface PortDef {
  id: string
  name: string
  // The country, for the famous ones.
  where?: string
  // Where it lies on the globe, as longitude and latitude: sets how long a ship is at sea between two ports.
  sea: [number, number]
  blurb: string
  // A second-tier harbour, where a new player can start.
  start?: boolean
  // Has a town with designs of its own, built and dressed piece by piece (`city.ts`).
  city?: boolean
  look: Look
  rules?: Rules
  // Smallest line first: a new port opens with only that one signed.
  contracts: Contract[]
}

// The biggest business there is, at every port: what it is worth is counted from the size of the port. The ships are
// larger than any the first dredging lets in, and each needs far more of the quay than the lines before.
const GRAND: Omit<Contract, 'line' | 'route' | 'ships'>[] = [
  { id: 'polar', every: 420, unload: 56, load: 48, fee: 46, bonus: 5200, window: 420, minReliability: 84, ship: 'neo', hull: C.tealDeep, cargo: 'food' },
  { id: 'mega', every: 600, unload: 120, load: 100, fee: 40, bonus: 9000, window: 660, minReliability: 85, ship: 'mega', hull: C.navy },
  { id: 'plant', every: 720, unload: 70, load: 40, fee: 80, bonus: 9500, window: 660, minReliability: 86, ship: 'mega', hull: C.maroon, cargo: 'machines' },
  { id: 'grand', every: 720, unload: 180, load: 150, fee: 48, bonus: 18000, window: 780, minReliability: 88, ship: 'malacca', hull: C.tealDeep },
  { id: 'titan', every: 900, unload: 260, load: 220, fee: 60, bonus: 36000, window: 900, minReliability: 90, ship: 'titan', hull: C.iron },
]
type Names = [line: string, route: string, ships: string[]]
const grandLines = (first: number, lines: Names[]): Contract[] => GRAND.map((terms, i) => ({
  ...terms, fee: Math.round((terms.fee * first) / 20), bonus: Math.round((terms.bonus * first) / 2000) * 100,
  line: lines[i][0], route: lines[i][1], ships: lines[i][2],
}))

// The timetable of the smallest ports. Every one of them grows at the same pace; the lines are their own.
const SMALL: Omit<Contract, 'line' | 'route' | 'ships'>[] = [
  { id: 'feeder', every: 210, unload: 6, load: 6, fee: 27, bonus: 150, window: 300, minReliability: 0, ship: 'coaster', hull: C.navy },
  { id: 'intra', every: 300, unload: 14, load: 10, fee: 22, bonus: 400, window: 420, minReliability: 60, ship: 'feeder', hull: C.maroon },
  { id: 'coast', every: 270, unload: 20, load: 16, fee: 23, bonus: 520, window: 400, minReliability: 66, ship: 'feeder', hull: C.iron },
  { id: 'ocean', every: 420, unload: 32, load: 24, fee: 26, bonus: 1200, window: 480, minReliability: 72, ship: 'panamax', hull: C.tealDeep },
  { id: 'long', every: 460, unload: 40, load: 32, fee: 28, bonus: 1700, window: 520, minReliability: 78, ship: 'panamax', hull: C.navy },
  { id: 'world', every: 600, unload: 72, load: 56, fee: 30, bonus: 3600, window: 720, minReliability: 82, ship: 'neo', hull: C.iron },
  { id: 'fresh', every: 260, unload: 12, load: 10, fee: 30, bonus: 620, window: 290, minReliability: 68, ship: 'feeder', hull: C.tealDeep, cargo: 'food' },
  { id: 'heavy', every: 540, unload: 22, load: 12, fee: 44, bonus: 1900, window: 540, minReliability: 76, ship: 'panamax', hull: C.maroon, cargo: 'machines' },
]
const smallLines = (lines: Names[], grand: Names[]): Contract[] =>
  [...SMALL.map((terms, i) => ({ ...terms, line: lines[i][0], route: lines[i][1], ships: lines[i][2] })), ...grandLines(20, grand)]

export const PORTS: PortDef[] = [
  {
    sea: [5, 60], id: 'sound', name: 'Jelly Sound', blurb: 'A small northern harbour.', start: true, look: 'nordic',
    contracts: [
      { id: 'feeder', line: 'Baltic Feeder', route: 'Coastal loop', every: 210, unload: 6, load: 6, fee: 27, bonus: 150, window: 300, minReliability: 0, ship: 'coaster', hull: C.navy, ships: ['NORDHAVN', 'MOLLY B'] },
      { id: 'intra', line: 'Kittiwake Lines', route: 'Regional', every: 300, unload: 14, load: 10, fee: 22, bonus: 400, window: 420, minReliability: 60, ship: 'feeder', hull: C.maroon, ships: ['KITTIWAKE', 'FULMAR'] },
      { id: 'skerry', line: 'Skerry Line', route: 'North Sea', every: 270, unload: 20, load: 16, fee: 23, bonus: 520, window: 400, minReliability: 66, ship: 'feeder', hull: C.iron, ships: ['SKERRY', 'EIDER'] },
      { id: 'transpac', line: 'Sea Glass Maritime', route: 'Transpacific', every: 420, unload: 32, load: 24, fee: 26, bonus: 1200, window: 480, minReliability: 72, ship: 'panamax', hull: C.tealDeep, ships: ['SEA GLASS', 'TIDEWATER'] },
      { id: 'atlantic', line: 'Grey Heron Atlantic', route: 'Transatlantic', every: 460, unload: 40, load: 32, fee: 28, bonus: 1700, window: 520, minReliability: 78, ship: 'panamax', hull: C.navy, ships: ['GREY HERON', 'PETREL'] },
      { id: 'asiaeu', line: 'Iron Star', route: 'Asia–Europe', every: 600, unload: 72, load: 56, fee: 30, bonus: 3600, window: 720, minReliability: 82, ship: 'neo', hull: C.iron, ships: ['IRON STAR', 'POLARIS'] },
      { id: 'fresh', line: 'Fjord Fresh', route: 'Fish and dairy', every: 260, unload: 12, load: 10, fee: 30, bonus: 620, window: 290, minReliability: 68, ship: 'feeder', hull: C.tealDeep, ships: ['SILVERFIN', 'COLDWATER'], cargo: 'food' },
      { id: 'heavy', line: 'Nordic Heavy Lift', route: 'Turbines and plant', every: 540, unload: 22, load: 12, fee: 44, bonus: 1900, window: 540, minReliability: 76, ship: 'panamax', hull: C.maroon, ships: ['ATLAS', 'STRONGBACK'], cargo: 'machines' },
      ...grandLines(20, [
        ['Aurora Reefer', 'Arctic catch', ['AURORA', 'ICEBLINK']],
        ['Kraken Line', 'Asia–Europe', ['KRAKEN', 'MAELSTROM']],
        ['Mjolnir Heavy', 'Wind farms', ['MJOLNIR', 'SLEIPNIR']],
        ['Midnight Sun', 'Round the world', ['MIDNIGHT SUN', 'SOLSTICE']],
        ['Jotun', 'The big run', ['JOTUN', 'YMIR']],
      ]),
    ],
  },
  {
    sea: [-6, 36], id: 'amber', name: 'Amber Bay', start: true, look: 'sunbelt',
    blurb: 'A busier coast, where every line pays more and everything costs more.',
    contracts: [
      { id: 'coastal', line: 'Pelican Coastal', route: 'Bay shuttle', every: 210, unload: 6, load: 6, fee: 37, bonus: 220, window: 300, minReliability: 0, ship: 'coaster', hull: C.tealDeep, ships: ['PELICAN', 'SANDPIPER'] },
      { id: 'sunbelt', line: 'Mesa Lines', route: 'Gulf run', every: 290, unload: 16, load: 12, fee: 30, bonus: 520, window: 420, minReliability: 60, ship: 'feeder', hull: C.iron, ships: ['MESA', 'SAGUARO'] },
      { id: 'reef', line: 'Coral Coast Line', route: 'Island run', every: 260, unload: 22, load: 18, fee: 31, bonus: 680, window: 400, minReliability: 66, ship: 'feeder', hull: C.navy, ships: ['CORAL COAST', 'TRADEWIND'] },
      { id: 'pacific', line: 'Long Swell Pacific', route: 'Transpacific', every: 400, unload: 36, load: 28, fee: 36, bonus: 1600, window: 480, minReliability: 72, ship: 'panamax', hull: C.maroon, ships: ['LONG SWELL', 'PACIFICA'] },
      { id: 'andes', line: 'Condor Pacific', route: 'South Pacific', every: 450, unload: 44, load: 34, fee: 38, bonus: 2200, window: 520, minReliability: 78, ship: 'panamax', hull: C.tealDeep, ships: ['CONDOR', 'ALTIPLANO'] },
      { id: 'meridian', line: 'Meridian', route: 'Round the world', every: 580, unload: 76, load: 60, fee: 42, bonus: 4800, window: 720, minReliability: 82, ship: 'neo', hull: C.navy, ships: ['MERIDIAN', 'ZENITH'] },
      { id: 'citrus', line: 'Citrus Reefer', route: 'Fruit run', every: 250, unload: 14, load: 12, fee: 40, bonus: 820, window: 300, minReliability: 68, ship: 'feeder', hull: C.maroon, ships: ['VALENCIA', 'TANGELO'], cargo: 'food' },
      { id: 'sierra', line: 'Sierra Heavy Lift', route: 'Mining plant', every: 520, unload: 24, load: 14, fee: 56, bonus: 2500, window: 560, minReliability: 76, ship: 'panamax', hull: C.iron, ships: ['SIERRA', 'BULLDOG'], cargo: 'machines' },
      ...grandLines(28, [
        ['Mango Express', 'Tropical fruit', ['MANGO', 'PAPAYA']],
        ['Blue Whale Pacific', 'Transpacific', ['BLUE WHALE', 'HUMPBACK']],
        ['Copperhead Heavy', 'Mines and mills', ['COPPERHEAD', 'RATTLER']],
        ['Golden Hour', 'Round the world', ['GOLDEN HOUR', 'AFTERGLOW']],
        ['Colossus', 'The big run', ['COLOSSUS', 'GOLIATH']],
      ]),
    ],
  },
  {
    sea: [4, 52], id: 'rotterdam', name: 'Rotterdam', where: 'Netherlands', look: 'rotterdam',
    blurb: 'Europe\'s front door, at the mouth of the Maas.',
    rules: {
      name: 'North Sea tide',
      text: 'A ship that needs all the depth the channel has moves only around high water. Dredge deeper than she needs, one step further than anywhere else, and she comes and goes at any tide.',
      deepest: 6, tide: { period: 720, sill: -0.3 },
    },
    contracts: [
      { id: 'maas', line: 'Maas Shuttle', route: 'River run', every: 210, unload: 6, load: 6, fee: 47, bonus: 280, window: 300, minReliability: 0, ship: 'coaster', hull: C.navy, ships: ['MAASVLIET', 'WAAL'] },
      { id: 'hansa', line: 'Hansa Feeder', route: 'Baltic loop', every: 290, unload: 16, load: 12, fee: 38, bonus: 650, window: 420, minReliability: 60, ship: 'feeder', hull: C.maroon, ships: ['HANSA', 'KOGGE'] },
      { id: 'dogger', line: 'Doggerbank Line', route: 'North Sea', every: 260, unload: 22, load: 18, fee: 39, bonus: 850, window: 400, minReliability: 66, ship: 'feeder', hull: C.iron, ships: ['DOGGERBANK', 'NOORDZEE'] },
      { id: 'oranje', line: 'Oranje Atlantic', route: 'Transatlantic', every: 400, unload: 36, load: 28, fee: 45, bonus: 2000, window: 540, minReliability: 72, ship: 'panamax', hull: C.tealDeep, ships: ['ORANJE', 'ZEELAND'] },
      { id: 'kaap', line: 'Kaap Lijn', route: 'Cape route', every: 450, unload: 44, load: 34, fee: 48, bonus: 2750, window: 580, minReliability: 78, ship: 'panamax', hull: C.navy, ships: ['GOEDE HOOP', 'BATAVIA'] },
      { id: 'zijde', line: 'Zijde Express', route: 'Asia–Europe', every: 580, unload: 76, load: 60, fee: 53, bonus: 6000, window: 780, minReliability: 82, ship: 'neo', hull: C.maroon, ships: ['ZIJDE', 'MERWEDE'] },
      { id: 'bloem', line: 'Westland Bloem', route: 'Flowers and greens', every: 250, unload: 14, load: 12, fee: 50, bonus: 1000, window: 300, minReliability: 68, ship: 'feeder', hull: C.tealDeep, ships: ['TULP', 'WESTLAND'], cargo: 'food' },
      { id: 'rijn', line: 'Rijn Heavy Lift', route: 'Dredgers and cranes', every: 520, unload: 24, load: 14, fee: 70, bonus: 3100, window: 600, minReliability: 76, ship: 'panamax', hull: C.iron, ships: ['SCHELDE', 'KRAANVOGEL'], cargo: 'machines' },
      ...grandLines(35, [
        ['Polder Vers', 'Cheese and greens', ['GOUDA', 'EDAM']],
        ['Nieuwe Waterweg', 'Asia–Europe', ['WATERWEG', 'EUROPOORT']],
        ['Delta Works', 'Storm barriers', ['OOSTERSCHELDE', 'MAESLANT']],
        ['Gouden Eeuw', 'Round the world', ['NACHTWACHT', 'VERMEER']],
        ['Leviathan', 'The big run', ['LEVIATHAN', 'BEHEMOTH']],
      ]),
    ],
  },
  {
    sea: [140, 35], id: 'yokohama', name: 'Yokohama', where: 'Japan', look: 'yokohama',
    blurb: 'Tokyo Bay, under Mount Fuji: a port hemmed in by its own city.',
    rules: {
      name: 'No room, no excuses',
      text: 'The city keeps both ends of the waterfront, so the yard has seven blocks and no more. The lines run to the minute: a ship that leaves late is fined half her bonus.',
      plots: [3, 9], fine: 0.5,
    },
    contracts: [
      { id: 'bay', line: 'Tokyo Bay Feeder', route: 'Bay shuttle', every: 210, unload: 6, load: 6, fee: 65, bonus: 380, window: 280, minReliability: 0, ship: 'coaster', hull: C.navy, ships: ['HAMAKAZE', 'SHIOKAZE'] },
      { id: 'seto', line: 'Seto Inland Line', route: 'Inland Sea', every: 280, unload: 16, load: 14, fee: 53, bonus: 900, window: 390, minReliability: 62, ship: 'feeder', hull: C.tealDeep, ships: ['SETO', 'AWAJI'] },
      { id: 'kuroshio', line: 'Kuroshio Lines', route: 'East Asia loop', every: 270, unload: 22, load: 18, fee: 54, bonus: 1190, window: 380, minReliability: 68, ship: 'feeder', hull: C.iron, ships: ['KUROSHIO', 'OYASHIO'] },
      { id: 'hokuto', line: 'Hokuto Pacific', route: 'North Pacific', every: 410, unload: 36, load: 30, fee: 62, bonus: 2760, window: 450, minReliability: 74, ship: 'panamax', hull: C.maroon, ships: ['HOKUTO', 'TSUBAME'] },
      { id: 'minami', line: 'Minami Cross', route: 'Australia run', every: 460, unload: 42, load: 34, fee: 66, bonus: 3840, window: 490, minReliability: 80, ship: 'panamax', hull: C.navy, ships: ['MINAMI', 'TANCHO'] },
      { id: 'asahi', line: 'Asahi World Line', route: 'Round the world', every: 600, unload: 76, load: 60, fee: 73, bonus: 8400, window: 680, minReliability: 84, ship: 'neo', hull: C.iron, ships: ['ASAHI', 'FUJISAN'] },
      { id: 'sanriku', line: 'Sanriku Fresh', route: 'Tuna and scallops', every: 240, unload: 14, load: 12, fee: 70, bonus: 1440, window: 280, minReliability: 70, ship: 'feeder', hull: C.tealDeep, ships: ['MAGURO', 'HOTATE'], cargo: 'food' },
      { id: 'keihin', line: 'Keihin Heavy', route: 'Machine tools', every: 500, unload: 24, load: 18, fee: 97, bonus: 4320, window: 520, minReliability: 78, ship: 'panamax', hull: C.maroon, ships: ['KEIHIN', 'DAIKOKU'], cargo: 'machines' },
      ...grandLines(49, [
        ['Sakura Reefer', 'Wagyu and melons', ['SAKURA', 'UME']],
        ['Kujira Line', 'Transpacific', ['KUJIRA', 'SHACHI']],
        ['Shinkansen Heavy', 'Trains and robots', ['HAYABUSA', 'NOZOMI']],
        ['Rising Sun World', 'Round the world', ['HINODE', 'AKATSUKI']],
        ['Ryujin', 'The big run', ['RYUJIN', 'RAIJIN']],
      ]),
    ],
  },
  {
    sea: [-118, 34], id: 'losangeles', name: 'Los Angeles', where: 'United States', look: 'losangeles',
    blurb: 'San Pedro Bay, where the Pacific trade meets the American road.',
    rules: {
      name: 'The long road inland',
      text: 'Imports wait nearly twice as long for a truck, and in the morning and evening rush the freeway lets a third of the trucks through. The dockers are union hands, on a third more pay.',
      dwell: 1.8, rush: { hours: [[7, 9.5], [16, 19]], crawl: 0.35 }, wages: 1.35,
    },
    contracts: [
      { id: 'catalina', line: 'Catalina Coastal', route: 'Coast shuttle', every: 210, unload: 6, load: 6, fee: 56, bonus: 330, window: 300, minReliability: 0, ship: 'coaster', hull: C.tealDeep, ships: ['CATALINA', 'AVALON'] },
      { id: 'baja', line: 'Baja Lines', route: 'Mexico run', every: 290, unload: 16, load: 12, fee: 45, bonus: 770, window: 420, minReliability: 60, ship: 'feeder', hull: C.maroon, ships: ['BAJA', 'ENSENADA'] },
      { id: 'aloha', line: 'Aloha Island Line', route: 'Hawaii run', every: 260, unload: 22, load: 18, fee: 47, bonus: 1020, window: 400, minReliability: 66, ship: 'feeder', hull: C.navy, ships: ['ALOHA', 'MAUNA KEA'] },
      { id: 'jade', line: 'Jade Pacific', route: 'Transpacific', every: 400, unload: 40, load: 22, fee: 54, bonus: 2380, window: 480, minReliability: 72, ship: 'panamax', hull: C.tealDeep, ships: ['JADE', 'GOLDEN GATE'] },
      { id: 'southern', line: 'Southern Cross Pacific', route: 'Oceania', every: 450, unload: 48, load: 26, fee: 57, bonus: 3260, window: 520, minReliability: 78, ship: 'panamax', hull: C.iron, ships: ['SOUTHERN CROSS', 'KIWI'] },
      { id: 'sunset', line: 'Sunset Express', route: 'Asia–America', every: 580, unload: 88, load: 40, fee: 62, bonus: 7200, window: 720, minReliability: 82, ship: 'neo', hull: C.maroon, ships: ['SUNSET', 'EL DORADO'] },
      { id: 'valley', line: 'Central Valley Reefer', route: 'Fruit and nuts', every: 250, unload: 12, load: 16, fee: 60, bonus: 1230, window: 300, minReliability: 68, ship: 'feeder', hull: C.navy, ships: ['ALMOND', 'NAVEL'], cargo: 'food' },
      { id: 'mojave', line: 'Mojave Heavy Lift', route: 'Aerospace and plant', every: 520, unload: 24, load: 14, fee: 84, bonus: 3740, window: 560, minReliability: 76, ship: 'panamax', hull: C.iron, ships: ['MOJAVE', 'JOSHUA TREE'], cargo: 'machines' },
      ...grandLines(42, [
        ['Avocado Reefer', 'Avocados and berries', ['HASS', 'FUERTE']],
        ['Big Sur Pacific', 'Transpacific', ['BIG SUR', 'MONTEREY']],
        ['Rocket Row', 'Rockets and stages', ['APOLLO', 'GEMINI']],
        ['Silver Screen', 'Round the world', ['SILVER SCREEN', 'MATINEE']],
        ['Blockbuster', 'The big run', ['BLOCKBUSTER', 'ENCORE']],
      ]),
    ],
  },
  {
    sea: [122, 31], id: 'shanghai', name: 'Shanghai', where: 'China', look: 'shanghai',
    blurb: 'Yangshan: the busiest container port in the world, built on islands in deep water.',
    rules: {
      name: 'Typhoon season',
      text: 'The water is deep enough for any ship from the first day, and the ships are the biggest afloat. Typhoons cross the port: the signal goes up two minutes ahead, then nothing moves until it has blown over.',
      depth: 2, typhoon: { every: [900, 1500], warning: 120, blow: 70 },
    },
    contracts: [
      { id: 'yangtze', line: 'Yangtze Feeder', route: 'River shuttle', every: 200, unload: 6, load: 6, fee: 79, bonus: 480, window: 300, minReliability: 0, ship: 'coaster', hull: C.navy, ships: ['CHANG JIANG', 'WUSONG'] },
      { id: 'bohai', line: 'Bohai Coastal', route: 'Coastal loop', every: 300, unload: 18, load: 14, fee: 63, bonus: 1150, window: 420, minReliability: 60, ship: 'feeder', hull: C.tealDeep, ships: ['BOHAI', 'HAI YAN'] },
      { id: 'strait', line: 'Strait Runner', route: 'Straits run', every: 290, unload: 24, load: 20, fee: 65, bonus: 1500, window: 440, minReliability: 66, ship: 'feeder', hull: C.maroon, ships: ['YU LONG', 'BAI HE'] },
      { id: 'dragon', line: 'Dragon Pacific', route: 'Transpacific', every: 460, unload: 48, load: 36, fee: 76, bonus: 3900, window: 540, minReliability: 72, ship: 'panamax', hull: C.maroon, ships: ['LONG TENG', 'PACIFIC DRAGON'] },
      { id: 'silk', line: 'Maritime Silk Road', route: 'Asia–Europe', every: 800, unload: 84, load: 66, fee: 80, bonus: 8600, window: 840, minReliability: 78, ship: 'neo', hull: C.navy, ships: ['SI LU', 'ZHENG HE'] },
      { id: 'pearl', line: 'Oriental Pearl World', route: 'Round the world', every: 960, unload: 104, load: 84, fee: 88, bonus: 12500, window: 1000, minReliability: 84, ship: 'neo', hull: C.iron, ships: ['DONG FANG', 'MING ZHU'] },
      { id: 'zhoushan', line: 'Zhoushan Fresh', route: 'Seafood', every: 240, unload: 16, load: 12, fee: 84, bonus: 1900, window: 300, minReliability: 68, ship: 'feeder', hull: C.tealDeep, ships: ['ZHOUSHAN', 'HAI XIAN'], cargo: 'food' },
      { id: 'baoshan', line: 'Baoshan Heavy', route: 'Steel and plant', every: 500, unload: 28, load: 18, fee: 118, bonus: 5600, window: 600, minReliability: 76, ship: 'panamax', hull: C.iron, ships: ['BAOSHAN', 'GANG TIE'], cargo: 'machines' },
      ...grandLines(59, [
        ['Hairy Crab Reefer', 'Crab and tea', ['DA ZHA XIE', 'LONG JING']],
        ['Jade Emperor', 'Asia–America', ['YU HUANG', 'NE ZHA']],
        ['Great Wall Heavy', 'Bridges and plant', ['CHANG CHENG', 'DA QIAO']],
        ['Ten Thousand Li', 'Round the world', ['WAN LI', 'QIAN LI']],
        ['Golden Dragon', 'The big run', ['JIN LONG', 'KUN PENG']],
      ]),
    ],
  },
  {
    sea: [-70, 44], id: 'portland', name: 'Portland', where: 'Maine', start: true, look: 'nordic',
    blurb: 'Lobster boats and lighthouses in the American Northeast, a day up the coast from the giants.',
    contracts: smallLines([
      ['Casco Feeder', 'Coastal loop', ['CASCO', 'DOWNEASTER']], ['Penobscot Lines', 'Gulf of Maine', ['PENOBSCOT', 'KATAHDIN']],
      ['Fundy Line', 'Maritimes run', ['FUNDY', 'BLUENOSE']], ['Pine Tree Maritime', 'North Atlantic', ['PINE TREE', 'CHICKADEE']],
      ['Puffin Atlantic', 'Transatlantic', ['PUFFIN', 'EGG ROCK']], ['Dirigo World', 'Round the world', ['DIRIGO', 'ACADIA']],
      ['Lobster Pot Reefer', 'Lobster and berries', ['LOBSTER POT', 'BLUEBERRY']], ['Allagash Heavy Lift', 'Turbines and timber', ['ALLAGASH', 'LOGGERHEAD']],
    ], [
      ['Maple Reefer', 'Syrup and scallops', ['MAPLE', 'SUGARHOUSE']],
      ['Moby Atlantic', 'Transatlantic', ['MOBY', 'PEQUOD']],
      ['Timberline Heavy', 'Wind and timber', ['TIMBERLINE', 'LUMBERJACK']],
      ['Nor\'easter', 'Round the world', ['NOR\'EASTER', 'FIRST SNOW']],
      ['Bunyan', 'The big run', ['BUNYAN', 'BABE']],
    ]),
  },
  {
    sea: [-89, 30], id: 'gulfport', name: 'Gulfport', where: 'Mississippi', start: true, look: 'sunbelt',
    blurb: 'White sand and banana boats on the American Gulf Coast.',
    contracts: smallLines([
      ['Magnolia Feeder', 'Coastal loop', ['MAGNOLIA', 'BILOXI BELLE']], ['Ship Island Lines', 'Gulf run', ['SHIP ISLAND', 'PASCAGOULA']],
      ['Yucatan Line', 'Mexico run', ['YUCATAN', 'COZUMEL']], ['Pelican State', 'Caribbean loop', ['BROWN PELICAN', 'BAYOU']],
      ['Gulf Stream Atlantic', 'Transatlantic', ['GULF STREAM', 'SARGASSO']], ['Delta World', 'Round the world', ['DELTA QUEEN', 'BIG RIVER']],
      ['Banana Boat Reefer', 'Fruit run', ['BANANA BOAT', 'PLANTAIN']], ['Stennis Heavy Lift', 'Rockets and plant', ['STENNIS', 'BOOSTER']],
    ], [
      ['Shrimp Boil Reefer', 'Shrimp and okra', ['SHRIMP BOIL', 'GUMBO']],
      ['Hurricane Line', 'Transatlantic', ['HURRICANE', 'THUNDERHEAD']],
      ['Saturn Heavy', 'Rocket stages', ['SATURN', 'ATLANTIS']],
      ['Mardi Gras World', 'Round the world', ['MARDI GRAS', 'KING CAKE']],
      ['Mississippi', 'The big run', ['OLD MAN RIVER', 'MAGNOLIA STATE']],
    ]),
  },
  {
    sea: [5, 60], id: 'bergen', name: 'Bergen', where: 'Norway', start: true, look: 'nordic',
    blurb: 'Seven mountains, a fish market and a great deal of rain.',
    contracts: smallLines([
      ['Bryggen Feeder', 'Fjord loop', ['BRYGGEN', 'ASKOY']], ['Hanseatic Coast', 'Regional', ['KONTOR', 'STOCKFISH']],
      ['Vestland Line', 'North Sea', ['VESTLAND', 'SOGNEFJORD']], ['Seven Mountains', 'Iceland run', ['ULRIKEN', 'FLOYEN']],
      ['Viking Atlantic', 'Transatlantic', ['LEIF', 'FREYDIS']], ['Northern Light', 'Asia–Europe', ['NORTHERN LIGHT', 'POLAR NIGHT']],
      ['Fisketorget Fresh', 'Salmon run', ['SALMON', 'SKREI']], ['Hardanger Heavy', 'Offshore plant', ['HARDANGER', 'TROLL']],
    ], [
      ['Glacier Fresh', 'Cod and cloudberries', ['CLOUDBERRY', 'GLACIER']],
      ['Valkyrie Line', 'Asia–Europe', ['VALKYRIE', 'BRYNHILD']],
      ['Thor Heavy Lift', 'Offshore wind', ['THOR', 'MJOLNIR']],
      ['Sognefjord World', 'Round the world', ['NAEROYFJORD', 'GEIRANGER']],
      ['Fenrir', 'The big run', ['FENRIR', 'JORMUNGANDR']],
    ]),
  },
  {
    sea: [-4, 37], id: 'malaga', name: 'Málaga', where: 'Spain', start: true, city: true, look: 'sunbelt',
    blurb: 'Oranges, olive oil and three hundred days of sun on the Mediterranean.',
    contracts: smallLines([
      ['Costa Feeder', 'Coastal loop', ['COSTA', 'NERJA']], ['Alboran Lines', 'Morocco run', ['ALBORAN', 'TANGIER']],
      ['Balear Line', 'Island run', ['MALLORCA', 'MENORCA']], ['Mare Nostrum', 'Mediterranean', ['MARE NOSTRUM', 'SIROCCO']],
      ['Biznaga Atlantic', 'Transatlantic', ['BIZNAGA', 'JAZMIN']], ['Gibralfaro World', 'Asia–Europe', ['GIBRALFARO', 'ALCAZABA']],
      ['Naranja Reefer', 'Citrus and olives', ['NARANJA', 'ACEITUNA']], ['Andaluz Heavy Lift', 'Wind and plant', ['ANDALUZ', 'TORO']],
    ], [
      ['Aguacate Reefer', 'Avocados and mangoes', ['AGUACATE', 'CHIRIMOYA']],
      ['Pablo Line', 'Asia–Europe', ['MINOTAURO', 'ARLEQUIN']],
      ['Ronda Heavy', 'Bridges and turbines', ['PUENTE NUEVO', 'TAJO']],
      ['Sol y Sombra', 'Round the world', ['SOL', 'SOMBRA']],
      ['Hercules', 'The big run', ['HERCULES', 'COLUMNAS']],
    ]),
  },
]

// The player's own ships. One is ordered at a shipyard to a design, built on its slip by the gangs there, and
// then trades for the player: from a home port overseas and back, or between two of the player's ports.
export interface Design {
  name: string
  hull: string
  size: ClassId
  // An index into ENGINES.
  engine: number
  // What her holds are fitted for.
  fit: CargoId
}

export interface Vessel extends Design {
  id: number
  // The port she trades from, and the one she trades to: another of the player's, or null for overseas.
  home: string
  away: string | null
  // The port she is bound for or lying at, when she is due offshore there, and the boxes aboard for it.
  at: string
  due: number
  aboard: number
  // Offshore or alongside there now.
  calling: boolean
  voyages: number
  // Freight less voyage costs, over her life.
  earned: number
}

// What a slip can build: the boxes she carries each way, her price and the seconds of one gang's work in her,
// and what one round trip overseas costs to run at the standard speed.
export const HOLDS: Partial<Record<ClassId, { boxes: number; price: number; work: number; running: number }>> = {
  feeder: { boxes: 22, price: 5000, work: 1500, running: 300 },
  panamax: { boxes: 56, price: 16000, work: 3200, running: 760 },
}
// Speed at sea against fuel burnt. Crew are paid by the day, so a slow ship saves less than her fuel.
export const ENGINES = [
  { name: 'Economy', pace: 0.75, fuel: 0.55, price: 0.9, note: 'A quarter slower at sea, on about half the fuel' },
  { name: 'Standard', pace: 1, fuel: 1, price: 1, note: 'The usual service speed' },
  { name: 'Fast', pace: 1.4, fuel: 2, price: 1.3, note: 'Two fifths faster at sea, on twice the fuel' },
]
// What her holds are fitted for. Special cargo pays more a box but there is less of it to carry, so a ship
// fitted for it earns about the same on a voyage in fewer lifts: it pays where berth time is what is short.
export const FITS: Record<CargoId, { name: string; price: number; freight: number; boxes: number }> = {
  goods: { name: 'Dry holds', price: 1, freight: 1, boxes: 1 },
  food: { name: 'Reefer plugs', price: 1.2, freight: 1.35, boxes: 0.75 },
  machines: { name: 'Heavy-lift deck', price: 1.3, freight: 1.6, boxes: 0.6 },
}
export const HULL_PAINTS = [C.navy, C.maroon, C.tealDeep, C.iron, C.berry, C.signalBlue]
// What an own ship earns for each box she lands or takes on, against the first line's handling fee at that
// port. There is no bonus on top: a quicker turn pays by getting her back sooner.
export const FREIGHT = 2.6
// Seconds at sea each way to the ports overseas, at the standard speed. A longer haul pays more a box.
export const OVERSEAS = 300
const HAUL = { base: 0.6, perLeg: 0.4 }
const CREW_SHARE = 0.4
// What selling a ship brings back, against her price new.
export const RESALE = 0.4
const SHIP_NAMES = [
  'MOON JELLY', 'COMPASS ROSE', 'FAIR WIND', 'NORTH STAR', 'LITTLE AUK', 'SEA BISCUIT', 'BLUE PETER', 'HOMEWARD',
  'FIRST LIGHT', 'SALT AND STEEL', 'HIGH WATER', 'LONG WAY ROUND',
]

// Seconds at sea between two ports at the standard speed: a start, and so long for the distance over the globe.
export function passage(a: PortDef, b: PortDef): number {
  const rad = Math.PI / 180
  const [lon1, lat1] = a.sea
  const [lon2, lat2] = b.sea
  const h = Math.sin(((lat2 - lat1) * rad) / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lon2 - lon1) * rad) / 2) ** 2
  const km = 2 * 6371 * Math.asin(Math.sqrt(h))
  return Math.round(120 + km / 25)
}

// A ship turned round well inside its window earns more than its bonus, and so does a run of ships on time.
export const PACE = [{ within: 0.5, pays: 2, name: 'Express' }, { within: 0.75, pays: 1.5, name: 'Fast' }]
export const STREAK = { step: 0.05, most: 10 }

interface PortSave {
  money: number
  permits: number
  stamps: number
  rate: number
  keels: Port['keels']
  streak: number
  yards: Industry[]
  gangs: number[]
  products: Record<number, number>
  homes: Record<string, number>
  first: number | null
  last: Port['last']
  owned: boolean
  reliability: number
  levels: Record<UpgradeId, number>
  contracts: string[]
  stats: Port['stats']
  yardImports: number
  yardExports: number
  // Saves from before the port had people by name kept only a count of crews waiting.
  crews?: number
  workers: Worker[]
  applicants: Worker[]
  serial: number
  sailings: Record<string, number>
  training: number
  cranes: number[]
  blocks: number[]
  urgent: Call | null
  city: CityState | null
  trade: Dealings
}

// What a plain box is worth at a port. Its first line pays a third more than that, for a ship that brings so few.
// About the most boxes a minute a finished port has been measured to move.
const FULL_QUAY = 160
const plainFee = (def: PortDef): number => Math.round(def.contracts[0].fee * 0.75)

// One terminal the player owns or can buy: what is built there, who calls, and how it has done.
export class Port {
  owned = false
  reliability = 70
  // The risky wares it has a licence for, and which of them it takes in and sends out just now.
  trade = newTrade()
  levels: Record<UpgradeId, number> = {
    berth: 0, dredge: 0, tug: 0, gang: 0, crane: 0, craneSpeed: 0, carrier: 0, carrierSpeed: 0,
    yardBlock: 0, stackHeight: 0, yardCrane: 0, gate: 0,
    spreader: 0, trailer: 0, yardSpreader: 0, truckSpeed: 0, truckLoad: 0, tools: 0, dispatch: 0,
    homes: 0, gardens: 0, lamps: 0, market: 0, cafes: 0, promenade: 0, jetty: 0, landmarks: 0, cats: 0,
    cars: 0, medicine: 0, electronics: 0, luxury: 0,
  }
  contracts: string[]
  stats = { boxes: 0, ships: 0, onTime: 0, late: 0, trucks: 0, diverted: 0, earned: 0, share: 0, wages: 0, best: 0, jobs: 0 }
  yardImports = 14
  yardExports = 12
  // The port's own cash. Everything built here is paid for out of what is earned here.
  money: number
  // Permits from the local council, and stamps towards the next one.
  permits = 0
  stamps = 0
  // Recent income after wages, in dollars a second. Also used to pay for time away.
  rate = 0
  private earnedMark: number | null = null
  // What each stretch of quay is given over to, and the gangs at each yard that is not a container berth.
  yards: Industry[] = BERTH_X.map(() => 'boxes')
  gangs: number[] = BERTH_X.map(() => 0)
  // What each shipyard builds next: an index into its jobs.
  products: Record<number, number> = {}
  // A ship of the player's own ordered at a shipyard, by berth, and the seconds of work done on her so far.
  keels: Record<number, { design: Design; done: number }> = {}
  // Kept by the terminal: which berths have a ship at them or bound for them.
  busy: boolean[] = BERTH_X.map(() => false)
  // Quay cranes standing at each berth, and the yard blocks opened, in the order they were.
  cranes: number[] = BERTH_X.map((_, berth) => (berth === 0 ? 1 : 0))
  blocks: number[] = UNLOCK_ORDER.slice(0, START_BLOCKS)
  // Everyone on the payroll, in the order they work their trade's machines; those without a post are in the hall.
  workers: Worker[] = []
  // People asking for work, and how near the next one is to turning up, from 0 to 1.
  applicants: Worker[] = []
  training = 0
  // Whether the port has been given a hand for every machine it started with.
  mustered = false
  // How often each line's ships call: an index into SAILINGS. A line not listed keeps its timetable.
  sailings: Record<string, number> = {}
  private serial: number
  // Ships in a row that have left on time.
  streak = 0
  // The berth each line's ships are kept for. A line not listed takes whichever berth is free.
  homes: Record<string, number> = {}
  // The berth whose cranes get the first call on idle tractors, if the player has picked one.
  first: number | null = null
  // How each line's last ship did: the share of her window she used, and what she paid on leaving.
  last: Record<string, { used: number; paid: number }> = {}
  // The rush job taken on and not yet done. It is saved, so that a game closed half-way loses nobody their stake:
  // she comes in again with her whole time still to run.
  urgent: Call | null = null
  holdUntil = 0
  stormUntil = 0
  gateSlowUntil = 0
  // The town of a port that has designs of its own, or null where the town is only built up in steps.
  city: CityState | null
  // What was given back for the parts of an older town that are gone. Only for telling the player.
  refunded = 0
  private pardonAt = 0

  constructor(readonly def: PortDef) {
    this.money = Math.round(START_CASH * this.size)
    this.contracts = [def.contracts[0].id]
    this.levels.dredge = def.rules?.depth ?? 0
    this.city = def.city ? newCity() : null
    // Each port draws its people from numbers of its own.
    this.serial = PORTS.indexOf(def) * 100000 + 1
    this.applicants.push(applicant(this.serial++))
  }

  // How big a trade the harbour has, against the smallest: what its lines pay and what building costs both
  // follow it, so a port is as easy to bring on whichever one it is and however many came before.
  get size(): number {
    return plainFee(this.def) / plainFee(PORTS[0])
  }
  get fee(): number {
    return plainFee(this.def)
  }

  // The steps taken in the town, what they make of it, and how many times the bare price they make ships pay.
  get townSteps(): number {
    if (this.city) return LEVEL_KINDS.reduce((sum, kind) => sum + this.city!.levels[kind], 0)
    return TOWN.reduce((sum, { id }) => sum + this.levels[id], 0)
  }

  get ranks(): { from: number; name: string }[] {
    return this.city ? CITY_RANKS : TOWN_RANKS
  }

  get townRank(): number {
    return this.ranks.filter((rank) => this.townSteps >= rank.from).length - 1
  }

  get appeal(): number {
    if (!this.city) return 1 + TOWN_PAYS * this.townSteps
    return (1 + CITY_PAYS * (this.townSteps - LEVEL_KINDS.length)) * [1, 1.5, 2][this.boost('gibralfaro')]
  }

  // What the plain town model is to show: nothing, where the town has designs of its own.
  get scenery(): Record<UpgradeId, number> {
    return this.city ? { ...this.levels, ...Object.fromEntries(TOWN.map(({ id }) => [id, 0])) } : this.levels
  }

  // How far a sight's boost has come: 0 without it, 1 once it stands, 2 when it has been restored.
  boost(id: SightId): number {
    return Math.min(2, this.city?.things.find((one) => one.kind === 'sights' && one.style === id)?.stage ?? 0)
  }

  // Levels taken past the first in one part of the town. None where the town is of the plainer kind.
  private past(kind: LevelKind): number {
    return this.city ? this.city.levels[kind] - 1 : 0
  }

  // How fast every hand works for the town they live in: the cafés, and by night the lamps.
  vigour(time: number): number {
    const hour = hourAt(time)
    return (1 + JOB.cafes * this.past('cafes')) * (hour >= 19 || hour < 6 ? 1 + JOB.lamps * this.past('lamps') : 1)
  }

  // How many times as often as usual rush jobs come up, and ships off the timetable ask to call.
  get errands(): number {
    return 1 + JOB.boats * this.past('boats')
  }

  get callers(): number {
    return 1 + JOB.promenade * this.past('promenade')
  }

  // The share of the usual price that building anything here costs.
  get thrift(): number {
    return 1 - 0.15 * this.boost('alcazaba')
  }

  // Whether a late ship is let off, and nothing is held against the port. Uses up the day's pardon if there is only one.
  pardon(time: number): boolean {
    const boost = this.boost('catedral')
    if (!boost || (boost === 1 && time < this.pardonAt)) return false
    this.pardonAt = time + DAY
    return true
  }

  // How many times the bonus this ship pays for leaving on time, by how many have before her.
  get ovation(): number {
    const every = [0, 10, 5][this.boost('malagueta')]
    return every && (this.stats.onTime + 1) % every === 0 ? 3 : 1
  }

  // How many times its usual share of the boxes one of the better goods takes here.
  fill(id: UpgradeId): number {
    const boost = this.boost('cubo')
    return id === 'luxury' ? (boost ? 2 : 1) : boost > 1 && (id === 'medicine' || id === 'electronics') ? 1.5 : 1
  }

  // The share of the boxes one way that are one of the better goods. The wares that were asked for come first, and then
  // the best have first call on the room there is.
  share(id: GoodsId, way: Way = 'in'): number {
    let room = 1 - this.trade[way].length * WARE_SHARE
    for (let i = GOODS.length - 1; i >= 0; i--) {
      const share = Math.min(room, this.levels[GOODS[i].id] * GOODS_SHARE * this.fill(GOODS[i].id))
      if (GOODS[i].id === id) return share
      room -= share
    }
    return 0
  }

  // The colour, and so the contents, of the next box through the port: one of the better goods as often as their
  // buildings allow, a ware that was asked for, or else one of the ordinary ones given.
  paint(plain: readonly number[], chance: () => number, way: Way = 'in'): number {
    if (this.trade[way].length || GOODS.some(({ id }) => this.levels[id])) {
      let draw = chance()
      for (const id of this.trade[way]) if ((draw -= WARE_SHARE) < 0) return wareOf(id).livery
      for (const { id, livery } of GOODS) if ((draw -= this.share(id, way)) < 0) return livery
    }
    return plain[Math.floor(chance() * plain.length)]
  }

  // How many times the ordinary fee a box pays, by its colour, and what that comes to over all of them.
  worthOf(color: number): number {
    const ware = wareIn(color)
    if (ware) return ware.pays * market(ware, this.trade.clock)
    return GOODS.find(({ livery }) => livery === color)?.pays ?? 1
  }

  get worth(): number {
    const one = (way: Way) => GOODS.reduce((sum, { id, pays }) => sum + this.share(id, way) * (pays - 1), 1)
      + this.trade[way].reduce((sum, id) => sum + WARE_SHARE * (this.hopes(wareOf(id)) - 1), 0)
    return (one('in') + one('out')) / 2
  }

  // What a ware brings on average as things are now, its risk counted in, in ordinary boxes.
  hopes(ware: Ware): number {
    const pays = ware.pays * market(ware, this.trade.clock)
    if (ware.risk === 'late') return (pays * this.reliability) / 100
    return ware.risk === 'breaks' ? pays * (1 - (1 + DROPS.costs) / DROPS.one) : pays
  }

  // Takes a ware in, or sends it out, from the next boxes on; asked again, stops. With as many chosen as there is
  // room for, the one chosen longest ago gives way.
  deal(id: WareId, way: Way): boolean {
    if (!this.trade.owned.includes(id)) return false
    const now = this.trade[way]
    this.trade[way] = now.includes(id) ? now.filter((one) => one !== id) : [...now, id].slice(-WARES_AT_ONCE)
    return true
  }

  // What a licence for a ware is still waiting for, or null.
  wareNeeds(ware: Ware): string | null {
    return this.levels[ware.needs] ? null : `Needs the ${GOODS.find(({ id }) => id === ware.needs)!.name.toLowerCase()}`
  }

  // What the port has kept: its takings less the company's cut and the wages.
  get net(): number {
    return this.stats.earned - this.stats.share - this.stats.wages
  }

  // The council marks each departure: a stamp for a ship on time, stamps taken back for one late or
  // turned away. Returns true when the stamps have just made a permit.
  stamp(onTime: boolean): boolean {
    if (!onTime) {
      this.stamps = Math.max(0, this.stamps - STAMPS_LOST)
      return false
    }
    if (++this.stamps < STAMPS_PER_PERMIT) return false
    this.stamps = 0
    this.permits++
    return true
  }

  // Keeps a running average of what the port clears a second, before the company's cut.
  gauge(seconds: number): void {
    const earned = this.stats.earned - this.stats.wages
    if (this.earnedMark !== null) this.rate = this.rate * 0.97 + ((earned - this.earnedMark) / seconds) * 0.03
    this.earnedMark = earned
  }

  // Money that is no part of steady trade has come in or gone out: it must not be taken for a pace of earning.
  regauge(): void {
    this.earnedMark = null
  }

  // People who could take a new machine: applicants, and hands with nothing to work.
  get crews(): number {
    return this.applicants.length + this.workers.filter((worker) => !worker.post).length
  }

  // Every post there is: one for each machine.
  posts(): Post[] {
    const posts: Post[] = []
    this.cranes.forEach((count, berth) => {
      for (let k = 0; k < count; k++) posts.push({ trade: 'crane', at: berth })
    })
    this.gangs.forEach((count, berth) => {
      for (let k = 0; k < count; k++) posts.push({ trade: 'fitter', at: berth })
    })
    for (let k = 0; k <= this.levels.carrier; k++) posts.push({ trade: 'tractor', at: 0 })
    for (const block of this.blocks) posts.push({ trade: 'yard', at: block })
    for (let k = 0; k <= this.levels.gate; k++) posts.push({ trade: 'gate', at: 0 })
    return posts
  }

  // Whoever holds a kind of post, in the order of the machines they work.
  crew(trade: Trade, at = 0): Worker[] {
    return this.workers.filter((worker) => worker.post?.trade === trade && worker.post.at === at)
  }

  // Posts with nobody on them.
  vacancies(): Post[] {
    const open = this.posts()
    for (const worker of this.workers) {
      const i = open.findIndex((post) => samePost(post, worker.post))
      if (i >= 0) open.splice(i, 1)
    }
    return open
  }

  // Brings the roster in line with the machines. A hand whose machine has gone waits in the hall, and anyone
  // waiting there takes the empty post they are best at. A port starts with an ordinary hand on every machine.
  private restaff(): void {
    const open = this.posts()
    for (const worker of this.workers) {
      const i = open.findIndex((post) => samePost(post, worker.post))
      if (i >= 0) open.splice(i, 1)
      else worker.post = null
    }
    if (!this.mustered) {
      if (!this.owned) return
      this.mustered = true
      for (const post of open) this.workers.push({ ...hand(this.serial++), post })
      return
    }
    for (const post of open) {
      const idle = this.workers.filter((worker) => !worker.post)
      if (!idle.length) return
      idle.sort((a, b) => b.skill[post.trade] - a.skill[post.trade])[0].post = post
    }
  }

  // Finds someone for a new machine: a hand already waiting, or else the applicant best at the trade.
  man(trade: Trade): void {
    if (this.workers.some((worker) => !worker.post) || !this.applicants.length) return
    const best = [...this.applicants].sort((a, b) => b.skill[trade] - a.skill[trade])[0]
    this.hire(best.id)
  }

  // An ordinary hand for every empty post, from nowhere: for god mode.
  conjure(): void {
    for (const post of this.vacancies()) this.workers.push({ ...hand(this.serial++), post })
  }

  find(id: number): Worker | undefined {
    return this.workers.find((worker) => worker.id === id) ?? this.applicants.find((worker) => worker.id === id)
  }

  hire(id: number): void {
    const i = this.applicants.findIndex((worker) => worker.id === id)
    if (i < 0) return
    this.workers.push(...this.applicants.splice(i, 1))
    this.restaff()
  }

  // Sends an applicant away, or lets a hand go. Their machine stands idle until someone takes it.
  dismiss(id: number): void {
    this.applicants = this.applicants.filter((worker) => worker.id !== id)
    this.workers = this.workers.filter((worker) => worker.id !== id)
    this.restaff()
  }

  promote(id: number): void {
    const worker = this.workers.find((w) => w.id === id)
    if (!worker || !promotable(worker)) return
    worker.exp = 0
    worker.grade++
  }

  setPay(id: number, pay: number): void {
    const worker = this.workers.find((w) => w.id === id)
    if (worker && PAY[pay]) worker.pay = pay
  }

  // Two hands change places. Either may be waiting in the hall.
  swap(a: number, b: number): void {
    const [one, other] = [this.workers.find((w) => w.id === a), this.workers.find((w) => w.id === b)]
    if (!one || !other) return
    ;[one.post, other.post] = [other.post, one.post]
    this.restaff()
  }

  // Sends a hand to a post that is standing empty.
  move(id: number, post: Post): void {
    const worker = this.workers.find((w) => w.id === id)
    if (!worker || !this.vacancies().some((open) => samePost(open, post))) return
    worker.post = { ...post }
    this.restaff()
  }

  // Time worked, towards a promotion.
  credit(worker: Worker, seconds: number): void {
    if (GRADES[worker.grade].exp < Infinity) worker.exp += seconds * PAY[worker.pay].learns
  }

  // Seconds between a line's ships, with the sailings the player has asked for.
  every(contract: Contract): number {
    return contract.every * SAILINGS[this.sailings[contract.id] ?? USUAL].every
  }

  contract(id: string): Contract {
    return this.def.contracts.find((c) => c.id === id)!
  }

  // The open berths that handle containers, and the open yards that do something else.
  get quays(): number[] {
    return this.yards.map((_, berth) => berth).filter((berth) => berth <= this.levels.berth && this.yards[berth] === 'boxes')
  }

  get works(): number[] {
    return this.yards.map((_, berth) => berth).filter((berth) => berth <= this.levels.berth && this.yards[berth] !== 'boxes')
  }

  // What a berth is given over to, if it is open and not a container berth.
  worksAt(berth: number): Works | null {
    const industry = this.yards[berth]
    return berth <= this.levels.berth && industry !== 'boxes' ? industry : null
  }

  // The yard blocks this port has ground for: the ones nearest the first berth.
  get plots(): number[] {
    const [first, last] = this.def.rules?.plots ?? [0, YARD.blocks - 1]
    return UNLOCK_ORDER.filter((block) => block >= first && block <= last)
  }

  maxLevel(id: UpgradeId): number {
    if (id === 'crane') return CRANES_PER_BERTH * this.quays.length - 1
    if (id === 'dredge') return this.def.rules?.deepest ?? upgradeOf(id).max
    if (id === 'yardBlock') return this.plots.length - START_BLOCKS
    if (id === 'gang') return (GANGS_PER_YARD - 1) * this.works.length
    return upgradeOf(id).max
  }

  // Brings the placements in line with the counts. Old saves and the dev switches only set counts.
  settle(): void {
    const { levels, cranes, blocks, gangs } = this
    this.yards[0] = 'boxes'
    const quays = this.quays
    const works = this.works
    // Every container berth has at least the crane it was built with, and nowhere else has any.
    const total = Math.max(quays.length, 1 + levels.crane)
    levels.crane = total - 1
    for (let berth = 0; berth < cranes.length; berth++) {
      cranes[berth] = quays.includes(berth) ? Math.max(1, cranes[berth]) : 0
    }
    const count = () => cranes.reduce((sum, n) => sum + n, 0)
    const pick = (best: (a: number, b: number) => boolean) => {
      let chosen = 0
      for (const berth of quays) if (best(cranes[berth], cranes[chosen])) chosen = berth
      return chosen
    }
    while (count() < total) cranes[pick((a, b) => a < b)]++
    while (count() > total) cranes[pick((a, b) => a >= b)]--
    // Every other yard has at least the gang it was founded with.
    for (let berth = 0; berth < gangs.length; berth++) {
      gangs[berth] = works.includes(berth) ? Math.min(GANGS_PER_YARD, Math.max(1, gangs[berth])) : 0
    }
    levels.gang = gangs.reduce((sum, n) => sum + n, 0) - works.length

    const wanted = START_BLOCKS + levels.yardBlock
    for (const block of this.plots) {
      if (blocks.length >= wanted) break
      if (!blocks.includes(block)) blocks.push(block)
    }
    blocks.length = Math.min(blocks.length, wanted)
    this.restaff()
  }

  // The place an offer applies to: a berth for a berth or a crane, a block for a yard block.
  // Without a place picked, a crane goes to the open berth with the fewest and a block next to the others.
  where(offer: Offer): number {
    const { levels, cranes, blocks } = this
    if (offer.at !== undefined) return offer.at
    if (offer.id === 'berth') return levels.berth + 1
    if (offer.id === 'crane') {
      let chosen = 0
      for (const berth of this.quays) if (cranes[berth] < cranes[chosen]) chosen = berth
      return chosen
    }
    if (offer.id === 'gang') {
      return this.works.reduce((chosen, berth) => (chosen < 0 || this.gangs[berth] < this.gangs[chosen] ? berth : chosen), -1)
    }
    if (offer.id === 'yardBlock') {
      const free = this.plots.filter((block) => !blocks.includes(block))
      return free.find((block) => this.beside(block)) ?? free[0] ?? -1
    }
    return -1
  }

  private beside(block: number): boolean {
    return this.blocks.some((mine) => Math.abs(mine - block) === 1)
  }

  // How far along an offer is, and how far it goes. A crane or block at a picked place is counted there;
  // otherwise the count is for the whole port.
  level(offer: Offer): number {
    if (offer.at === undefined) return this.levels[offer.id]
    if (offer.id === 'crane') return this.cranes[offer.at]
    if (offer.id === 'gang') return this.gangs[offer.at]
    if (offer.id === 'yardBlock') return this.blocks.includes(offer.at) ? 1 : 0
    if (offer.id === 'berth') return offer.at <= this.levels.berth ? 1 : 0
    return this.levels[offer.id]
  }

  max(offer: Offer): number {
    if (offer.at === undefined) return this.maxLevel(offer.id)
    if (offer.id === 'crane') return CRANES_PER_BERTH
    if (offer.id === 'gang') return GANGS_PER_YARD
    if (offer.id === 'yardBlock' || offer.id === 'berth') return 1
    return this.maxLevel(offer.id)
  }

  // What has to exist before an offer makes sense, or null when nothing is in the way.
  needs(offer: Offer): string | null {
    const { levels, cranes, blocks } = this
    const at = this.where(offer)
    if (this.city && TOWN.some(({ id }) => id === offer.id)) return 'This town has designs of its own'
    switch (offer.id) {
      case 'berth':
        // The quay is built outwards from the town, one berth after another.
        return at > levels.berth + 1 ? `Open berth ${levels.berth + 2} first` : null
      case 'gang':
        return at < 0 || this.worksAt(at) === null ? 'Needs a shipyard, repair dock, naval base or ferry terminal' : null
      case 'crane':
        if (at > levels.berth) return 'Open this berth first'
        if (this.yards[at] !== 'boxes') return 'Not a container berth'
        // Left to the port, a crane goes to the emptiest berth: if that one is full, they all are.
        if (offer.at === undefined && cranes[at] >= CRANES_PER_BERTH) {
          return levels.berth < BERTH_X.length - 1 ? 'Needs another berth' : null
        }
        // Cranes need room between them, and a feeder is too short for three.
        if (cranes[at] === CRANES_PER_BERTH - 1 && !levels.dredge) {
          return 'Dredge first: only bigger ships have room for a third crane'
        }
        return null
      case 'carrier':
        return 1 + levels.carrier >= TRACTORS_PER_CRANE * (1 + levels.crane)
          ? 'Needs another crane: three tractors are all one crane keeps busy' : null
      case 'spreader':
      case 'yardSpreader':
        return levels[offer.id] >= levels.trailer && levels[offer.id] < this.maxLevel(offer.id)
          ? 'Needs stacked loads first: a tractor has to carry what is lifted' : null
      case 'tools':
        return this.works.length ? null : 'Needs a shipyard, repair dock, naval base or ferry terminal'
      case 'yardBlock':
        if (at >= 0 && !this.plots.includes(at)) return 'The city keeps this ground'
        return at < 0 || blocks.includes(at) || this.beside(at) ? null : 'Open a block next to it first'
      case 'cats':
        return levels.cats >= levels.homes && levels.cats < this.maxLevel('cats') ? 'Needs another home: every cat wants a doorstep' : null
      case 'cars':
        return levels.berth ? null : 'Needs a second berth'
      case 'medicine':
      case 'electronics':
      case 'luxury': {
        const before = GOODS[GOODS.findIndex(({ id }) => id === offer.id) - 1]
        return levels[before.id] < GOODS_READY ? `Needs the ${before.name.toLowerCase()} at step ${GOODS_READY}` : null
      }
      case 'gate':
        return 1 + levels.gate >= blocks.length ? 'Needs another yard block: each lane needs a block for its trucks' : null
      default:
        return null
    }
  }

  // The berth a line's ships wait for, or null when they take any. A berth that is not working holds no one up.
  home(line: string | null): number | null {
    const berth = line === null ? undefined : this.homes[line]
    return berth !== undefined && this.quays.includes(berth) && this.cranes[berth] > 0 ? berth : null
  }

  // Why a crane cannot go from one berth to the next, or null when it can. A crane runs on the quay rails
  // and cannot pass another, so it only ever moves to the berth beside its own.
  moveBlocker(from: number, to: number): string | null {
    if (Math.abs(from - to) !== 1 || to > this.levels.berth || from > this.levels.berth) return 'Open that berth first'
    if (this.yards[to] !== 'boxes' || this.yards[from] !== 'boxes') return 'Not a container berth'
    if (this.cranes[from] <= 1) return 'A berth keeps its last crane'
    if (this.cranes[to] >= CRANES_PER_BERTH) return 'That berth is full'
    if (this.cranes[to] === CRANES_PER_BERTH - 1 && !this.levels.dredge) return 'Dredge first'
    return null
  }

  // Puts a paid-for offer in place.
  build(offer: Offer): void {
    const at = this.where(offer)
    this.levels[offer.id]++
    if (offer.id === 'crane') this.cranes[at]++
    if (offer.id === 'gang') this.gangs[at]++
    if (offer.id === 'yardBlock') this.blocks.push(at)
    // A berth is built with its first crane.
    if (offer.id === 'berth') {
      this.yards[at] = 'boxes'
      this.cranes[at] = 1
      this.levels.crane++
    }
  }

  // Opens the next stretch of quay as a yard for some other work, with its first gang.
  found(industry: Works): void {
    const at = ++this.levels.berth
    this.yards[at] = industry
    this.gangs[at] = 1
  }

  // Why a yard cannot be turned over to another use, or null when it can.
  convertBlocker(berth: number, industry: Industry): string | null {
    if (berth === 0) return 'The first berth stays a container berth'
    if (berth > this.levels.berth) return 'Open this berth first'
    if (this.yards[berth] === industry) return 'It is that already'
    if (this.keels[berth]) return 'A ship of yours is on order here'
    return this.busy[berth] ? 'Wait until the yard is empty' : null
  }

  // Turns a yard over to another use. Its cranes or gangs are sold with it, and their hands wait in the hall
  // for whatever the new yard needs.
  convert(berth: number, industry: Industry): void {
    this.levels.crane -= this.cranes[berth]
    this.cranes[berth] = 0
    this.gangs[berth] = 0
    this.yards[berth] = industry
    if (industry === 'boxes') {
      this.cranes[berth] = 1
      this.levels.crane++
    } else {
      this.gangs[berth] = 1
    }
    for (const line of Object.keys(this.homes)) if (this.homes[line] === berth) delete this.homes[line]
    if (this.first === berth) this.first = null
    delete this.products[berth]
    delete this.keels[berth]
    this.settle()
  }

  // Everyone on the payroll, working or waiting.
  get staff(): number {
    return this.workers.length
  }

  // Word gets round until the hall is full. Returns true when someone new has just turned up.
  train(dt: number): boolean {
    if (this.applicants.length >= CREW_POOL) return false
    this.training += dt / TRAIN_TIME
    if (this.training < 1) return false
    this.training = 0
    this.applicants.push(applicant(this.serial++, JOB.homes * this.past('homes')))
    return true
  }

  // Why a contract cannot be signed yet, or null if it can.
  blocker(id: string): string | null {
    const c = this.contract(id)
    if (this.levels.dredge < CLASSES[c.ship].dredge) return 'Needs dredging'
    if (this.reliability < c.minReliability) return `Needs ${c.minReliability}% reliability`
    return null
  }

  canSign(id: string): boolean {
    return !this.contracts.includes(id) && this.blocker(id) === null
  }

  // What a ship's on-time bonus comes to, given the share of her window she used, and how to describe it.
  reward(bonus: number, used: number): { sum: number; note: string } {
    const pace = PACE.find((p) => used <= p.within)
    const run = (1 + this.run) * this.appeal
    const note = [pace ? `${pace.name} ×${pace.pays}` : 'On time', this.streak > 0 ? `${this.streak + 1} in a row` : '']
    return { sum: Math.round((bonus * (pace?.pays ?? 1) * run) / 10) * 10, note: note.filter(Boolean).join(' · ') }
  }

  // How much a run of ships on time adds to the next bonus, as a share.
  get run(): number {
    return Math.min(this.streak, STREAK.most) * STREAK.step
  }

  score(onTime: boolean): void {
    this.streak = onTime ? this.streak + 1 : 0
    const before = this.reliability
    this.reliability = before * 0.85 + (onTime ? 100 : 0) * 0.15
    // Gardens make people think better of the port.
    if (!onTime) this.reliability += (before - this.reliability) * JOB.gardens * this.past('gardens')
    if (onTime) this.stats.onTime++
    else this.stats.late++
  }

  toJSON(): PortSave {
    const { owned, reliability, levels, contracts, stats, yardImports, yardExports, training, cranes, blocks, streak } = this
    const { homes, first, last, workers, applicants, serial, sailings, yards, gangs, products, keels } = this
    const { money, permits, stamps, rate, urgent, city, trade } = this
    return {
      owned, reliability, levels, contracts, stats, yardImports, yardExports, training, cranes, blocks, streak,
      homes, first, last, workers, applicants, serial, sailings, yards, gangs, products, keels,
      money, permits, stamps, rate, urgent, city, trade,
    }
  }

  restore(data: Partial<PortSave>): void {
    Object.assign(this.levels, data.levels)
    Object.assign(this.stats, data.stats)
    const kept = [
      'owned', 'reliability', 'yardImports', 'yardExports', 'training', 'streak', 'homes', 'first', 'last',
      'workers', 'applicants', 'sailings', 'products', 'keels', 'money', 'permits', 'stamps', 'rate', 'urgent',
    ] as const
    // A ware that is no longer dealt in is dropped.
    const known = (list: WareId[] = []) => list.filter((id) => WARES.some((ware) => ware.id === id))
    if (data.trade) this.trade = { owned: known(data.trade.owned), in: known(data.trade.in), out: known(data.trade.out), clock: data.trade.clock ?? 0 }
    if (data.yards) this.yards = BERTH_X.map((_, berth) => data.yards![berth] ?? 'boxes')
    if (data.gangs) this.gangs = BERTH_X.map((_, berth) => data.gangs![berth] ?? 0)
    // A save from before the port had people by name: its machines get ordinary hands, and the crews it had
    // waiting become applicants. A port where no box has ever moved may have been saved with nobody in it, before it
    // was the player's, so whatever post is empty there gets an ordinary hand as well.
    this.mustered = data.workers !== undefined && !!data.stats?.boxes
    if (data.serial) this.serial = data.serial
    if (data.crews !== undefined) {
      this.applicants = Array.from({ length: Math.min(CREW_POOL, data.crews) }, () => applicant(this.serial++))
    }
    for (const key of kept) {
      if (data[key] !== undefined) (this[key] as unknown) = data[key]
    }
    if (data.contracts) this.contracts = data.contracts.filter((id) => this.def.contracts.some((c) => c.id === id))
    if (this.city) {
      if (data.city) this.city = data.city
      else if (data.levels && TOWN.some(({ id }) => data.levels![id])) this.rebuildTown()
    }
    this.levels.stackHeight = Math.min(this.levels.stackHeight, this.maxLevel('stackHeight'))
    if (data.cranes) this.cranes = BERTH_X.map((_, berth) => data.cranes![berth] ?? 0)
    if (data.blocks) this.blocks = data.blocks.filter((block) => this.plots.includes(block))
    this.settle()
  }

  // A town from before this port had designs of its own. The steps themselves stay in the save, unused.
  private rebuildTown(): void {
    this.city = carryOver(this.levels)
    for (const [id, kept] of Object.entries(GONE) as [TownId, number][]) {
      for (let n = kept; n < this.levels[id]; n++) this.refunded += upgradeOf(id).cost(n) * (OPENING[n] ?? 1) * this.size
    }
    this.refunded = Math.round(this.refunded / 10) * 10
    this.money += this.refunded
  }
}

export class Game {
  // The company's own money: a cut of every port's takings. It founds new ports and buys nothing else.
  company = 0
  // Whether the player has picked the harbour they start from.
  begun = false
  // How far pay deals have pushed wages above the starting rate.
  wageLevel = 1
  quiet = false
  sound = true
  // Showing the whole port rather than the close view.
  wide = false
  // God mode: everything is free. Nothing is short and nothing is spent, so the real balances are
  // untouched when it is switched off. What has to be built first still has to be.
  god = false
  // How many times faster than life the game runs, for testing. Never saved: every session starts at 1.
  speed = 1
  awayNote = ''
  time = 0
  persist = true
  ports = PORTS.map((def) => new Port(def))
  // The player's own ships, the keels ordered so far and the ships launched.
  fleet: Vessel[] = []
  private hulls = 0
  private launched = 0
  // The port on screen.
  active = 0
  private clock = 0

  constructor() {
    this.ports[0].owned = true
  }

  get port(): Port {
    return this.ports[this.active]
  }

  // The cash and permits of the port on screen.
  get money(): number {
    return this.port.money
  }

  set money(sum: number) {
    this.port.money = sum
  }

  get permits(): number {
    return this.port.permits
  }

  set permits(count: number) {
    this.port.permits = count
  }

  // Starts the company at one of the second-tier harbours, with nothing carried over from any other.
  begin(port: Port): boolean {
    if (this.begun || !port.def.start) return false
    this.ports = this.ports.map((other) => (other === port || !other.owned ? other : new Port(other.def)))
    port.owned = true
    this.active = this.ports.indexOf(port)
    this.begun = true
    this.save()
    return true
  }

  get owned(): Port[] {
    return this.ports.filter((port) => port.owned)
  }

  // The ports still on sale, and the first of them.
  get onSale(): Port[] {
    return this.ports.filter((port) => !port.owned)
  }

  get forSale(): Port | null {
    return this.onSale[0] ?? null
  }

  cost(port: Port, id: UpgradeId): number {
    return this.price(port, id).cash
  }

  price(port: Port, id: UpgradeId): Price {
    const upgrade = upgradeOf(id)
    const level = port.levels[id]
    const opening = FULL_PRICE.includes(id) ? 1 : OPENING[level] ?? 1
    return {
      // Gangs work the yards, whose customers pay the same in every harbour.
      cash: Math.round((upgrade.cost(level) * opening * (id === 'gang' ? 1 : port.size) * port.thrift) / 10) * 10,
      permits: upgrade.permits?.(level) ?? 0,
      crews: upgrade.crew ? 1 : 0,
    }
  }

  // How much of a price is still missing. All zeros means it can be paid.
  lacks(price: Price, port: Port): Price {
    if (this.god) return { cash: 0, permits: 0, crews: 0 }
    return {
      cash: Math.max(0, price.cash - port.money),
      permits: Math.max(0, price.permits - port.permits),
      crews: Math.max(0, price.crews - port.crews),
    }
  }

  private pay(price: Price, port: Port): boolean {
    if (this.god) return true
    const short = this.lacks(price, port)
    if (short.cash || short.permits || short.crews) return false
    port.money -= price.cash
    port.permits -= price.permits
    return true
  }

  // `at` picks the berth for a crane or the yard block to open; without it the port chooses.
  canBuy(port: Port, id: UpgradeId, at?: number): boolean {
    const offer = { id, at }
    const short = this.lacks(this.price(port, id), port)
    return port.level(offer) < port.max(offer) && port.needs(offer) === null
      && !short.cash && !short.permits && !short.crews
  }

  buy(port: Port, id: UpgradeId, at?: number): void {
    const offer = { id, at }
    if (port.level(offer) >= port.max(offer) || port.needs(offer) !== null) return
    port.settle()
    if (!this.pay(this.price(port, id), port)) return
    const rank = port.townRank
    port.build(offer)
    port.settle()
    if (port.townRank > rank) port.permits++
    // Someone has to work it: nobody is taken on in god mode, so a hand is found from nowhere.
    const trade = TRADE_OF[id]
    if (trade && this.god) port.conjure()
    else if (trade) port.man(trade)
    this.save()
  }

  // What the next level of a part of the town costs, at a port whose town has designs of its own.
  levelPrice(port: Port, kind: LevelKind): Price {
    const { first, step } = LEVELS[kind]
    return this.townPrice(port, first * step ** (port.city!.levels[kind] - 1))
  }

  // What a sight costs to build, or once it stands, to restore a stage further.
  sightPrice(port: Port, id: SightId): Price {
    const old = this.sightOf(port, id)
    return this.townPrice(port, SIGHTS.find((one) => one.id === id)!.price * (old ? 1.5 * old.stage : 1))
  }

  catPrice(port: Port, id: string): Price {
    return this.townPrice(port, catCost(id))
  }

  private townPrice(port: Port, sum: number): Price {
    return { cash: Math.round((sum * port.size * port.thrift) / 10) * 10, permits: 0, crews: 0 }
  }

  private sightOf(port: Port, id: SightId): Thing | undefined {
    return port.city?.things.find((one) => one.kind === 'sights' && one.style === id)
  }

  canLevel(port: Port, kind: LevelKind): boolean {
    return port.city !== null && port.city.levels[kind] < LEVELS[kind].max && !this.lacks(this.levelPrice(port, kind), port).cash
  }

  canRaise(port: Port, id: SightId): boolean {
    const { waits } = SIGHTS.find((one) => one.id === id)!
    return port.city !== null && (this.sightOf(port, id)?.stage ?? 0) < SIGHT_STAGES && port.townRank >= waits
      && !this.lacks(this.sightPrice(port, id), port).cash
  }

  canAdopt(port: Port, id: string): boolean {
    return port.city !== null && !port.city.things.some((one) => one.kind === 'cats' && one.style === id)
      && !this.lacks(this.catPrice(port, id), port).cash
  }

  // Takes a part of the town up a level. A new name for the town brings a permit. Returns false if it cannot be had.
  level(port: Port, kind: LevelKind): boolean {
    if (!this.canLevel(port, kind) || !this.pay(this.levelPrice(port, kind), port)) return false
    const rank = port.townRank
    port.city!.levels[kind]++
    if (port.townRank > rank) port.permits++
    this.save()
    return true
  }

  // Builds a sight, or restores it a stage further.
  raise(port: Port, id: SightId): boolean {
    if (!this.canRaise(port, id) || !this.pay(this.sightPrice(port, id), port)) return false
    const old = this.sightOf(port, id)
    if (old) old.stage++
    else port.city!.things.push(thing('sights', SIGHTS.findIndex((one) => one.id === id), id))
    this.save()
    return true
  }

  // Gives a stray a home. The cats take their spots in the order they came.
  adopt(port: Port, id: string): boolean {
    if (!this.canAdopt(port, id) || !this.pay(this.catPrice(port, id), port)) return false
    const { things } = port.city!
    things.push(thing('cats', things.filter(({ kind }) => kind === 'cats').length, id))
    this.save()
    return true
  }

  // What the company pays to found a port: more for a bigger harbour, and more the more ports it has.
  portPrice(port: Port): number {
    const count = this.owned.length
    return Math.round(((FOUNDING[count - 1] ?? FOUNDING_STEP * count) * port.size) / 1000) * 1000
  }

  canExpand(port: Port): boolean {
    return !port.owned && (this.god || this.company >= this.portPrice(port))
  }

  // Founds a port that is on sale: the first, unless one is named. Returns it, or null if the company is short.
  expand(port: Port | null = this.forSale): Port | null {
    if (!port || !this.canExpand(port)) return null
    if (!this.god) this.company -= this.portPrice(port)
    port.owned = true
    port.permits += FOUNDING_PERMITS
    this.save()
    return port
  }

  // Wages a minute for everyone on a port's payroll.
  payroll(port: Port): number {
    return port.workers.reduce((sum, worker) => sum + wage(worker), 0) * this.wages(port)
  }

  // What a dollar of pay comes to at a port: the pay deals so far, and what that harbour's hands hold out for.
  wages(port: Port): number {
    return this.wageLevel * (port.def.rules?.wages ?? 1)
  }

  // What it costs to open the next stretch of quay as a yard, or to turn an open one over to another use.
  // The first follows the price of a container berth on the same site.
  private berthPrice(step: number): number {
    return UPGRADES.find((u) => u.id === 'berth')!.cost(step)
  }

  foundPrice(port: Port, industry: Works): Price {
    const berth = UPGRADES.find((u) => u.id === 'berth')!
    return {
      cash: Math.round((this.berthPrice(port.levels.berth) * WORKS[industry].price * port.thrift) / 10) * 10,
      permits: berth.permits!(port.levels.berth) + WORKS[industry].permits, crews: 1,
    }
  }

  licencePrice(port: Port, ware: Ware): Price {
    return { cash: Math.round((ware.licence * port.size * port.thrift) / 10) * 10, permits: 0, crews: 0 }
  }

  // Buys the licence for a ware, for good. It is taken in and sent out at once if there is room for one more.
  license(port: Port, id: WareId): boolean {
    const ware = wareOf(id)
    if (port.trade.owned.includes(id) || port.wareNeeds(ware) || !this.pay(this.licencePrice(port, ware), port)) return false
    port.trade.owned.push(id)
    for (const way of ['in', 'out'] as const) if (port.trade[way].length < WARES_AT_ONCE) port.deal(id, way)
    this.save()
    return true
  }

  canFound(port: Port, industry: Works): boolean {
    const short = this.lacks(this.foundPrice(port, industry), port)
    return port.levels.berth < BERTH_X.length - 1 && !short.cash && !short.permits && !short.crews
  }

  found(port: Port, industry: Works): boolean {
    if (port.levels.berth >= BERTH_X.length - 1) return false
    port.settle()
    if (!this.pay(this.foundPrice(port, industry), port)) return false
    port.found(industry)
    port.settle()
    if (this.god) port.conjure()
    else port.man('fitter')
    this.save()
    return true
  }

  convertPrice(port: Port, berth: number, industry: Industry): Price {
    const share = industry === 'boxes' ? port.size : WORKS[industry].price
    return { cash: Math.round((this.berthPrice(berth - 1) * share * CONVERT * port.thrift) / 10) * 10, permits: 0, crews: 0 }
  }

  convert(port: Port, berth: number, industry: Industry): boolean {
    if (port.convertBlocker(berth, industry) !== null || !this.pay(this.convertPrice(port, berth, industry), port)) return false
    port.convert(berth, industry)
    if (this.god) port.conjure()
    this.save()
    return true
  }

  // A name for the next ship off the slips, for a player who gives none.
  get nextName(): string {
    return SHIP_NAMES[this.hulls % SHIP_NAMES.length]
  }

  shipPrice(design: Design): Price {
    const hold = HOLDS[design.size]
    const cash = hold ? hold.price * ENGINES[design.engine].price * FITS[design.fit].price : 0
    return { cash: Math.round(cash / 10) * 10, permits: 0, crews: 0 }
  }

  // Seconds of one gang's work in a ship of this design.
  shipWork(design: Design): number {
    return Math.round((HOLDS[design.size]?.work ?? 0) * FITS[design.fit].price)
  }

  // Why a ship cannot be ordered at a yard, or null when she can.
  orderBlocker(port: Port, berth: number, design: Design): string | null {
    if (port.worksAt(berth) !== 'shipyard') return 'Needs a shipyard'
    if (port.keels[berth]) return 'One is on order here already'
    if (!HOLDS[design.size]) return 'Too big for the slip'
    if (port.levels.dredge < CLASSES[design.size].dredge) return 'Dredge first: she could not leave the port'
    return null
  }

  // Orders a ship of the player's own at a shipyard. She is paid for now and laid down when the slip is clear.
  order(port: Port, berth: number, design: Design): boolean {
    if (this.orderBlocker(port, berth, design) !== null || !this.pay(this.shipPrice(design), port)) return false
    const name = design.name.toUpperCase().replace(/[^A-Z0-9 '-]/g, '').trim().slice(0, 14) || this.nextName
    port.keels[berth] = { design: { ...design, name }, done: 0 }
    this.hulls++
    this.save()
    return true
  }

  // A ship comes off the slip and joins the fleet. Her first voyage is overseas and back to the port that built her.
  commission(port: Port, design: Design): Vessel {
    const vessel: Vessel = {
      ...design, name: design.name || SHIP_NAMES[this.launched % SHIP_NAMES.length],
      id: ++this.launched, home: port.def.id, away: null, at: port.def.id, due: 0,
      aboard: this.capacity(design), calling: false, voyages: 0, earned: 0,
    }
    vessel.due = this.time + this.seaTime(vessel)
    this.fleet.push(vessel)
    this.save()
    return vessel
  }

  capacity(vessel: Design): number {
    return Math.round((HOLDS[vessel.size]?.boxes ?? 0) * FITS[vessel.fit].boxes)
  }

  private portOf(id: string): Port {
    return this.ports.find((port) => port.def.id === id)!
  }

  // Seconds at sea each way on a ship's trade, at the standard speed.
  private leg(vessel: Vessel): number {
    return vessel.away === null ? OVERSEAS : passage(this.portOf(vessel.home).def, this.portOf(vessel.away).def)
  }

  // How long she is gone after leaving a port: to her other port, or overseas and back.
  seaTime(vessel: Vessel): number {
    return (this.leg(vessel) * (vessel.away === null ? 2 : 1)) / ENGINES[vessel.engine].pace
  }

  // What she earns for each box landed or taken on at a port.
  freight(vessel: Vessel, port: Port): number {
    const haul = HAUL.base + (HAUL.perLeg * this.leg(vessel)) / OVERSEAS
    return Math.round(port.fee * FREIGHT * FITS[vessel.fit].freight * haul)
  }

  // Sends one of the player's own ships off again with what she has taken on, and has the voyage paid for. Returns what it cost.
  putToSea(vessel: Vessel, port: Port, loaded: number): number {
    const cost = this.voyageCost(vessel)
    this.earn(-cost, port)
    vessel.earned -= cost
    vessel.voyages++
    // Overseas she fills up again for the way back; between two of the player's ports she lands what she took on.
    vessel.aboard = vessel.away === null ? this.capacity(vessel) : loaded
    vessel.at = vessel.away !== null && port.def.id === vessel.home ? vessel.away : vessel.home
    vessel.due = this.time + this.seaTime(vessel)
    vessel.calling = false
    return cost
  }

  // What it costs to send her to sea: crew for the days away, and fuel for the miles.
  voyageCost(vessel: Vessel): number {
    const engine = ENGINES[vessel.engine]
    const miles = (this.leg(vessel) * (vessel.away === null ? 2 : 1)) / (OVERSEAS * 2)
    return Math.round((HOLDS[vessel.size]?.running ?? 0) * miles * (CREW_SHARE / engine.pace + (1 - CREW_SHARE) * engine.fuel))
  }

  // Why a ship cannot trade between two places, or null when she can.
  tradeBlocker(vessel: Vessel, home: string, away: string | null): string | null {
    for (const id of [home, away]) {
      if (id === null) continue
      const port = this.ports.find((p) => p.def.id === id)
      if (!port?.owned) return 'Not a port of yours'
      if (port.levels.dredge < CLASSES[vessel.size].dredge) return `${port.def.name} is too shallow for her`
    }
    return home === away ? 'She needs somewhere to go' : null
  }

  // Puts a ship on another trade. At sea, she makes for whichever end of it is hers to make for.
  setTrade(id: number, home: string, away: string | null): boolean {
    const vessel = this.fleet.find((v) => v.id === id)
    if (!vessel || this.tradeBlocker(vessel, home, away) !== null) return false
    vessel.home = home
    vessel.away = away
    if (!vessel.calling && vessel.at !== home && vessel.at !== away) vessel.at = home
    this.save()
    return true
  }

  // Sells a ship that is at sea. Returns what she fetched, or null if she is in port.
  sell(id: number): number | null {
    const vessel = this.fleet.find((v) => v.id === id)
    if (!vessel || vessel.calling) return null
    const sum = Math.round((this.shipPrice(vessel).cash * RESALE) / 10) * 10
    this.fleet = this.fleet.filter((v) => v !== vessel)
    this.portOf(vessel.home).money += sum
    this.save()
    return sum
  }

  // What a shipyard lays down next.
  setProduct(port: Port, berth: number, product: number): void {
    port.products[berth] = product
    this.save()
  }

  // Asks for more or fewer of a line's ships.
  setSailings(port: Port, line: string, level: number): void {
    if (!SAILINGS[level]) return
    port.sailings[line] = level
    this.save()
  }

  // Payday: a minute's wages leave the purse. Returns the amount.
  payWages(port: Port): number {
    const amount = this.payroll(port)
    port.money -= amount
    port.stats.wages += amount
    return amount
  }

  // Pays the wages, and takes in what a yard is paid for being kept ready, as long as the port can be relied on. Says how much.
  payday(port: Port): { wages: number; retainers: { berth: number; amount: number }[] } {
    const wages = this.payWages(port)
    const retainers = port.works.map((berth) => ({ berth, amount: WORKS[port.yards[berth] as Works].retainer }))
      .filter(({ amount }) => amount && port.reliability >= RETAINER_FLOOR)
    for (const { amount } of retainers) this.earn(amount, port)
    return { wages, retainers }
  }

  // Money taken in at a port. The company has its cut of it; a cost (a fine, a voyage) falls on the port alone.
  earn(amount: number, port: Port): void {
    const share = Math.max(0, amount) * COMPANY_SHARE
    this.company += share
    port.money += amount - share
    port.stats.earned += amount
    port.stats.share += share
  }

  // Puts up the stake for a rush job. Returns false if the port has not the cash for it. God mode stakes nothing,
  // so nothing comes back.
  wager(port: Port, call: Call): boolean {
    const terms = call.urgent!
    if (!this.pay({ cash: terms.stake, permits: 0, crews: 0 }, port)) return false
    port.urgent = { ...call, urgent: { ...terms, stake: this.god ? 0 : terms.stake } }
    this.save()
    return true
  }

  // A rush job is over. The stake comes back with the pay on top, or is lost. Returns what was won or lost.
  settleUp(port: Port, call: Call, onTime: boolean): number {
    const { pay, stake } = call.urgent!
    const sum = onTime ? pay : -stake
    port.money += stake
    this.earn(sum, port)
    port.regauge()
    port.urgent = null
    if (onTime) port.stats.best = Math.max(port.stats.best, pay)
    this.save()
    return sum
  }

  // Keeps a line's ships for one berth, or with null lets them take any.
  setHome(port: Port, line: string, berth: number | null): void {
    if (berth === null) delete port.homes[line]
    else port.homes[line] = berth
    this.save()
  }

  // Gives one berth's cranes the first call on idle tractors, or with null shares them out evenly.
  setFirst(port: Port, berth: number | null): void {
    port.first = berth
    this.save()
  }

  get movePrice(): Price {
    return { cash: CRANE_MOVE, permits: 0, crews: 0 }
  }

  // Sends a crane from one berth to the next along the quay. Returns false when it cannot go or be paid for.
  moveCrane(port: Port, from: number, to: number): boolean {
    if (port.moveBlocker(from, to) !== null || !this.pay(this.movePrice, port)) return false
    port.cranes[from]--
    port.cranes[to]++
    this.save()
    return true
  }

  sign(port: Port, id: string): void {
    if (port.canSign(id)) port.contracts.push(id)
    this.save()
  }

  cancel(port: Port, id: string): void {
    port.contracts = port.contracts.filter((c) => c !== id)
    delete port.homes[id]
    delete port.sailings[id]
    this.save()
  }

  // Advances the clock. Returns true every ten seconds, when it is time to save.
  tick(dt: number): boolean {
    this.time += dt
    this.clock += dt
    if (this.clock < SAVE_EVERY) return false
    for (const port of this.owned) port.gauge(this.clock)
    this.clock = 0
    return true
  }

  save(): void {
    if (!this.persist) return
    const { company, begun, wageLevel, quiet, sound, wide, god, active, hulls, launched, time } = this
    const ports = Object.fromEntries(this.ports.map((port) => [port.def.id, port]))
    // The clock starts again with each session, so a ship's arrival is kept as the time she still has to run.
    const fleet = this.fleet.map((vessel) => ({ ...vessel, due: Math.max(0, vessel.due - time) }))
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      company, begun, wageLevel, quiet, sound, wide, god, active, ports, fleet, hulls, launched, savedAt: Date.now(), chance: chance(),
    }))
  }

  // The ports keep trading while the game is closed or the computer sleeps, each for itself: half their recent pace,
  // for up to eight hours. `seconds` is how long it has been. Says what came of it in `awayNote`, which is left
  // empty when nothing did.
  absence(seconds: number): void {
    this.awayNote = ''
    const away = Math.min(seconds, AWAY_CAP)
    if (!(away >= 120)) return
    let sum = 0
    for (const port of this.owned) {
      // One great bonus just before closing is not a pace that goes on for hours.
      const most = (FULL_QUAY * port.fee * port.worth * port.appeal) / 60
      port.rate = Math.min(port.rate, most)
      const cleared = Math.max(0, Math.round(port.rate * away * AWAY_SHARE))
      this.earn(cleared, port)
      port.regauge()
      sum += cleared
    }
    if (!sum) return
    const span = away >= 3600 ? `${Math.round(away / 360) / 10} h` : `${Math.round(away / 60)} min`
    this.awayNote = `While you were away for ${span} your ports earned $${sum.toLocaleString()}.`
  }

  static load(): Game {
    const game = new Game()
    try {
      const raw = localStorage.getItem(SAVE_KEY)
      const old = localStorage.getItem(OLD_SAVE_KEY)
      if (raw || old) {
        const data = JSON.parse((raw ?? old)!)
        for (const key of ['company', 'wageLevel', 'quiet', 'sound', 'wide', 'god', 'hulls', 'launched'] as const) {
          if (data[key] !== undefined) (game[key] as unknown) = data[key]
        }
        if (data.chance !== undefined) reseed(data.chance)
        // A ship that was in port when the game was closed comes in again with what she had aboard.
        game.fleet = ((data.fleet ?? []) as Vessel[]).map((vessel) => ({ ...vessel, calling: false }))
        // Wages were once a cut taken out of every box's fee.
        if (data.wage) game.wageLevel = 1 / data.wage
        // A save from before there were several ports holds the first port's state at the top level.
        if (raw) for (const port of game.ports) port.restore(data.ports?.[port.def.id] ?? {})
        else game.ports[0].restore(data)
        if (!game.owned.length) game.ports[0].owned = true
        game.active = game.ports[data.active]?.owned ? data.active : game.ports.indexOf(game.owned[0])
        // A save from before the player could choose where to start began long ago.
        game.begun = data.begun ?? true
        // The ports once shared one purse and one council: what was in them goes to the port on screen.
        for (const key of ['money', 'permits', 'stamps', 'rate'] as const) {
          if (data[key] !== undefined) game.port[key] = data[key]
        }
        if (data.savedAt) game.absence((Date.now() - data.savedAt) / 1000)
        for (const { def, refunded } of game.owned) {
          if (refunded) game.awayNote += ` ${def.name} has a new town. $${refunded.toLocaleString()} came back for what is gone.`
        }
      }
    } catch {
      localStorage.removeItem(SAVE_KEY)
    }
    return game
  }

  static reset(): void {
    localStorage.removeItem(SAVE_KEY)
    localStorage.removeItem(OLD_SAVE_KEY)
  }
}
