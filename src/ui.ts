import '@fontsource/m-plus-rounded-1c/latin-500.css'
import '@fontsource/m-plus-rounded-1c/latin-700.css'
import '@fontsource/m-plus-rounded-1c/latin-800.css'
import '@fontsource/m-plus-rounded-1c/latin-900.css'
import './ui.css'
import type { Fx } from './fx'
import {
  CARGO_ICONS, CHECK, CLOSE, FLAG, HAMMER, HAT, ICONS, LOCK, MINUS, NEXT, PENNANT, PLUS, SEAL, SHIP, SLIDERS, STALL, SWAP, TRADE_ICONS, UP, WATCH,
  WARE_ICONS, WORKS_ICONS,
  hat, portIcon,
} from './icons'
import { GRADES, PAY, SKILL, TRADES, WAGE, pace, promotable, wage, type Post, type Trade, type Worker } from './sim/crew'
import { BLOCK, LIVERIES, TERMINAL_X1, WARES_FROM } from './kit'
import { DROPS, HEFTY, WARES, WARES_AT_ONCE, WARE_SHARE, market, wareOf, type Risk, type Ware, type WareId, type Way } from './sim/wares'
import { GOODS_X } from './models/goods'
import type { Events } from './sim/events'
import {
  MAX_QUEUE,
  CARGO, COMPANY_SHARE, CREW_POOL, ENGINES, FITS, GOODS, Game, HOLDS, HULL_PAINTS, PACE, RESALE, SAILINGS, SPEEDS, STAMPS_PER_PERMIT, STREAK, TOWN_RANKS, TRAIN_TIME,
  WORKS, upgradeOf as upgrade,
  type CargoId, type ChainStage, type Contract, type Design, type GoodsId, type Industry, type Offer, type Port, type Price, type UpgradeId,
  type Vessel, type Works,
} from './sim/game'
import { BERTH_X, CLASSES, GATE_X, deepest, type ClassId } from './sim/layout'
import { ASKING, URGENT, type Cause, type Target, type Terminal } from './sim/terminal'
import { chime, notify, purchase, signed } from './sound'
import { C } from './style'
import { city } from './city'

type Tab = 'build' | 'goods' | 'town' | 'crew' | 'ships' | 'port'
const TABS: { id: Tab; name: string; icon: string }[] = [
  { id: 'build', name: 'Build', icon: HAMMER }, { id: 'goods', name: 'Goods', icon: ICONS.cars }, { id: 'town', name: 'Town', icon: ICONS.homes },
  { id: 'crew', name: 'Crew', icon: HAT }, { id: 'ships', name: 'Ships', icon: ICONS.tug }, { id: 'port', name: 'Port', icon: FLAG },
]
const ASK_SLOTS = ASKING.most
const ASK_STANDS = ASKING.stands

// What else the next stretch of quay can be, beside a container berth.
const YARDS = Object.keys(WORKS) as Works[]
// A tab's things are sorted into folders, a few to each, so that none ever has to be hunted for along a row.
interface Folder {
  id: string
  name: string
  icon: string
  // The upgrades sold in it, and whether other yards are founded here.
  sells?: UpgradeId[]
  founds?: boolean
  // Whether the wares with a risk to them are chosen here.
  deals?: boolean
}
const FOLDERS: Record<Tab, Folder[]> = {
  build: [
    { id: 'berths', name: 'Berths', icon: ICONS.berth, sells: ['berth', 'dredge', 'tug'] },
    { id: 'cranes', name: 'Cranes', icon: ICONS.crane, sells: ['crane', 'craneSpeed', 'spreader'] },
    { id: 'tractors', name: 'Tractors', icon: ICONS.carrier, sells: ['carrier', 'carrierSpeed', 'trailer', 'dispatch'] },
    { id: 'yard', name: 'Yard', icon: ICONS.yardBlock, sells: ['yardBlock', 'stackHeight', 'yardCrane', 'yardSpreader'] },
    { id: 'gate', name: 'Gate', icon: ICONS.gate, sells: ['gate', 'truckSpeed', 'truckLoad'] },
    { id: 'docks', name: 'Docks', icon: WORKS_ICONS.shipyard, sells: ['gang', 'tools'], founds: true },
  ],
  goods: [{ id: 'goods', name: 'Goods yard', icon: ICONS.cars, sells: GOODS.map(({ id }) => id) },
    { id: 'market', name: 'Market', icon: STALL, deals: true },
    { id: 'mix', name: 'Boxes', icon: ICONS.yardBlock }],
  town: [
    { id: 'homes', name: 'Homes', icon: ICONS.homes, sells: ['homes', 'gardens', 'cats'] },
    { id: 'streets', name: 'Streets', icon: ICONS.lamps, sells: ['lamps', 'promenade', 'cafes'] },
    { id: 'sights', name: 'Sights', icon: ICONS.landmarks, sells: ['market', 'jetty', 'landmarks'] },
  ],
  crew: [
    { id: 'hall', name: 'Hiring', icon: HAT },
    { id: 'crane', name: 'Cranes', icon: TRADE_ICONS.crane },
    { id: 'tractor', name: 'Tractors', icon: TRADE_ICONS.tractor },
    { id: 'yard', name: 'Yard', icon: TRADE_ICONS.yard },
    { id: 'gate', name: 'Gate', icon: TRADE_ICONS.gate },
    { id: 'fitter', name: 'Docks', icon: TRADE_ICONS.fitter },
  ],
  ships: [
    { id: 'rush', name: 'Rush', icon: WATCH }, { id: 'asking', name: 'Asking', icon: SHIP },
    { id: 'lines', name: 'Lines', icon: ICONS.berth }, { id: 'fleet', name: 'My fleet', icon: PENNANT },
  ],
  port: [
    { id: 'harbours', name: 'Harbours', icon: FLAG }, { id: 'delays', name: 'Delays', icon: WATCH },
    { id: 'record', name: 'Record', icon: SEAL },
  ],
}
// A picked berth has folders of its own: what can be bought for it, and how it is run.
const BERTH_FOLDERS: Folder[] = [
  { id: 'cranes', name: 'Cranes', icon: ICONS.crane },
  { id: 'lines', name: 'Ships', icon: ICONS.berth },
  { id: 'running', name: 'Running', icon: ICONS.carrier },
]
const YARD_FOLDERS: Folder[] = [{ id: 'gangs', name: 'Gangs', icon: ICONS.gang }]
const SLIP_FOLDERS: Folder[] = [{ id: 'builds', name: 'Builds', icon: WORKS_ICONS.shipyard }, { id: 'own', name: 'My ship', icon: PENNANT }]
const TURN_FOLDER: Folder = { id: 'turn', name: 'Turn into', icon: SWAP }

// The folder of the Build tab that each link of the chain is mended in.
const LINKS: Record<ChainStage, string> = { Berth: 'berths', Cranes: 'cranes', Yard: 'yard', Gate: 'gate' }
// The colour of a thing's level marks: its link of the chain, the town, the goods yard or the other yards.
const COLORS: Record<ChainStage | 'Town' | 'Goods', keyof typeof C> = {
  Berth: 'signalBlue', Cranes: 'signalRed', Yard: 'amber', Gate: 'green', Town: 'berry', Goods: 'violet',
}
// Names too long to stand on a card.
// What a new port already has of the things that are counted.
const GIVEN: Partial<Record<UpgradeId, number>> = { carrier: 1, yardBlock: 2 }
const SHORT: Partial<Record<UpgradeId, string>> = { berth: 'New berth', yardCrane: 'Faster lifts' }

// Where the camera goes while the panel is open: the point along the port that belongs in the clear part of the
// strip, how much height the picture takes in, and how far it is moved up (less than nothing) or down.
export interface Look { key: string; x: number; tall: number; shift: number }
// The panel and the tabs beside it cover this much of the strip's left end.
export const PANEL = 372

// Where time is lost: a word for the bar, and the sentence behind it.
const DELAYS: [Cause, string, string][] = [
  ['tractors', 'Tractors', 'Cranes waiting for tractors'],
  ['yardCranes', 'Yard cranes', 'Queues at the yard cranes'],
  ['yard', 'Yard space', 'Cranes waiting for yard space'],
  ['exports', 'Exports', 'Ships waiting for export boxes'],
  ['gate', 'Trucks', 'Imports waiting for trucks'],
  ['channel', 'Channel', 'Ships waiting for the channel'],
  ['queue', 'Offshore', 'Ships waiting offshore'],
]
const RECORD = [
  ['boxes', 'Boxes handled'], ['ships', 'Ships served'], ['onTime', 'Left on time'], ['diverted', 'Turned away'],
  ['best', 'Best bonus'], ['earned', 'Earned here'], ['wages', 'Wages a minute'], ['rate', 'Net a minute'],
] as const
// The plate on a contract card is as long as the ship that will call.
const HULL_LENGTH: Record<ClassId, number> = { coaster: 48, feeder: 60, panamax: 74, neo: 90, mega: 98, malacca: 104, titan: 110 }
const MAX_PIPS = 8
// The earning rate beside the cash is measured over this many seconds of play.
const RATE_SPAN = 120
// Seconds between two readings of the cash counter while it runs.
const COUNTER = 0.12

// Made once: looking up how the player writes numbers takes far longer than writing one.
const figures = new Intl.NumberFormat()
const dollars = (n: number) => `${n < -0.5 ? '−' : ''}$${figures.format(Math.abs(Math.round(n)))}`
// A sum too long for a card's button.
const brief = (n: number) => (n >= 1e6 ? `$${Math.round(n / 1e5) / 10}M` : n >= 1e4 ? `$${Math.round(n / 1e3)}K` : dollars(n))
// Shorter still, where permits have to stand beside it.
const tight = (n: number) => (n >= 1e3 && n < 1e4 ? `$${Math.round(n / 100) / 10}K` : brief(n))
const cents = (n: number) => `$${n.toFixed(2)}`
const plural = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`
const minutes = (seconds: number) => `${Math.round(seconds / 6) / 10} min`
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
const el = <T extends HTMLElement = HTMLElement>(selector: string, root: ParentNode = document) =>
  root.querySelector<T>(selector)!
const all = (selector: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(selector)]
const same = (a: Offer | null, b: Offer | null) => a?.id === b?.id && a?.at === b?.at
// A line's name short enough for a button.
const short = (c: Contract) => c.line.split(' ').slice(0, 2).join(' ')
// How a ship did against her window, as it is written on her payout.
const paceName = (used: number) => {
  const pace = PACE.find((p) => used <= p.within)
  return used > 1 ? 'Late' : pace ? `${pace.name} ×${pace.pays}` : 'On time'
}

// How many times an ordinary box, short enough for a card.
const times = (n: number) => String(n < 10 ? Math.round(n * 10) / 10 : Math.round(n))
const RISKS: Record<Risk, string> = {
  late: 'Worth nothing if the ship leaves late. Paid as she leaves in time.',
  price: 'The price goes up and down. What it is as a box is lifted is what you get.',
  heavy: `Cranes take ${HEFTY} times as long over it, so watch the clock.`,
  breaks: `One in ${DROPS.one} is dropped, and you pay ${DROPS.costs} times what it was worth.`,
}
const boxPays = (port: Port) => `${+port.worth.toFixed(1)} times`
const townPays = (port: Port) => Math.round((port.appeal - 1) * 100)
// What a thing is called, and one line on how it stands.
function naming(target: Target, port: Port): [string, string] {
  const { levels } = port
  switch (target.kind) {
    case 'berth': {
      const works = port.worksAt(target.berth)
      if (works) return [WORKS[works].name, `Berth ${target.berth + 1}, ${plural(port.gangs[target.berth], 'gang')}`]
      const kept = port.contracts.filter((id) => port.home(id) === target.berth).map((id) => short(port.contract(id)))
      return [`Berth ${target.berth + 1}`, plural(port.cranes[target.berth], 'quay crane')
        + (kept.length ? `, kept for ${kept.join(' and ')}` : '')]
    }
    case 'site': return [`Berth ${target.berth + 1}`, 'Not built yet']
    case 'channel': return ['Channel', `Deep enough for ${deepest(levels.dredge).name} ships`]
    case 'block': return ['Yard block', `Stacks ${2 + levels.stackHeight} high`]
    case 'plot': return ['Yard block', 'Not opened yet']
    case 'tractors': return ['Yard tractors', plural(1 + levels.carrier, 'tractor')]
    case 'gate': return ['Gate', plural(1 + levels.gate, 'lane')]
    case 'town': return [`${port.def.name} town`, `${port.ranks[port.townRank].name}. Ships pay ${townPays(port)}% more`]
    case 'goods': return ['Goods yard', port.worth > 1 ? `Boxes pay ${boxPays(port)} the ordinary fee` : 'Nothing built yet']
    case 'office': return ['Terminal office', plural(port.crews, 'crew') + ' waiting']
  }
}

// A card's name: at a picked place it says what pressing it does there.
function cardName(offer: Offer): string {
  if (offer.at === undefined) return SHORT[offer.id] ?? upgrade(offer.id).name
  if (offer.id === 'berth') return `Open berth ${offer.at + 1}`
  if (offer.id === 'yardBlock') return 'Open this block'
  return SHORT[offer.id] ?? upgrade(offer.id).name
}

export interface UIOptions {
  open: string | null
  hover: string | null
  pick: string | null
  alerts: boolean
}

// What the interface needs from the world outside it.
export interface UIHooks {
  // The running terminal of a port, or null for a port not bought yet.
  // Ships offshore at a port that is out of sight.
  waiting: (port: Port) => number
  terminal: (port: Port) => Terminal | null
  // Put another owned port on screen.
  travel: (index: number) => void
  // A port was just bought and needs building.
  opened: (port: Port) => void
  // The harbour a new player starts from.
  begin: (port: Port) => void
  // Switch between the close view and the whole port.
  // Brings the view a step nearer (1) or further off (-1), and says whether there is such a step left.
  zoom: (by: number) => void
  zooms: (by: number, managing: boolean) => boolean
}

export class UI {
  private tab: Tab | null = null
  // The folder open in each tab, and in a picked berth's own page.
  private at: Record<Tab | 'berth', string> = {
    build: 'berths', goods: 'goods', town: 'homes', crew: 'hall', ships: 'lines', port: 'harbours', berth: 'cranes',
  }
  // The thing in the world the player clicked, and the one under the pointer.
  private picked: Target | null = null
  private pointed: Target | null = null
  // The upgrade or the yard whose card is under the pointer, and a card held there by the ?hover dev switch.
  private focus: Offer | null = null
  private founding: Works | null = null
  private pinned: Offer | null = null
  // Whatever is under the pointer that has more to say than fits in the panel.
  private spoken: HTMLElement | null = null
  // What the player has already been shown can be bought or taken on. Anything else gets a yellow dot.
  private seen = new Set<string>()
  // The person picked out in the crew tab, and whether the next press sends them somewhere.
  private chosen: number | null = null
  private swapping = false
  private letgoArmed = 0
  // The ship the player is drawing up at a shipyard, and a ship of theirs about to be sold.
  private design: Design = { name: '', hull: HULL_PAINTS[0], size: 'feeder', engine: 1, fit: 'goods' }
  private selling = { id: 0, until: 0 }
  // What the port on screen has kept at moments over the last couple of minutes, for the rate beside the cash.
  private takings: { at: number; sum: number }[] = []
  private run = 0
  private shown: number
  private turned = COUNTER
  // The permits are put away until they matter: this is how long a stamp that just landed keeps them out.
  private stampsUntil = 0
  // The speed the game is really running at.
  private reached = 1
  private eventKey = ''
  private outcome = ''
  private toastUntil = 0
  private resetArmed = 0
  private alerts: boolean
  private written = new WeakMap<HTMLElement, string>()

  constructor(
    private game: Game, private events: Events, private fx: Fx, private hooks: UIHooks, options: UIOptions,
  ) {
    this.alerts = options.alerts
    this.shown = game.money
    city.start(game, {
      reveal: (on) => this.open(on ? 'town' : null),
      bought: (button, price, grown) => {
        this.paid(button, price, button)
        if (!grown) return
        this.granted()
        this.events.announce(`${this.port.def.name}'s town has grown: ${this.port.ranks[this.port.townRank].name}. The council sends a permit.`)
      },
    })
    el('#hud').innerHTML = this.hudHtml()
    el('#rail').innerHTML = `<i class="grip" title="Drag to move the strip"></i>${TABS.map(({ id, name, icon }) =>
      `<button class="tab" data-do="tab" data-arg="${id}"><span>${icon}</span>${name}<i class="dot"></i></button>`).join('')}`
    el('#side').innerHTML = this.panelHtml()
    el('#corner').innerHTML = this.cornerHtml()
    el('#menu').innerHTML = this.menuHtml()
    if (!game.begun) this.offerStart()
    fx.onLand = () => this.kick(el('#cash'), 'bump')
    fx.onWindfall = () => this.kick(el('#cash'), 'jackpot')

    document.addEventListener('click', (e) => this.click(e))
    // The settings go away at a press anywhere else.
    document.addEventListener('pointerdown', (e) => {
      if (!(e.target as HTMLElement).closest('#menu, #corner')) this.showMenu(false)
    })
    // A card pinned by the ?hover dev switch stays put whatever the real pointer does.
    const side = el('#side')
    if (!options.hover) {
      const point = (e: Event) => {
        const target = e.target as HTMLElement
        const card = target.closest<HTMLElement>('.card[data-up]')
        this.spoken = target.closest<HTMLElement>('[data-tip]')
        this.setFocus(card && this.offerOf(card), (target.closest<HTMLElement>('.card.found')?.dataset.found as Works | undefined) ?? null)
        this.bubble()
      }
      for (const kind of ['pointermove', 'pointerdown', 'focusin']) side.addEventListener(kind, point)
      side.addEventListener('pointerleave', () => {
        this.spoken = null
        this.setFocus(null)
        this.bubble()
      })
    }
    // A mouse wheel runs along a row of cards.
    side.addEventListener('wheel', (e) => {
      const row = (e.target as HTMLElement).closest('.items, .roster')
      if (row && Math.abs(e.deltaY) > Math.abs(e.deltaX)) row.scrollLeft += e.deltaY
    }, { passive: true })
    side.addEventListener('scroll', () => this.rowEnds(), { capture: true, passive: true })

    // ?panel=build, or ?panel=build/yard for one of its folders.
    const [wanted, folder] = options.open?.split('/') ?? []
    this.open(TABS.find(({ id }) => id === wanted)?.id ?? null, folder)
    if (options.pick) {
      const [kind, n] = options.pick.split(':')
      this.pick({ kind, berth: Number(n), block: Number(n) } as Target)
    }
    if (options.hover) {
      const [id, at] = options.hover.split('@')
      const offer = { id: id as UpgradeId, at: at === undefined ? undefined : Number(at) }
      const tab = (Object.keys(FOLDERS) as Tab[]).find((key) => FOLDERS[key].some(({ sells }) => sells?.includes(offer.id)))
      if (!options.pick && tab) this.open(tab, FOLDERS[tab].find(({ sells }) => sells?.includes(offer.id))!.id)
      this.pinned = offer
      this.setFocus(offer)
    }
    this.refresh()
    setInterval(() => this.refresh(), 250)
  }

  // Whether the panel is out.
  get managing(): boolean {
    return this.tab !== null
  }

  // The port on screen, and the terminal that runs it.
  private get port(): Port {
    return this.game.port
  }

  private get terminal(): Terminal {
    return this.hooks.terminal(this.port)!
  }

  // Which page the panel shows: a tab's, or a picked berth's own.
  private get section(): Tab | 'berth' | null {
    return this.picked?.kind === 'berth' ? 'berth' : this.tab
  }

  private get berth(): number {
    return this.picked?.kind === 'berth' ? this.picked.berth : 0
  }

  private folders(section: Tab | 'berth'): Folder[] {
    const { port } = this
    if (section === 'crew') return FOLDERS.crew.filter(({ id }) => id !== 'fitter' || port.works.length > 0)
    if (section !== 'berth') return FOLDERS[section]
    const works = port.worksAt(this.berth)
    return [...(works ? YARD_FOLDERS : BERTH_FOLDERS), ...(works === 'shipyard' ? SLIP_FOLDERS : []), ...(this.berth ? [TURN_FOLDER] : [])]
  }

  // Where the open folder wants the camera, or null while the panel is away.
  get look(): Look | null {
    const { section, port, terminal } = this
    if (!section) return null
    const folder = this.at[section]
    const next = BERTH_X[Math.min(BERTH_X.length - 1, port.levels.berth + 1)]
    const blocks = port.blocks.map((block) => terminal.yard.blockX(block))
    const middle = blocks.reduce((sum, x) => sum + x, 0) / Math.max(1, blocks.length)
    const at = (x: number, tall: number, shift: number): Look => ({ key: `${section}/${folder}/${x.toFixed(2)}`, x, tall, shift })
    const quay = (x: number) => at(x, 1.75, -0.16)
    const yard = (x: number) => at(x, 1.4, -0.34)
    const tractors = () => at(BERTH_X[0], 1.2, -0.32)
    const gate = () => at(GATE_X - 0.45, 1.25, -0.24)
    const picked = this.picked
    if (section === 'berth') return quay(BERTH_X[this.berth])
    if (section === 'goods') return at(GOODS_X, 2.3, -0.24)
    if (section === 'town') return this.towning ? city.look : at((TERMINAL_X1 + BLOCK.x1) / 2, 2.8, -0.28)
    if (section === 'crew') {
      // Someone picked out is looked for at their post.
      const post = this.chosen === null ? null : port.find(this.chosen)?.post
      const trade = post?.trade ?? folder
      if (trade === 'crane' || trade === 'fitter') return quay(BERTH_X[post?.at ?? (trade === 'fitter' ? port.works[0] : 0) ?? 0])
      if (trade === 'yard') return yard(post ? terminal.yard.blockX(post.at) : middle)
      return trade === 'tractor' ? tractors() : gate()
    }
    if (section === 'build') {
      if (folder === 'berths' || folder === 'docks') return at(picked?.kind === 'site' ? BERTH_X[picked.berth] : next, 2.3, -0.02)
      if (folder === 'cranes') return quay(BERTH_X[port.quays.at(-1) ?? 0])
      if (folder === 'yard') return yard(picked && 'block' in picked ? terminal.yard.blockX(picked.block) : middle)
      return folder === 'tractors' ? tractors() : gate()
    }
    return at(BERTH_X[0] - 1.6, 2.5, 0)
  }

  // Puts the panel away, as a click on empty ground does.
  dismiss(): void {
    this.open(null)
  }

  // The arrow keys flip through the folders of the open tab. Says whether the key was wanted.
  key(key: string): boolean {
    const { section } = this
    if (key === 'Escape' && !el('#menu').hidden) {
      this.showMenu(false)
      return true
    }
    if (!section) return false
    if (this.towning) {
      if (key === 'Escape' && !city.back()) this.open(null)
      return key === 'Escape'
    }
    if (key === 'Escape') this.open(null)
    const by = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0
    if (!by) return key === 'Escape'
    const list = this.folders(section)
    const now = list.findIndex(({ id }) => id === this.at[section])
    this.open(this.tab, list[(now + by + list.length) % list.length].id, section === 'berth' ? this.picked : null)
    return true
  }

  // The pointer is over this thing in the world, or over nothing.
  point(target: Target | null, x: number, y: number): void {
    this.pointed = target
    const tip = el('#tip')
    tip.hidden = target === null
    if (target) {
      const [name, state] = naming(target, this.port)
      this.put(tip, `<b>${name}</b>${state}`)
      // Above the pointer, unless that would put it over the status bar.
      const top = y - 34 < 46 ? y + 20 : y - 34
      tip.style.transform = `translate(${Math.min(x + 14, window.innerWidth - tip.offsetWidth - 8)}px, ${top}px)`
    }
    this.terminal.mark(target ?? this.marked)
  }

  // Names something in the town that the terminal knows nothing of.
  label([name, state]: [string, string], x: number, y: number): void {
    const tip = el('#tip')
    tip.hidden = false
    this.put(tip, `<b>${name}</b>${state}`)
    const top = y - 34 < 46 ? y + 20 : y - 34
    tip.style.transform = `translate(${Math.min(x + 14, window.innerWidth - tip.offsetWidth - 8)}px, ${top}px)`
    this.terminal.mark(this.marked)
  }

  // Whether the Town tab is open at a port whose town has designs of its own, which has a panel to itself (`city.ts`).
  private get towning(): boolean {
    return this.tab === 'town' && city.here
  }
  private housed(): void {
    document.body.classList.toggle('towning', this.towning)
    city.visible(this.towning)
    el('#side').inert = this.tab === null || this.towning
  }

  // What keeps its outline while the pointer is elsewhere: the thing picked, or the post of the person picked out.
  private get marked(): Target | null {
    if (this.picked) return this.picked
    const hand = this.tab === 'crew' && this.chosen !== null ? this.port.workers.find((worker) => worker.id === this.chosen) : undefined
    return hand ? this.postTarget(hand.post) : null
  }

  // The player clicked this thing: open the folder it belongs to.
  pick(target: Target): void {
    switch (target.kind) {
      case 'town': case 'goods': return this.open(target.kind)
      // Whoever is asking for work waits outside the office.
      case 'office': return this.open('crew', 'hall')
      case 'berth': return this.open('build', undefined, target)
      case 'site': case 'channel': return this.open('build', 'berths', target)
      case 'block': case 'plot': return this.open('build', 'yard', target)
      case 'tractors': case 'gate': return this.open('build', target.kind, target)
    }
  }

  // Opens a tab at one of its folders, or at a picked thing. Null puts the panel away.
  private open(tab: Tab | null, folder?: string, target: Target | null = null): void {
    // Opened from nothing, a tab starts at the folder where help is wanted.
    if (tab && !folder && !target && !this.tab) {
      const advice = this.advice()
      if (advice?.tab === tab) folder = advice.folder
    }
    this.tab = tab
    this.picked = tab && target
    const { section } = this
    if (section === 'berth') el('#side section[data-tab=berth]').innerHTML = this.berthHtml()
    if (section) {
      const list = this.folders(section)
      const wanted = folder ?? this.at[section]
      this.at[section] = (list.find(({ id }) => id === wanted) ?? list[0]).id
      const nav = el('#side nav')
      nav.hidden = list.length < 2
      this.put(nav, list.map(({ id, name, icon }) =>
        `<button class="folder" data-do="folder" data-arg="${id}"><span>${icon}</span>${name}<i class="dot"></i></button>`).join(''))
      for (const button of all('.folder', nav)) button.classList.toggle('on', button.dataset.arg === this.at[section])
      for (const part of all('#side section')) part.classList.toggle('on', part.dataset.tab === section)
      for (const page of all('#side section.on .page')) page.classList.toggle('on', page.dataset.page === this.at[section])
    }
    for (const button of all('.tab')) button.classList.toggle('on', button.dataset.arg === tab)
    document.body.classList.toggle('managing', tab !== null)
    this.housed()
    if (tab !== 'crew') this.swapping = false
    this.spoken = null
    this.setFocus(this.pinned)
    this.terminal.mark(this.marked ?? this.pointed)
    this.refresh()
  }

  private showMenu(on: boolean): void {
    el('#menu').hidden = !on
    el('#gear').setAttribute('aria-expanded', String(on))
  }

  // The row of the open folder that can run on past the panel's edge.
  private get row(): HTMLElement | null {
    return document.querySelector<HTMLElement>('#side section.on .page.on.items, #side section.on .roster')
  }

  // Says that a row goes on: it fades out on that side, with an arrow there and the number of things still to come,
  // and a bar under it shows how far along it is.
  private rowEnds(): void {
    const { row } = this
    const over = row ? row.scrollWidth - row.clientWidth : 0
    const long = over > 4
    const at = long ? row!.scrollLeft : 0
    const ends = { back: at > 4, on: long && at < over - 4 }
    for (const [way, more] of Object.entries(ends)) {
      row?.classList.toggle(`more-${way}`, more)
      el(`#side .more.${way}`).hidden = !more
    }
    el('#side .track').hidden = !long
    if (!long) return
    const edge = row!.getBoundingClientRect()
    const beyond = all('.card, .deal, .hand', row!).filter((thing) => {
      const { left, width } = thing.getBoundingClientRect()
      return left + width * 0.6 > edge.right
    }).length
    this.put(el('#side .more.on b'), beyond ? `+${beyond}` : '')
    for (const arrow of all('#side .more')) arrow.style.top = `${row!.offsetTop + row!.offsetHeight / 2}px`
    const thumb = el('#side .track i')
    thumb.style.width = `${(row!.clientWidth / row!.scrollWidth) * 100}%`
    thumb.style.left = `${(at / row!.scrollWidth) * 100}%`
  }

  // The card under the pointer. It also shows its blueprint in the world.
  private setFocus(offer: Offer | null, founding: Works | null = null): void {
    offer ??= this.pinned
    if (same(offer, this.focus) && founding === this.founding) return
    this.focus = offer
    this.founding = founding
    this.terminal.preview(offer)
    this.terminal.plan(founding)
    this.says()
  }

  // More words than the panel has room for stand beside it, for as long as the pointer is on what they are about.
  private bubble(): void {
    if (this.spoken && !this.spoken.isConnected) this.spoken = all('#side [data-tip]:hover').at(-1) ?? null
    const note = el('#note')
    const words = this.spoken?.dataset.tip
    note.hidden = !words
    if (!words) return
    this.put(note, words)
    const { top, height } = this.spoken!.getBoundingClientRect()
    note.style.top = `${Math.max(8, Math.min(window.innerHeight - note.offsetHeight - 8, top + height / 2 - note.offsetHeight / 2))}px`
  }

  // ---------------------------------------------------------------- a picked berth

  // What can be bought for a berth, and how it is run: which lines' ships are kept for it, whether its cranes get
  // tractors first, and sending one of its cranes to the berth next door. A yard has its gangs and its work instead.
  private berthHtml(): string {
    const { berth, port } = this
    const page = (id: string, body: string, kind = 'picks') => `<div class="page ${kind}" data-page="${id}">${body}</div>`
    // Any berth but the first can be turned over to other work.
    const turn = berth === 0 ? '' : page('turn', (['boxes', ...YARDS] as Industry[]).filter((industry) => industry !== port.yards[berth]).map((industry) => `
      <article class="card turn" data-turn="${industry}" style="--stage: var(--c-navy)">
        <span class="icon">${industry === 'boxes' ? ICONS.berth : WORKS_ICONS[industry]}</span>
        <b class="name">${industry === 'boxes' ? 'Containers' : WORKS[industry].name}</b><span class="pips"></span>
        <button class="btn buy" data-do="convert" data-arg="${industry}"><span class="tag"></span></button>
      </article>`).join(''), 'items')
    const works = port.worksAt(berth)
    if (works) {
      const builds = works !== 'shipyard' ? '' : page('builds', WORKS[works].jobs.map((job, i) =>
        `<button class="pick" data-do="product" data-arg="${i}">${job.name}</button>`).join(''))
      // A shipyard also builds for the player: a ship drawn up here, to trade with.
      const pick = (what: string, body: string, kind = '') => `<button class="pick ${kind}" data-do="design" data-arg="${what}">${body}</button>`
      const own = works !== 'shipyard' ? '' : page('own', `
        <div class="rule">${(Object.keys(HOLDS) as ClassId[]).map((size) => pick(`size=${size}`, CLASSES[size].name)).join('')}${
          (Object.keys(FITS) as CargoId[]).map((fit) => pick(`fit=${fit}`, CARGO_ICONS[fit], 'icon-only')).join('')}</div>
        <div class="rule">${ENGINES.map((engine, i) => pick(`engine=${i}`, engine.name)).join('')}</div>
        <div class="rule">${HULL_PAINTS.map((color) => pick(`hull=${color}`, `<i style="background: ${color}"></i>`, 'swatch')).join('')}</div>
        <div class="rule"><input class="naming" maxlength="14" spellcheck="false" aria-label="Her name"><button class="btn" data-do="order"><span class="tag"></span></button></div>`, 'rows')
      return page('gangs', `${this.cardHtml({ id: 'gang', at: berth })}<div class="job"><b class="vessel"></b><i class="bar"><i></i></i><small></small></div>`, 'items')
        + builds + own + turn
    }
    const lines = port.def.contracts.map((c) =>
      `<button class="pick" data-do="home" data-arg="${c.id}"><i style="background: ${c.hull}"></i>${short(c)}<small></small></button>`)
    const moves = [berth + 1, berth - 1].filter((to) => to >= 0 && to < BERTH_X.length).map((to) =>
      `<div class="rule"><span>Send a crane to berth ${to + 1}</span><button class="btn" data-do="move" data-arg="${to}"><span class="tag"></span></button></div>`)
    return page('cranes', this.cardHtml({ id: 'crane', at: berth }) + this.cardHtml({ id: 'craneSpeed' }) + this.cardHtml({ id: 'spreader' }), 'items')
      + page('lines', lines.join(''))
      + page('running', `<button class="switch" data-do="first" role="switch"><i></i><b>First call on tractors</b></button>${moves.join('')}`, 'rows')
      + turn
  }

  private updateBerth(): void {
    const { game, port, berth } = this
    const panel = el('#side section[data-tab=berth]')
    for (const card of all('.card[data-up]', panel)) this.updateCard(card)
    for (const card of all('.card.turn', panel)) {
      const industry = card.dataset.turn as Industry
      const blocker = port.convertBlocker(berth, industry)
      const price = game.convertPrice(port, berth, industry)
      const state = blocker !== null ? 'locked' : this.affordable(price) ? 'can' : 'short'
      card.dataset.state = state
      this.price(el('.buy', card), state, price)
      card.dataset.tip = `<b>${industry === 'boxes' ? 'Container berth' : WORKS[industry].name}</b><span>${industry === 'boxes' ? 'Built with its first crane.' : WORKS[industry].blurb} `
        + `What stands here now is sold with the yard, and its hands wait in the hall for the new work.</span>${blocker ? `<strong>${blocker}</strong>` : ''}`
    }
    const works = port.worksAt(berth)
    if (works) {
      if (works === 'shipyard') this.updateDesign(el('[data-page=own]', panel))
      const job = this.terminal.job(berth)
      const def = job && WORKS[works].jobs.find((j) => j.vessel === job.call.work!.vessel && j.work === job.call.work!.need)
      const box = el('.job', panel)
      this.put(el('.vessel', box), job ? `${job.call.name}` : 'Nothing in yet')
      el('.bar i', box).style.width = `${(job?.done ?? 0) * 100}%`
      this.put(el('small', box), !job ? '' : job.call.work?.own ? 'A ship of your own' : `${def?.name ?? 'Work'}, ${brief(job.call.fee)}`)
      box.dataset.tip = job?.call.work?.own
        ? `<b>${job.call.name}</b><span>A ship of your own, ${Math.round(job.done * 100)}% built. She joins your fleet the day she is launched.</span>`
        : job
          ? `<b>${job.call.name}</b><span>${def?.name ?? 'Work'}: ${Math.round(job.done * 100)}% done. Pays ${dollars(job.call.fee)}, plus `
            + `${dollars(job.call.bonus)} if she is away within ${minutes(job.call.window)}.</span>`
          : `<b>${WORKS[works].name}</b><span>${WORKS[works].blurb}</span>`
      for (const button of all('[data-do=product]', panel)) {
        const index = Number(button.dataset.arg)
        const item = WORKS[works].jobs[index]
        button.setAttribute('aria-pressed', String((port.products[berth] ?? 0) === index))
        button.dataset.tip = `<b>${item.name}</b><span>About ${minutes(item.work / Math.max(1, port.gangs[berth]))} of work for the gangs here. `
          + `Pays ${dollars(item.fee)} in stages as she is built, plus ${dollars(item.bonus)} for delivery on time. Laid down when the slip is next clear.</span>`
      }
      return
    }
    for (const button of all('[data-do=home]', panel)) {
      const id = button.dataset.arg!
      const home = port.home(id)
      button.hidden = !port.contracts.includes(id)
      button.setAttribute('aria-pressed', String(home === berth))
      this.put(el('small', button), home !== null && home !== berth ? `${home + 1}` : '')
      button.dataset.tip = `<b>${port.contract(id).line}</b><span>Keep this line's ships for berth ${berth + 1}. They wait offshore for it, and trucks `
        + 'bring their exports to the stacks behind it.</span>'
    }
    const first = el('[data-do=first]', panel)
    first.setAttribute('aria-checked', String(port.first === berth))
    first.dataset.tip = '<b>First call on tractors</b><span>Idle tractors go to this berth\'s cranes before any other berth\'s.</span>'
    for (const button of all('[data-do=move]', panel)) {
      const blocker = port.moveBlocker(berth, Number(button.dataset.arg))
      const can = blocker === null && this.affordable(game.movePrice)
      button.classList.toggle('gold', can)
      button.setAttribute('aria-disabled', String(!can))
      this.put(el('.tag', button), game.god ? 'Free' : `<i class="coin"></i>${dollars(game.movePrice.cash)}`)
      button.dataset.tip = `<b>Send a crane to berth ${Number(button.dataset.arg) + 1}</b><span>The crane nearest that berth runs there along the rails `
        + `once its lift is done.</span>${blocker ? `<strong>${blocker}.</strong>` : ''}`
    }
  }

  // The ship being drawn up at a shipyard: what is picked, what each choice means, and what she would cost.
  private updateDesign(panel: HTMLElement): void {
    const { game, port, design } = this
    const { berth } = this
    const gangs = Math.max(1, port.gangs[berth])
    for (const button of all('[data-do=design]', panel)) {
      const [key, value] = button.dataset.arg!.split('=')
      button.setAttribute('aria-pressed', String(String(design[key as keyof Design]) === value))
      if (key === 'size') {
        const hold = HOLDS[value as ClassId]!
        button.dataset.tip = `<b>${CLASSES[value as ClassId].name}</b><span>Carries ${hold.boxes} boxes each way. ${dollars(hold.price)}, and about `
          + `${minutes(hold.work / gangs)} on the slip with the gangs here.${CLASSES[value as ClassId].dredge ? ' Needs dredged water wherever she calls.' : ''}</span>`
      } else if (key === 'engine') {
        const engine = ENGINES[Number(value)]
        button.dataset.tip = `<b>${engine.name} engine</b><span>${engine.note}. Her crew are paid by the day either way.</span>`
      } else if (key === 'fit') {
        const fit = FITS[value as CargoId]
        button.dataset.tip = `<b>${fit.name}</b><span>She carries ${CARGO[value as CargoId].name.toLowerCase()}`
          + (value === 'goods' ? '.' : `: ${Math.round((fit.freight - 1) * 100)}% more a box, in ${Math.round((1 - fit.boxes) * 100)}% fewer boxes. `
            + 'About the same freight for less time at the berth.') + '</span>'
      } else {
        button.dataset.tip = '<b>Livery</b><span>The colour of her hull.</span>'
      }
    }
    el<HTMLInputElement>('.naming', panel).placeholder = game.nextName
    const price = game.shipPrice(design)
    const blocker = game.orderBlocker(port, berth, design)
    const short = game.lacks(price, port)
    const can = blocker === null && !short.cash
    const button = el('[data-do=order]', panel)
    button.classList.toggle('gold', can)
    button.setAttribute('aria-disabled', String(!can))
    this.put(el('.tag', button), game.god ? 'Lay her down' : `<i class="coin"></i>${dollars(price.cash)}`)
    button.dataset.tip = `<b>Lay her down</b><span>A ${CLASSES[design.size].name} ship of your own: ${game.capacity(design)} boxes each way, `
      + `${FITS[design.fit].name.toLowerCase()}, the ${ENGINES[design.engine].name.toLowerCase()} engine. Paid for now, about ${minutes(game.shipWork(design) / gangs)} `
      + 'on the slip once it is clear, and yours to trade with from the day she is launched.</span>'
      + (blocker ? `<strong>${blocker}</strong>` : short.cash ? `<strong>Need ${dollars(short.cash)} more</strong>` : '')
  }

  // One of the player's own ships, as a card: her side, what she carries, where she is and where she trades.
  private vesselHtml(vessel: Vessel): string {
    return `
      <article class="deal own" data-vessel="${vessel.id}" style="--hull: ${vessel.hull}; --len: ${HULL_LENGTH[vessel.size]}px">
        <div class="plate"><div class="hullplate"><b>${vessel.name}</b></div><i class="cargo">${CARGO_ICONS[vessel.fit]}</i></div>
        <div class="figs"><span class="fig lies"></span><span class="fig sum"></span></div>
        <div class="act">
          <button class="pick" data-do="trade" data-arg="home"></button>
          <button class="pick" data-do="trade" data-arg="away"></button>
          <button class="btn slim" data-do="scrap" aria-label="Sell her"></button>
        </div>
      </article>`
  }

  private updateFleet(): void {
    const { game } = this
    const group = el('.page[data-page=fleet]')
    el('.nofleet', group).hidden = game.fleet.length > 0
    this.put(el('.hulls', group), game.fleet.map((vessel) => this.vesselHtml(vessel)).join(''))
    const named = (id: string | null) => (id === null ? 'Overseas' : game.ports.find((p) => p.def.id === id)!.def.name)
    for (const vessel of game.fleet) {
      const card = el(`.deal.own[data-vessel="${vessel.id}"]`, group)
      const there = named(vessel.at)
      card.dataset.state = vessel.calling ? 'active' : 'open'
      this.put(el('.lies', card), vessel.calling ? `At ${there}` : game.time < vessel.due ? `${clock(vessel.due - game.time)} to ${there}` : `Off ${there}`)
      this.put(el('.sum', card), `<i class="coin"></i>${dollars(vessel.earned)}`)
      const [home, away, scrap] = all('.act button', card)
      this.put(home, named(vessel.home))
      this.put(away, named(vessel.away))
      home.dataset.tip = '<b>Trades from</b><span>Press to move her to another of your ports that is deep enough for her.</span>'
      away.dataset.tip = '<b>Trades to</b><span>Overseas and back, or another of your ports. Between two of your own she is paid at both ends, '
        + 'and lands at one what she took on at the other.</span>'
      const armed = this.selling.id === vessel.id && performance.now() < this.selling.until
      const fetches = Math.round((game.shipPrice(vessel).cash * RESALE) / 10) * 10
      this.put(scrap, armed ? 'Sure?' : CLOSE)
      scrap.dataset.tip = `<b>Sell ${vessel.name}</b><span>She fetches ${dollars(fetches)}. Only while she is at sea.</span>`
      const ends = [vessel.home, vessel.away].filter((id): id is string => id !== null).map((id) => game.ports.find((p) => p.def.id === id)!)
      card.dataset.tip = `<b>${vessel.name}</b><span>${CLASSES[vessel.size].name}, ${ENGINES[vessel.engine].name.toLowerCase()} engine, `
        + `${FITS[vessel.fit].name.toLowerCase()}: ${game.capacity(vessel)} boxes each way between ${named(vessel.home)} and `
        + `${vessel.away === null ? 'the ports overseas' : named(vessel.away)}. Earns ${ends.map((port) => `${dollars(game.freight(vessel, port))} a box at ${port.def.name}`).join(' and ')}. `
        + `Each time she sails costs ${dollars(game.voyageCost(vessel))} and she is ${minutes(game.seaTime(vessel))} at sea.</span>`
        + `<em>${plural(vessel.voyages, 'voyage')}, ${dollars(vessel.earned)} cleared</em>`
    }
  }

  // A new player picks one of the second-tier harbours. The line under the question speaks for the one pointed at.
  private offerStart(): void {
    const sheet = el('#start')
    const line = 'You start somewhere small. The famous harbours come later, once your company can pay for them.'
    sheet.hidden = false
    sheet.innerHTML = `<h2>Where will you build your first port?</h2><p>${line}</p>
      <div class="places">${this.game.ports.map(({ def }, i) => (def.start ? `
        <button class="place" data-do="begin" data-arg="${i}" data-says="${def.blurb}">
          <span class="icon">${portIcon(def)}</span><b>${def.name}</b><small>${def.where ?? 'Somewhere at sea'}</small>
        </button>` : '')).join('')}</div>`
    const speak = (e: Event) => {
      el('p', sheet).textContent = (e.target as HTMLElement).closest<HTMLElement>('.place')?.dataset.says ?? line
    }
    sheet.addEventListener('pointerover', speak)
    sheet.addEventListener('focusin', speak)
  }

  // Another port is on screen: its lines replace the last port's in the Ships tab.
  portChanged(): void {
    // The counters belong to the port on screen: they start from its figures, not roll over from the last one's.
    this.shown = this.game.money
    this.turned = COUNTER
    this.takings = []
    this.run = this.port.streak
    el('#side section[data-tab=ships]').innerHTML = this.shipsHtml()
    this.chosen = null
    this.pointed = null
    this.open(this.tab)
  }

  // Writes markup only when it changed, so hover and press states survive a refresh.
  private put(node: HTMLElement, html: string): void {
    if (this.written.get(node) === html) return
    this.written.set(node, html)
    node.innerHTML = html
  }

  // Restarts a one-shot animation class.
  private kick(node: HTMLElement, name: string): void {
    node.classList.remove(name)
    void node.offsetWidth
    node.classList.add(name)
  }

  // Status, top right. Only the cash is always there. The rest comes out where it matters: `data-with` names the
  // tabs a chip belongs to, and trouble brings it out whatever is open.
  private hudHtml(): string {
    return `
      <div class="ports">${this.game.ports.map((port, i) =>
        `<button class="port" data-do="port" data-arg="${i}" title="${port.def.name}"><i class="mark"></i><span>${port.def.name}</span></button>`).join('')}</div>
      <button class="chip" id="speed" data-do="speed" data-arg="1" title="The game is running fast, for testing. This is the speed it really reaches. Press to go back to normal." hidden><b></b></button>
      <button class="chip" id="rush" data-do="urgent" hidden><span class="token">${WATCH}</span><b></b><small></small></button>
      <div class="chip warn" id="halt" hidden><b>Work stopped</b></div>
      <div class="chip" id="local" data-with="ships" hidden><span class="cap"></span><span class="meter"><i></i></span><b></b></div>
      <div class="chip" id="queue" data-with="ships" title="Ships waiting offshore for a free berth">
        <span class="cap">Offshore</span><span class="fleet">${'<i></i>'.repeat(5)}</span></div>
      <div class="chip" id="yard" title="How full the yard is">
        <span class="cap">Yard</span><span class="meter"><i></i></span><b></b></div>
      <div class="chip" id="reliability" data-with="ships" title="Share of ships that leave on time. Shipping lines check it before they sign.">
        <span class="cap">On time</span><span class="ring"></span><b></b></div>
      <div class="chip" id="run" data-with="ships" title="Ships in a row that have left on time. Each adds ${STREAK.step * 100}% to the next ship's bonus, up to ${STREAK.most * STREAK.step * 100}%. One late ship ends the run.">
        <span class="token">${PENNANT}</span><b></b><small></small></div>
      <div class="chip" id="crews" data-with="build crew" title="People who could take a new machine: those asking for work, and hands with nothing to work. Every quay crane, tractor, yard block and gate lane needs someone. Someone new comes asking every few minutes, and up to ${CREW_POOL} wait.">
        <span class="token">${HAT}</span><b></b><span class="ring"></span></div>
      <div class="chip" id="permits" data-with="build goods" title="Permits from the council, needed for new berths, dredging and the outer yard blocks here. Each ship that leaves on time earns a stamp, a late one loses two, and ten stamps make a permit.">
        <span class="token">${SEAL}</span><b></b><span class="stamps">${'<i></i>'.repeat(STAMPS_PER_PERMIT)}</span></div>
      <div class="chip" id="company" data-with="port" title="The company's own money: ${COMPANY_SHARE * 100}% of everything your ports take in. It founds new ports, and a port's own cash cannot.">
        <span class="cap">Company</span><span class="token">${FLAG}</span><b></b></div>
      <div class="chip" id="cash" title="This port's cash, and what it has been clearing a minute after wages and the company's ${COMPANY_SHARE * 100}%. It pays for everything built here. Wages are paid every minute."><i class="coin"></i><span class="sum"><b id="money"></b><small id="rate"></small></span></div>`
  }

  private panelHtml(): string {
    const pages = (tab: Tab) => FOLDERS[tab].map(({ id, sells, founds, deals }) => `
      <div class="page items" data-page="${id}">${founds ? YARDS.map((works) => this.foundHtml(works)).join('') : ''}${
        (sells ?? []).map((upgrade) => this.cardHtml({ id: upgrade })).join('')}${deals ? WARES.map((ware) => this.wareHtml(ware)).join('') : ''}${id === 'mix' ? this.mixHtml() : ''}</div>`).join('')
    return `
      <nav></nav>
      <header><b></b><small></small><button class="shut" data-do="close" aria-label="Close">${CLOSE}</button></header>
      <p class="says"></p>
      <section data-tab="build">${pages('build')}</section>
      <section data-tab="goods">${pages('goods')}</section>
      <section data-tab="town">${pages('town')}</section>
      <section data-tab="crew">${this.crewHtml()}</section>
      <section data-tab="ships">${this.shipsHtml()}</section>
      <section data-tab="port">${this.portHtml()}</section>
      <section data-tab="berth"></section>
      <button class="more back" data-do="slide" data-arg="-1" aria-label="Back along the row" hidden>${NEXT}</button>
      <button class="more on" data-do="slide" data-arg="1" aria-label="More along the row" hidden>${NEXT}<b></b></button>
      <i class="track" hidden><i></i></i>`
  }

  // Bottom right, always there: nearer, further off, and the settings.
  private cornerHtml(): string {
    return `
      <button class="round" data-do="zoom" data-arg="1" title="Zoom in">${PLUS}</button>
      <button class="round" data-do="zoom" data-arg="-1" title="Zoom out">${MINUS}</button>
      <button class="round" id="gear" data-do="menu" title="Settings" aria-expanded="false" aria-controls="menu">${SLIDERS}</button>`
  }

  private menuHtml(): string {
    const toggle = (action: string, name: string, note: string) => `
      <button class="switch" data-do="${action}" role="switch" title="${note}"><b>${name}</b><i></i></button>`
    return `
      <h2>Settings</h2>
      ${toggle('sound', 'Sound', 'Chimes for events, bonuses and purchases')}
      ${toggle('quiet', 'Quiet mode', 'Hold events until switched off')}
      ${toggle('god', 'God mode', 'Build with no cash, permits or crews')}
      <div class="speeds" title="Runs the whole game faster, for testing. It goes back to normal when the game is closed."><b>Speed</b>${SPEEDS.map((n) =>
        `<button class="pick" data-do="speed" data-arg="${n}">${n}×</button>`).join('')}</div>
      <footer><button class="btn danger" data-do="reset"></button><button class="btn" data-do="quit">Quit</button></footer>`
  }

  // One thing on offer. In the build tab the port picks the place; on a clicked thing the place is that thing.
  private cardHtml(offer: Offer): string {
    const u = upgrade(offer.id)
    const place = offer.at === undefined ? '' : ` data-at="${offer.at}"`
    return `
      <article class="card" data-up="${u.id}"${place} style="--stage: var(--c-${COLORS[u.stage]})">
        <span class="icon">${ICONS[u.id]}</span><span class="needs"></span>
        <b class="name">${cardName(offer)}</b><span class="pips"></span>
        <button class="btn buy" data-do="buy"><span class="tag"></span></button>
      </article>`
  }

  private offerOf(card: HTMLElement): Offer {
    return { id: card.dataset.up as UpgradeId, at: card.dataset.at === undefined ? undefined : Number(card.dataset.at) }
  }

  // A ware with a risk to it: what it is and what it fetches now, then its licence, or the two ways it can be sent.
  private wareHtml(ware: Ware): string {
    const way = (id: Way, name: string) => `<button class="pick" data-do="deal" data-arg="${ware.id}=${id}">${name}</button>`
    return `
      <article class="card ware" data-ware="${ware.id}" style="--stage: var(--c-violet)">
        <span class="icon">${WARE_ICONS[ware.id]}</span>
        <b class="name">${ware.name}</b><span class="pips"></span>
        <button class="btn buy" data-do="licence" data-arg="${ware.id}"><span class="tag"></span></button>
        <span class="ways">${way('in', 'In')}${way('out', 'Out')}</span>
      </article>`
  }

  private updateWare(card: HTMLElement): void {
    const { game, port } = this
    const ware = wareOf(card.dataset.ware as WareId)
    const owned = port.trade.owned.includes(ware.id)
    const needs = port.wareNeeds(ware)
    const price = game.licencePrice(port, ware)
    const swing = market(ware, port.trade.clock)
    const state = owned ? 'owned' : needs ? 'locked' : this.affordable(price) ? 'can' : 'short'
    card.dataset.state = state
    el('.buy', card).hidden = owned
    el('.ways', card).hidden = !owned
    this.put(el('.pips', card), `<b class="${swing > 1.15 ? 'up' : swing < 0.85 ? 'down' : ''}">×${times(ware.pays * swing)}</b>`)
    if (state !== 'owned') this.price(el('.buy', card), state, price)
    for (const button of all('.pick', card)) {
      const way = button.dataset.arg!.split('=')[1] as Way
      button.setAttribute('aria-pressed', String(port.trade[way].includes(ware.id)))
    }
    card.dataset.tip = `<b>${ware.name}</b><span>${RISKS[ware.risk]}</span><em>Pays ${times(ware.pays * swing)} times an ordinary box${ware.risk === 'price' ? ' just now' : ''}.</em>`
      + (needs && !owned ? `<strong>${needs}.</strong>` : owned ? '' : this.missing(price))
  }

  // What is in the boxes: one of each kind in its colour, and the share of them that are.
  private mixHtml(): string {
    return `<div class="mix">${[{ id: '', kind: 'Ordinary', pays: 1, livery: 0 }, ...GOODS, { id: 'wares', kind: 'Market', pays: 0, livery: WARES_FROM }].map(({ id, kind, pays, livery }) =>
      `<div data-mix="${id}" data-tip="<b>${kind}</b><span>${!pays ? 'What you have chosen at the market' : pays > 1 ? `Pays ${pays} times an ordinary box` : 'What every box holds until the goods yard is built'}.</span>"><i style="background: ${LIVERIES[livery]}"></i><b></b><small>${id === 'luxury' ? 'Luxury' : kind}</small></div>`).join('')}</div>`
  }

  // A yard that can be founded on the next stretch of quay: its picture, its name and its price.
  private foundHtml(works: Works): string {
    return `
      <article class="card found" data-found="${works}" style="--stage: var(--c-navy)">
        <span class="icon">${WORKS_ICONS[works]}</span><span class="needs"></span>
        <b class="name">${WORKS[works].name}</b><span class="pips"></span>
        <button class="btn buy" data-do="found" data-arg="${works}"><span class="tag"></span></button>
      </article>`
  }

  private updateFound(card: HTMLElement): void {
    const { game, port } = this
    const works = card.dataset.found as Works
    const price = game.foundPrice(port, works)
    const state = port.levels.berth >= BERTH_X.length - 1 ? 'max' : game.canFound(port, works) ? 'can' : 'short'
    card.dataset.state = state
    const have = port.works.filter((berth) => port.yards[berth] === works).length
    this.put(el('.pips', card), have ? `${have} built` : '')
    this.price(el('.buy', card), state, price)
    this.lacksHands(card, state, price)
  }

  // A hard hat on the picture when there is nobody to work the thing.
  private lacksHands(card: HTMLElement, state: string, price: Price): void {
    this.put(el('.needs', card), state !== 'max' && this.game.lacks(price, this.port).crews ? HAT : '')
  }

  // Ships: the ones asking to call now, then the lines that can be signed.
  private shipsHtml(): string {
    const page = (id: string, body: string) => `<div class="page items" data-page="${id}">${body}</div>`
    const asking = Array.from({ length: ASK_SLOTS }, () => `
      <article class="deal ask" hidden>
        <div class="plate"><div class="hullplate"><b></b><span></span></div><i class="cargo"></i></div>
        <div class="figs"><span class="fig boxes"></span><span class="fig sum"></span></div>
        <i class="fuse"><i></i></i>
        <div class="act">
          <button class="btn slim" data-do="decline" aria-label="Turn away">${CLOSE}</button>
          <button class="btn gold" data-do="accept">Let in</button>
        </div>
      </article>`).join('')
    const lines = this.port.def.contracts.map((c) => `
      <article class="deal" data-deal="${c.id}" style="--hull: ${c.hull}; --len: ${HULL_LENGTH[c.ship]}px">
        <div class="plate"><div class="hullplate"><b>${c.line}</b></div><i class="cargo">${CARGO_ICONS[c.cargo ?? 'goods']}</i></div>
        <div class="figs">
          <span class="fig"><i class="coin"></i>${dollars(c.fee)}</span><span class="fig bonus">${PENNANT}${dollars(c.bonus)}</span>
          <span class="fig next"></span>
        </div>
        <div class="act">
          <span class="sail">
            <button class="step" data-do="sail" data-arg="-1" aria-label="Fewer sailings">${MINUS}</button>
            <span class="boats">${SHIP.repeat(SAILINGS.length)}</span>
            <button class="step" data-do="sail" data-arg="1" aria-label="More sailings">${PLUS}</button>
          </span>
          <button class="btn" data-do="deal" data-arg="${c.id}"></button>
        </div>
      </article>`).join('')
    // One rush job at a time: on offer, or under way.
    const rush = `
      <article class="deal rush" hidden>
        <div class="plate"><div class="hullplate"><b></b><span></span></div><b class="times"></b><span class="fig sum"></span></div>
        <div class="figs"><span class="fig boxes"></span><span class="fig limit"></span><i class="fuse"><i></i></i></div>
        <div class="act">
          <button class="btn" data-do="waveoff">Turn away</button>
          <button class="btn buy" data-do="stake"><span class="tag"></span></button>
        </div>
      </article>`
    return page('rush', `${rush}<span class="nobody norush">${WATCH}</span>`)
      + page('asking', `${asking}<span class="nobody noask">${SHIP}</span>`)
      + page('lines', lines)
      + page('fleet', `<div class="hulls"></div><span class="nobody nofleet">${PENNANT}</span>`)
  }

  // The rush job on offer, with what it pays and what has to be put up for it, or the one under way and her time left.
  private updateRush(): void {
    const { game, port, terminal } = this
    const offer = terminal.urgent
    const dash = terminal.dash
    const call = offer?.call ?? dash?.call
    const card = el('.deal.rush')
    card.hidden = !call
    el('.norush').hidden = call !== undefined
    if (!call) return
    const { times, pay, stake, what } = call.urgent!
    const total = call.unload
    card.dataset.state = offer ? 'open' : 'active'
    card.style.setProperty('--hull', call.hull)
    card.style.setProperty('--len', `${HULL_LENGTH[call.ship]}px`)
    this.put(el('.hullplate b', card), call.name)
    this.put(el('.hullplate span', card), CLASSES[call.ship].name)
    this.put(el('.times', card), `×${times}`)
    this.put(el('.sum', card), `<i class="coin"></i>${brief(pay)}`)
    el('.act', card).hidden = !offer
    const fuse = el('.fuse', card)
    if (offer) {
      const spare = call.window - terminal.reckon(call)
      const short = game.lacks({ cash: stake, permits: 0, crews: 0 }, port).cash
      card.dataset.fit = spare < 0 ? 'over' : spare < call.window * 0.15 ? 'tight' : 'fine'
      this.put(el('.boxes', card), `${CARGO_ICONS.goods}${total}`)
      this.put(el('.limit', card), `${WATCH}${clock(call.window)}`)
      el('i', fuse).style.width = `${Math.max(0, (offer.until - game.time) / URGENT.stands) * 100}%`
      this.price(el('[data-do=stake]', card), short ? 'short' : 'can', { cash: stake, permits: 0, crews: 0 }, ' stake')
      card.dataset.tip = `<b>${call.name}</b><span>Has ${what}: ${total} boxes to land in ${clock(call.window)}. Pays ${dollars(pay)} in time. Late, you lose your ${dollars(stake)}.</span>`
        + (short ? `<strong>Need ${dollars(short)} more to put up</strong>` : '')
      return
    }
    const { left, landed } = dash!
    card.dataset.fit = left <= 0 ? 'over' : 'fine'
    this.put(el('.boxes', card), `${CARGO_ICONS.goods}${landed}/${total}`)
    this.put(el('.limit', card), `${WATCH}${left > 0 ? clock(left) : 'Late'}`)
    el('i', fuse).style.width = `${(landed / total) * 100}%`
    card.dataset.tip = `<b>${call.name}</b><span>Has ${what}. `
      + (left > 0 ? `Pays ${dollars(pay)}, and your ${dollars(stake)} back, if she is away in ${clock(left)}. Ships behind her are given the time back.</span>`
        : `She is out of time, and the ${dollars(stake)} put up for her is lost.</span>`)
  }

  private updateShips(): void {
    const { port, terminal } = this
    this.updateFleet()
    this.updateRush()
    const requests = terminal.requests
    all('.deal.ask').forEach((card, slot) => {
      const request = requests[slot]
      card.hidden = !request
      if (!request) return
      const { call, id } = request
      const cargo = CARGO[call.cargo]
      const boxes = call.unload + call.load
      card.dataset.ask = String(id)
      card.style.setProperty('--hull', call.hull)
      card.style.setProperty('--len', `${HULL_LENGTH[call.ship]}px`)
      this.put(el('.hullplate b', card), call.name)
      this.put(el('.hullplate span', card), CLASSES[call.ship].name)
      this.put(el('.cargo', card), CARGO_ICONS[call.cargo])
      this.put(el('.boxes', card), `${CARGO_ICONS.goods}${boxes}`)
      this.put(el('.sum', card), `<i class="coin"></i>${dollars(boxes * call.fee + call.bonus)}`)
      el('.fuse i', card).style.width = `${Math.max(0, (request.until - this.game.time) / ASK_STANDS) * 100}%`
      const full = terminal.waiting >= MAX_QUEUE
      const fits = terminal.fits(call)
      card.dataset.fit = fits ? 'fine' : 'tight'
      el('[data-do=accept]', card).setAttribute('aria-disabled', String(full))
      card.dataset.tip = `<b>${call.name}</b><span>A ${CLASSES[call.ship].name} ship with ${cargo.name.toLowerCase()} asks to call: `
        + `${call.unload} boxes off and ${call.load} on. ${dollars(call.fee)} a box, plus ${dollars(call.bonus)} if she is out within `
        + `${minutes(call.window)} of being let in.</span>`
        + (full ? '<strong>The queue offshore is full.</strong>' : fits ? '' : '<strong>At the pace ships are going, she would leave late.</strong>')
    })
    el('.noask').hidden = requests.length > 0

    for (const c of port.def.contracts) {
      const card = el(`.deal[data-deal=${c.id}]`)
      const active = port.contracts.includes(c.id)
      const blocker = active ? null : port.blocker(c.id)
      card.dataset.state = active ? 'active' : blocker ? 'locked' : 'open'
      const next = this.terminal.nextIn(c.id)
      // For a line on offer, how full it would make the berths: over 100% and ships queue for good.
      const then = this.terminal.load + this.terminal.forecast(c)
      card.dataset.fit = then > 1 ? 'over' : then > 0.85 ? 'tight' : 'fine'
      this.put(el('.next', card), active && next !== null ? clock(next) : '')
      const sailings = port.sailings[c.id] ?? 1
      all('.boats svg', card).forEach((boat, i) => boat.classList.toggle('on', i <= sailings))
      el('.sail', card).hidden = !active
      const button = el('[data-do=deal]', card)
      button.classList.toggle('gold', !active && !blocker)
      button.setAttribute('aria-disabled', String(blocker !== null))
      this.put(button, active ? 'Drop' : blocker ? LOCK : 'Sign')
      card.dataset.tip = this.lineSays(c)
    }
  }

  // The words that stand beside a line's card: what it brings, what it pays, and how it stands.
  private lineSays(c: Contract): string {
    const { port, terminal } = this
    const cargo = CARGO[c.cargo ?? 'goods']
    const active = port.contracts.includes(c.id)
    const blocker = active ? null : port.blocker(c.id)
    const next = terminal.nextIn(c.id)
    const last = port.last[c.id]
    const home = port.home(c.id)
    const now = terminal.load
    const then = now + terminal.forecast(c)
    const stands = active
      ? `<em>${SAILINGS[port.sailings[c.id] ?? 1].name}${next === null ? '' : `, next in ${clock(next)}`}${home === null ? '' : `, berth ${home + 1}`}`
        + `${last ? `. Last ship: ${paceName(last.used)}${last.paid ? `, ${dollars(last.paid)}` : ''}` : ''}</em>`
      : blocker ? `<strong>${blocker}</strong>`
        : `<${then > 1 ? 'strong' : 'em'}>Berths ${Math.round(now * 100)}% → ${Math.round(then * 100)}% busy</${then > 1 ? 'strong' : 'em'}>`
    return `<b>${c.line}</b><span>${c.route}: ${cargo.name.toLowerCase()}. A ${CLASSES[c.ship].name} ship about every ${minutes(port.every(c))}, ${c.unload} boxes off and `
      + `${c.load} on. ${dollars(c.fee)} a box${port.worth > 1 ? `, ${boxPays(port)} that with the better goods` : ''}, plus ${dollars(c.bonus)} if she leaves within ${minutes(c.window)}.`
      + `${c.cargo ? ` ${cargo.note}` : ''}</span>${stands}`
  }

  // Crew: the people of the open folder, and under them whoever is picked out.
  private crewHtml(): string {
    const skills = TRADES.map((trade) => `<span class="skill" data-trade="${trade.id}">${TRADE_ICONS[trade.id]}<i></i><i></i><i></i></span>`).join('')
    const pays = PAY.map((_, level) =>
      `<button class="paid" data-do="pay" data-arg="${level}">${'<i class="coin"></i>'.repeat(level + 1)}</button>`).join('')
    return `
      <div class="roster"></div>
      <div class="who">
        <div class="row"><span class="face"></span><span class="called"><b></b><small></small><span class="exp"><i></i></span></span><b class="wage"></b></div>
        <div class="row skills">${skills}</div>
        <div class="row">
          <span class="pays">${pays}</span>
          <button class="btn gold" data-do="hire">${PLUS}Hire</button>
          <button class="btn" data-do="promote">${UP}Promote</button>
          <button class="btn" data-do="swap">${SWAP}Move</button>
          <button class="btn danger slim" data-do="letgo">${CLOSE}</button>
        </div>
      </div>`
  }

  // Where a post is, in a few words.
  private postName(post: Post | null): string {
    if (!post) return 'in the hall'
    if (post.trade === 'crane') return `on a crane at berth ${post.at + 1}`
    if (post.trade === 'fitter') return `in a gang at the ${(WORKS[this.port.worksAt(post.at) ?? 'shipyard'].name).toLowerCase()}`
    if (post.trade === 'yard') return 'on a yard crane'
    return post.trade === 'tractor' ? 'on a tractor' : 'at the gate'
  }

  // The thing in the world a post belongs to.
  private postTarget(post: Post | null): Target {
    if (!post) return { kind: 'office' }
    if (post.trade === 'crane' || post.trade === 'fitter') return { kind: 'berth', berth: post.at }
    if (post.trade === 'yard') return { kind: 'block', block: post.at }
    return { kind: post.trade === 'tractor' ? 'tractors' : 'gate' }
  }

  private updateCrew(): void {
    const { game, port } = this
    const rate = (worker: Worker) => `${cents(wage(worker) * game.wages(port))} a minute`
    const tile = (worker: Worker, trade: Trade | null, asking = false) => {
      const best = trade ?? TRADES.map((t) => t.id).sort((a, b) => worker.skill[b] - worker.skill[a])[0]
      return `<button class="hand${asking ? ' asking' : ''}" data-do="hand" data-arg="${worker.id}">${hat(worker.grade)}`
        + `<span class="stars">${'<i class="on"></i>'.repeat(worker.skill[best])}${'<i></i>'.repeat(SKILL.most - worker.skill[best])}</span>`
        + `<i class="ready">${UP}</i></button>`
    }
    const empty = (post: Post) =>
      `<button class="hand empty" data-do="post" data-arg="${post.trade}:${post.at}">${TRADE_ICONS[post.trade]}</button>`
    const open = port.vacancies()
    const gang = (name: string, trade: Trade, places: number[]) => {
      const tiles = places.flatMap((at) => [
        ...port.crew(trade, at).map((worker) => tile(worker, trade)),
        ...open.filter((post) => post.trade === trade && post.at === at).map(empty),
      ])
      return `<div class="gang">${name ? `<small>${name}</small>` : ''}<div class="tiles">${tiles.join('')}</div></div>`
    }
    const hall = [...port.applicants.map((worker) => tile(worker, null, true)),
      ...port.workers.filter((worker) => !worker.post).map((worker) => tile(worker, null))]
    const { crew: folder } = this.at
    const html = folder === 'hall' ? `<div class="gang"><div class="tiles">${hall.join('') || '<p>Nobody is in the hall just now.</p>'}</div></div>`
      : folder === 'crane' ? port.quays.map((berth) => gang(`Berth ${berth + 1}`, 'crane', [berth])).join('')
        : folder === 'fitter' ? port.works.map((berth) => gang(WORKS[port.yards[berth] as Works].short, 'fitter', [berth])).join('')
          : folder === 'tractor' ? gang('', 'tractor', [0])
            : folder === 'yard' ? gang('', 'yard', [...port.blocks].sort((a, b) => a - b)) : gang('', 'gate', [0])
    this.put(el('.roster'), html)
    el('.roster').classList.toggle('swapping', this.swapping)

    let chosen = this.chosen === null ? undefined : port.find(this.chosen)
    if (!chosen) this.chosen = null
    const hired = chosen !== undefined && port.workers.includes(chosen)
    if (!hired) this.swapping = false
    for (const button of all('.roster .hand[data-do=hand]')) {
      const worker = port.find(Number(button.dataset.arg))!
      const asking = port.applicants.includes(worker)
      button.classList.toggle('on', worker === chosen)
      button.classList.toggle('promotable', !asking && promotable(worker))
      const job = worker.post ? TRADES.find((t) => t.id === worker.post!.trade)!.job : ''
      button.dataset.tip = `<b>${worker.name}</b><span>${asking ? 'Looking for work' : `${GRADES[worker.grade].name} ${this.postName(worker.post)}`}`
        + `${job && worker.post ? `, working ${Math.round(pace(worker, worker.post.trade) * 100)}% as fast as an ordinary ${job}` : ''}. `
        + `${asking ? 'Asks' : 'Paid'} ${rate(worker)}.</span>${!asking && promotable(worker) ? '<em>Ready for promotion</em>' : ''}`
    }
    for (const button of all('.roster .hand.empty')) {
      const [trade, at] = button.dataset.arg!.split(':')
      button.dataset.tip = `<b>Nobody ${this.postName({ trade: trade as Trade, at: Number(at) })}</b><span>The machine stands idle. `
        + `${hired ? `Press to send ${chosen!.name} here.` : 'Hire someone, or pick a hand and send them here.'}</span>`
    }

    const who = el('.who')
    who.dataset.kind = !chosen ? 'none' : hired ? 'hand' : 'asking'
    this.put(el('.face', who), hat(chosen?.grade ?? 0))
    this.put(el('.called b', who), chosen?.name ?? `${port.workers.length} on the payroll`)
    this.put(el('.called small', who), chosen
      ? (hired ? `${GRADES[chosen.grade].name}, ${this.postName(chosen.post)}` : 'Looking for work')
      : 'Press someone to see them')
    this.put(el('.wage', who), chosen ? cents(wage(chosen) * game.wages(port)) : dollars(game.payroll(port)))
    el('.wage', who).dataset.tip = chosen ? `<b>Wage</b><span>${rate(chosen)}.</span>` : '<b>Payroll</b><span>What everyone here is paid each minute.</span>'
    for (const skill of all('.skill', who)) {
      const trade = TRADES.find((t) => t.id === skill.dataset.trade)!
      const stars = chosen?.skill[trade.id] ?? 0
      all('i', skill).forEach((star, i) => star.classList.toggle('on', i < stars))
      skill.classList.toggle('mine', chosen?.post?.trade === trade.id)
      skill.dataset.tip = `<b>${trade.name}</b><span>${chosen ? `${chosen.name} works them ${Math.round(pace(chosen, trade.id) * 100)}% as fast as an ordinary ${trade.job}.` : `How good someone is as a ${trade.job}: one star to three.`}</span>`
    }
    const grade = GRADES[chosen?.grade ?? 0]
    const next = GRADES[(chosen?.grade ?? 0) + 1]
    const exp = el('.exp', who)
    exp.hidden = !hired || !next
    const share = chosen && next ? Math.min(1, chosen.exp / grade.exp) : 0
    el('i', exp).style.width = `${share * 100}%`
    exp.dataset.tip = next ? `<b>Experience</b><span>${Math.round(share * 100)}% of the time at work it takes to make ${next.name.toLowerCase()}. Only time on a working machine counts.</span>` : ''
    PAY.forEach((pay, level) => {
      const button = el(`.paid[data-arg="${level}"]`, who)
      button.setAttribute('aria-pressed', String(hired && chosen!.pay === level))
      const sum = chosen ? cents((wage(chosen) / PAY[chosen.pay].pay) * pay.pay * game.wages(port)) : ''
      button.dataset.tip = `<b>${pay.name} pay</b><span>${sum ? `${sum} a minute. ` : ''}${pay.pace === 1 ? 'The going rate.'
        : `Works ${Math.round(Math.abs(pay.pace - 1) * 100)}% ${pay.pace < 1 ? 'slower' : 'faster'} and earns promotion ${pay.learns < 1 ? 'half as fast' : 'half as fast again'}.`}</span>`
    })
    const ready = hired && promotable(chosen!)
    const promote = el('[data-do=promote]', who)
    promote.hidden = !hired || !next
    promote.classList.toggle('gold', ready)
    promote.setAttribute('aria-disabled', String(!ready))
    promote.dataset.tip = !chosen || !next ? '' : `<b>Promote to ${next.name.toLowerCase()}</b><span>Works ${Math.round((next.pace / grade.pace - 1) * 100)}% faster at everything, for `
      + `${cents((wage(chosen) / grade.pay) * next.pay * game.wages(port))} a minute instead of ${cents(wage(chosen) * game.wages(port))}.</span>`
      + (ready ? '' : `<strong>Needs more time at work: ${Math.round(share * 100)}% there</strong>`)
    const swap = el('[data-do=swap]', who)
    swap.setAttribute('aria-pressed', String(this.swapping))
    swap.dataset.tip = '<b>Move</b><span>Then press the hand to change places with, or an empty post. Each works a machine at the pace of their skill in it.</span>'
    el('[data-do=hire]', who).dataset.tip = chosen ? `<b>Hire ${chosen.name}</b><span>Goes to the empty post that suits best, or waits in the hall on full pay until there is a machine.</span>` : ''
    const letgo = el('[data-do=letgo]', who)
    this.put(letgo, hired && performance.now() < this.letgoArmed ? 'Sure?' : CLOSE)
    letgo.dataset.tip = hired ? `<b>Let ${chosen!.name} go</b><span>Off the payroll for good. The machine stands idle until someone else takes it.</span>`
      : '<b>Turn away</b><span>Makes room in the hall for the next person who comes asking.</span>'
    this.terminal.mark(this.pointed ?? this.marked)
  }

  // A press on someone in the roster, or on an empty post.
  private crewClick(action: string, arg: string, button: HTMLElement): void {
    const { game, port } = this
    const chosen = this.chosen === null ? undefined : port.find(this.chosen)
    const hired = chosen !== undefined && port.workers.includes(chosen)
    switch (action) {
      case 'hand': {
        const id = Number(arg)
        const other = port.workers.find((worker) => worker.id === id)
        if (this.swapping && hired && other && other !== chosen) {
          port.swap(chosen!.id, id)
          this.swapping = false
          if (game.sound) purchase()
        } else {
          this.chosen = this.chosen === id ? null : id
          this.swapping = false
        }
        break
      }
      case 'post': {
        const [trade, at] = arg.split(':')
        if (hired) port.move(chosen!.id, { trade: trade as Trade, at: Number(at) })
        else this.kick(button, 'nope')
        this.swapping = false
        break
      }
      case 'hire':
        if (chosen && !hired) {
          port.hire(chosen.id)
          this.kick(el('.who'), 'bought')
          if (game.sound) signed()
        }
        break
      case 'promote':
        if (hired && promotable(chosen!)) {
          port.promote(chosen!.id)
          this.kick(el('.who'), 'bought')
          if (game.sound) signed()
        } else this.kick(button, 'nope')
        break
      case 'pay':
        if (hired) port.setPay(chosen!.id, Number(arg))
        break
      case 'swap':
        this.swapping = hired && !this.swapping
        break
      case 'letgo':
        if (!chosen) break
        // Letting a hand go takes a second press, as starting over does.
        if (hired && performance.now() > this.letgoArmed) {
          this.letgoArmed = performance.now() + 3000
          break
        }
        this.letgoArmed = 0
        port.dismiss(chosen.id)
        this.chosen = null
        break
    }
    game.save()
  }

  private portHtml(): string {
    const page = (id: string, kind: string, body: string) => `<div class="page ${kind}" data-page="${id}">${body}</div>`
    return page('harbours', 'items', this.game.ports.map((port, i) => `
        <article class="card harbour" data-harbour="${i}" style="--stage: var(--c-navy)">
          <span class="icon">${portIcon(port.def)}</span>
          <b class="name">${port.def.name}</b><span class="pips"></span>
          <button class="btn buy" data-do="expand" data-arg="${i}"><span class="tag"></span></button>
        </article>`).join(''))
      + page('delays', 'delays', DELAYS.map(([cause, label, long]) =>
        `<div class="delay" data-cause="${cause}" data-tip="<b>${label}</b><span>${long}.</span>"><span>${label}</span><i class="bar"><i></i></i></div>`).join(''))
      + page('record', 'stats', RECORD.map(([key, label]) => `<div class="stat" data-stat="${key}"><span>${label}</span><b></b></div>`).join(''))
  }

  private click(e: MouseEvent): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!target) return
    const arg = target.dataset.arg ?? ''
    const { game } = this
    switch (target.dataset.do) {
      case 'tab':
        // Pressed again it puts the panel away, but from a picked berth it goes back to the tab's own folders.
        this.open(this.tab === arg && this.section === arg ? null : (arg as Tab))
        break
      case 'folder': this.open(this.tab, arg, this.section === 'berth' ? this.picked : null); break
      case 'close': this.open(null); break
      case 'buy': this.buy(target); break
      case 'found': {
        const works = arg as Works
        const price = game.foundPrice(this.port, works)
        if (!game.found(this.port, works)) {
          this.kick(target, 'nope')
          break
        }
        this.paid(target, price, target.closest<HTMLElement>('.card')!)
        if (this.picked?.kind === 'site') this.pick({ kind: 'berth', berth: this.port.levels.berth })
        break
      }
      case 'licence': {
        const ware = wareOf(arg as WareId)
        const price = game.licencePrice(this.port, ware)
        if (!game.license(this.port, ware.id)) this.kick(target, 'nope')
        else this.paid(target, price, target.closest<HTMLElement>('.card')!)
        break
      }
      case 'deal': {
        const [id, way] = arg.split('=') as [WareId, Way]
        this.port.deal(id, way)
        break
      }
      case 'convert': {
        const { berth } = this
        const price = game.convertPrice(this.port, berth, arg as Industry)
        if (!game.convert(this.port, berth, arg as Industry)) {
          this.kick(target, 'nope')
          break
        }
        this.paid(target, price, target.closest<HTMLElement>('.card')!)
        this.pick({ kind: 'berth', berth })
        break
      }
      case 'product':
        game.setProduct(this.port, this.berth, Number(arg))
        break
      case 'design': {
        const [key, value] = arg.split('=')
        this.design = { ...this.design, [key]: key === 'engine' ? Number(value) : value }
        break
      }
      case 'order': {
        const panel = target.closest<HTMLElement>('.page')!
        const input = el<HTMLInputElement>('.naming', panel)
        const design = { ...this.design, name: input.value }
        const price = game.shipPrice(design)
        if (!game.order(this.port, this.berth, design)) {
          this.kick(target, 'nope')
          break
        }
        this.paid(target, price, panel)
        input.value = ''
        break
      }
      case 'trade': {
        const vessel = game.fleet.find((v) => v.id === Number(target.closest<HTMLElement>('.deal')!.dataset.vessel))!
        const owned = game.owned.map((p) => p.def.id)
        const from = arg === 'home'
        const fits = (from ? owned : [null, ...owned]).filter((id) =>
          game.tradeBlocker(vessel, from ? id! : vessel.home, from ? vessel.away : id) === null)
        const next = fits[(fits.indexOf(from ? vessel.home : vessel.away) + 1) % Math.max(1, fits.length)]
        if (fits.length < 2 || !game.setTrade(vessel.id, from ? next! : vessel.home, from ? vessel.away : next)) this.kick(target, 'nope')
        break
      }
      case 'scrap': {
        const id = Number(target.closest<HTMLElement>('.deal')!.dataset.vessel)
        if (this.selling.id !== id || performance.now() > this.selling.until) {
          this.selling = { id, until: performance.now() + 3000 }
          break
        }
        this.selling = { id: 0, until: 0 }
        if (game.sell(id) === null) this.kick(target, 'nope')
        break
      }
      case 'hand': case 'post': case 'hire': case 'promote': case 'pay': case 'swap': case 'letgo':
        this.crewClick(target.dataset.do!, arg, target)
        break
      case 'sail': {
        const line = target.closest<HTMLElement>('.deal')!.dataset.deal!
        const level = (this.port.sailings[line] ?? 1) + Number(arg)
        if (SAILINGS[level]) game.setSailings(this.port, line, level)
        else this.kick(target, 'nope')
        break
      }
      case 'urgent':
        this.open('ships', 'rush')
        break
      case 'waveoff': this.terminal.waveOff(); break
      case 'stake': {
        const terms = this.terminal.urgent?.call.urgent
        if (!terms || !this.terminal.hurryIn()) {
          this.kick(target, 'nope')
          break
        }
        this.paid(target, { cash: terms.stake, permits: 0, crews: 0 }, target.closest<HTMLElement>('.deal')!)
        break
      }
      case 'accept': case 'decline': {
        const card = target.closest<HTMLElement>('.deal')!
        const id = Number(card.dataset.ask)
        if (target.dataset.do === 'decline') this.terminal.decline(id)
        else if (this.terminal.accept(id)) {
          if (game.sound) signed()
        } else this.kick(target, 'nope')
        break
      }
      case 'home': {
        const { berth } = this
        game.setHome(this.port, arg, this.port.home(arg) === berth ? null : berth)
        break
      }
      case 'first': {
        const { berth } = this
        game.setFirst(this.port, this.port.first === berth ? null : berth)
        break
      }
      case 'move': {
        const { berth } = this
        if (game.moveCrane(this.port, berth, Number(arg))) this.paid(target, game.movePrice, target)
        else this.kick(target, 'nope')
        break
      }
      case 'deal': this.deal(arg, target); break
      case 'port': this.hooks.travel(Number(arg)); break
      case 'expand': this.expand(target, Number(arg)); break
      case 'begin':
        el('#start').hidden = true
        this.hooks.begin(game.ports[Number(arg)])
        break
      case 'zoom': this.hooks.zoom(Number(arg)); break
      case 'menu': this.showMenu(!!el('#menu').hidden); break
      case 'slide': {
        const { row } = this
        row?.scrollBy({ left: Number(arg) * (row.clientWidth - 60), behavior: 'smooth' })
        break
      }
      case 'choice': this.events.choose(Number(arg)); break
      case 'quiet': game.quiet = !game.quiet; game.save(); break
      case 'god': game.god = !game.god; game.save(); break
      case 'speed':
        game.speed = Number(arg)
        this.reached = game.speed
        this.refresh()
        break
      case 'sound':
        game.sound = !game.sound
        game.save()
        if (game.sound) purchase()
        break
      case 'reset':
        if (performance.now() < this.resetArmed) {
          game.persist = false
          Game.reset()
          location.reload()
        }
        this.resetArmed = performance.now() + 4000
        break
      case 'quit': window.close(); break
    }
    this.refresh()
  }

  private paid(button: HTMLElement, price: Price, card: HTMLElement): void {
    // In god mode nothing was spent, so nothing is shown leaving the counters.
    if (!this.game.god) {
      this.fx.spend(button.getBoundingClientRect(), price.cash)
      this.kick(el('#cash'), 'spent')
      if (price.permits) this.kick(el('#permits'), 'spent')
      if (price.crews) this.kick(el('#crews'), 'spent')
    }
    this.kick(card, 'bought')
    if (this.game.sound) purchase()
  }

  private buy(button: HTMLElement): void {
    const { game, port } = this
    const card = button.closest<HTMLElement>('.card')!
    const offer = this.offerOf(card)
    if (!game.canBuy(port, offer.id, offer.at)) {
      if (port.level(offer) < port.max(offer)) this.kick(button, 'nope')
      return
    }
    const price = game.price(port, offer.id)
    const rank = port.townRank
    game.buy(port, offer.id, offer.at)
    this.paid(button, price, card)
    if (port.townRank > rank) {
      this.events.announce(`${port.def.name}'s town has grown: ${TOWN_RANKS[port.townRank].name}. The council sends a permit.`)
      this.granted()
    }
    // What was a site or a plot is now a berth or a block, with different things on offer.
    if (this.picked?.kind === 'site') this.pick({ kind: 'berth', berth: this.picked.berth })
    else if (this.picked?.kind === 'plot') this.pick({ kind: 'block', block: this.picked.block })
  }

  // A harbour's card: buys it if it is on sale, and goes there if it is the player's already.
  private expand(button: HTMLElement, index: number): void {
    const sale = this.game.ports[index]
    if (sale.owned) return this.hooks.travel(index)
    if (!this.game.expand(sale)) return this.kick(button, 'nope')
    // Paid by the company, so nothing leaves the port's own counter.
    if (!this.game.god) this.kick(el('#company'), 'spent')
    this.kick(button.closest<HTMLElement>('.card')!, 'bought')
    if (this.game.sound) purchase()
    this.hooks.opened(sale)
  }

  // A ship left on time and the council stamped the record.
  stamped(): void {
    this.kick(el('#permits'), 'bump')
  }

  // A stamp is on its way: the permits come out to meet it.
  stamping(): void {
    this.stampsUntil = performance.now() + 4500
    el('#permits').hidden = false
  }

  // Enough stamps for a permit.
  granted(): void {
    this.events.announce('The council has granted a permit.')
    if (this.game.sound) signed()
  }

  private deal(id: string, button: HTMLElement): void {
    const { game, port } = this
    if (port.contracts.includes(id)) {
      game.cancel(port, id)
    } else if (port.canSign(id)) {
      game.sign(port, id)
      this.kick(button.closest<HTMLElement>('.deal')!, 'bought')
      if (game.sound) signed()
    } else {
      this.kick(button, 'nope')
    }
  }

  // How far the game got in a frame while running fast, smoothed over about a second.
  pace(played: number, elapsed: number): void {
    this.reached += (played / elapsed - this.reached) * Math.min(1, elapsed)
  }

  // Runs every drawn frame: the cash counter rolls towards the balance.
  frame(dt: number): void {
    const target = this.game.money - this.fx.inFlight
    const gap = target - this.shown
    this.shown = Math.abs(gap) < 0.6 ? target : this.shown + gap * (1 - Math.exp(-dt * (gap < 0 ? 12 : 8)))
    // Nobody reads figures that change with every picture, and each change has the row they are in painted again.
    this.turned += dt
    if (this.turned < COUNTER) return
    this.turned = 0
    this.put(el('#money'), this.game.god ? '∞' : dollars(this.shown))
  }

  refresh(): void {
    this.hud()
    const { section, port } = this
    if (section === 'build') this.updateBuild()
    if (section === 'build' || section === 'town' || section === 'goods') for (const card of all('#side section.on .page.on .card[data-up]')) this.updateCard(card)
    if (section === 'goods') {
      // What share of the boxes is of each kind: whatever is not one of the better goods is ordinary.
      const of = (id: string) => (id === 'wares' ? (WARE_SHARE * (port.trade.in.length + port.trade.out.length)) / 2 : (port.share(id as GoodsId, 'in') + port.share(id as GoodsId, 'out')) / 2)
      const share = (id: string) => Math.round((id ? of(id) : 1 - of('wares') - GOODS.reduce((sum, u) => sum + of(u.id), 0)) * 1000) / 10
      for (const card of all('.card[data-ware]')) this.updateWare(card)
      for (const tile of all('[data-mix]')) {
        const percent = share(tile.dataset.mix!)
        this.put(el('b', tile), `${percent}%`)
        tile.classList.toggle('none', percent === 0)
      }
    }
    if (section === 'berth') this.updateBerth()
    if (section === 'crew') this.updateCrew()
    if (section === 'ships') this.updateShips()
    if (section === 'port') this.updatePort()
    this.says()
    this.bubble()
    this.rowEnds()
    this.eventCard()
    this.toast()
  }

  // How this harbour's own rule stands right now: the tide, a typhoon on its way, the rush on the road.
  // Says whether it has one.
  private local(): boolean {
    const { port, terminal } = this
    const rules = port.def.rules
    const chip = el('#local')
    const live = rules?.tide ?? rules?.typhoon ?? rules?.rush
    if (!rules || !live) return false
    chip.title = `${rules.name}. ${rules.text}`
    const meter = el('.meter', chip)
    meter.hidden = !rules.tide
    let warn = false
    if (rules.tide) {
      const turn = terminal.tideTurn!
      const bound = terminal.tideBound.map((size) => CLASSES[size].name)
      warn = !turn.open && bound.length > 0
      el('i', meter).style.width = `${Math.round(((terminal.tide + 1) / 2) * 100)}%`
      this.put(el('.cap', chip), 'Tide')
      this.put(el('b', chip), `${turn.open ? 'High' : 'Low'} ${clock(turn.turns)}`)
      chip.title += bound.length ? ` Waiting for it now: ${bound.join(', ')} ships.` : ' No ship here is deep enough to wait for it.'
    } else if (rules.typhoon) {
      const signal = terminal.signal
      warn = signal !== null || terminal.typhoon
      this.put(el('.cap', chip), 'Typhoon')
      this.put(el('b', chip), terminal.typhoon ? 'Overhead' : signal !== null ? clock(signal) : 'None')
    } else {
      warn = terminal.rush
      this.put(el('.cap', chip), 'Road')
      this.put(el('b', chip), terminal.rush ? 'Rush hour' : 'Clear')
    }
    chip.classList.toggle('warn', warn)
    return true
  }

  // ---------------------------------------------------------------- what wants attention

  // Where the port's own advice sends the player: the folder that holds the answer, what to say there, and whether
  // it is trouble or only room to improve.
  private advice(): { tab: Tab; folder: string; text: string; bad: boolean } | null {
    const { cause, stage, act, text } = this.terminal.diagnosis()
    if (act === 'wait') return null
    if (act === 'crew') return { tab: 'crew', folder: 'hall', text, bad: true }
    const bad = cause !== null
    if (cause === 'tractors') return { tab: 'build', folder: 'tractors', text, bad }
    return stage ? { tab: 'build', folder: LINKS[stage], text, bad } : { tab: 'ships', folder: 'lines', text, bad }
  }

  // Everything in a folder that could be bought or taken on now, each step of it named once.
  private offers(tab: Tab, { id, sells, founds, deals }: Folder): string[] {
    const { game, port, terminal } = this
    const keys = (sells ?? []).filter((upgrade) => game.canBuy(port, upgrade)).map((upgrade) => `${upgrade}${port.levels[upgrade]}`)
    if (founds) keys.push(...YARDS.filter((works) => game.canFound(port, works)))
    if (deals) keys.push(...WARES.filter((ware) => !port.trade.owned.includes(ware.id) && !port.wareNeeds(ware) && this.affordable(game.licencePrice(port, ware))).map((ware) => ware.id))
    if (tab === 'crew') {
      if (id === 'hall') keys.push(...(port.vacancies().length ? port.applicants.map((worker) => `hire${worker.id}`) : []))
      else keys.push(...port.workers.filter((worker) => worker.post?.trade === id && promotable(worker)).map((worker) => `up${worker.id}.${worker.grade}`))
    }
    if (tab === 'ships') {
      if (id === 'rush' && terminal.urgent) keys.push(`rush${terminal.urgent.until}`)
      if (id === 'asking') keys.push(...terminal.requests.map((request) => `ask${request.id}`))
      if (id === 'lines') keys.push(...port.def.contracts.filter((c) => port.canSign(c.id)).map((c) => `line${c.id}`))
    }
    if (id === 'harbours') keys.push(...game.onSale.filter((sale) => game.canExpand(sale)).map((sale) => `port${sale.def.id}`))
    return keys.map((key) => (id === 'harbours' ? key : `${port.def.id}:${key}`))
  }

  // Yellow dots lead to something new to buy or take on, a red one to the slowest link in the port.
  private marks(): void {
    const { tab, section } = this
    const advice = this.advice()
    const news = new Set<string>()
    for (const { id } of TABS) {
      for (const folder of this.folders(id)) {
        const offers = this.offers(id, folder)
        if (section === id && folder.id === this.at[id]) for (const key of offers) this.seen.add(key)
        if (offers.some((key) => !this.seen.has(key))) news.add(`${id}/${folder.id}`).add(id)
      }
    }
    if (city.here) {
      news.delete('town')
      if (city.refresh()) news.add('town')
    }
    for (const button of all('.tab')) {
      const id = button.dataset.arg!
      button.classList.toggle('slow', advice !== null && advice.bad && advice.tab === id)
      button.classList.toggle('news', news.has(id))
    }
    for (const button of all('#side .folder')) {
      const id = button.dataset.arg!
      button.classList.toggle('slow', section === tab && advice !== null && advice.bad && advice.tab === tab && advice.folder === id)
      button.classList.toggle('news', section === tab && news.has(`${tab}/${id}`))
    }
  }

  private hud(): void {
    const { game, port, terminal, tab } = this
    el('.ports').hidden = game.owned.length < 2
    all('.port').forEach((button, i) => {
      const other = game.ports[i]
      button.classList.toggle('on', other === port)
      button.hidden = !other.owned
      // A port out of sight flags trouble: a queue offshore, or a decision waiting there.
      const waiting = this.hooks.waiting(other)
      button.classList.toggle('alarm', other !== port && (waiting >= 3 || this.events.current?.port === other))
    })

    const halt = el('#halt')
    halt.hidden = !terminal.held
    halt.title = halt.hidden ? '' : terminal.diagnosis().text

    const waiting = terminal.waiting
    all('#queue .fleet i').forEach((ship, i) => ship.classList.toggle('on', i < waiting))
    el('#queue').classList.toggle('warn', waiting >= 3)

    const fill = Math.round(terminal.yardFill * 100)
    el('#yard .meter i').style.width = `${fill}%`
    this.put(el('#yard b'), `${fill}%`)
    el('#yard').classList.toggle('warn', fill >= 85)

    const reliability = Math.round(port.reliability)
    const level = reliability < 60 ? 'signalRed' : reliability < 80 ? 'amber' : 'green'
    el('#reliability .ring').style.cssText = `--v: ${reliability}%; --tone: var(--c-${level})`
    this.put(el('#reliability b'), `${reliability}%`)
    el('#reliability').classList.toggle('warn', reliability < 60)

    if (port.streak !== this.run) this.kick(el('#run'), port.streak > this.run ? 'bump' : 'spent')
    this.run = port.streak
    this.put(el('#run b'), String(port.streak))
    this.put(el('#run small'), port.run ? `+${Math.round(port.run * 100)}%` : '')

    // What the port has cleared a minute, over the last couple of minutes of play.
    const sum = port.net
    this.takings.push({ at: game.time, sum })
    while (this.takings.length > 2 && game.time - this.takings[1].at >= RATE_SPAN) this.takings.shift()
    const since = this.takings[0]
    const span = game.time - since.at
    const rate = span >= 20 ? ((sum - since.sum) / span) * 60 : null
    this.put(el('#rate'), rate === null ? '' : `${rate < -0.5 ? '' : '+'}${dollars(rate)} a min`)
    el('#rate').classList.toggle('down', rate !== null && rate < -0.5)

    // A rush job shows wherever the player is: the offer, and then the time she has left.
    const rush = el('#rush')
    const call = terminal.urgent?.call ?? terminal.dash?.call
    const running = terminal.dash
    if (rush.hidden && call) this.kick(rush, 'bump')
    rush.hidden = !call
    if (call) {
      this.put(el('b', rush), running ? (running.left > 0 ? clock(running.left) : 'Late') : `Rush ×${call.urgent!.times}`)
      this.put(el('small', rush), running ? `${running.landed}/${call.unload}` : brief(call.urgent!.pay))
      rush.classList.toggle('warn', running !== null && running.left < 30)
      rush.title = running ? 'A rush job is under way: the time she has left, and her boxes ashore.' : 'A ship offers a rush job. Press to see it.'
    }

    el('#speed').hidden = game.speed === 1
    this.put(el('#speed b'), `${Math.round(this.reached)}×`)
    this.put(el('#permits b'), game.god ? '∞' : String(game.permits))
    all('#permits .stamps i').forEach((stamp, i) => stamp.classList.toggle('on', i < port.stamps))
    this.put(el('#company b'), game.god ? '∞' : dollars(game.company))
    this.put(el('#crews b'), game.god ? '∞' : String(port.crews))
    const full = port.crews >= CREW_POOL
    el('#crews .ring').style.cssText = `--v: ${full ? 100 : port.training * 100}%; --tone: var(--c-${full ? 'green' : 'amber'})`

    const local = this.local()
    for (const chip of all('#hud .chip:not(#cash, #speed, #rush, #halt)')) {
      const wanted = tab !== null && (chip.dataset.with ?? '').split(' ').includes(tab)
      chip.hidden = !chip.classList.contains('warn') && !(wanted && (chip.id !== 'local' || local))
        && !(chip.id === 'permits' && performance.now() < this.stampsUntil)
    }
    for (const button of all('#corner [data-do=zoom]')) button.setAttribute('aria-disabled', String(!this.hooks.zooms(Number(button.dataset.arg), this.managing)))
    this.updateMenu()
    this.marks()
  }

  private affordable(price: Price): boolean {
    const short = this.game.lacks(price, this.port)
    return !short.cash && !short.permits && !short.crews
  }

  // A block or a berth that was clicked is what its card is for; otherwise the port chooses the place.
  private updateBuild(): void {
    const { picked } = this
    const places: [UpgradeId, number | null][] = [
      ['yardBlock', picked?.kind === 'plot' ? picked.block : null], ['berth', picked?.kind === 'site' ? picked.berth : null],
    ]
    for (const [id, at] of places) {
      const card = el(`section[data-tab=build] .card[data-up=${id}]`)
      if (at === null) delete card.dataset.at
      else card.dataset.at = String(at)
      this.put(el('.name', card), cardName(this.offerOf(card)))
    }
    for (const card of all('section[data-tab=build] .card.found')) this.updateFound(card)
  }

  // Where an offer stands: built out, waiting on something else, affordable, or still being saved for.
  private state(offer: Offer): 'max' | 'locked' | 'can' | 'short' {
    const { game, port } = this
    if (port.needs(offer) !== null) return 'locked'
    if (port.level(offer) >= port.max(offer)) return 'max'
    return this.affordable(game.price(port, offer.id)) ? 'can' : 'short'
  }

  private updateCard(card: HTMLElement): void {
    const { game, port } = this
    const offer = this.offerOf(card)
    const level = port.level(offer)
    const max = port.max(offer)
    const price = game.price(port, offer.id)
    const state = this.state(offer)
    card.dataset.state = state
    card.classList.toggle('focus', this.pinned !== null && same(offer, this.pinned))
    // A mark for every step of a short ladder; a long one is counted.
    this.put(el('.pips', card), max > MAX_PIPS ? `${level + (GIVEN[offer.id] ?? 0)} of ${max + (GIVEN[offer.id] ?? 0)}`
      : '<i class="on"></i>'.repeat(Math.min(level, max)) + '<i></i>'.repeat(Math.max(0, max - level)))
    this.price(el('.buy', card), state, price)
    this.lacksHands(card, state, price)
  }

  // A price button: gold when it can be paid, a filling gauge while saving up, with a seal and the number of
  // permits after the cash.
  private price(button: HTMLElement, state: 'can' | 'short' | 'max' | 'locked', price: Price, also = ''): void {
    button.classList.toggle('gold', state === 'can')
    button.setAttribute('aria-disabled', String(state !== 'can'))
    button.style.setProperty('--have', state === 'short' ? `${Math.min(1, this.port.money / price.cash) * 100}%` : '0%')
    const short = this.game.lacks(price, this.port).permits > 0
    const permits = price.permits ? `<span class="permit${short ? ' lacking' : ''}">${SEAL}${price.permits}</span>` : ''
    this.put(el('.tag', button), state === 'max' ? CHECK : state === 'locked' ? LOCK
      : this.game.god ? 'Free' : `<i class="coin"></i>${(permits ? tight : brief)(price.cash)}${also}${permits}`)
  }

  private updatePort(): void {
    const { game, port, terminal } = this
    const delays = terminal.delays()
    const worst = terminal.diagnosis().cause
    for (const [cause] of DELAYS) {
      const row = el(`.delay[data-cause=${cause}]`)
      row.classList.toggle('worst', cause === worst)
      el('.bar i', row).style.width = `${Math.round(delays[cause] * 100)}%`
    }
    const s = port.stats
    const calls = s.onTime + s.late
    const values: Record<(typeof RECORD)[number][0], string> = {
      boxes: s.boxes.toLocaleString(),
      ships: s.ships.toLocaleString(),
      onTime: calls ? `${Math.round((s.onTime / calls) * 100)}%` : '–',
      diverted: s.diverted.toLocaleString(),
      best: dollars(s.best),
      earned: dollars(s.earned),
      wages: dollars(game.payroll(port)),
      rate: dollars(port.rate * 60),
    }
    for (const [key] of RECORD) this.put(el(`.stat[data-stat=${key}] b`), values[key])

    for (const card of all('.card.harbour')) {
      const sale = game.ports[Number(card.dataset.harbour)]
      const { def } = sale
      const price = game.portPrice(sale)
      const state = sale.owned ? 'max' : game.canExpand(sale) ? 'can' : 'short'
      card.dataset.state = state
      card.classList.toggle('here', sale === port)
      const button = el('.buy', card)
      this.put(el('.pips', card), sale === port ? 'You are here' : sale.owned ? 'Yours' : '')
      button.classList.toggle('gold', state === 'can')
      button.setAttribute('aria-disabled', String(state === 'short'))
      button.style.setProperty('--have', state === 'short' ? `${Math.min(1, game.company / price) * 100}%` : '0%')
      this.put(el('.tag', button), sale.owned ? (sale === port ? CHECK : 'Go') : game.god ? 'Free' : `${FLAG}${brief(price)}`)
      card.dataset.tip = `<b>${def.name}${def.where ? `, ${def.where}` : ''}</b><span>${def.blurb}${def.rules ? ` ${def.rules.name}: ${def.rules.text}` : ''}</span>`
        + (sale.owned ? `<em>${sale === port ? 'You are here' : 'Yours. Press to go there'}</em>` : `<em>${dollars(price)} from the company.</em>`
          + (state === 'short' ? `<strong>Need ${dollars(price - game.company)} more</strong>` : ''))
    }

  }

  private updateMenu(): void {
    const { game } = this
    el('.switch[data-do=quiet]').setAttribute('aria-checked', String(game.quiet))
    for (const button of all('.speeds .pick')) button.setAttribute('aria-pressed', String(Number(button.dataset.arg) === game.speed))
    el('.switch[data-do=god]').setAttribute('aria-checked', String(game.god))
    el('.switch[data-do=sound]').setAttribute('aria-checked', String(game.sound))
    this.put(el('.btn[data-do=reset]'), performance.now() < this.resetArmed ? 'Erase everything?' : 'Start over')
  }

  // What is still missing for a price, or nothing.
  private missing(price: Price): string {
    const short = this.game.lacks(price, this.port)
    const missing = [
      short.cash ? `${dollars(short.cash)} more` : '',
      short.permits ? plural(short.permits, 'more permit') : '',
      short.crews ? `a worker, due in ${clock((1 - this.port.training) * TRAIN_TIME)}` : '',
    ].filter(Boolean)
    return missing.length ? `<strong>Need ${missing.join(' and ')}.</strong>` : ''
  }

  // What an offer does, what the next step changes, and whatever still stands in its way: two lines at most.
  private describe(offer: Offer): string {
    const { game, port } = this
    const u = upgrade(offer.id)
    const needs = port.needs(offer)
    if (needs) return `<strong>${needs}.</strong>`
    const level = port.level(offer)
    if (level >= port.max(offer)) return port.max(offer) === 1 ? 'Already built.' : 'Fully built.'
    const step = `<em>${u.delta(port.levels[offer.id], port.fill(offer.id))}${u.stage === 'Town' ? `, and ${u.effect(level).toLowerCase()}` : ''}.</em>`
    const missing = this.missing(game.price(port, offer.id))
    return missing ? `${step}<br>${missing}` : `${step} ${u.desc}`
  }

  private describeYard(works: Works): string {
    const { game, port } = this
    if (port.levels.berth >= BERTH_X.length - 1) return '<strong>The quay is full. Click a berth to turn it into something else.</strong>'
    const missing = this.missing(game.foundPrice(port, works))
    return `<em>Goes on berth ${port.levels.berth + 2}.</em>${missing ? `<br>${missing}` : ` ${WORKS[works].blurb.split('. ')[0]}.`}`
  }

  // How things stand in the open folder, when there is nothing more pressing to say.
  private facts(): string {
    const { port, terminal, section } = this
    const { levels } = port
    const folder = this.at[section!]
    const cranes = 1 + levels.crane
    switch (`${section}/${folder}`) {
      case 'build/berths': return terminal.diagnosis().act === 'wait' && !terminal.held ? terminal.diagnosis().text
        : `${1 + levels.berth} of ${BERTH_X.length} berths open, deep enough for ${deepest(levels.dredge).name} ships.`
      case 'build/cranes': return `${plural(cranes, 'quay crane')} unloading ships.`
      case 'build/tractors': return `${plural(1 + levels.carrier, 'tractor')} for ${plural(cranes, 'crane')}.`
      case 'build/yard': return `${plural(port.blocks.length, 'block')}, ${Math.round(terminal.yardFill * 100)}% full.`
      case 'build/gate': return `${plural(1 + levels.gate, 'lane')} for trucks.`
      case 'build/docks': return 'Use the next stretch of quay for something other than containers.'
      case 'goods/mix': return `What is in the boxes here. They pay ${boxPays(port)} the ordinary fee.`
      case 'goods/market': return port.trade.owned.length ? `Pick up to ${WARES_AT_ONCE} to take in and ${WARES_AT_ONCE} to send out.`
        : 'Goods that pay well and can go wrong. A licence is for good.'
      case 'goods/goods': return port.worth > 1 ? `Boxes here pay ${boxPays(port)} the ordinary fee.` : 'Better goods pay more for every box.'
      case 'ships/rush': return this.rushSays()
      case 'ships/asking': return terminal.requests.length ? 'Ships with no contract. Let one in, or she goes elsewhere.' : 'Nobody is asking to call just now. One comes by every few minutes.'
      case 'ships/lines': return `Berths ${Math.round(terminal.load * 100)}% busy with ${plural(port.contracts.length, 'line')}.`
      case 'ships/fleet': return this.game.fleet.length ? `${plural(this.game.fleet.length, 'ship')} of your own.` : 'Build a ship of your own: open a shipyard, then click it.'
      case 'port/harbours': return 'New harbours are paid for by the company.'
      case 'port/delays': return 'Where time is being lost right now.'
      case 'port/record': return `${port.def.name} so far.`
      case 'berth/lines': return port.contracts.length ? `Keep a line's ships for berth ${this.berth + 1}.` : 'Sign a shipping line first.'
      case 'berth/turn': return 'Sells what stands here and builds something else.'
      case 'berth/builds': return 'What the slip builds for customers.'
      case 'berth/own': return 'Draw up a ship of your own to trade with.'
    }
    if (section === 'town') {
      const next = TOWN_RANKS[port.townRank + 1]
      return `Ships pay ${townPays(port)}% more.${next ? ` ${plural(next.from - port.townSteps, 'more step')} to ${next.name}, and a permit.` : ''}`
    }
    return section === 'berth' ? `${naming(this.picked!, port)[1]}.` : ''
  }

  private rushSays(): string {
    const { port, terminal } = this
    const call = terminal.urgent?.call
    if (call) {
      const needs = terminal.reckon(call)
      const spare = call.window - needs
      return spare < 0 ? `<strong>She would be late: she needs about ${clock(needs)}.</strong>`
        : `She needs about ${clock(needs)}. ${spare < call.window * 0.15 ? '<strong>It would be close.</strong>' : '<em>There is time.</em>'}`
    }
    if (terminal.dash) return terminal.dash.left > 0 ? 'Get her away in time to be paid.' : '<strong>Out of time.</strong>'
    const needs = !port.levels.berth ? 'Needs a second berth.' : port.reliability < URGENT.trust ? `Needs ${URGENT.trust}% of ships on time.` : ''
    return needs ? `<strong>${needs}</strong> Then ships will offer 3 to 5 times the usual pay.`
      : 'Now and then a ship pays 3 to 5 times the usual to land by the clock.'
  }

  // The one line of words in the panel: the card under the pointer, otherwise the port's advice if this is the
  // folder it is about, otherwise how things stand here.
  private says(): void {
    const { section } = this
    if (!section) return
    const folder = this.folders(section).find(({ id }) => id === this.at[section])!
    const title = section === 'berth' ? naming(this.picked!, this.port)[0] : folder.name
    this.put(el('#side header b'), title)
    this.put(el('#side header small'), section === 'berth' ? folder.name : section === 'town' ? TOWN_RANKS[this.port.townRank].name : '')
    const advice = this.advice()
    const here = advice !== null && advice.tab === section && advice.folder === folder.id
    const line = el('#side .says')
    this.put(line, this.founding ? this.describeYard(this.founding) : this.focus ? this.describe(this.focus)
      : !here ? this.facts() : advice.bad ? `<strong>${advice.text}</strong>` : advice.text)
    line.hidden = line.textContent === ''
  }

  private eventCard(): void {
    const card = el('#event')
    // Too quick to read, let alone answer.
    const event = this.game.speed < 50 ? this.events.current : null
    card.hidden = !event
    if (!event) {
      this.eventKey = ''
      return
    }
    if (this.eventKey !== event.title) {
      this.eventKey = event.title
      // With more than one port, say which one it is about.
      const where = this.game.owned.length > 1 ? `<small>${event.port.def.name}</small>` : ''
      if (this.alerts && this.game.speed === 1) {
        if (this.game.sound) chime()
        notify(event.title, event.body)
      }
      card.innerHTML = `${where}<h2>${event.title}</h2><p>${event.body}</p>
        <div class="choices">${event.choices.map((c, i) => `
          <button class="btn choice" data-do="choice" data-arg="${i}">
            <b>${c.label}${i === event.fallback ? '<em>If ignored</em>' : ''}</b><span>${c.hint}</span>
          </button>`).join('')}</div>
        <div class="fuse"><i></i></div>`
    }
    const left = Math.max(0, (this.events.expires - this.game.time) / event.deadline)
    el('.fuse i', card).style.width = `${left * 100}%`
  }

  private toast(): void {
    const text = this.events.lastOutcome
    if (text !== this.outcome) {
      this.outcome = text
      this.toastUntil = performance.now() + 9000
      el('#toast').textContent = text
    }
    el('#toast').hidden = !text || performance.now() > this.toastUntil
  }
}
