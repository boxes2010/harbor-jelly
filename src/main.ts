import * as THREE from 'three/webgpu'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { builtinAOContext, float, mix, mrt, normalView, pass, perspectiveDepthToViewZ, positionView, screenUV, smoothstep, uniform } from 'three/tsl'
import { Fx, WINDFALL } from './fx'
import { buildHarbor, countryOf, type Harbor } from './harbor'
import { Loading } from './loading'
import { fleetOf, movers, walkingCat } from './rehearsal'
import { artOf, type Art } from './malaga/art'
import { BLOCK, TERMINAL_X0, TERMINAL_X1, discard, smooth } from './kit'
import { Life } from './life'
import { Events } from './sim/events'
import { WARES, type WareId } from './sim/wares'
import { GOODS, Game, HULL_PAINTS, TOWN, UPGRADES, type GoodsId, type Port, type TownId, type Works } from './sim/game'
import { PICTURES, Quiet, type Scene } from './sim/quiet'
import type { Call } from './sim/ship'
import { Terminal, type Target } from './sim/terminal'
import { payout, ready, windfall } from './sound'
import { hourAt } from './sim/clock'
import { Sky, WEATHERS, forecast, type WeatherName, hurry } from './sky'
import { Perf } from './perf'
import { Crowd, STAND_IN } from './crowd'
import { Sharpness } from './sharpness'
import { SMALL } from './gleam'
import { BANK } from './seabed'
import { ribs } from './models/crate'
import { sharedly, unsettle } from './steady'
import { LIGHT } from './style'
import { PANEL, UI, type Look } from './ui'
import { forgetShores } from './shore'
import { Water } from './water'
import { city } from './city'
import { Folk, type Stray } from './folk'
import { stroller } from './malaga/cats'
import { CAT_SIZE, townLevel, townSteps } from './models/town'
import { GROUND_Y, ROAD } from './sim/layout'
import { random } from './sim/random'
import { YARD_SIZE, blockCenter } from './sim/yard'
import { CATS, LEVELS, LEVEL_KINDS, SIGHTS, SIGHT_STAGES, thing } from './sim/city'
import './matte'
import { ahead, owed as brewing, paints } from './ready'

const FRAME = 1 / 30
// The game itself always goes on in steps of this length, in sight or out of it, at any speed and however many pictures a machine manages. So
// from one save, with the same things bought at the same steps, it plays out the same.
const STEP = FRAME
// Running fast: the milliseconds of each frame it may take, and between saves.
const BUDGET = 36
const SAVE_GAP = 2000
// The view the game opens on. From there the player drags it anywhere and zooms from one worker to the whole port. While the
// panel is open the camera goes to whatever the open folder is about.
const VIEW = { width: 15, margin: 0.4, height: 2.3, fov: 12, pitch: 0.42, y: 0.16, z: -0.08, up: 0.45 }
// How far back from what it looks at the camera stands, for each unit of height it takes in.
const BACK = 1 / (2 * Math.tan(THREE.MathUtils.degToRad(VIEW.fov / 2)))
const WEST = BLOCK.x0 - VIEW.margin
const FULL_WIDTH = BLOCK.x1 - BLOCK.x0 + VIEW.margin * 2
const WIPE_HALF = 300
// How many ports keep their scenery: the one on screen and the last one visited.
const DRESSED = 2
// How many of the last ports keep the country round them, which is lighter but slow to make.
const REMEMBERED = 5
// How many seconds of work a port gets behind the sheet as it is opened, so that its machines are about when the sheet lifts.
const REHEARSAL = 20
// While nobody can see the strip the game goes on without pictures, this often (in milliseconds) and for this long at most each time.
const UNSEEN = { every: 250, budget: 150 }
const params = new URLSearchParams(location.search)
// ?zoom=<n> brings the close view n times nearer, for looking at models.
const zoom = Number(params.get('zoom') ?? 1)
VIEW.width /= zoom
VIEW.height /= zoom

// Everything below that says `await loading.next` is done while the loading screen is up, and is what takes the time.
const loading = new Loading()
await loading.next('Waking up the harbour', 0.03)

const renderer = new THREE.WebGPURenderer({
  antialias: true, trackTimestamp: params.has('perf'),
  // ?gpu=low|high asks for one of a laptop's two graphics cards.
  powerPreference: params.has('gpu') ? (params.get('gpu') === 'low' ? 'low-power' : 'high-performance') : undefined,
})
// ?sharp=<share> holds the sharpness of the picture at that share of the screen's own.
const sharpness = new Sharpness(renderer, () => resize(), params.has('sharp') ? Number(params.get('sharp')) : null)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
renderer.toneMapping = THREE.NeutralToneMapping
document.body.prepend(renderer.domElement)
await renderer.init()

const scene = new THREE.Scene()
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = LIGHT.environmentIntensity
// The shader that makes smaller copies of a picture (a ship's name, a number on the quay) is one the library waits for: it is had first.
{
  const small = document.createElement('canvas')
  small.width = small.height = 4
  small.getContext('2d')!.fillRect(0, 0, 4, 4)
  const texture = new THREE.CanvasTexture(small)
  texture.colorSpace = THREE.SRGBColorSpace
  renderer.initTexture(texture)
}
ahead(renderer)

const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.3, 400)
// Where the player has taken the view: along the quay, and up or down the picture, both in world units. Nothing else ever moves it.
// Then how far they have dragged away from where an open folder looks.
const view = { x: 0, up: VIEW.up }
const pan = { x: 0, up: 0 }
let looking = ''
// How many steps the player has zoomed in, or out if it is below nothing: on their own view, which goes out as far as the whole
// port, and on what an open folder looks at. The latter starts afresh with each folder.
const ZOOM = { step: 1.5, most: 4, out: 2 }
let near = 0
let nearer = 0
// Where the camera is now: the middle of the picture, how far it is moved up, and the height it takes in.
const cam = { x: 0, up: VIEW.up, tall: VIEW.height }
// The lowest and the highest that any view reaches. The whole port just fills it.
const REACH = { low: -2.42, high: 3.1 }
// What the close view really shows: a very wide window sees more than the nominal width, and a narrow one less, or
// everything in it would be tiny.
const closeHeight = () => Math.max(VIEW.height, Math.min(VIEW.width / camera.aspect, 2.7 / zoom))
const fullHeight = () => Math.max(FULL_WIDTH / camera.aspect, VIEW.height)
// The furthest out the player's own view goes, in steps.
const furthest = () => Math.min(0, Math.log(closeHeight() / fullHeight()) / Math.log(ZOOM.step))
const clamp = (x: number, from: number, to: number) => Math.min(Math.max(from, to), Math.max(from, x))
const level = (up: number, tall: number) => (tall >= REACH.high - REACH.low ? REACH.low + tall / 2 : clamp(up, REACH.low + tall / 2, REACH.high - tall / 2))
interface Frame { x: number; up: number; tall: number }
// Where the camera belongs: at the open folder's subject, in the part of the strip that the panel leaves clear, or
// else wherever the player has put it.
function goal(look: Look | null): Frame {
  const { aspect } = camera
  if (look) {
    if (look.key !== looking) pan.x = pan.up = nearer = 0
    looking = look.key
    const tall = Math.min(fullHeight(), look.tall / ZOOM.step ** nearer)
    const wide = tall * aspect
    const covered = (PANEL / window.innerWidth) * wide
    const from = WEST + wide / 2 - covered
    const to = Math.max(from, WEST + FULL_WIDTH - wide / 2)
    const at = look.x - covered / 2
    pan.x = clamp(pan.x, from - clamp(at, from, to), to - clamp(at, from, to))
    const up = -look.shift * look.tall
    pan.up = level(up + pan.up, tall) - up
    return { x: clamp(at, from, to) + pan.x, up: up + pan.up, tall }
  }
  looking = ''
  const out = furthest()
  near = game.wide ? out : clamp(near, out, ZOOM.most)
  const tall = closeHeight() / ZOOM.step ** near
  const half = (tall * aspect) / 2
  view.x = half * 2 >= FULL_WIDTH - 1e-6 ? WEST + FULL_WIDTH / 2 : clamp(view.x, WEST + half, WEST + FULL_WIDTH - half)
  view.up = level(view.up, tall)
  return { x: view.x, up: view.up, tall }
}
// The camera always looks the same way and is only ever moved: along the quay, up and down the picture, nearer and further off.
function aim(): void {
  camera.aspect = window.innerWidth / window.innerHeight
  const distance = cam.tall * BACK
  const [sin, cos] = [Math.sin(VIEW.pitch), Math.cos(VIEW.pitch)]
  const [y, z] = [VIEW.y + cam.up * cos, VIEW.z - cam.up * sin]
  camera.position.set(cam.x, y + sin * distance, z + cos * distance)
  camera.lookAt(cam.x, y, z)
  camera.updateProjectionMatrix()
  ribs(cam.tall / (window.innerHeight * renderer.getPixelRatio()))
}
// Whether the lower edge of the picture takes in what stands so high at such a depth.
const edge = new THREE.Vector3()
function overlooks(z: number, high: number): boolean {
  edge.set(0, -1, 0.5).unproject(camera).sub(camera.position)
  return camera.position.z + (edge.z * (high - camera.position.y)) / edge.y > z
}
function resize(): void {
  // The strip may have been moved to another screen.
  sharpness.apply()
  renderer.setSize(window.innerWidth, window.innerHeight)
  unsettle()
  aim()
}
window.addEventListener('resize', resize)
resize()

const sky = new Sky(scene, camera)
scene.matrixWorldAutoUpdate = false

// Dev switches: ?fresh ignores the save, ?money=N, ?events for frequent events, ?speed=N, ?ff=seconds,
// ?panel=build, ?levels=max, ?ports=2 owns every port, ?port=1 starts on the second one, ?wide shows the whole
// port, ?x=-6 starts the close view there.
const fresh = params.has('fresh')
const game = fresh ? new Game() : Game.load()
game.persist = !fresh
// ?company=<n> fills the company's purse, and ?start shows the choice of a first harbour, which ?fresh skips.
if (params.has('company')) game.company = Number(params.get('company'))
if (fresh) game.begun = !params.has('start')
if (params.has('god')) game.god = true
if (params.has('ports')) for (const port of game.ports) port.owned = true
// ?port takes a number or a port's id, and owns that port if need be.
const wanted = game.ports.findIndex((port, i) => params.get('port') === port.def.id || params.get('port') === String(i))
if (wanted >= 0) {
  game.ports[wanted].owned = true
  game.active = wanted
}
if (params.has('money')) game.money = Number(params.get('money'))
if (params.has('permits')) game.permits = Number(params.get('permits'))
if (params.get('levels') === 'max') {
  for (const port of game.owned) {
    port.levels.berth = 1
    for (const u of UPGRADES) port.levels[u.id] = port.maxLevel(u.id)
    port.contracts = port.def.contracts.map((c) => c.id)
  }
}
// ?homes=asiaeu@1,transpac@2 keeps those lines' ships for those berths, ?first=1 gives a berth first call on tractors.
for (const pair of params.get('homes')?.split(',') ?? []) game.port.homes[pair.split('@')[0]] = Number(pair.split('@')[1])
if (params.has('first')) game.port.first = Number(params.get('first'))
// ?yards=shipyard,repair,navy opens the next stretches of quay as those yards; ?gangs=3 gives each that many gangs.
for (const works of params.get('yards')?.split(',') ?? []) if (game.port.levels.berth < 3) game.port.found(works as Works)
if (params.has('gangs')) game.port.gangs = game.port.gangs.map((n) => (n ? Number(params.get('gangs')) : 0))
// ?fleet=2 gives the port on screen that many ships of its own, due in from sea one after another.
for (let k = 0; k < Number(params.get('fleet') ?? 0); k++) {
  const size = game.port.levels.dredge && k % 2 ? 'panamax' : 'feeder'
  game.commission(game.port, { name: '', hull: HULL_PAINTS[k % HULL_PAINTS.length], size, engine: 1, fit: 'goods' }).due = 5 + k * 40
}
// ?cranes=3,2,1 stands that many quay cranes at each berth in turn.
if (params.has('cranes')) {
  const cranes = params.get('cranes')!.split(',').map(Number)
  game.port.cranes = game.port.cranes.map((_, berth) => cranes[berth] ?? 0)
  game.port.levels.crane = cranes.reduce((sum, n) => sum + n, 0) - 1
}
// ?town=<n> takes every place in the town that many steps, or as far as it goes.
// ?wares=peaches,coffee deals in those of the market's goods, both ways.
if (params.has('wares')) {
  const ids = params.get('wares')!.split(',').filter((id): id is WareId => WARES.some((ware) => ware.id === id))
  Object.assign(game.port.trade, { owned: [...ids], in: ids.slice(0, 2), out: ids.slice(-2) })
}
// ?goods=<n> does the same for the goods yard.
if (params.has('goods')) for (const { id, max } of GOODS) game.port.levels[id] = Math.min(max, Number(params.get('goods')))
if (params.has('town')) for (const { id, max } of TOWN) game.port.levels[id] = Math.min(max, Number(params.get('town')))
// Where the town has designs of its own it takes levels, and from ?town=8 the sights and the cats too.
if (params.has('town') && game.port.city) {
  const n = Number(params.get('town'))
  for (const kind of LEVEL_KINDS) game.port.city.levels[kind] = Math.max(1, Math.min(LEVELS[kind].max, n))
  if (n >= 8) {
    SIGHTS.forEach(({ id }, k) => game.port.city!.things.push(thing('sights', k, id, SIGHT_STAGES)))
    CATS.forEach((id, k) => game.port.city!.things.push(thing('cats', k, id)))
  }
}
if (params.has('wide')) game.wide = true
if (params.has('x')) view.x = Number(params.get('x'))
// ?up=<n> looks that much further up the picture than usual, or down.
if (params.has('up')) view.up += Number(params.get('up'))

const fx = new Fx(camera, document.getElementById('fx')!, document.getElementById('spent')!, document.getElementById('hud')!, () => document.querySelector<HTMLElement>('#cash .coin')!)

// Every port the player runs is a whole diorama of its own. All of them keep working; one is on screen.
interface World {
  port: Port
  root: THREE.Group
  water: Water
  life: Life
  art: Art | null
  // Everything that only stands there. Null while the port is out of sight, for it is by far the heaviest part.
  harbor: Harbor | null
  // The working port. Only the one on screen has it; the others are no more than numbers (`quiet`).
  terminal: Terminal | null
  // What is drawn many at a time: the machines, the trucks on the road (which are cut off at the tunnel) and the gulls.
  crowds: Crowd[]
  // The town and the goods yard as they were last drawn.
  grown: Record<TownId | GoodsId, number>
}
type Working = World & { terminal: Terminal }
const worlds: World[] = []
const folk = new Folk()
scene.add(folk.group)

// Every other port the player owns: what it earns, and how it is likely to look (`sim/quiet.ts`).
const quiet = new Map<Port, Quiet>()
// Which of its likely pictures a port opens on next.
let visits = Math.floor(random() * PICTURES)

function hush(port: Port, left?: Scene): void {
  const rest = new Quiet(game, port, left)
  rest.onPermit = () => fx.enabled && ui.granted()
  quiet.set(port, rest)
}

// The place itself, with nobody at work there yet.
function open(port: Port): World {
  const art = artOf(port.def.id)
  const water = new Water(art?.water)
  const life = new Life(art)
  const root = new THREE.Group()
  root.add(water.mesh, life.group)
  const world: World = { port, root, water, life, art, harbor: null, terminal: null, crowds: [new Crowd(life.group)], grown: { ...port.scenery } }
  worlds.push(world)
  return world
}
// Puts a port to work where its numbers say it is likely to be.
function staff(world: World): void {
  if (world.terminal) return
  const { port, water, root } = world
  const terminal = new Terminal(game, port, water, quiet.get(port)?.scene(visits++))
  quiet.delete(port)
  const onScreen = () => fx.enabled && game.port === port
  terminal.onPay = (at, amount) => onScreen() && fx.earn(at, amount)
  terminal.onLoss = (at, amount) => onScreen() && fx.dropped(at, amount)
  terminal.onBuilt = (at) => onScreen() && fx.ring(at)
  terminal.onPayday = (at, amount) => onScreen() && fx.payday(at, amount)
  terminal.onVoyage = (at, cost) => onScreen() && fx.payday(at, cost, 'voyage')
  terminal.onDeparture = (at, bonus, onTime, permit, note) => {
    // A permit is news wherever it was earned; the rest is only shown for the port on screen.
    if (permit && fx.enabled) ui.granted()
    if (!onScreen()) return
    if (!onTime) return fx.late(at, Math.max(0, -bonus), note || undefined)
    // One of the player's own ships earns her freight box by box and no bonus on leaving.
    if (bonus > 0) fx.earn(at, bonus, note)
    ui.stamping()
    fx.stamp(at, document.getElementById('permits')!, () => ui.stamped())
    if (game.sound && bonus > 0) (bonus >= WINDFALL ? windfall : payout)()
  }
  if (port.stats.boxes) terminal.rehearse(REHEARSAL)
  root.add(terminal.group)
  world.terminal = terminal
  world.crowds.push(...[terminal.group, terminal.roadside].map((group) => new Crowd(group)))
}
// Everyone goes home: what is left of the port is its numbers.
function dismiss(world: World): void {
  const { terminal } = world
  if (!terminal) return
  if (game.owned.includes(world.port)) hush(world.port, terminal.leave())
  for (const crowd of world.crowds.splice(1)) crowd.dispose()
  terminal.dispose()
  world.terminal = null
}

const worldOf = (port: Port) => worlds.find((world) => world.port === port)! as Working
// The last ports visited, the latest first.
let lately: World[] = []
function dress(world: World): void {
  if (world.harbor) return
  const harbor = buildHarbor(world.port.def)
  world.grown = { ...world.port.scenery }
  harbor.town.grow(world.grown)
  world.root.add(harbor.group)
  world.harbor = harbor
}
function strip(world: World): void {
  if (!world.harbor) return
  discard(world.harbor.group)
  world.harbor = null
  if (world.port.city) city.leave()
}
// The others are taken out of the scene altogether, or finding out where everything in them stands would take longer than
// drawing the one that is shown.
function show(): void {
  for (const world of worlds) if (world.port !== game.port) dismiss(world)
  const here = worlds.find(({ port }) => port === game.port) ?? open(game.port)
  dress(here)
  staff(here)
  const { town } = here.harbor!
  here.terminal!.townPart = (place, step) => town.part(place, step)
  lately = [here, ...lately.filter((world) => world !== here)].slice(0, REMEMBERED)
  for (const world of worlds) if (!lately.slice(0, DRESSED).includes(world)) strip(world)
  forgetShores(lately.map(({ port }) => port.def.look))
  sky.forget(lately.map(({ port, art }) => art ?? port.def.look))
  for (const world of [...worlds]) {
    if (world === here) scene.add(world.root)
    else if (lately.includes(world)) world.root.removeFromParent()
    else {
      discard(world.root)
      worlds.splice(worlds.indexOf(world), 1)
    }
  }
  folk.leave()
  still(false)
  if (!fresh) localStorage.setItem(LATELY, lately.map(({ port }) => port.def.id).join())
}
// Leaves out what is only for the eye, while the game races.
function still(racing: boolean): void {
  const { water, terminal } = worldOf(game.port)
  water.calm = terminal.hasty = racing
}

// The ports the player was at last, by name, so that those are got ready behind the loading screen.
const LATELY = 'harbor-jelly-lately'
const before = fresh ? [] : (localStorage.getItem(LATELY) ?? '').split(',')
const recent = (port: Port) => (before.includes(port.def.id) ? before.indexOf(port.def.id) : before.length)

for (const [k, port] of game.owned.entries()) {
  if (k === 0) await loading.next('Calling in the crews', 0.08)
  hush(port)
}
{
  const others = game.owned.filter((port) => port !== game.port && before.includes(port.def.id)).sort((a, b) => recent(a) - recent(b))
  lately = [game.port, ...others].slice(0, REMEMBERED).map(open)
  for (const [k, { port, art }] of lately.entries()) {
    await loading.next(`Laying out the land round ${port.def.name}`, 0.15 + (0.2 * k) / lately.length)
    countryOf(port.def)
    await loading.next(`Laying out the land round ${port.def.name}`, 0.15 + (0.2 * (k + 0.5)) / lately.length)
    sky.prepare(port.def.look, art)
  }
  for (const [k, world] of lately.slice(0, DRESSED).entries()) {
    await loading.next(`Building ${world.port.def.name}`, 0.35 + 0.12 * k)
    dress(world)
  }
}
show()
if (game.sound) ready()
scene.add(city.group)
// ?typhoon=<seconds> brings the next typhoon at the port on screen that near, for looking at it.
if (params.has('typhoon')) worldOf(game.port).terminal.hasten(Number(params.get('typhoon')))
// A ship sent to a port that the player has left since is one more on its list.
const enqueue = (port: Port) => (call: Call) => (worldOf(port)?.terminal ?? quiet.get(port))?.enqueue(call)
const events = new Events(game, () => [{ port: game.port, terminal: { enqueue: enqueue(game.port) } }], params.has('events'))
if (game.awayNote) events.announce(game.awayNote)

let time = 0
let nextRipple = 0
// ?hour=<0 to 24> and ?weather=<clear|fair|overcast|rain|mist|storm> hold the sky still, for looking at it.
const fixedHour = params.has('hour') ? Number(params.get('hour')) % 24 : null
const fixedWeather = params.get('weather') as WeatherName | null
let skyOver: Port | null = null

// One step of the game itself, with nothing drawn. Returns true when it is time to save.
function step(dt: number): boolean {
  const saving = game.tick(dt)
  worldOf(game.port).terminal.update(dt)
  for (const port of quiet.values()) port.tick(dt)
  events.update()
  return saving
}
function save(): void {
  worldOf(game.port).terminal.snapshot()
  game.save()
}
// The system takes the graphics chip away from a program when it is slow to answer, as beside a big game. All that was on it is gone
// then and the picture would stand still for good, so the page is opened afresh. Not over and over, if there is no getting it back.
renderer.onDeviceLost = ({ message }: { message: string }) => {
  const now = Date.now()
  const lately = (JSON.parse(sessionStorage.getItem('lost') ?? '[]') as number[]).filter((at) => now - at < 120000)
  console.warn('graphics lost', lately.length, message)
  if (lately.length > 2) return
  sessionStorage.setItem('lost', JSON.stringify([...lately, now]))
  save()
  setTimeout(() => location.reload(), 600)
}
// Runs the game many times faster than life, in the same small steps as ever so that it plays out the same.
// It stops for the frame when the time is up, so a slow machine falls short of the speed asked for instead of
// freezing. Coins and wakes are left out. Returns the seconds of play it got through.
let savedAt = 0
let unsaved = false
function rush(seconds: number, budget = Infinity): number {
  const began = performance.now()
  const effects = fx.enabled
  fx.enabled = false
  still(true)
  let done = 0
  let last = false
  while (!last && seconds - done >= STEP - 1e-6) {
    done += STEP
    // The last step before the frame is a whole one, so that blueprints and the like are up to date.
    last = seconds - done < STEP - 1e-6 || performance.now() - began >= budget
    if (last) still(false)
    if (step(STEP)) unsaved = true
  }
  still(false)
  fx.enabled = effects
  if (unsaved && began - savedAt > SAVE_GAP) {
    savedAt = began
    unsaved = false
    save()
  }
  return done
}

function update(dt: number): void {
  if (step(dt)) save()
  scenery(dt)
}

// Everything round the port that is only there to be looked at. `played` is how much of the game's own time went by in it.
function scenery(dt: number, played = dt): void {
  time += dt
  const speed = dt > 0 ? played / dt : 1
  const here = worldOf(game.port)
  const harbor = here.harbor!
  // Days that pass in seconds would only flicker, so the sky is held at noon.
  const racing = game.speed >= 100
  // A storm is the game's doing. All other weather is only scenery, and each port has its own.
  // A typhoon on its way clouds over and brings rain ahead of it.
  const weather = here.terminal.storm ? 'storm' : here.terminal.signal !== null ? 'rain'
    : fixedWeather ?? (racing ? 'fair' : undefined) ?? forecast(game.time, here.port.def.look, game.ports.indexOf(here.port))
  sky.update(dt, fixedHour ?? (racing ? 13 : hourAt(game.time)), WEATHERS[weather], {
    x: cam.x, span: cam.tall * camera.aspect, tall: cam.tall,
  }, here.water, here.port.def.look, here.art, skyOver !== here.port, speed)
  skyOver = here.port
  const storm = sky.weather.gloom > 0.5
  if (time > nextRipple) {
    nextRipple = time + (storm ? 0.08 : 0.5 + Math.random() * 1.5)
    const size = storm ? 0.05 : 0.02
    const x = BLOCK.x0 + 0.5 + Math.random() * (BLOCK.x1 - BLOCK.x0 - 1)
    here.water.disturb(x, 0.1 + Math.random() * 0.95, (Math.random() - 0.5) * size, 0.2)
  }
  here.water.update(dt)
  here.water.dredge(here.terminal.depth)
  harbor.dredge(here.terminal.depth)
  harbor.far.visible = overlooks(BANK.shore, 0.4)
  here.life.update(dt, sky.night)
  const { town } = harbor
  const steps = here.port.scenery
  const news = [...TOWN, ...GOODS].find(({ id }) => here.grown[id] !== steps[id])
  if (news) {
    here.grown = { ...steps }
    const at = town.grow(steps, news.id)
    if (at) here.terminal.onBuilt(at)
  }
  town.update(dt)
  city.update(dt, (x, z) => here.water.height(x, z))
  mingle(dt, here, sky.night, weather)
  // The plain lighthouse stands until the town has its own.
  if (town.light) {
    const own = city.has('farola')
    town.light.visible = town.lamp.visible = !own
    town.beam.group.position.copy(own ? city.lantern : town.lamp.position)
  }
  town.beam.update(dt * hurry(speed))
  town.lamp.rotation.y += dt * 0.9
  for (const spinner of town.spinners) spinner.object.rotation.z += dt * spinner.speed
  for (const f of [...harbor.floaters, ...town.floaters]) {
    // The town's boats are given in the town's own measures.
    const z = f.z + (f.object.parent?.position.z ?? 0)
    f.object.position.set(f.x, here.water.height(f.x, z), f.z)
    f.object.rotation.z = Math.atan2(here.water.height(f.x + f.span, z) - here.water.height(f.x - f.span, z), f.span * 2)
  }
}

// Lets people and cats out. The cats of a town drawn before Málaga's are parts of its steps.
const strays = new WeakMap<THREE.Group, Stray>()
function strayOf(root: THREE.Group): Stray {
  let one = strays.get(root)
  if (!one) {
    const coat = root.userData.cat as string
    one = {
      root, coat, held: false, carried: false,
      stroll: () => {
        const made = stroller(coat)
        made.model.scale.setScalar(CAT_SIZE)
        return made
      },
    }
    strays.set(root, one)
  }
  return one
}
function mingle(dt: number, here: Working, night: number, weather: string): void {
  const { town, group, far } = here.harbor!
  const own = here.port.city !== null
  const { blocks } = here.terminal.yard
  const state = own ? city.state : town.state
  const half = (cam.tall * camera.aspect) / 2 + 0.6
  const wet = weather === 'rain' || weather === 'storm'
  folk.update(dt, {
    state: state && `${here.port.def.id}|${blocks}|${state}`,
    roots: own ? [group, city.group] : [group],
    lie: {
      level: (x, z) => (x > TERMINAL_X1 ? townLevel(own, x, z) : z < BLOCK.z0 ? (here.art ? 0.34 : 0.3) : GROUND_Y),
      road: (x, z) => (x > TERMINAL_X1 ? z > ROAD.z0 && z < ROAD.z1 : x > TERMINAL_X0 && z > -0.86 && z < -0.24),
      taken: (x, z) => z < -0.8 && z > -1.54 && blocks.some((block) => Math.abs(blockCenter(block) - x) < YARD_SIZE.x / 2 + 0.03),
      steps: townSteps(own),
    },
    skip: (object) => object === far || !!object.userData.cat || object.userData.item?.kind === 'cats' || object.userData.item?.kind === 'boats',
    terminal: here.terminal,
    strays: own ? city.strays : town.cats.map(strayOf),
    // Fewer are about at night, and hardly anyone in the rain.
    crowd: Math.round((own ? city.draw : 8 + Object.values(here.port.scenery).reduce((n, step) => n + step, 0) * 0.5) * (1 - night * 0.65) * (wet ? 0.3 : 1)),
    from: cam.x - half, to: cam.x + half,
  })
}

// Dragging the world takes the view along with it, whichever way. A press on the water also leaves a ripple.
const raycaster = new THREE.Raycaster()
raycaster.layers.enable(STAND_IN)
raycaster.layers.enable(SMALL)
const surface = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const hit = new THREE.Vector3()
function splash(e: PointerEvent): void {
  raycaster.setFromCamera(
    new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1),
    camera,
  )
  const { water } = worldOf(game.port)
  if (raycaster.ray.intersectPlane(surface, hit) && water.contains(hit.x, hit.z)) {
    water.disturb(hit.x, hit.z, -0.012, 0.12)
  }
}
// Moves the view by these shares of the strip's height. The camera eases after it.
function slide(right: number, up: number): void {
  const at = ui.managing ? pan : view
  at.x += right * cam.tall
  at.up += up * cam.tall
}
// Zooms by so many steps, or parts of one, keeping what lies under this point of the window where it is.
function zoomBy(steps: number, x = window.innerWidth / 2, y = window.innerHeight / 2): void {
  const before = goal(ui.look)
  if (ui.managing) nearer = clamp(nearer + steps, -ZOOM.out * 2, ZOOM.most)
  else {
    near = clamp(near + steps, furthest(), ZOOM.most)
    game.wide = near <= furthest() + 0.01
  }
  const gained = before.tall - goal(ui.look).tall
  const at = ui.managing ? pan : view
  at.x += (x / window.innerWidth - 0.5) * camera.aspect * gained
  at.up += (0.5 - y / window.innerHeight) * gained
}
const canvas = renderer.domElement
// The pointer's last position while it is held down on the world, and how far it has travelled since the press.
let held: { x: number; y: number } | null = null
let dragged = 0
// Something in the town is being carried to another place.
let carrying = false
canvas.addEventListener('pointerdown', (e) => {
  held = { x: e.clientX, y: e.clientY }
  dragged = 0
  canvas.setPointerCapture(e.pointerId)
  under(e.clientX, e.clientY)
  if (city.grab(raycaster)) carrying = true
  else splash(e)
})
// Where the pointer is over the world. What lies under it is looked up once a frame, not on every mouse event.
let pointer: { x: number; y: number } | null = null
// While it rests, things pass under it: it is looked up again now and then.
let looked: { x: number; y: number } | null = null
let since = 0
function under(x: number, y: number): Target | null {
  raycaster.setFromCamera(new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1), camera)
  return worldOf(game.port).terminal.pick(raycaster)
}
canvas.addEventListener('pointermove', (e) => {
  pointer = { x: e.clientX, y: e.clientY }
  if (held === null) return
  const [right, down] = [e.clientX - held.x, e.clientY - held.y]
  held = { x: e.clientX, y: e.clientY }
  dragged += Math.hypot(right, down)
  if (carrying) {
    under(e.clientX, e.clientY)
    return city.drag(raycaster)
  }
  slide(-right / window.innerHeight, down / window.innerHeight)
})
canvas.addEventListener('pointerleave', () => {
  pointer = null
  ui.point(null, 0, 0)
})
for (const end of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(end, () => {
  if (carrying) {
    city.drop()
    dragged = 6
  }
  carrying = false
  held = null
})
// A plain click, not the end of a drag: on something in the port it opens the folder that thing belongs to,
// on empty ground it puts the panel away.
canvas.addEventListener('click', (e) => {
  if (dragged >= 6) return
  const target = under(e.clientX, e.clientY)
  const thing = city.hit(raycaster)
  if (thing) city.pick(thing)
  else if (target) ui.pick(target)
  else ui.dismiss()
})
canvas.addEventListener('wheel', (e) => {
  // Two fingers move the view whichever way they go. A pinch, which comes as a wheel turned with Control held, zooms.
  e.preventDefault()
  if (e.ctrlKey || e.metaKey) zoomBy(-e.deltaY * (Math.abs(e.deltaY) < 50 ? 0.02 : 0.005), e.clientX, e.clientY)
  else slide(e.deltaX / window.innerHeight, -e.deltaY / window.innerHeight)
}, { passive: false })
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || loading.open) return
  if (ui.key(e.key)) return
  const [right, up] = ({ ArrowLeft: [-0.6, 0], ArrowRight: [0.6, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] } as Record<string, [number, number]>)[e.key] ?? [0, 0]
  if (right || up) slide(right, up)
  if (e.key === '+' || e.key === '=') zoomBy(1)
  if (e.key === '-') zoomBy(-1)
})

// Contact shading: a first pass measures how hemmed in every surface is, and the picture proper lets
// less of the sky's light into the crevices. ?flat draws without it.
const pipeline = new THREE.RenderPipeline(renderer)
// The first pass looks through a camera of its own, which sees only solid things: the backdrop and the
// rain are on another layer. It cannot share the main camera, because it is drawn part-way through the
// picture proper and the two would then share one list of things to draw.
const solid = new THREE.PerspectiveCamera()
const depthPass = pass(scene, solid, { samples: 0 })
// Half the sharpness of the picture is plenty for a soft shade, and a quarter of the work.
depthPass.setResolutionScale(0.5)
depthPass.setMRT(mrt({ output: normalView }))
const crevices = ao(depthPass.getTextureNode('depth'), depthPass.getTextureNode(), camera)
crevices.radius.value = LIGHT.contactRadius
crevices.scale.value = LIGHT.contactStrength
crevices.resolutionScale = 0.5
// It is asked for anew by every kind of paint that is shaded by it, and each time made its long shader all over again, under names of
// their own so that not even the driver knew it for the same. Every new thing in the port once made the picture hang for that.
{
  const node = crevices as unknown as { setup: (builder: unknown) => unknown }
  const make = node.setup.bind(crevices)
  let made: unknown = null
  node.setup = (builder) => (made ??= make(builder))
}
const scenePass = pass(scene, camera)
// The camera only ever slides and zooms, so shading that was made a frame or two ago still fits once it is slid along: `slid` holds
// how far, across and down, and how much nearer or further off, in shares of the picture.
// What moves has moved on since, though, and would wear the shade of whatever stood behind it: where the first pass saw something
// at another depth, there is no shade. `apart` holds how much further off everything is by now, and what still counts as the same.
const slid = sharedly(uniform(new THREE.Vector3(0, 0, 1)))
const apart = sharedly(uniform(new THREE.Vector2(0, 1)))
const spot = screenUV.sub(0.5).mul(slid.z).add(slid.xy).add(0.5)
const behind = perspectiveDepthToViewZ(depthPass.getTextureNode('depth').sample(spot).r, float(camera.near), float(camera.far))
const other = positionView.z.sub(behind).add(apart.x).abs().div(apart.y)
scenePass.contextNode = builtinAOContext(mix(crevices.getTextureNode().sample(spot).r, 1, smoothstep(1, 1.6, other)))
pipeline.outputNode = scenePass
// Shadows and contact shading change little from one frame to the next, so they take turns, each drawn afresh this many milliseconds
// after the last time: every other frame as a rule, and less often when the machine is short of breath. Any longer, and what moves
// would leave its shade behind. When time races, the shadows are drawn every time.
const STALE = { usual: 50, strained: 90 }
const due = { shade: true, shaded: 0, shadowed: 0 }
for (const node of [depthPass, crevices] as { updateBefore: (frame: THREE.NodeFrame) => unknown }[]) {
  const run = node.updateBefore.bind(node)
  node.updateBefore = (frame) => (due.shade ? run(frame) : undefined)
}
// Where the camera was when the shading was last made.
const made = { x: 0, up: 0, tall: 0, wide: 0 }
function draw(all = false): void {
  // Once for the whole frame: the renderer would do it again for each of the pictures it takes.
  scene.updateMatrixWorld()
  if (!all) for (const crowd of worldOf(game.port).crowds) crowd.update(cam.x, (cam.tall * camera.aspect) / 2)
  const now = performance.now()
  const stale = sharpness.strained ? STALE.strained : STALE.usual
  if (params.has('flat')) {
    sky.sun.shadow.needsUpdate = true
    return void renderer.render(scene, camera)
  }
  const { aspect } = camera
  due.shade = all || made.wide !== renderer.domElement.width || Math.abs(Math.log(cam.tall / made.tall)) > 0.1 ||
    (now - due.shaded > stale && due.shaded <= due.shadowed)
  if (made.wide !== renderer.domElement.width) unsettle()
  if (due.shade) {
    Object.assign(made, cam, { wide: renderer.domElement.width })
    due.shaded = now
  }
  if ((!due.shade && now - due.shadowed > stale) || game.speed > 1 || all) {
    sky.sun.shadow.needsUpdate = true
    due.shadowed = now
  }
  slid.value.set((cam.x - made.x) / (made.tall * aspect), (made.up - cam.up) / made.tall, cam.tall / made.tall)
  apart.value.set((cam.tall - made.tall) * BACK, 0.035 + cam.tall * 0.012)
  solid.copy(camera, false)
  solid.layers.set(0)
  pipeline.render()
}

const fastForward = Number(params.get('ff') ?? 0)
if (fastForward) {
  rush(fastForward)
  const { port, terminal } = worldOf(game.port)
  console.log('STATS ' + JSON.stringify({
    port: port.def.name, minutes: Math.round(game.time / 60), money: Math.round(game.money),
    reliability: Math.round(port.reliability), ...port.stats, yard: Math.round(terminal.yardFill * 100),
    waiting: terminal.waiting, hint: terminal.hint(), rate: Math.round(port.rate * 60), company: Math.round(game.company),
    lost: Object.fromEntries(Object.entries(terminal.lost).map(([k, v]) => [k, Math.round(v)])),
  }))
}

// ?rush has a rush job on offer from the start, and ?rush=1 takes it on.
if (params.has('rush')) {
  const { terminal } = worldOf(game.port)
  terminal.summonUrgent()
  if (params.get('rush')) terminal.hurryIn()
}

// Changing port: a sheet of paper slides across, and the diorama underneath is swapped while it covers the view.
const wipe = document.getElementById('wipe')!
let travelling = false
function travel(index: number): void {
  if (index === game.active || travelling || !game.ports[index].owned) return
  travelling = true
  wipe.classList.remove('run')
  void wipe.offsetWidth
  wipe.classList.add('run')
  setTimeout(async () => {
    // The sheet stays where it covers everything until the scenery is up and has been drawn once.
    paper = wipe.getAnimations()[0] ?? null
    if (paper) {
      paper.pause()
      paper.currentTime = WIPE_HALF
      await Promise.race([paper.ready, new Promise((done) => setTimeout(done, 100))])
    }
    game.active = index
    show()
    ui.portChanged()
    game.save()
    covered = 2
  }, WIPE_HALF)
}
// The sheet while it is held, and how many pictures are still to be drawn under it.
let paper: Animation | null = null
let covered = 0
function uncover(): void {
  if (!covered || (covered === 1 && brewing(2000)) || --covered) return
  paper?.play()
  paper = null
  travelling = false
}

// Whether there is anything left to zoom in (1) or out (-1). Out goes as far as the whole port.
function zooms(by: number, managing: boolean): boolean {
  if (managing) return by > 0 ? nearer < ZOOM.most : cam.tall < fullHeight() * 0.98 && nearer > -ZOOM.out * 2
  return by > 0 ? near < ZOOM.most : !game.wide
}

const ui = new UI(game, events, fx, {
  terminal: (port) => worldOf(port)?.terminal ?? null,
  waiting: (port) => quiet.get(port)?.waiting ?? 0,
  travel,
  opened: (port) => {
    hush(port)
    travel(game.ports.indexOf(port))
  },
  // The player has picked where to start: the harbour behind the choice makes way for theirs.
  begin: (port) => {
    if (!game.begin(port)) return
    for (const world of worlds.filter(({ port: other }) => !game.owned.includes(other))) {
      dismiss(world)
      strip(world)
      discard(world.root)
      lately = lately.filter((one) => one !== world)
      worlds.splice(worlds.indexOf(world), 1)
    }
    if (!worldOf(port)?.terminal) hush(port)
    show()
    ui.portChanged()
  },
  zoom: (by) => {
    if (!zooms(by, ui.managing)) return
    zoomBy(by)
    game.save()
  },
  zooms,
}, { open: params.get('panel'), hover: params.get('hover'), pick: params.get('pick'), alerts: !fresh })
fx.enabled = true
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
// The view is being dragged or is on its way somewhere.
let moving = false
// Brings the camera this much of the way to where it belongs.
function approach(share: number): void {
  const to = goal(ui.look)
  moving = held !== null || Math.abs(to.x - cam.x) + Math.abs(to.up - cam.up) > cam.tall * 0.002 || Math.abs(to.tall / cam.tall - 1) > 0.002
  for (const key of ['x', 'up', 'tall'] as const) cam[key] += (to[key] - cam[key]) * share
  aim()
  sky.follow(cam)
}
approach(1)

// ?demo replays the money effects on a loop, for looking at them.
if (params.has('demo')) {
  let turn = 0
  setInterval(() => {
    const size = turn++ % 3
    fx.earn(new THREE.Vector3(-1, 0.5, 0.3), [1200, 3600, 8640][size], ['On time', 'Fast ×1.5 · 3 in a row', 'Express ×2 · 5 in a row'][size])
    fx.earn(new THREE.Vector3(-1.4, 0.6, -0.26), 20)
    fx.late(new THREE.Vector3(-4.3, 0.5, 0.3))
    fx.stamp(new THREE.Vector3(-1, 0.5, 0.3), document.getElementById('permits')!, () => ui.stamped())
    fx.payday(new THREE.Vector3(3.4, 0.3, -0.84), 25)
    fx.ring(new THREE.Vector3(0.5, 0.5, -0.3))
    const button = document.querySelector('.buy')
    if (button) fx.spend(button.getBoundingClientRect(), 1760)
  }, 1300)
}

if (params.has('speed')) game.speed = Number(params.get('speed'))
const perf = params.has('perf') ? new Perf(renderer, Number(params.get('perf')), Number(params.get('perfs') ?? 8), () => ({ ...renderer.info.memory })) : null
// For poking at the scene from the console while it is measured.
if (perf) Object.assign(window, { harbor: { THREE, scene, renderer, camera, worlds, quiet, city, sky, folk, paints, fx, ui, pipeline } })
let last = performance.now()
// The time of day at the last frame. The frame clock may stand still while the computer sleeps, but this does not.
let seen = Date.now()
// Counts what went by since the last look at the clock. Time in which nothing ran at all, because the computer slept, counts
// as the game being closed. Returns the seconds that are still to be played.
function catchUp(): number {
  const gone = (Date.now() - seen) / 1000
  seen = Date.now()
  game.absence(gone)
  if (!game.awayNote) return gone
  events.announce(game.awayNote)
  save()
  return 0
}
// While the strip is out of sight (the screen is locked, or another program fills it) nothing is drawn and no frames come. The
// port works on all the same, in the same steps, to the beat of a clock of its own, since a hidden page's timers are slowed down.
let owed = 0
let beat: Worker | null = null
function unseen(): void {
  owed = Math.min(60, owed + catchUp())
  owed -= rush(owed * game.speed, UNSEEN.budget) / game.speed
  // Racing falls short of what is asked, as it does in sight.
  if (game.speed > 1) owed = 0
  ui.refresh()
}
function watch(): void {
  beat?.terminate()
  beat = null
  owed = 0
  if (!document.hidden) return
  beat = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${UNSEEN.every})`])))
  beat.onmessage = unseen
}
document.addEventListener('visibilitychange', watch)
watch()

// Draws one picture with everything in it, wherever it is and whether or not it is to be seen just now: the moon by day, the rain when
// it is dry, the port next door. So all of it is on the chip, and every kind of paint is asked for, before anyone is waiting for it.
// Once drawn, all that is needed of it is still there for the next one like it. What is not about yet has stand-ins.
const extras = new THREE.ClippingGroup()
extras.enabled = false
function drawAll(): void {
  const [hidden, culled]: THREE.Object3D[][] = [[], []]
  const guests = lately.slice(1, DRESSED).filter(({ root }) => !root.parent)
  scene.add(extras, ...guests.map(({ root }) => root))
  folk.rehearse()
  const about = [worldOf(game.port), ...guests]
  const walkOns = [worldOf(game.port)].flatMap(({ terminal }) => [terminal.group, terminal.roadside].map((group) => {
    const some = movers()
    group.add(some)
    return some
  }))
  // The crowds have to be made up before what is hidden is shown, or they would take that in.
  scene.updateMatrixWorld()
  for (const { crowds } of about) for (const crowd of crowds) crowd.update(0, Infinity)
  scene.traverse((object) => {
    if (!object.visible) hidden.push(object)
    if (object.frustumCulled) culled.push(object)
  })
  for (const object of hidden) object.visible = true
  for (const object of culled) object.frustumCulled = false
  draw(true)
  for (const object of hidden) object.visible = false
  for (const object of culled) object.frustumCulled = true
  for (const object of [extras, ...walkOns, ...guests.map(({ root }) => root)]) object.removeFromParent()
}
// How long the loading screen waits for paint at most. The game can do without: what is not there yet is left out for a while.
const PATIENCE = 90000
async function prime(): Promise<void> {
  for (let share = 0; share < 1;) {
    await loading.next('Putting up the town', 0.55 + 0.1 * share)
    share = city.hasten(120)
  }
  const fleet = lately.slice(0, DRESSED).flatMap(({ port }) => fleetOf(port))
  for (const [k, make] of fleet.entries()) {
    if (k % 3 === 0) await loading.next('Calling in the ships', 0.65 + (0.07 * k) / fleet.length)
    extras.add(make())
  }
  extras.add(walkingCat())
  await loading.next('Mixing the paint', 0.72)
  scenery(0)
  const until = performance.now() + PATIENCE
  // What had no paint the first time is drawn the second, and may ask for more.
  for (let round = 0, asked = -1; round < 5 && asked !== paints.asked && performance.now() < until; round++) {
    asked = paints.asked
    drawAll()
    while (paints.owing && performance.now() < until) {
      const mixed = paints.asked - paints.owing
      await loading.next(`Mixing the paint, ${mixed} of ${paints.asked}`, 0.72 + (0.26 * mixed) / paints.asked)
      // A window that nobody sees gets no pictures, and so no paint. The port works on meanwhile (`unseen`).
      if (document.hidden) await new Promise((seen) => document.addEventListener('visibilitychange', seen, { once: true }))
    }
    await loading.next(loading.words, 0.7)
  }
  scenery(0)
  draw()
}
await prime()
void loading.finish()
if (perf) console.log(`LOADING ${loading.log.join(' | ')}`)
last = performance.now()

// ?press=<selector> clicks an element a few seconds in, to exercise a button without a mouse. Several
// selectors parted by semicolons are clicked one after another.
params.get('press')?.split(';').forEach((selector, turn) => {
  setTimeout(() => document.querySelector<HTMLElement>(selector)?.click(), 5200 + turn * 500)
})

// ?fps=<seconds> logs how long frames take, measured over a few seconds once that long has gone by. A whole town takes
// about fifteen seconds to go up.
if (params.has('fps')) {
  let frames = 0
  let busy = 0
  let begin = 0
  const sample = (): void => {
    const t0 = performance.now()
    begin ||= t0
    update(FRAME)
    draw()
    busy += performance.now() - t0
    frames++
    if (performance.now() - begin < 5000) return void setTimeout(sample, 0)
    console.log(`FPS work per frame ${(busy / frames).toFixed(1)} ms over ${frames} frames`)
  }
  setTimeout(sample, Math.max(0.5, Number(params.get('fps'))) * 1000)
}

// Seconds that have gone by and not been played yet. Less than nothing when the game is a little ahead.
let unplayed = 0
renderer.setAnimationLoop((now) => {
  const elapsed = (now - last) / 1000
  // Thirty pictures a second is plenty for ships and cranes, but not for the whole view going by.
  if (elapsed < (moving ? FRAME / 2 : FRAME) - 0.002 || document.hidden) return
  last = now
  const began = performance.now()
  perf?.begin()
  catchUp()
  const moment = Math.min(elapsed, 0.05)
  if (game.speed === 1) {
    // Whole steps only. What is left over counts for the next picture, so that nearly every one has just one step to show.
    unplayed += moment
    for (; unplayed > STEP / 2; unplayed -= STEP) if (step(STEP)) save()
    perf?.mark('play')
    scenery(moment)
  }
  else {
    const played = rush(moment * game.speed, BUDGET)
    ui.pace(played, elapsed)
    perf?.mark('play')
    scenery(moment, played)
  }
  perf?.mark('scene')
  ui.frame(elapsed)
  fx.frame(elapsed)
  fx.locate(worldOf(game.port).terminal.previewSpot)
  if (pointer && held === null && (pointer !== looked || ++since > 4)) {
    looked = pointer
    since = 0
    const target = under(pointer.x, pointer.y)
    const thing = city.hit(raycaster)
    ui.point(thing || (target?.kind === 'town' && city.here) ? null : target, pointer.x, pointer.y)
    if (thing) ui.label(city.nameOf(thing), pointer.x, pointer.y)
    canvas.style.cursor = target || thing ? 'pointer' : !game.wide ? 'grab' : 'default'
  }
  approach(calm ? 1 : 1 - Math.exp(-elapsed * 6.5))
  perf?.mark('ui')
  draw()
  uncover()
  perf?.mark('draw')
  perf?.end()
  if (!moving && game.speed === 1) sharpness.frame(elapsed, (performance.now() - began) / 1000)
})
