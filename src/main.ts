import * as THREE from 'three/webgpu'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { ao } from 'three/addons/tsl/display/GTAONode.js'
import { builtinAOContext, mrt, normalView, pass, screenUV } from 'three/tsl'
import { Fx, WINDFALL } from './fx'
import { buildHarbor, type Harbor } from './harbor'
import { artOf, type Art } from './malaga/art'
import { BLOCK, discard, smooth } from './kit'
import { Life } from './life'
import { Events } from './sim/events'
import { WARES, type WareId } from './sim/wares'
import { GOODS, Game, HULL_PAINTS, TOWN, UPGRADES, type GoodsId, type Port, type TownId, type Works } from './sim/game'
import { Terminal, type Target } from './sim/terminal'
import { payout, ready, windfall } from './sound'
import { hourAt } from './sim/clock'
import { Sky, WEATHERS, forecast, type WeatherName, hurry } from './sky'
import { Perf } from './perf'
import { Crowd, STAND_IN } from './crowd'
import { Sharpness } from './sharpness'
import { SMALL } from './gleam'
import { BANK } from './seabed'
import { LIGHT } from './style'
import { PANEL, UI, type Look } from './ui'
import { forgetShores } from './shore'
import { Water } from './water'
import { city } from './city'
import { CATS, LEVELS, LEVEL_KINDS, SIGHTS, SIGHT_STAGES, thing } from './sim/city'

const FRAME = 1 / 30
// Running fast: the longest step of play, the milliseconds of each frame it may take, and between saves.
const STEP = 0.05
const BUDGET = 36
const SAVE_GAP = 2000
// Two views: close up, which is dragged along the quay, and the whole port. While the panel is open the camera
// goes to whatever the open folder is about.
const VIEW = { width: 13, margin: 0.4, height: 1.95, fov: 12, pitch: 0.42, y: 0.16, z: -0.08 }
const WEST = BLOCK.x0 - VIEW.margin
// Where the view begins to change on its way to the town and to the goods yard, how much more it takes in there, and
// how much of the height below the quay it leaves to the water.
const ENDS = { town: 2.5, goods: -9.5, wider: 0.32, water: 0.55 }
const FULL_WIDTH = BLOCK.x1 - BLOCK.x0 + VIEW.margin * 2
const WIPE_HALF = 300
// How many ports keep their scenery: the one on screen and the last one visited. The others only work.
const DRESSED = 2
// How many of the last ports keep the country round them, which is lighter but slow to make.
const REMEMBERED = 5
// While nobody can see the strip the game goes on without pictures, this often (in milliseconds) and for this long at most each time.
const UNSEEN = { every: 250, budget: 150 }
const params = new URLSearchParams(location.search)
// ?zoom=<n> brings the close view n times nearer, for looking at models.
const zoom = Number(params.get('zoom') ?? 1)
VIEW.width /= zoom
VIEW.height /= zoom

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

const camera = new THREE.PerspectiveCamera(VIEW.fov, 1, 0.3, 400)
// Where the close view looks, and how far the player has dragged away from where an open folder looks.
let viewX = 0
let pan = 0
let looking = ''
// How many steps the player has zoomed in: on the close view, and on what an open folder looks at (below nothing is
// further off). The latter starts afresh with each folder.
const ZOOM = { step: 1.5, most: 2 }
let near = 0
let nearer = 0
// Where the camera is now: the middle of the picture, the height it takes in, and how far it is moved up or down.
const cam = { x: 0, tall: VIEW.height, shift: 0 }
// What the close view really shows: a very wide window sees more than the nominal width, and a narrow one less, or
// everything in it would be tiny.
const closeWidth = () => Math.max(VIEW.height * camera.aspect, Math.min(VIEW.width, (2.7 / zoom) * camera.aspect))
const clamp = (x: number, from: number, to: number) => Math.min(Math.max(from, to), Math.max(from, x))
// Where the camera belongs: at the open folder's subject, in the part of the strip that the panel leaves clear, or
// else at the close view or the whole port.
function goal(look: Look | null): { x: number; tall: number; shift: number } {
  const { aspect } = camera
  if (look) {
    if (look.key !== looking) pan = nearer = 0
    looking = look.key
    const tall = Math.min(FULL_WIDTH / aspect, look.tall / ZOOM.step ** nearer)
    const wide = tall * aspect
    const covered = (PANEL / window.innerWidth) * wide
    const from = WEST + wide / 2 - covered
    const to = Math.max(from, WEST + FULL_WIDTH - wide / 2)
    const at = look.x - covered / 2
    pan = clamp(pan, from - clamp(at, from, to), to - clamp(at, from, to))
    return { x: clamp(at, from, to) + pan, tall, shift: (look.shift * look.tall) / tall }
  }
  looking = ''
  if (game.wide) return { x: WEST + FULL_WIDTH / 2, tall: Math.max(FULL_WIDTH / aspect, VIEW.height), shift: -0.05 }
  // The town and the goods yard reach further back and stand taller than the terminal between them, so the view
  // draws off and looks up a little as it comes to either.
  const across = closeWidth() / ZOOM.step ** near
  const most = across * (1 + ENDS.wider)
  const town = smooth((viewX - ENDS.town) / (WEST + FULL_WIDTH - most / 2 - ENDS.town))
  const goods = smooth((ENDS.goods - viewX) / (ENDS.goods - WEST - across / 2)) * 0.55
  const end = Math.max(0, town, goods)
  const half = (across * (1 + ENDS.wider * end)) / 2
  viewX = half * 2 >= FULL_WIDTH ? WEST + FULL_WIDTH / 2 : clamp(viewX, WEST + half, WEST + FULL_WIDTH - half)
  const tall = (half * 2) / aspect
  return { x: viewX, tall, shift: (-end * Math.max(0.3, tall / 2 - ENDS.water)) / tall }
}
function aim(): void {
  const w = window.innerWidth
  const h = window.innerHeight
  camera.aspect = w / h
  const distance = cam.tall / (2 * Math.tan(THREE.MathUtils.degToRad(VIEW.fov / 2)))
  camera.position.set(cam.x, VIEW.y + Math.sin(VIEW.pitch) * distance, VIEW.z + Math.cos(VIEW.pitch) * distance)
  camera.lookAt(cam.x, VIEW.y, VIEW.z)
  camera.setViewOffset(w, h, 0, h * cam.shift, w, h)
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
if (params.has('x')) viewX = Number(params.get('x'))

const fx = new Fx(camera, document.getElementById('fx')!, document.getElementById('spent')!, () => document.querySelector<HTMLElement>('#cash .coin')!)

// Every port the player runs is a whole diorama of its own. All of them keep working; one is on screen.
interface World {
  port: Port
  root: THREE.Group
  water: Water
  life: Life
  art: Art | null
  // Everything that only stands there. Null while the port is out of sight, for it is by far the heaviest part.
  harbor: Harbor | null
  terminal: Terminal
  // What is drawn many at a time: the machines, the trucks on the road (which are cut off at the tunnel) and the gulls.
  crowds: Crowd[]
  // The town and the goods yard as they were last drawn.
  grown: Record<TownId | GoodsId, number>
}
const worlds: World[] = []

function open(port: Port): World {
  const art = artOf(port.def.id)
  const water = new Water(art?.water)
  const life = new Life(art)
  const terminal = new Terminal(game, port, water)
  const root = new THREE.Group()
  root.add(terminal.group, water.mesh, life.group)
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
  const world: World = { port, root, water, life, art, harbor: null, terminal, crowds: [terminal.group, terminal.roadside, life.group].map((group) => new Crowd(group)), grown: { ...port.scenery } }
  worlds.push(world)
  return world
}
const worldOf = (port: Port) => worlds.find((world) => world.port === port)!
// The last ports visited, the latest first.
let lately: World[] = []
function dress(world: World): void {
  if (world.harbor) return
  const harbor = buildHarbor(world.port.def)
  world.grown = { ...world.port.scenery }
  harbor.town.grow(world.grown)
  world.terminal.townPart = (place, step) => harbor.town.part(place, step)
  world.root.add(harbor.group)
  world.harbor = harbor
}
function strip(world: World): void {
  if (!world.harbor) return
  discard(world.harbor.group)
  world.harbor = null
  world.terminal.townPart = () => null
  if (world.port.city) city.leave()
}
// The others are taken out of the scene altogether, or finding out where everything in them stands would take longer than
// drawing the one that is shown.
function show(): void {
  const here = worldOf(game.port)
  dress(here)
  lately = [here, ...lately.filter((world) => world !== here)].slice(0, REMEMBERED)
  for (const world of worlds) if (!lately.slice(0, DRESSED).includes(world)) strip(world)
  forgetShores(lately.map(({ port }) => port.def.look))
  sky.forget(lately.map(({ port, art }) => art ?? port.def.look))
  for (const world of worlds) {
    if (world === here) scene.add(world.root)
    else world.root.removeFromParent()
  }
  hush(false)
}
// Leaves out what is only for the eye: everywhere while the game races, and always in the ports out of sight.
function hush(racing: boolean): void {
  for (const world of worlds) world.water.calm = world.terminal.hasty = racing || world.port !== game.port
}

for (const port of game.owned) open(port)
show()
if (game.sound) ready()
scene.add(city.group)
// ?typhoon=<seconds> brings the next typhoon at the port on screen that near, for looking at it.
if (params.has('typhoon')) worldOf(game.port).terminal.hasten(Number(params.get('typhoon')))
const events = new Events(game, () => worlds, params.has('events'))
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
  for (const world of worlds) world.terminal.update(dt)
  events.update()
  return saving
}
function save(): void {
  for (const world of worlds) world.terminal.snapshot()
  game.save()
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
  hush(true)
  let done = 0
  let last = false
  while (!last && seconds - done > 1e-6) {
    const dt = Math.min(STEP, seconds - done)
    done += dt
    // The last step before the frame is a whole one, so that blueprints and the like are up to date.
    last = seconds - done <= 1e-6 || performance.now() - began >= budget
    if (last) hush(false)
    if (step(dt)) unsaved = true
  }
  hush(false)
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
    x: cam.x, span: cam.tall * camera.aspect, tall: cam.tall, shift: cam.shift,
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
    const h = here.water.height(f.x, f.z)
    f.object.position.set(f.x, h, f.z)
    f.object.rotation.z = Math.atan2(here.water.height(f.x + f.span, f.z) - here.water.height(f.x - f.span, f.z), f.span * 2)
  }
}

// Dragging the world slides the close view along the quay. A press on the water also leaves a ripple.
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
const closeUp = () => ui.managing || !game.wide
// Slides the view by this share of the strip's width. The camera eases after it.
function slide(share: number): void {
  if (ui.managing) pan += share * cam.tall * camera.aspect
  else if (!game.wide) viewX += share * cam.tall * camera.aspect
}
const canvas = renderer.domElement
// The pointer's last position while it is held down on the world, and how far it has travelled since the press.
let held: number | null = null
let dragged = 0
// Something in the town is being carried to another place.
let carrying = false
canvas.addEventListener('pointerdown', (e) => {
  held = e.clientX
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
  const moved = e.clientX - held
  held = e.clientX
  dragged += Math.abs(moved)
  if (carrying) {
    under(e.clientX, e.clientY)
    return city.drag(raycaster)
  }
  if (closeUp()) slide(-moved / window.innerWidth)
  else splash(e)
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
  const turn = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
  slide(turn / window.innerWidth)
}, { passive: true })
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement) return
  if (ui.key(e.key)) return
  if (e.key === 'ArrowLeft') slide(-0.1)
  if (e.key === 'ArrowRight') slide(0.1)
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
const scenePass = pass(scene, camera)
scenePass.contextNode = builtinAOContext(crevices.getTextureNode().sample(screenUV).r)
pipeline.outputNode = scenePass
// Shadows and contact shading change little from one frame to the next, so they take turns: each is drawn afresh every
// other frame. When the view moves the shading is needed every time, or it would trail behind; when time races, the shadows are.
const due = { shade: true, turn: false }
for (const node of [depthPass, crevices] as { updateBefore: (frame: THREE.NodeFrame) => unknown }[]) {
  const run = node.updateBefore.bind(node)
  node.updateBefore = (frame) => (due.shade ? run(frame) : undefined)
}
const from = new THREE.Vector3()
function draw(): void {
  // Once for the whole frame: the renderer would do it again for each of the pictures it takes.
  scene.updateMatrixWorld()
  for (const crowd of worldOf(game.port).crowds) crowd.update(cam.x, (cam.tall * camera.aspect) / 2)
  due.turn = !due.turn
  if (due.turn || game.speed > 1) sky.sun.shadow.needsUpdate = true
  if (params.has('flat')) return void renderer.render(scene, camera)
  due.shade = !due.turn || from.distanceToSquared(camera.position) > 1e-8
  from.copy(camera.position)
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
  if (!covered || --covered) return
  paper?.play()
  paper = null
  travelling = false
}

// Whether there is a step left to zoom in (1) or out (-1). Out goes as far as the whole port.
function zooms(by: number, managing: boolean): boolean {
  if (managing) return by > 0 ? nearer < ZOOM.most : cam.tall < (FULL_WIDTH / camera.aspect) * 0.98 && nearer > -ZOOM.most * 2
  return by > 0 ? game.wide || near < ZOOM.most : !game.wide
}

const ui = new UI(game, events, fx, {
  terminal: (port) => worlds.find((world) => world.port === port)?.terminal ?? null,
  travel,
  opened: (port) => {
    open(port)
    hush(false)
    travel(game.ports.indexOf(port))
  },
  // The player has picked where to start: the harbour behind the choice makes way for theirs.
  begin: (port) => {
    if (!game.begin(port)) return
    for (const world of worlds.filter(({ port: other }) => !game.owned.includes(other))) {
      scene.remove(world.root)
      strip(world)
      lately = lately.filter((one) => one !== world)
      worlds.splice(worlds.indexOf(world), 1)
    }
    if (!worlds.some((world) => world.port === port)) open(port)
    show()
    ui.portChanged()
  },
  zoom: (by) => {
    if (!zooms(by, ui.managing)) return
    if (ui.managing) nearer += by
    else if (game.wide) game.wide = false
    else if (near + by < 0) game.wide = true
    else near += by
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
  moving = held !== null || Math.abs(to.x - cam.x) > cam.tall * 0.002 || Math.abs(to.tall / cam.tall - 1) > 0.002
  for (const key of ['x', 'tall', 'shift'] as const) cam[key] += (to[key] - cam[key]) * share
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

if (params.has('speed')) game.speed = Number(params.get('speed'))
const perf = params.has('perf') ? new Perf(renderer, Number(params.get('perf')), Number(params.get('perfs') ?? 8), () => ({ ...renderer.info.memory })) : null
// For poking at the scene from the console while it is measured.
if (perf) Object.assign(window, { harbor: { THREE, scene, renderer, camera, worlds, city, sky } })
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
    if (step(moment)) save()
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
  fx.locate(worldOf(game.port).terminal.previewSpot)
  if (pointer && held === null && (pointer !== looked || ++since > 4)) {
    looked = pointer
    since = 0
    const target = under(pointer.x, pointer.y)
    const thing = city.hit(raycaster)
    ui.point(thing || (target?.kind === 'town' && city.here) ? null : target, pointer.x, pointer.y)
    if (thing) ui.label(city.nameOf(thing), pointer.x, pointer.y)
    canvas.style.cursor = target || thing ? 'pointer' : closeUp() ? 'grab' : 'default'
  }
  approach(calm ? 1 : 1 - Math.exp(-elapsed * 6.5))
  perf?.mark('ui')
  draw()
  uncover()
  perf?.mark('draw')
  perf?.end()
  if (!moving && game.speed === 1) sharpness.frame(elapsed, (performance.now() - began) / 1000)
})
