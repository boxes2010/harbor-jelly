// The town of a port that has one of its own making (`PortDef.city`): what is bought in levels, what stands there and how
// the player has dressed it, and what each part of it does for the port. How any of it looks is in `src/malaga/`.
import type { TownId } from './game'

export type LevelKind = 'homes' | 'cafes' | 'gardens' | 'boats' | 'lamps' | 'promenade'
export type KindId = LevelKind | 'sights' | 'cats'
export type SightId = 'farola' | 'atarazanas' | 'teatro' | 'malagueta' | 'cubo' | 'catedral' | 'alcazaba' | 'gibralfaro'
export interface Paint { wall: string; trim: string; roof: string }

// One thing that stands in the town, as the player has dressed it. `paint` holds only the colours they changed.
export interface Thing {
  kind: KindId
  // Which plot of its kind it stands on.
  n: number
  style: string
  paint: Partial<Paint>
  extras: string[]
  // How far a sight has been restored, from 1 to 3.
  stage: number
  // Where the player has moved it to, in x and z. Without this it stands on the plot it was built on.
  at?: [x: number, z: number]
}

export interface CityState {
  levels: Record<LevelKind, number>
  things: Thing[]
  // Styles that have been open long enough to have been looked at.
  seen: string[]
}

// Every level opens styles, and does a little more of the kind's one job. Everything starts at the first level, which
// does nothing yet. Early levels cost pocket money, and the last about a day's takings.
export const LEVELS: Record<LevelKind, { name: string; one: string; job: string; max: number; first: number; step: number }> = {
  homes: { name: 'Homes', one: 'home', job: 'Better workers come asking for jobs', max: 8, first: 1200, step: 4.3 },
  cafes: { name: 'Cafés', one: 'café', job: 'Everyone in the port works a little faster', max: 5, first: 1500, step: 9 },
  gardens: { name: 'Gardens', one: 'garden', job: 'A late ship costs you less trust', max: 5, first: 800, step: 9.2 },
  boats: { name: 'Boats', one: 'boat', job: 'Rush jobs turn up more often', max: 5, first: 1500, step: 8.7 },
  lamps: { name: 'Lamps', one: 'lamp', job: 'The night shift works faster', max: 5, first: 1000, step: 9 },
  promenade: { name: 'Promenade', one: 'promenade', job: 'More ships ask to call here', max: 5, first: 1500, step: 9.4 },
}
export const LEVEL_KINDS = Object.keys(LEVELS) as LevelKind[]

// What each level past the first does: the chance that someone asking for work is a star better at everything, the pace
// of every hand, the share of lost trust that is spared, how much oftener rush jobs come, the pace of the night
// shift, and how much oftener ships ask to call.
export const JOB = { homes: 0.1, cafes: 0.02, gardens: 0.12, boats: 0.12, lamps: 0.04, promenade: 0.15 }

// What each level past the first adds to what ships pay. A whole town comes to about what the other ports' towns do.
export const CITY_PAYS = 0.02

export const CITY_RANKS = [
  { from: 0, name: 'Hamlet' }, { from: 10, name: 'Village' }, { from: 18, name: 'Town' }, { from: 26, name: 'City' },
  { from: 33, name: 'Pride of the coast' },
]

// The sights, which no other port has. Each helps in a way of its own as soon as it stands, and more once it is
// restored; the third stage is for its looks. `waits` is the rank the town needs first.
export const SIGHT_STAGES = 3
export const SIGHTS: { id: SightId; price: number; waits: number; boost: [string, string] }[] = [
  { id: 'farola', price: 4e6, waits: 0, boost: ['Storms never stop work here', 'Ships reach their berth 25% sooner'] },
  { id: 'atarazanas', price: 9e6, waits: 0, boost: ['Chilled boxes pay double', 'Chilled boxes pay triple'] },
  { id: 'teatro', price: 18e6, waits: 1, boost: ['Every event has a third, better choice', 'Good news comes twice as often'] },
  { id: 'malagueta', price: 35e6, waits: 1, boost: ['Every tenth ship on time pays a triple bonus', 'Every fifth ship on time pays a triple bonus'] },
  { id: 'cubo', price: 70e6, waits: 2, boost: ['Luxury goods fill twice as many boxes', 'Medicine and electronics fill half as many boxes again'] },
  { id: 'catedral', price: 140e6, waits: 3, boost: ['One late ship a day is forgiven', 'Late ships are always forgiven here'] },
  { id: 'alcazaba', price: 260e6, waits: 3, boost: ['Everything built here costs 15% less', 'Everything built here costs 30% less'] },
  { id: 'gibralfaro', price: 450e6, waits: 4, boost: ['Every ship here pays half as much again', 'Every ship here pays double'] },
]

export const CATS = [
  'naranja', 'negro', 'calico', 'gris', 'siames', 'esmoquin', 'sardina', 'marinero', 'pintor', 'flamenca', 'guitarra', 'rey',
]
export const catCost = (id: string): number => 500 * 2.2 ** CATS.indexOf(id)

export const newCity = (): CityState => ({
  levels: { homes: 1, cafes: 1, gardens: 1, boats: 1, lamps: 1, promenade: 1 }, things: [], seen: [],
})

// The places of the plainer town every port once had. The square, the landmarks and a sixth garden have nothing to
// match them in the new one, so what they cost is given back.
export const GONE: Partial<Record<TownId, number>> = { market: 0, landmarks: 0, gardens: LEVELS.gardens.max }

// The new town for a port that had already built the plainer one: every level taken is kept, and so is every cat.
export function carryOver(old: Partial<Record<TownId, number>>): CityState {
  const city = newCity()
  for (const kind of LEVEL_KINDS) {
    city.levels[kind] = Math.max(1, Math.min(LEVELS[kind].max, old[kind === 'boats' ? 'jetty' : kind] ?? 0))
  }
  CATS.slice(0, old.cats ?? 0).forEach((id, n) => city.things.push(thing('cats', n, id)))
  return city
}

export const thing = (kind: KindId, n: number, style: string, stage = 1): Thing => ({ kind, n, style, paint: {}, extras: [], stage })
