// The town of a port that has designs of its own: every purchase is a level that opens styles, and everything that stands
// there can be picked, zoomed in on and dressed as the player likes. What it does for the port is in `sim/city.ts`.
import { trim } from './trim'
import * as THREE from 'three/webgpu'
import { CLOSE, ICONS, LOCK, NEXT } from './icons'
import { gleam } from './gleam'
import { TOWN_BACK, TOWN_FRONT, discard, fuse } from './kit'
import { EXTRAS } from './malaga/extras'
import { CATALOG, build, designOf, type KindId, type Paint } from './malaga/catalog'
import { LAMPS } from './malaga/streets'
import type { Stray } from './folk'
import { stroller } from './malaga/cats'
import { SITE } from './models/town'
import { tree } from './shore'
import {
  CITY_RANKS, LEVELS, LEVEL_KINDS, SIGHTS, SIGHT_STAGES, thing, type CityState, type LevelKind, type SightId, type Thing,
} from './sim/city'
import type { Game, Port, Price } from './sim/game'
import { detail } from './malaga/fine'
import { folk } from './malaga/parts'
import { C } from './style'
import type { Look } from './ui'

type Spot = [x: number, y: number, z: number]
type FolderId = 'homes' | 'gardens' | 'cafes' | 'boats' | 'streets' | 'sights' | 'cats'

const { front, upper, sea, steps } = SITE
const Y = SITE.ground
const UP = SITE.terrace + 0.003
const ROW = -0.76
// How much the designs are enlarged as they are set down, so that everything stands right beside a box: a storey is
// about 0.1, and a sight is as much bigger than a house as it is in the real city, or nearly.
const SCALE: Record<Exclude<KindId, 'sights'>, number> = { homes: 1.6, cafes: 1.6, gardens: 1.8, boats: 1.45, lamps: 1.4, promenade: 1.8, cats: 0.62 }
const SIGHT_SCALE: Record<string, number> = { farola: 2.75, atarazanas: 2.4, teatro: 2.4, malagueta: 3, cubo: 2.2, catedral: 2.8, alcazaba: 2.9, gibralfaro: 2.7 }
// Within a kind, too, each thing has the size it has in life: a block of flats beside a fisherman's cottage, a yacht beside
// a rowing boat. No home is wider than 0.62 nor a boat longer than 1.1, which is what the plots have room for.
const SIZES: Record<string, number> = {
  casamata: 1.4, hut: 1.4, cortijo: 1.6, pueblo: 1.6, corralon: 1.75, barrio: 1.65, patio: 1.75, balcones: 2, pintada: 1.85, cierros: 2, barroca: 2.1, mirador: 2.1,
  larios: 2.15, modernista: 2.15, neomudejar: 2.05, limonar: 1.9, nazari: 1.85, caleta: 1.8, relax: 1.85, streamline: 2.05, mural: 2.15, jardines: 2.4, picasso: 2.15, palacio: 2.1,
  kiosk: 1.4, chiringuito: 1.5, espeto: 1.5, grancafe: 1.85, azotea: 1.95, balneario: 1.45, bodega: 1.7,
  arboreto: 1.65, palmeras: 1.95, geranios: 1.6,
  jabega: 1.15, bote: 1, patin: 1, pesquero: 1.6, snipe: 1.05, llaut: 1.25, latina: 1.7, regata: 1.3, cristal: 1.7, golondrina: 2.4, catamaran: 2.3, yate: 3, goleta: 2.25, fenicio: 2.15, verbena: 2.75,
}
const scaleOf = (kind: KindId, style: string): number => (kind === 'sights' ? SIGHT_SCALE[style] : SIZES[style] ?? SCALE[kind])
// Where the things bought in levels stand to begin with, in the order they are built.
const PLOTS: Record<LevelKind, Spot[]> = {
  homes: [[7.52, Y, ROW], [8.76, Y, ROW], [6.28, Y, ROW], [10.56, Y, ROW], [12.74, Y, ROW], [4.33, UP, -1.75], [7.46, UP, -1.75]],
  cafes: [[6.9, Y, ROW], [9.94, Y, ROW], [5.1, Y, ROW], [13.34, Y, ROW], [10.84, UP, -1.75]],
  gardens: [[8.14, Y, ROW + 0.04], [5.67, Y, ROW + 0.04], [11.17, Y, ROW + 0.04], [13.89, Y, ROW + 0.04]],
  // One to each stretch of quay between the jetties, long enough for the biggest.
  boats: [8.57, 7.33, 9.83, 6.06, 11.07, 4.82, 12.33].map((x): Spot => [x, 0, 0.56]),
  lamps: [[9, Y, -0.05]],
  promenade: [[9, Y, 0.13]],
}
// What is put up on the plots of a town that comes with levels already taken, before the player has dressed any of it.
const DRESSED: Record<LevelKind, string[]> = {
  homes: ['neomudejar', 'modernista', 'larios', 'relax', 'palacio', 'nazari', 'limonar'], cafes: ['helados', 'azotea', 'tablao', 'balneario', 'tapas'],
  gardens: ['concepcion', 'fuente', 'pergola', 'arboreto'], boats: ['goleta', 'yate', 'golondrina', 'fenicio', 'verbena', 'pesquero', 'latina'],
  lamps: ['candelabro'], promenade: ['jacaranda'],
}
const POSTS = Array.from({ length: 11 }, (_, k) => 5 + k * 0.8)
const STRETCHES = Array.from({ length: 9 }, (_, k) => 4.55 + k)
const SIGHT_SPOTS: Record<string, Spot> = {
  farola: SITE.lighthouse, atarazanas: [6.5, UP, -1.95], teatro: [8.32, UP, -1.95], malagueta: [11.8, UP, -1.98], cubo: [11.93, Y, -0.88],
  catedral: [5.22, UP, -1.9], alcazaba: [9.72, UP, -1.95], gibralfaro: [13.3, UP, -2.0],
}
// Until a sight on the terrace is begun its ground is an olive grove: half as wide as this to either side.
const GROVES: Partial<Record<SightId, number>> = { atarazanas: 0.7, teatro: 0.72, malagueta: 0.72, catedral: 0.66, alcazaba: 0.6, gibralfaro: 0.7 }
const CAT_SPOTS: Spot[] = [
  [8.1, Y, 0.02], [9.3, Y, 0.0], [6.4, Y, -0.5], [10.6, Y, 0.03], [5.7, Y, 0.0], [8.55, Y, -0.5],
  [12.1, Y, 0.0], [5.3, Y, -0.5], [9.15, Y, -0.5], [7.45, Y, -0.5], [11.2, Y, -0.5], [6.9, Y, 0.04],
]
const FOLDERS: { id: FolderId; name: string; icon: string; kinds: KindId[] }[] = [
  { id: 'homes', name: 'Homes', icon: ICONS.homes, kinds: ['homes'] }, { id: 'gardens', name: 'Gardens', icon: ICONS.gardens, kinds: ['gardens'] },
  { id: 'cafes', name: 'Cafés', icon: ICONS.cafes, kinds: ['cafes'] }, { id: 'boats', name: 'Boats', icon: ICONS.jetty, kinds: ['boats'] },
  { id: 'streets', name: 'Streets', icon: ICONS.lamps, kinds: ['lamps', 'promenade'] },
  { id: 'sights', name: 'Sights', icon: ICONS.landmarks, kinds: ['sights'] }, { id: 'cats', name: 'Cats', icon: ICONS.cats, kinds: ['cats'] },
]
// What the three colours of each kind of thing are called, and what there is to pick from.
const PARTS: Record<KindId, [string, string, string]> = {
  homes: ['Walls', 'Trim', 'Roof'], cafes: ['Walls', 'Trim', 'Roof'], gardens: ['Stone', 'Flowers', 'Green'], boats: ['Hull', 'Stripe', 'Keel'],
  lamps: ['Metal', 'Light', 'Detail'], promenade: ['Floor', 'Pattern', 'Detail'], sights: ['Walls', 'Trim', 'Roof'], cats: ['Fur', 'Paws', 'Extra'],
}
const WALLS = [C.white, C.cream, C.sand, C.ochre, C.pink, C.clay, C.mint, C.paleBlue, C.brick, C.faluRed]
const TRIMS = [C.white, C.signalBlue, C.green, C.tealDeep, C.signalRed, C.ochre, C.maroon, C.violet, C.timberDark, C.iron]
const ROOFS = [C.roofTerracotta, C.roofTile, C.slate, C.timber, C.green, C.tealDeep, C.signalBlue, C.white, C.signalRed, C.ochre]
const LIGHTS = [C.lampWarm, C.lampWhite, C.lampAmber, C.lampRed, C.lampGreen]
const FURS = [C.orange, C.rubber, C.white, C.steel, C.cream, C.ochre, C.timberDark, C.clay, C.gullGrey, C.iron]
const swatches = (kind: KindId, part: keyof Paint): string[] => {
  if (kind === 'lamps' && part === 'trim') return LIGHTS
  if (kind === 'cats' && part === 'wall') return FURS
  if (kind === 'promenade' && part === 'wall') return [C.white, C.cream, C.sand, C.stone, C.cobble, C.herring, C.timber, C.clay, C.paleBlue, C.navy]
  if (kind === 'gardens' && part === 'trim') return [C.white, C.signalRed, C.coral, C.pink, C.berry, C.violet, C.orange, C.signalYellow, C.signalBlue]
  if (kind === 'boats') return [C.white, C.signalYellow, C.coral, C.signalRed, C.orange, C.green, C.tealDeep, C.signalBlue, C.navy, C.violet]
  return part === 'wall' ? (kind === 'lamps' ? TRIMS : WALLS) : part === 'trim' ? TRIMS : ROOFS
}

const COLS = 12
const ORDER = CATALOG.flatMap(({ id, designs }) => designs.map((design) => `${id}/${design.id}`))
const ROWS = Math.ceil(ORDER.length / COLS)
// A design's portrait, cut from the one sheet that holds them all.
const portrait = (kind: KindId, id: string): string => {
  const n = ORDER.indexOf(`${kind}/${id}`)
  return `<i class="shot${kind === 'lamps' ? ' dusk' : ''}" style="background-position: ${((n % COLS) / (COLS - 1)) * 100}% ${(Math.floor(n / COLS) / (ROWS - 1)) * 100}%"></i>`
}
const brief = (n: number) => (n >= 1e6 ? `$${Math.round(n / 1e5) / 10}M` : n >= 1e4 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n).toLocaleString()}`)
const sight = (id: string) => SIGHTS.find((one) => one.id === id)!
const plotOf = ({ kind, n, style }: Thing): Spot => (kind === 'sights' ? SIGHT_SPOTS[style] : kind === 'cats' ? CAT_SPOTS[n] : PLOTS[kind][n])
// The height of the ground at some depth back from the water.
const levelAt = (z: number): number => (z < WALL ? UP : Y)
const WALL = (front.z0 + upper.z1) / 2
// The quay once lay further back in these measures, and boats that were moved then are still saved that way.
const OUT = TOWN_FRONT - 0.2
const spotOf = (item: Thing): Spot => (!item.at ? plotOf(item) : item.kind === 'boats' ? [item.at[0], 0, item.at[1] + OUT] : [item.at[0], levelAt(item.at[1]), item.at[1]])
const keep = (item: Thing, [x, z]: [number, number]): void => void (item.at = [x, item.kind === 'boats' ? Math.round((z - OUT) * 1000) / 1000 : z])
// What the player may pick up. The lamps and the promenade run the whole length of the town, and the lighthouse has its rocks.
const movable = ({ kind, style }: Thing): boolean => kind !== 'lamps' && kind !== 'promenade' && style !== 'farola'
interface Ground { x0: number; x1: number; z0: number; z1: number }
const ROAD_MIDDLE = -0.27
// How many models that are not on show are kept, for going back and forth between styles.
const SPARE = 16
const overlap = (a: Ground, b: Ground, slack = 0.03): boolean => a.x0 < b.x1 - slack && b.x0 < a.x1 - slack && a.z0 < b.z1 - slack && b.z0 < a.z1 - slack

export interface CityHooks {
  // Opens or shuts the tab, for a press on something in the world.
  reveal: (on: boolean) => void
  // Something was bought: `button` was pressed, and `grown` says that the town has a new name.
  bought: (button: HTMLElement, price: Price, grown: boolean) => void
}

class City {
  readonly group = new THREE.Group()
  private game!: Game
  private hooks!: CityHooks
  // The state the models on show were made from. Another game, or a port founded since, brings another.
  private built: CityState | null = null
  private folder: FolderId = 'homes'
  private item: Thing | null = null
  private tab: 'style' | 'colour' | 'extras' = 'style'
  // What the pointer is on, tried on for size but not chosen.
  private trying: Partial<Thing> | null = null
  private words = ''
  // `home` is where a cat was last put down.
  private holders = new Map<Thing, { root: THREE.Group; key: string; rise: number; home: string }>()
  private models = new Map<string, THREE.Group>()
  private panel!: HTMLElement
  private html = ''
  private shown = false
  private duck = 1
  // What could be bought when its folder was last open, so that only news gets a dot.
  private known = new Set<string>()

  start(game: Game, hooks: CityHooks): void {
    this.group.position.z = TOWN_BACK
    this.game = game
    this.hooks = hooks
    this.panel = document.getElementById('city')!
    this.panel.addEventListener('click', (e) => this.click(e))
    for (const kind of ['pointermove', 'focusin']) this.panel.addEventListener(kind, (e) => this.hover((e.target as HTMLElement).closest<HTMLElement>('[data-try]')))
    this.panel.addEventListener('pointerleave', () => this.hover(null))
    this.panel.addEventListener('wheel', (e) => {
      const row = (e.target as HTMLElement).closest('.items, .styles')
      if (row && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.scrollLeft += e.deltaY
    }, { passive: true })
    this.panel.addEventListener('scroll', () => this.ends(), { capture: true, passive: true })
  }

  // The port whose town this is.
  private get port(): Port {
    return this.game.ports.find(({ city }) => city)!
  }
  private get city(): CityState {
    return this.port.city!
  }
  private get items(): Thing[] {
    return this.city.things
  }
  // Where the light of La Farola burns.
  readonly lantern = new THREE.Vector3(SITE.lighthouse[0], SITE.lighthouse[1] + 0.302 * SIGHT_SCALE.farola, SITE.lighthouse[2] - 0.012 * SIGHT_SCALE.farola)
  // Whether the port on screen has such a town.
  get here(): boolean {
    return this.game.port.city !== null
  }
  // Whether a sight stands, whatever its stage.
  has(id: SightId): boolean {
    return this.items.some(({ kind, style }) => kind === 'sights' && style === id)
  }

  // ---------------------------------------------------------------- the town itself

  // The harbour fills up faster than the street: it has two boats more than it has levels.
  private count = (kind: LevelKind) => Math.min(PLOTS[kind].length, this.city.levels[kind] + (kind === 'boats' ? 2 : 0))
  private open = (kind: KindId, design: { from: number }): boolean =>
    kind === 'sights' || kind === 'cats' || design.from <= this.city.levels[kind]

  // Puts something on every plot that the levels taken have opened. Returns the last thing put up.
  private fill(kind: LevelKind): Thing | null {
    let last: Thing | null = null
    const level = this.city.levels[kind]
    const start = this.items.filter((one) => one.kind === kind).length
    for (let n = start; n < this.count(kind); n++) {
      const designs = CATALOG.find(({ id }) => id === kind)!.designs.filter(({ from }) => from === level)
      const style = !start && level > 1 ? DRESSED[kind][n] : designs[n % designs.length].id
      const { from } = designOf(kind, style)
      last = thing(kind, n, from <= level ? style : designs[n % designs.length].id)
      this.items.push(last)
    }
    return last
  }
  // Takes down whatever is on show and puts up the town as it is now, a few things a frame, so that the picture
  // never stops for it.
  private rebuild(): void {
    this.attempt(null)
    this.built = this.city
    this.item = null
    this.near = null
    this.clear()
    // A design that is gone from the game leaves its plot to another.
    this.built.things = this.built.things.filter(({ kind, style }) => CATALOG.some(({ id, designs }) => id === kind && designs.some((one) => one.id === style)))
    for (const kind of LEVEL_KINDS) this.fill(kind)
    // The street goes up first, then the cats, and the sights behind it, which take the longest to make, last.
    const late = ({ kind }: Thing) => (kind === 'sights' ? 2 : kind === 'cats' ? 1 : 0)
    this.queue = [...this.items].sort((a, b) => late(a) - late(b))
    if (this.shown) this.render()
  }

  // Behind the loading screen: puts up what is still to come, without a show, for this many milliseconds. Returns how much stands, from 0 to 1.
  hasten(ms: number): number {
    if (!this.here) return 1
    if (this.built !== this.city) this.rebuild()
    for (const begun = performance.now(); this.queue.length && performance.now() - begun < ms;) {
      const item = this.queue.shift()!
      if (this.items.includes(item) && !this.holders.has(item)) this.place(item)
    }
    return 1 - this.queue.length / Math.max(1, this.items.length)
  }

  // Takes everything down and lets go of it. The town goes up again, a few things a frame, when the port is next on screen.
  leave(): void {
    if (!this.built) return
    this.attempt(null)
    this.clear()
    for (const model of this.models.values()) discard(model)
    this.models.clear()
    this.queue = []
    this.item = this.near = this.built = null
  }
  private clear(): void {
    for (const { root } of this.holders.values()) this.group.remove(root)
    this.holders.clear()
  }
  // Styles that were tried on and not kept would pile up: of what is not on show, only the last few are held ready.
  private prune(): void {
    const shown = new Set([...this.holders.values()].map(({ key }) => key))
    const idle = [...this.models].filter(([key]) => !shown.has(key))
    for (const [key, model] of idle.slice(0, Math.max(0, idle.length - SPARE))) {
      discard(model)
      this.models.delete(key)
    }
  }

  private model(item: Thing): { key: string; make: () => THREE.Group } {
    const { kind, style, paint, extras, stage } = { ...item, ...(this.item === item ? this.trying : null) }
    const full = { ...designOf(kind, style).paint, ...paint }
    // The full model only for what is being looked at; the rest are far enough off for the light one.
    const near = this.item === item
    const key = JSON.stringify([kind, style, full, [...extras].sort(), kind === 'sights' ? stage : 0, near])
    return {
      key,
      make: () => {
        let done = this.models.get(key)
        if (!done) {
          detail.light = folk.plain = !near
          folk.size = Math.min(1, (kind === 'sights' ? 1.6 : SCALE[kind]) / scaleOf(kind, style))
          try {
            done = this.raise(kind, style, full, extras, stage)
          } finally {
            detail.light = folk.plain = false
            folk.size = 1
          }
          this.models.set(key, done)
        }
        return done
      },
    }
  }
  private raise(kind: KindId, style: string, paint: Paint, extras: string[], stage: number): THREE.Group {
    if (kind === 'promenade') {
      const one = fuse(build(kind, style, paint))
      const g = new THREE.Group()
      for (const x of STRETCHES) {
        const part = one.clone()
        part.position.x = (x - PLOTS.promenade[0][0]) / SCALE.promenade
        g.add(part)
      }
      g.scale.setScalar(SCALE.promenade)
      return g
    }
    if (kind === 'lamps') {
      const g = new THREE.Group()
      const lamp = LAMPS.find(({ id }) => id === style)!
      const at = (k: number) => (POSTS[k] - PLOTS.lamps[0][0]) / SCALE.lamps
      for (const k of POSTS.keys()) {
        const post = lamp.build(paint)
        post.position.x = at(k)
        g.add(post)
        if (lamp.span && k) g.add(lamp.span(paint, [at(k - 1), 0, 0], [at(k), 0, 0]))
      }
      const row = fuse(g)
      const shine = gleam(row, { scale: SCALE.lamps, floor: 0 })
      if (shine) row.add(shine)
      row.scale.setScalar(SCALE.lamps)
      return row
    }
    const done = fuse(build(kind, style, paint, extras, stage))
    done.scale.setScalar(scaleOf(kind, style))
    const shine = gleam(done, { scale: scaleOf(kind, style) })
    if (shine) done.add(shine)
    return done
  }
  // Stands a thing in its place, or changes it for what it looks like now.
  private place(item: Thing, fresh = false): void {
    const { key, make } = this.model(item)
    let holder = this.holders.get(item)
    if (!holder) {
      holder = { root: new THREE.Group(), key: '', rise: 1, home: '' }
      holder.root.userData.item = item
      holder.root.position.set(...spotOf(item))
      this.holders.set(item, holder)
      this.group.add(holder.root)
    }
    if (holder.key !== key) {
      holder.key = key
      holder.root.clear()
      holder.root.add(make())
      if (item.kind !== 'cats') trim(holder.root)
      this.prune()
    }
    // A cat stays wherever it has got to.
    if (this.lifted !== item && (item.kind !== 'cats' || !holder.key || holder.home !== String(item.at))) {
      holder.root.position.set(...spotOf(item))
      holder.home = String(item.at)
    }
    if (fresh) holder.rise = 0
  }

  // ---------------------------------------------------------------- moving things about

  // Whether the thing on the open page may be dragged, and what is in the player's hand now.
  private moving = false
  private lifted: Thing | null = null
  private grip: [number, number] = [0, 0]
  private carried: [number, number] = [0, 0]
  // The patch of ground under what is held: green where it can be put down.
  private patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }))
  private extents = new Map<string, Ground & { high: number }>()

  // The ground a thing covers, about the point it stands at.
  private extent(item: Thing): Ground & { high: number } {
    const key = this.holders.get(item)?.key ?? ''
    let one = this.extents.get(key)
    if (!one) {
      const box = new THREE.Box3()
      const model = this.model(item).make()
      const s = scaleOf(item.kind, item.style)
      for (const mesh of model.children as THREE.Mesh[]) {
        if (mesh.userData.gleam) continue
        mesh.geometry.computeBoundingBox()
        box.union(mesh.geometry.boundingBox!)
      }
      one = { x0: box.min.x * s, x1: box.max.x * s, z0: box.min.z * s, z1: box.max.z * s, high: box.max.y * s }
      this.extents.set(key, one)
    }
    return one
  }
  private covers(item: Thing, [x, z]: [number, number]): Ground {
    const { x0, x1, z0, z1 } = this.extent(item)
    return { x0: x + x0, x1: x + x1, z0: z + z0, z1: z + z1 }
  }
  // The nearest point at which a thing lies wholly on one level of the ground.
  private within(item: Thing, x: number, z: number): [number, number] {
    if (item.kind === 'cats') return [Math.min(front.x1, Math.max(front.x0 - 0.3, x)), z > ROAD_MIDDLE ? Math.min(0.12, Math.max(-0.08, z)) : z > WALL ? Math.min(-0.48, Math.max(front.z0, z)) : Math.max(upper.z0, Math.min(upper.z1, z))]
    const land = item.kind === 'boats' ? sea : z < WALL ? upper : front
    const { x0, x1, z0, z1 } = this.extent(item)
    const hold = (at: number, from: number, to: number) => (from > to ? (from + to) / 2 : Math.min(to, Math.max(from, at)))
    const snap = (at: number) => Math.round(at * 50) / 50
    return [snap(hold(x, land.x0 - x0, land.x1 - x1)), snap(hold(z, land.z0 - z0, land.z1 - z1))]
  }
  // What stands in the way at a point, leaving out `but`.
  private blocked(item: Thing, at: [number, number], but: Thing | null = null): Thing | 'steps' | null {
    if (item.kind === 'cats') return null
    const mine = this.covers(item, at)
    if (item.kind !== 'boats' && at[1] > WALL && overlap(mine, { x0: steps.x - steps.w / 2, x1: steps.x + steps.w / 2, z0: front.z0, z1: front.z1 })) return 'steps'
    for (const other of this.items) {
      if (other === item || other === but || other.kind === 'cats' || !movable(other) || (other.kind === 'boats') !== (item.kind === 'boats')) continue
      const [x, , z] = spotOf(other)
      if (overlap(mine, this.covers(other, [x, z]))) return other
    }
    return null
  }
  // Whether two things can change places, each keeping to its own level.
  private swap(item: Thing, other: Thing): [[number, number], [number, number]] | null {
    const [a, b] = [spotOf(item), spotOf(other)]
    const [mine, theirs] = [this.within(item, b[0], b[2]), this.within(other, a[0], a[2])]
    const ok = !this.blocked(item, mine, other) && !this.blocked(other, theirs, item) && !overlap(this.covers(item, mine), this.covers(other, theirs))
    return ok ? [mine, theirs] : null
  }
  private onGround(ray: THREE.Raycaster, item: Thing): THREE.Vector3 | null {
    const at = new THREE.Vector3()
    const plane = (y: number) => {
      const met = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), at)
      if (met) met.z -= TOWN_BACK
      return met
    }
    if (item.kind === 'boats') return plane(0)
    const high = plane(UP)
    if (high && high.z < WALL) return high
    return plane(Y)
  }
  // Takes hold of the thing being moved, if it is what the pointer is on.
  grab(ray: THREE.Raycaster): boolean {
    const { item } = this
    if (!this.moving || !item || this.hit(ray) !== item) return false
    const at = this.onGround(ray, item)
    if (!at) return false
    const { x, z } = this.holders.get(item)!.root.position
    this.lifted = item
    this.grip = [x - at.x, z - at.z]
    this.carried = [x, z]
    this.lay()
    return true
  }
  drag(ray: THREE.Raycaster): void {
    const item = this.lifted
    const at = item && this.onGround(ray, item)
    if (!item || !at) return
    this.carried = this.within(item, at.x + this.grip[0], at.z + this.grip[1])
    this.lay()
  }
  // Puts down what is held. Over another thing the two change places if they fit, and where it cannot stand it goes back.
  drop(): void {
    const item = this.lifted
    if (!item) return
    const other = this.blocked(item, this.carried)
    const both = other && other !== 'steps' ? this.swap(item, other) : null
    if (both) {
      keep(item, both[0])
      keep(other as Thing, both[1])
    } else if (!other) keep(item, this.carried)
    this.lifted = null
    this.patch.visible = false
    for (const one of both ? [item, other as Thing] : [item]) this.place(one)
    this.say(both ? 'They have changed places.' : other ? 'No room there. It went back to where it was.' : '')
    this.game.save()
  }
  private lay(): void {
    const item = this.lifted!
    const [x, z] = this.carried
    const y = item.kind === 'boats' ? 0.02 : levelAt(z)
    this.holders.get(item)!.root.position.set(x, y + 0.05, z)
    const other = this.blocked(item, this.carried)
    const { x0, x1, z0, z1 } = this.covers(item, this.carried)
    this.patch.visible = true
    this.patch.position.set((x0 + x1) / 2, y + 0.012, (z0 + z1) / 2)
    this.patch.scale.set(x1 - x0 + 0.04, 1, z1 - z0 + 0.04)
    ;(this.patch.material as THREE.MeshBasicMaterial).color.set(!other ? C.buoyGreen : other !== 'steps' && this.swap(item, other) ? C.signalYellow : C.signalRed)
  }
  // The groves on ground that is still free, and what they and the places of things were last worked out for.
  private readonly groves = new THREE.Group()
  private laidFor = ''

  // What is new stands on its own plot, so whatever the player had moved onto that goes home. Then olives grow on
  // whatever is left of the sights' ground.
  private tidy(): void {
    const laid = this.items.filter(({ kind }) => kind !== 'cats').map(({ kind, n, style, at }) => `${kind}${n}${style}${at ?? ''}`).join()
    if (laid === this.laidFor) return
    this.laidFor = laid
    const solid = this.items.filter((item) => item.kind !== 'cats' && movable(item))
    for (let again = solid.some((item) => item.at); again;) {
      again = false
      for (const other of solid) {
        if (!other.at || !solid.some((item) => (!item.at || solid.indexOf(item) < solid.indexOf(other)) && item !== other && (item.kind === 'boats') === (other.kind === 'boats') && overlap(this.covers(item, [spotOf(item)[0], spotOf(item)[2]]), this.covers(other, [spotOf(other)[0], spotOf(other)[2]]), 0.05))) continue
        delete other.at
        this.holders.get(other)?.root.position.set(...plotOf(other))
        again = true
      }
    }
    const taken = solid.filter((item) => item.kind !== 'boats' && item.at && item.at[1] < WALL).map((item) => this.covers(item, item.at!))
    const grove = new THREE.Group()
    let seed = 5
    const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (const [id, half] of Object.entries(GROVES)) {
      if (this.items.some(({ kind, style }) => kind === 'sights' && style === id)) continue
      const [cx] = SIGHT_SPOTS[id]
      for (let row = 0; row < 4; row++) for (let x = cx - half + (row % 2) * 0.09; x <= cx + half; x += 0.2) {
        const [px, pz, h] = [x + chance() * 0.04, upper.z0 + 0.2 + row * 0.23 + chance() * 0.03, 0.15 + chance() * 0.04]
        const here = { x0: px - 0.07, x1: px + 0.07, z0: pz - 0.05, z1: pz + 0.05 }
        const plots = [...PLOTS.homes, ...PLOTS.cafes].filter(([, y]) => y === UP)
        if (taken.some((one) => overlap(here, one, 0)) || plots.some(([hx, , hz]) => Math.abs(hx - px) < 0.36 && pz > hz - 0.3)) continue
        grove.add(tree('round', px, UP, pz, h, chance))
      }
    }
    this.groves.clear()
    if (grove.children.length) this.groves.add(trim(fuse(grove)))
    if (!this.groves.parent) this.group.add(this.groves)
  }

  private near: Thing | null = null
  private queue: Thing[] = []
  update(dt: number, height: (x: number, z: number) => number): void {
    this.group.visible = this.here
    if (!this.here) return
    if (this.built !== this.city) this.rebuild()
    if (!this.patch.parent) {
      this.patch.visible = false
      this.group.add(this.patch)
    }
    this.tidy()
    if (this.near !== this.item) {
      const [old, now] = [this.near, this.item]
      this.near = now
      for (const item of [old, now]) if (item && this.holders.has(item)) this.place(item)
    }
    for (const begun = performance.now(); this.queue.length && performance.now() - begun < 12;) {
      const item = this.queue.shift()!
      if (this.items.includes(item) && !this.holders.has(item)) this.place(item, true)
    }
    // Whatever is being dressed behind the promenade is not to be hidden by its palms and lamps.
    const kind = this.shown && !this.moving && this.item?.style !== 'farola' ? this.item?.kind : undefined
    const share = 1 - Math.exp(-dt * 9)
    const [atX, , atZ] = this.item ? spotOf(this.item) : [0, 0, 0]
    this.duck += ((kind && (['homes', 'cafes', 'gardens', 'sights'].includes(kind) || (kind === 'cats' && atZ < -0.3)) ? 0.04 : 1) - this.duck) * share
    for (const [item, holder] of this.holders) {
      if (item.kind === 'boats') holder.root.visible = !kind || kind === 'boats'
      if (item.kind === 'lamps' || item.kind === 'promenade') {
        holder.root.scale.y = this.duck
        holder.root.visible = this.duck > 0.08 && !(item.kind === 'promenade' && kind === 'lamps')
      }
      else if (holder.rise < 1) {
        holder.rise = Math.min(1, holder.rise + dt / 0.6)
        const k = holder.rise - 1
        holder.root.scale.y = Math.max(0.02, 1 + 2.70158 * k ** 3 + 1.70158 * k ** 2)
      } else if (item.kind === 'homes' || item.kind === 'cafes' || item.kind === 'gardens') {
        // The houses in front of a sight step down while it is being looked at.
        const covers = !this.moving && (kind === 'sights' || kind === 'homes' || kind === 'cafes' || kind === 'gardens') && item !== this.item && spotOf(item)[2] > atZ + 0.4 && Math.abs(spotOf(item)[0] - atX) < (kind === 'sights' ? 1 : 0.5)
        holder.root.scale.y += ((covers ? 0.02 : 1) - holder.root.scale.y) * share
        holder.root.visible = holder.root.scale.y > 0.06
      }
      if (item.kind === 'boats' && item !== this.lifted) {
        const [x, , z] = spotOf(item)
        holder.root.position.y = height(x, z + TOWN_BACK) - 0.004
        holder.root.rotation.z = Math.atan2(height(x + 0.1, z + TOWN_BACK) - height(x - 0.1, z + TOWN_BACK), 0.2) * 0.7
      }
    }
  }
  // The cats, for whoever lets them out.
  get strays(): Stray[] {
    if (!this.here || this.built !== this.city) return []
    return [...this.holders].filter(([{ kind }]) => kind === 'cats').map(([item, { root }]) => ({
      root, held: this.shown && (this.item === item || this.lifted === item), carried: this.lifted === item,
      coat: JSON.stringify([item.style, item.paint]),
      stroll: () => {
        const made = stroller(item.style, { ...designOf('cats', item.style).paint, ...item.paint })
        made.model.scale.setScalar(scaleOf('cats', item.style))
        return made
      },
    }))
  }
  // What stands on the ground now, or '' while something is being moved, put up or stepped down for a better view.
  get state(): string {
    if (this.queue.length || this.lifted || this.duck < 0.99) return ''
    for (const [item, { rise, root }] of this.holders) if (!['cats', 'boats', 'lamps', 'promenade'].includes(item.kind) && (rise < 1 || root.scale.y < 0.99)) return ''
    return this.laidFor + [...this.holders].map(([{ kind }, { key }]) => (kind === 'cats' ? '' : key)).join()
  }
  // How many people the town brings out.
  get draw(): number {
    return 8 + Math.round(LEVEL_KINDS.reduce((n, kind) => n + this.city.levels[kind], 0) * 0.7)
  }
  // The thing under a ray from the pointer.
  hit(ray: THREE.Raycaster): Thing | null {
    if (!this.group.visible) return null
    let object: THREE.Object3D | null = ray.intersectObject(this.group, true)[0]?.object ?? null
    while (object && !object.userData.item) object = object.parent
    return (object?.userData.item as Thing | undefined) ?? null
  }
  nameOf(item: Thing): [string, string] {
    const { name } = designOf(item.kind, item.style)
    return item.kind in LEVELS ? [LEVELS[item.kind as LevelKind].name.replace(/s$/, ''), name] : [name, '']
  }
  pick(item: Thing): void {
    this.go(item)
    this.hooks.reveal(true)
  }

  // Where the camera goes: right up to the thing being dressed, or along the street for a folder.
  get look(): Look {
    // How far up the picture the thing is, seen from the camera's tilt; what lies further back is drawn smaller.
    const from = (x: number, y: number, z: number, tall: number, key: string): Look => {
      const [dy, dz, far] = [y - 0.16, z + TOWN_BACK + 0.08, tall / 0.2102]
      return { key, x, tall, shift: (-(dy * 0.913 - dz * 0.408) * far) / (far - dy * 0.408 - dz * 0.913) / tall }
    }
    const { item } = this
    if (!item) {
      if (this.folder === 'boats') return from(8.8, 0.15, 0.3, 1.7, 'town/boats')
      if (this.folder === 'streets') return from(8.8, 0.3, 0, 1.6, 'town/streets')
      if (this.folder === 'cats') return from(8, 0.25, -0.2, 1.3, 'town/cats')
      return this.folder === 'sights' ? from(9.2, 0.7, -1.4, 2.7, 'town/sights') : from(8.8, 0.45, -0.8, 1.9, `town/${this.folder}`)
    }
    const [x, y, z] = item.kind === 'cats' ? this.holders.get(item)?.root.position.toArray() ?? spotOf(item) : spotOf(item)
    const key = `town/${item.kind}${item.n}${this.moving ? '/move' : ''}`
    if (this.moving) return from(this.home[0], 0.35, this.home[1] < WALL ? -1.4 : -0.6, item.kind === 'sights' ? 2.7 : 2.1, key)
    if (item.kind === 'lamps') return from(8.6, Y + 0.14, z, 0.66, key)
    if (item.kind === 'promenade') return from(8.7, Y + 0.08, z, 0.8, key)
    if (item.kind === 'cats') return from(x, y + 0.026, z, 0.2, key)
    if (item.kind === 'sights') {
      const tall = { catedral: 1.95, gibralfaro: 1.95, malagueta: 1.7, farola: 1.75 }[item.style] ?? 1.45
      return from(x, y + tall * 0.27, z, tall, key)
    }
    // As near as its size allows.
    const { high, x0, x1 } = this.extent(item)
    const tall = Math.max(item.kind === 'homes' || item.kind === 'cafes' ? 0.8 : 0.5, high * 1.5, (x1 - x0) * 0.8)
    return from(x, y + tall * (item.kind === 'gardens' || item.kind === 'boats' ? 0.17 : 0.26), z, tall, key)
  }
  // Where the thing stood when it was first picked up, so that the view keeps still while it is moved about.
  private home: [number, number] = [0, 0]

  // ---------------------------------------------------------------- the panel

  visible(on: boolean): void {
    if (!on && this.trying) this.attempt(null)
    this.panel.inert = !on
    this.shown = on
    if (!on) this.moving = false
    if (on) this.render()
  }
  // Escape goes back one page. Says whether there was one to go back from.
  back(): boolean {
    if (!this.item) return false
    if (this.moving) {
      this.moving = false
      this.render()
      return true
    }
    this.go(null)
    return true
  }
  private go(item: Thing | null): void {
    this.attempt(null)
    if (item !== this.item) {
      this.words = ''
      this.moving = false
    }
    // A new kind of thing opens at its styles.
    if (item && item.kind !== this.item?.kind) this.tab = this.tabs(item)[0]
    this.item = item
    if (item) {
      this.folder = FOLDERS.find(({ kinds }) => kinds.includes(item.kind))!.id
      if (!this.tabs(item).includes(this.tab)) this.tab = this.tabs(item)[0]
    }
    this.render()
    const on = this.panel.querySelector('.styles .on')
    on?.scrollIntoView({ block: 'nearest', inline: 'center' })
    this.ends()
  }
  private tabs = (item: Thing): ('style' | 'colour' | 'extras')[] =>
    item.kind === 'sights' || item.kind === 'cats' ? ['colour'] : EXTRAS[item.kind] ? ['style', 'colour', 'extras'] : ['style', 'colour']

  private attempt(change: Partial<Thing> | null): void {
    if (!change && !this.trying) return
    this.trying = change
    if (this.item) this.place(this.item)
  }
  private hover(target: HTMLElement | null): void {
    const [what, arg] = target?.dataset.try?.split('=') ?? []
    const { item } = this
    if (!what) {
      this.attempt(null)
      return this.say('')
    }
    if (what === 'say') return this.say(target!.dataset.words ?? '')
    if (!item) return
    if (what === 'style') {
      const design = designOf(item.kind, arg)
      if (!this.city.seen.includes(`${item.kind}/${arg}`)) this.city.seen.push(`${item.kind}/${arg}`)
      target!.classList.remove('new')
      this.attempt(arg === item.style ? null : { style: arg, paint: {} })
      return this.say(`<b>${design.name}</b>${this.open(item.kind, design) ? '' : ` <strong>Level ${design.from}</strong>`} ${design.note}`)
    }
    if (what === 'extra') {
      const extra = EXTRAS[item.kind]!.find(({ id }) => id === arg)!
      this.attempt(item.extras.includes(arg) ? null : { extras: [...item.extras, arg] })
      return this.say(`<b>${extra.name}</b>${this.open(item.kind, extra) ? '' : ` <strong>Level ${extra.from}</strong>`}`)
    }
    this.attempt({ paint: { ...item.paint, [what]: arg } })
  }
  private say(words: string): void {
    this.words = words
    const line = this.panel.querySelector('.says')
    if (line) line.innerHTML = words || this.usual
  }
  // What the line at the top says when the pointer is on nothing.
  private get usual(): string {
    const { item } = this
    if (item && this.moving) return 'Drag it to where you want it. Drop it on another and they <em>change places</em>.'
    if (item) {
      if (item.kind === 'sights') return `<em>${sight(item.style).boost[item.stage > 1 ? 1 : 0]}</em>, for good. ${item.stage < 3 ? '' : 'In its full glory.'}`
      if (this.tab === 'colour') return item.kind === 'cats' ? designOf('cats', item.style).note : 'Any colour on any style, as often as you like.'
      if (this.tab === 'extras') return 'Little things to add. Take as many as you like.'
      return item.kind === 'lamps' || item.kind === 'promenade' ? 'What you pick here changes the whole city.' : 'Point at a style to try it on. Free once its level is open.'
    }
    if (this.folder === 'sights') return 'Only Málaga has these. Each helps the port in its own way, <em>for good</em>.'
    if (this.folder === 'cats') return 'Strays that would like to stay. They do nothing useful at all.'
    if (this.folder === 'streets') return 'A level opens three new designs, laid along the <em>whole city</em>.'
    const kind = LEVELS[this.folder as LevelKind]
    return `<em>${kind.job}</em> with every level.`
  }

  // Tells the rest of the game that something was bought, or shakes the button when it could not be.
  private deal(done: boolean, button: HTMLElement, price: Price, rank: number): boolean {
    if (done) this.hooks.bought(button, price, this.port.townRank > rank)
    else this.refuse(button)
    return done
  }
  private refuse(button: HTMLElement): void {
    button.classList.remove('nope')
    void button.offsetWidth
    button.classList.add('nope')
  }

  private click(e: MouseEvent): void {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-city]')
    if (!button) return
    const [what, arg = ''] = button.dataset.city!.split('=')
    const { item, game, port } = this
    const rank = port.townRank
    if (what === 'folder') {
      this.folder = arg as FolderId
      this.go(null)
      this.panel.querySelector('.items')?.scrollTo(0, 0)
    } else if (what === 'back') this.go(null)
    else if (what === 'close') this.hooks.reveal(false)
    else if (what === 'move' && item) {
      this.attempt(null)
      const { x, z } = this.holders.get(item)!.root.position
      this.home = [x, z]
      this.moving = !this.moving
      this.words = ''
      this.render()
    }
    else if (what === 'item') this.go(this.items[Number(arg)])
    else if (what === 'next' && item) {
      const list = this.items.filter(({ kind }) => kind === item.kind)
      this.go(list[(list.indexOf(item) + Number(arg) + list.length) % list.length])
    } else if (what === 'tab') {
      this.attempt(null)
      this.tab = arg as typeof this.tab
      this.words = ''
      this.render()
    } else if (what === 'slide') {
      const row = this.row
      row?.scrollBy({ left: Number(arg) * row.clientWidth * 0.75, behavior: 'smooth' })
    } else if (what === 'level') {
      const kind = arg as LevelKind
      const price = game.levelPrice(port, kind)
      if (!this.deal(game.level(port, kind), button, price, rank)) return
      const added = this.fill(kind)
      if (added) this.place(added, true)
      this.go(added ?? this.items.find((one) => one.kind === kind)!)
      game.save()
    } else if (what === 'adopt' || what === 'raise') {
      const cat = what === 'adopt'
      const price = cat ? game.catPrice(port, arg) : game.sightPrice(port, arg as SightId)
      if (!this.deal(cat ? game.adopt(port, arg) : game.raise(port, arg as SightId), button, price, rank)) return
      const it = this.items.find(({ kind, style }) => kind === (cat ? 'cats' : 'sights') && style === arg)!
      this.place(it, true)
      this.go(it)
    } else if (what === 'locked') this.refuse(button)
    else if (item) {
      this.attempt(null)
      if (what === 'style') Object.assign(item, { style: arg, paint: {} })
      if (what === 'extra') item.extras = item.extras.includes(arg) ? item.extras.filter((id) => id !== arg) : [...item.extras, arg]
      if (what === 'plain') item.paint = {}
      if (what === 'wall' || what === 'trim' || what === 'roof') item.paint = { ...item.paint, [what]: arg }
      this.place(item)
      this.render()
      game.save()
    }
  }
  // Everything in a folder that could be bought now.
  private offers(folder: FolderId): string[] {
    const { game, port } = this
    if (folder === 'cats') return CATALOG.find(({ id }) => id === 'cats')!.designs.filter(({ id }) => game.canAdopt(port, id)).map(({ id }) => id)
    if (folder === 'sights') return SIGHTS.filter(({ id }) => game.canRaise(port, id)).map(({ id }) => `${id}${port.boost(id)}`)
    return FOLDERS.find(({ id }) => id === folder)!.kinds.filter((kind) => game.canLevel(port, kind as LevelKind)).map((kind) => `${kind}${this.city.levels[kind as LevelKind]}`)
  }
  // Keeps the prices and the dots true as money comes in, without touching the buttons themselves. Says whether
  // there is something to buy that has not been seen yet.
  refresh(): boolean {
    if (!this.here) return false
    let news = false
    for (const { id } of FOLDERS) {
      const offers = this.offers(id)
      if (this.shown && !this.item && this.folder === id) for (const key of offers) this.known.add(key)
      const fresh = offers.some((key) => !this.known.has(key))
      news ||= fresh
      this.panel.querySelector(`[data-city="folder=${id}"]`)?.classList.toggle('news', fresh)
    }
    if (this.shown) {
      const { god, port } = { god: this.game.god, port: this.port }
      for (const button of this.panel.querySelectorAll<HTMLElement>('[data-cost]')) {
        const cost = Number(button.dataset.cost)
        const can = god || port.money >= cost
        button.classList.toggle('gold', can)
        button.setAttribute('aria-disabled', String(!can))
        button.style.setProperty('--have', can ? '0%' : `${Math.max(0, port.money / cost) * 100}%`)
        const tag = button.querySelector<HTMLElement>('.tag b')!
        const text = god ? 'Free' : brief(cost)
        if (tag.textContent !== text) tag.textContent = text
      }
    }
    return news
  }
  private costs = (price: Price): string => `data-cost="${price.cash}"`

  private render(): void {
    if (!this.panel) return
    const html = this.item ? this.itemHtml(this.item) : this.folderHtml()
    if (html === this.html) return this.ends()
    this.html = html
    // The row keeps its place when only a mark on it has changed.
    const at = this.row?.scrollLeft ?? 0
    const page = this.panel.dataset.page
    this.panel.dataset.page = this.item ? `${this.item.kind}${this.item.n}${this.tab}` : this.folder
    this.panel.innerHTML = html
    this.refresh()
    if (page === this.panel.dataset.page && this.row) this.row.scrollLeft = at
    this.ends()
  }
  private ending = `
    <button class="more back" data-city="slide=-1" aria-label="Back along the row" hidden>${NEXT}</button>
    <button class="more on" data-city="slide=1" aria-label="More along the row" hidden>${NEXT}<b></b></button>
    <i class="track" hidden><i></i></i>`

  private folderHtml(): string {
    const { folder } = this
    const { name, kinds } = FOLDERS.find(({ id }) => id === folder)!
    const { townRank, townSteps } = this.port
    const [rank, next] = [CITY_RANKS[townRank], CITY_RANKS[townRank + 1]]
    const pays = Math.round((this.port.appeal - 1) * 100)
    const cards = kinds.map((kind) => (kind === 'sights' ? this.sightCards() : kind === 'cats' ? this.catCards() : this.levelCards(kind as LevelKind))).join('')
    const level = folder in LEVELS ? `Level ${this.city.levels[folder as LevelKind]} of ${LEVELS[folder as LevelKind].max}` : ''
    return `
      <nav>${FOLDERS.map((one) => `<button class="folder ${one.id === folder ? 'on' : ''}" data-city="folder=${one.id}"><span>${one.icon}</span>${one.name}<i class="dot"></i></button>`).join('')}</nav>
      <header><b>${name}</b><small>${level}</small>
        <span class="rank" data-try="say" data-words="<em>Ships pay ${pays}% more</em> for the whole town. ${next ? `At ${next.from} levels it is <b>${next.name}</b>: a permit, and new sights.` : 'The finest on this coast.'}">${rank.name.split(' ')[0]}<i>${townSteps}${next ? `/${next.from}` : ''}</i></span>
        <button class="shut" data-city="close" aria-label="Close">${CLOSE}</button></header>
      <p class="says">${this.words || this.usual}</p>
      <div class="page items on">${cards}</div>${this.ending}`
  }
  private levelCards(kind: LevelKind): string {
    const { max, one } = LEVELS[kind]
    const level = this.city.levels[kind]
    const { designs } = CATALOG.find(({ id }) => id === kind)!
    const coming = designs.filter(({ from }) => from === level + 1)
    const more = level < PLOTS[kind].length ? ` and builds another ${one}` : ''
    const up = level >= max ? '' : `
      <article class="card up" data-try="say" data-words="<b>Level ${level + 1}</b> opens ${coming.length} new styles${more}.">
        <span class="trio">${coming.map(({ id }) => portrait(kind, id)).join('')}</span>
        <b class="name">${kind === 'lamps' || kind === 'promenade' ? `${LEVELS[kind].name} ${level + 1}` : `Level ${level + 1}`}</b>
        <button class="btn buy" data-city="level=${kind}" ${this.costs(this.game.levelPrice(this.port, kind))}><span class="tag"><i class="coin"></i><b></b></span></button>
      </article>`
    return up + this.items.map((item, i) => [item, i] as const).filter(([item]) => item.kind === kind).map(([item, i]) => this.ownedCard(item, i)).join('')
  }
  private ownedCard(item: Thing, i: number): string {
    const { name } = designOf(item.kind, item.style)
    return `<button class="card own" data-city="item=${i}">${portrait(item.kind, item.style)}<b class="name">${name}</b><span class="dress">Change</span></button>`
  }
  private sightCards(): string {
    const { designs } = CATALOG.find(({ id }) => id === 'sights')!
    return designs.map(({ id, name }) => {
      const { boost, waits: rank } = sight(id)
      const i = this.items.findIndex((one) => one.kind === 'sights' && one.style === id)
      const owned = this.items[i]
      const waits = rank > this.port.townRank
      const words = `<b>${name}</b> <em>${boost[0]}</em>, for good.`
      return `<article class="card sight ${waits ? 'locked' : ''}" data-try="say" data-words="${words}">
        ${owned ? `<button class="peek" data-city="item=${i}" aria-label="${name}">${portrait('sights', id)}</button>` : portrait('sights', id)}<b class="name">${name}</b>${
        owned ? `<span class="pips">${[1, 2, 3].map((k) => `<i class="${k <= owned.stage ? 'on' : ''}"></i>`).join('')}</span><button class="btn buy" data-city="item=${i}">Visit</button>`
          : `<span class="pips">${[1, 2, 3].map(() => '<i></i>').join('')}</span>${waits ? `<button class="btn buy off" data-city="locked"><span class="tag">${LOCK}${CITY_RANKS[rank].name.split(' ')[0]}</span></button>`
            : `<button class="btn buy" data-city="raise=${id}" ${this.costs(this.game.sightPrice(this.port, id as SightId))}><span class="tag"><i class="coin"></i><b></b></span></button>`}`}
      </article>`
    }).join('')
  }
  private catCards(): string {
    return CATALOG.find(({ id }) => id === 'cats')!.designs.map(({ id, name, note }) => {
      const i = this.items.findIndex((one) => one.kind === 'cats' && one.style === id)
      return `<article class="card cat" data-try="say" data-words="<b>${name}</b> ${note}">
        ${portrait('cats', id)}<b class="name">${name}</b>
        ${i < 0 ? `<button class="btn buy" data-city="adopt=${id}" ${this.costs(this.game.catPrice(this.port, id))}><span class="tag"><i class="coin"></i><b></b></span></button>` : `<button class="btn buy" data-city="item=${i}">Visit</button>`}
      </article>`
    }).join('')
  }

  private itemHtml(item: Thing): string {
    const design = designOf(item.kind, item.style)
    const list = this.items.filter(({ kind }) => kind === item.kind)
    const names = { style: 'Style', colour: 'Colour', extras: 'Extras' }
    const tabs = this.tabs(item)
    const flip = list.length < 2 ? '' : `<span class="flip"><button data-city="next=-1" aria-label="The one before">${NEXT}</button>${list.indexOf(item) + 1}/${list.length}<button data-city="next=1" aria-label="The next one">${NEXT}</button></span>`
    const bar = item.kind === 'sights' ? this.stageHtml(item) : tabs.length < 2 ? '' : `<div class="tabs" role="tablist">${tabs.map((tab) =>
      `<button role="tab" aria-selected="${tab === this.tab}" data-city="tab=${tab}">${names[tab]}</button>`).join('')}</div>`
    const body = this.tab === 'style' ? this.styleHtml(item) : this.tab === 'colour' ? this.colourHtml(item) : this.extraHtml(item)
    return `
      <header><button class="shut rear" data-city="back" aria-label="Back to the list">${NEXT}</button><b>${design.name}</b>${flip}${
        movable(item) ? `<button class="shift" data-city="move" aria-pressed="${this.moving}">${this.moving ? 'Done' : 'Move'}</button>` : ''}
        <button class="shut" data-city="close" aria-label="Close">${CLOSE}</button></header>
      ${bar}<p class="says">${this.words || this.usual}</p>${body}${this.ending}`
  }
  private stageHtml(item: Thing): string {
    const stage = item.stage
    const words = ['', 'Restore it', 'Full glory'][stage]
    return `<div class="stage"><span class="pips">${[1, 2, 3].map((k) => `<i class="${k <= stage ? 'on' : ''}"></i>`).join('')}</span>${
      stage < SIGHT_STAGES ? `<button class="btn buy" data-city="raise=${item.style}" ${this.costs(this.game.sightPrice(this.port, item.style as SightId))} data-try="say" data-words="${stage === 1 ? `<b>Restored</b> <em>${sight(item.style).boost[1]}</em>` : '<b>Full glory</b> People, lights and flags. The last thing you finish here.'}"><span class="tag">${words} <i class="coin"></i><b></b></span></button>` : ''}</div>`
  }
  private styleHtml(item: Thing): string {
    const { designs } = CATALOG.find(({ id }) => id === item.kind)!
    const level = this.city.levels[item.kind as LevelKind]
    return `<div class="styles">${designs.map((design) => {
      const open = this.open(item.kind, design)
      const fresh = open && level > 1 && design.from === level && !this.city.seen.includes(`${item.kind}/${design.id}`) && design.id !== item.style
      return `<button class="style ${design.id === item.style ? 'on' : ''} ${open ? '' : 'locked'} ${fresh ? 'new' : ''}" data-try="style=${design.id}"
        data-city="${open ? `style=${design.id}` : 'locked'}" aria-label="${design.name}${open ? '' : `, opens at level ${design.from}`}">${portrait(item.kind, design.id)}${open ? '' : `<small>Level ${design.from}</small>`}</button>`
    }).join('')}</div>`
  }
  private colourHtml(item: Thing): string {
    const now = { ...designOf(item.kind, item.style).paint, ...item.paint }
    return `<div class="paints">${(['wall', 'trim', 'roof'] as const).map((part, k) => `
      <div><span>${PARTS[item.kind][k]}</span>${swatches(item.kind, part).map((color) =>
        `<button class="dab ${now[part] === color ? 'on' : ''}" style="--dab: ${color}" data-try="${part}=${color}" data-city="${part}=${color}" aria-label="${PARTS[item.kind][k]}"></button>`).join('')}</div>`).join('')}
      <button class="pick ${Object.keys(item.paint).length ? '' : 'gone'}" data-city="plain">As it was designed</button></div>`
  }
  private extraHtml(item: Thing): string {
    return `<div class="picks on">${EXTRAS[item.kind]!.map((extra) => {
      const open = this.open(item.kind, extra)
      return `<button class="pick ${open ? '' : 'locked'}" aria-pressed="${item.extras.includes(extra.id)}" data-try="extra=${extra.id}" data-city="${open ? `extra=${extra.id}` : 'locked'}">${extra.name}${open ? '' : `<small>Level ${extra.from}</small>`}</button>`
    }).join('')}</div>`
  }

  // Says that a row goes on, as the other tabs do.
  private get row(): HTMLElement | null {
    return this.panel.querySelector<HTMLElement>('.items, .styles')
  }
  private ends(): void {
    const { row } = this
    const get = (selector: string) => this.panel.querySelector<HTMLElement>(selector)
    const over = row ? row.scrollWidth - row.clientWidth : 0
    const long = over > 4
    const at = long ? row!.scrollLeft : 0
    const ends = { back: at > 4, on: long && at < over - 4 }
    for (const [way, more] of Object.entries(ends)) {
      row?.classList.toggle(`more-${way}`, more)
      const arrow = get(`.more.${way}`)
      if (arrow) arrow.hidden = !more
    }
    const track = get('.track')
    if (track) track.hidden = !long
    if (!long) return
    const edge = row!.getBoundingClientRect()
    const beyond = [...row!.children].filter((thing) => {
      const { left, width } = thing.getBoundingClientRect()
      return left + width * 0.6 > edge.right
    }).length
    get('.more.on b')!.textContent = beyond ? `+${beyond}` : ''
    for (const arrow of this.panel.querySelectorAll<HTMLElement>('.more')) arrow.style.top = `${row!.offsetTop + row!.offsetHeight / 2}px`
    const thumb = get('.track i')!
    thumb.style.width = `${(row!.clientWidth / row!.scrollWidth) * 100}%`
    thumb.style.left = `${(at / row!.scrollWidth) * 100}%`
  }
}
export const city = new City()
