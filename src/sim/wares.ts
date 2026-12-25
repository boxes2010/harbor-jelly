import { LIVERIES, WARES_FROM } from '../kit'

// Goods with a risk to them. The player takes out a licence for each and says which are taken in and which are sent
// out just now. Each comes in a box of its own shape (`models/wares.ts`), and each has one way to go wrong:
//   late    paid for only if her ship leaves on time
//   price   what it fetches goes up and down by the minute
//   heavy   slow on the crane, which is what makes ships late
//   breaks  now and then one is dropped, and the port pays for it
export type Risk = 'late' | 'price' | 'heavy' | 'breaks'
export type WareId = 'peaches' | 'coffee' | 'marble' | 'glassware' | 'flowers' | 'perfume' | 'bells' | 'paintings'
export type Way = 'in' | 'out'
export interface Ware {
  id: WareId
  name: string
  risk: Risk
  // How many times the ordinary fee one pays, and what the licence costs at the smallest port.
  pays: number
  licence: number
  // The building in the goods yard that has to stand first.
  needs: 'cars' | 'medicine' | 'electronics' | 'luxury'
  livery: number
}

const list: Omit<Ware, 'livery'>[] = [
  { id: 'peaches', name: 'Peaches', risk: 'late', pays: 4, licence: 40_000, needs: 'cars' },
  { id: 'coffee', name: 'Coffee', risk: 'price', pays: 6, licence: 100_000, needs: 'cars' },
  { id: 'marble', name: 'Marble', risk: 'heavy', pays: 11, licence: 350_000, needs: 'medicine' },
  { id: 'glassware', name: 'Glassware', risk: 'breaks', pays: 18, licence: 900_000, needs: 'medicine' },
  { id: 'flowers', name: 'Cut flowers', risk: 'late', pays: 26, licence: 2_500_000, needs: 'electronics' },
  { id: 'perfume', name: 'Perfume', risk: 'price', pays: 34, licence: 6_000_000, needs: 'electronics' },
  { id: 'bells', name: 'Church bells', risk: 'heavy', pays: 52, licence: 14_000_000, needs: 'luxury' },
  { id: 'paintings', name: 'Paintings', risk: 'breaks', pays: 80, licence: 30_000_000, needs: 'luxury' },
]
export const WARES: Ware[] = list.map((ware, i) => ({ ...ware, livery: WARES_FROM + i }))
export const wareOf = (id: WareId): Ware => WARES.find((ware) => ware.id === id)!
export const wareIn = (color: number): Ware | undefined => (color < WARES_FROM ? undefined : WARES[color - WARES_FROM])
export const swatch = (ware: Ware): string => LIVERIES[ware.livery]

// One box in so many is each ware that is chosen, and so many can be chosen each way at once.
export const WARE_SHARE = 0.1
export const WARES_AT_ONCE = 2
// How much slower a crane goes with something heavy on the hook.
export const HEFTY = 1.8
// One in so many is dropped, and costs the port so many times what it would have paid.
export const DROPS = { one: 14, costs: 2 }

export interface Dealings { owned: WareId[]; in: WareId[]; out: WareId[]; clock: number }
export const newTrade = (): Dealings => ({ owned: [], in: [], out: [], clock: 0 })

// How many times its usual price a ware fetches at a moment. It swings between a quarter and one and three
// quarters, evenly about the usual price, slowly enough to act on.
export function market(ware: Ware, clock: number): number {
  if (ware.risk !== 'price') return 1
  const wave = (minutes: number, on: number) => Math.sin((clock / (minutes * 60)) * Math.PI * 2 + on * ware.livery)
  return 1 + 0.75 * (0.6 * wave(19, 1) + 0.4 * wave(7.3, 2.1))
}
