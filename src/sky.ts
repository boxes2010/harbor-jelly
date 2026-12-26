import { sharedly, steady } from './steady'
import * as THREE from 'three/webgpu'
import { attribute, color, float, fog, instanceIndex, mix, normalView, positionLocal, positionViewDirection, positionWorld, screenUV, smoothstep, time, uniform, userData, varying, vec3, vertexColor } from 'three/tsl'
import { AIR, SMALL } from './gleam'
import { HORIZONS } from './horizon'
import { BLOCK, LAND_Z0, QUAY_Z, discard, nightfall, rand, smooth } from './kit'
import { artOf, type Art } from './malaga/art'
import { nightnet, sunnet } from './malaga/art/inlay'
import { bake, burst, cloud, moonOf, rocket, starShape, sunOf } from './models/heavens'
import { hourAt } from './sim/clock'
import type { Look } from './sim/game'
import { C, LIGHT, MOODS, type Mood } from './style'
import type { Water } from './water'

// How long one kind of weather holds.
const SPELL = 300

export interface Weather {
  cover: number
  rain: number
  mist: number
  wind: number
  // How far the light is taken down: only a storm does it fully.
  gloom: number
}
export const WEATHERS = {
  clear: { cover: 0.1, rain: 0, mist: 0, wind: 0.3, gloom: 0 },
  fair: { cover: 0.45, rain: 0, mist: 0, wind: 0.5, gloom: 0 },
  overcast: { cover: 0.95, rain: 0, mist: 0.12, wind: 0.5, gloom: 0 },
  rain: { cover: 1, rain: 0.5, mist: 0.22, wind: 0.6, gloom: 0.15 },
  mist: { cover: 0.3, rain: 0, mist: 1, wind: 0.12, gloom: 0 },
  storm: { cover: 1, rain: 1, mist: 0.3, wind: 1.6, gloom: 1 },
} satisfies Record<string, Weather>
export type WeatherName = keyof typeof WEATHERS

// How often each kind of weather comes round. A storm is never drawn here: it is an event in the game.
const CLIMATE: Record<Look, [WeatherName, number][]> = {
  nordic: [['clear', 2], ['fair', 4], ['overcast', 2.5], ['rain', 2], ['mist', 1.5]],
  sunbelt: [['clear', 6], ['fair', 4], ['overcast', 1], ['rain', 0.6], ['mist', 0.6]],
  rotterdam: [['clear', 1.5], ['fair', 3.5], ['overcast', 3.5], ['rain', 2.5], ['mist', 1.5]],
  yokohama: [['clear', 3], ['fair', 4], ['overcast', 2], ['rain', 2], ['mist', 1.5]],
  losangeles: [['clear', 8], ['fair', 3], ['overcast', 0.6], ['rain', 0.2], ['mist', 1.2]],
  shanghai: [['clear', 2], ['fair', 3.5], ['overcast', 3], ['rain', 2.5], ['mist', 2]],
}

function chance(n: number): number {
  let t = (n + 0x6d2b79f5) | 0
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// The weather over a port. It follows from the time alone, so it needs no saving and every port has its own.
export function forecast(time: number, look: Look, seed: number): WeatherName {
  const spell = Math.floor(time / SPELL)
  // A new game opens on a fair morning.
  if (spell === 0) return 'fair'
  const odds = CLIMATE[look]
  let roll = chance(spell * 31 + seed * 977) * odds.reduce((sum, [, weight]) => sum + weight, 0)
  let name: WeatherName = 'fair'
  for (const [kind, weight] of odds) {
    roll -= weight
    if (roll < 0) {
      name = kind
      break
    }
  }
  // Mist belongs to the early morning.
  const hour = hourAt(spell * SPELL)
  return name === 'mist' && (hour < 3.5 || hour > 9) ? 'fair' : name
}

const TONES = ['top', 'horizon', 'floor', 'veil', 'cloud', 'sun', 'sky', 'bounce'] as const
type Tone = (typeof TONES)[number]
type Tones = Record<Tone, THREE.Color>
const tonesOf = (pick: (tone: Tone) => THREE.Color): Tones =>
  Object.fromEntries(TONES.map((tone) => [tone, pick(tone)])) as Tones
const toned = (moods: Mood[]) => moods.map((mood) => ({ ...mood, tones: tonesOf((tone) => new THREE.Color(mood[tone])) }))
const MOODS_EVERYWHERE = toned(MOODS)

const RAIN = { drops: 520, top: 1.7, fall: 2.1 }
// Cloud belt and star field, in strip heights: wide enough for a very wide screen.
const BELT = 16
const CLOUDS = 18
const STARS = 170
const BIG_STARS = 26
const SHELLS = 4
const BACK = 150
// How much height of the world the horizon is drawn against: the land has its right size where the picture takes in this much of
// the port's back edge, which is where the land has its feet.
const CLOSE_VIEW = 2.35
const EDGE = new THREE.Vector3(0, 0.3, LAND_Z0)
// How far to either side the shadow map reaches in the close views. With the whole port shown it takes in all of it.
const NEAR_SHADOW = 11

// How far back each thing in the sky hangs, in strip heights. The land comes first.
const DEPTH = { cloud: 0.62, burst: 0.8, sun: 0.86, halo: 0.95, stars: 1 }
// How fast a row of the land goes by, as a share of the port's own speed, by how much air lies before it.
const paceOf = (depth: number): number => Math.max(0.16, 0.66 - depth * 1.25)
// The camera looks down on the port by this much, and so on the land behind it.
const TILT = THREE.MathUtils.degToRad(24)

interface Cloud {
  mesh: THREE.Mesh
  x: number
  y: number
  speed: number
  // The cloud cover at which this one appears, and how strongly it stands out once it has.
  from: number
  weight: number
}
// The sun and moon over a port, and what goes off over it at night.
interface Lights { sun: THREE.Mesh; moon: THREE.Mesh; shells: Shell[] }
// One firework after another out of the same tube: where the present one goes off, how big it gets and when it was lit.
interface Shell { heads: THREE.Mesh[]; rocket: THREE.Mesh; lit: number; wait: number; x: number; y: number; size: number; head: number }
// How long a firework climbs, stays open and takes to fade, in seconds.
// How much faster things that would flash at full speed go: at fifty times life a firework takes about a second, not a tenth of one.
export const hurry = (speed: number): number => Math.max(1, speed) ** 0.35
const FLIGHT = { climb: 1.3, open: 1.1, fade: 2.2 }

// The backdrop behind the diorama and the light that goes with it: the hour, the weather, the lamps.
export class Sky {
  readonly sun = new THREE.DirectionalLight(C.sun, LIGHT.sunIntensity)
  readonly fill = new THREE.HemisphereLight(C.sky, C.bounce, LIGHT.skyIntensity)
  readonly weather: Weather = { ...WEATHERS.fair }
  // 0 by day, 1 at night.
  night = 0

  private now = { tones: tonesOf(() => new THREE.Color()), sunIntensity: 0, skyIntensity: 0, night: 0 }
  private top = sharedly(uniform(new THREE.Color(C.paper)))
  private horizon = sharedly(uniform(new THREE.Color(C.paper)))
  private floor = sharedly(uniform(new THREE.Color(C.paper)))
  private cloudTone = sharedly(uniform(new THREE.Color(C.white)))
  private hazeTone = sharedly(uniform(new THREE.Color(C.paper)))
  private haze = sharedly(uniform(0))
  private mist = sharedly(uniform(0))
  private stars = sharedly(uniform(0))
  private moonlight = sharedly(uniform(0))
  private backdrop = new THREE.Group()
  private clouds: Cloud[] = []
  private starField: THREE.InstancedMesh
  private bigStars: THREE.InstancedMesh
  // The land behind each port, made when it is first seen, and how plainly it shows through the weather.
  private lands = new Map<Look | Art, THREE.Group>()
  private distance = sharedly(uniform(1))
  // The light on everything back here: where it comes from, as the camera sees it, and its colour in the light and in the shade.
  private aim = sharedly(uniform(new THREE.Vector3(0, 0, 1)))
  private bright = sharedly(uniform(new THREE.Color(C.white)))
  private dim = sharedly(uniform(new THREE.Color(C.white)))
  private cloudShade = sharedly(uniform(new THREE.Color(C.paper)))
  private dusk = sharedly(uniform(0))
  private common: Lights
  private own: { art: Art; moods: ReturnType<typeof toned>; lights: Lights } | null = null
  private haloes: { sun: THREE.Mesh; moon: THREE.Mesh; spill: THREE.Mesh }
  private halo = sharedly(uniform(new THREE.Color(C.sun)))
  private gold = new THREE.Color(C.signalYellow)
  private sunlight = sharedly(uniform(0))
  private clay: THREE.MeshBasicNodeMaterial
  private rain: THREE.InstancedMesh
  private seeds = new Float32Array(RAIN.drops * 3)
  private streak = new THREE.Object3D()
  private centre = new THREE.Vector3((BLOCK.x0 + BLOCK.x1) / 2, 0, 0)
  private scratch = new THREE.Color()
  private storm = new THREE.Color(C.storm)
  private drift = 0
  private party = 0
  private moonX = 0
  // How far she goes in a second of the fireworks' time.
  private moonPace = 0
  private clock = 0
  private splashes = 0

  constructor(private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {
    const { sun } = this
    sun.target.position.copy(this.centre)
    sun.castShadow = true
    // `main.ts` says when it is drawn again: every other frame, and at once when it is to cover another stretch.
    sun.shadow.autoUpdate = false
    sun.shadow.mapSize.set(1536, 6144)
    // The block's long side runs up the shadow map, so it is all covered wherever the sun stands.
    sun.shadow.camera.up.set(1, 0, 0)
    sun.shadow.camera.near = 2
    sun.shadow.camera.far = 48
    sun.shadow.radius = LIGHT.shadowRadius
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.01
    scene.add(this.fill, sun, sun.target)

    // The backdrop is one sweep of paper: sky at the top of the strip, and the sheet the block stands on below.
    const paper = mix(
      mix(this.top, this.horizon, smoothstep(0, 0.42, screenUV.y)), this.floor, smoothstep(0.42, 0.96, screenUV.y),
    )
    // Tone mapping takes a little off every colour, which muddies dark paper. Putting it back first
    // keeps the backdrop the colour its token says.
    const flat = (tone: THREE.Node<'vec3'>): THREE.Node<'vec3'> => tone.add(0.04)
    scene.backgroundNode = flat(paper)

    // A little haze towards the back ties the block to the sky; mist lies low and thickens it.
    const back = smoothstep(-1.1, 1.3, positionWorld.z.negate())
    const low = smoothstep(-1, -0.05, positionWorld.y.negate())
    scene.fogNode = fog(
      this.hazeTone,
      this.haze.mul(back).add(this.mist.mul(back.mul(0.22).add(0.12)).mul(low.mul(0.75).add(0.25))),
    )

    // Everything back here is a solid with a skin of its own light: the port's own lamps do not reach so far. It is
    // coloured as a blend with the paper behind it, so that it can come and go without being see-through.
    const solid = (body: THREE.Node<'vec3'> | THREE.Node<'color'>, level: THREE.Node<'float'>): THREE.MeshBasicNodeMaterial => {
      const material = new THREE.MeshBasicNodeMaterial()
      material.colorNode = flat(mix(paper, vec3(body as THREE.Node<'vec3'>), level))
      material.fog = false
      return material
    }
    const pin = <T extends THREE.Mesh>(mesh: T, z: number): T => {
      mesh.position.z = -z
      mesh.frustumCulled = false
      mesh.layers.set(AIR)
      return mesh
    }
    const tint = vertexColor() as unknown as THREE.Node<'vec3'>
    const air = attribute('air', 'vec2') as unknown as THREE.Node<'vec2'>
    const skin = normalView.normalize()
    const lit = smoothstep(-0.55, 0.95, skin.dot(this.aim))
    // Soft stuff lets a little light through at its edges.
    const facing = skin.dot(positionViewDirection).clamp(0, 1)
    const edge = float(1).sub(facing).pow(3)

    // The land. The further off, the more of the sky it takes on. Its windows light up after dark.
    const ground = tint.mul(mix(this.dim, this.bright, lit)).add(this.bright.mul(edge).mul(0.06))
    const lamps = mix(ground, color(C.windowGlow), this.dusk.mul(air.y))
    this.clay = steady(solid(mix(lamps, paper, air.x.mul(float(1).sub(this.dusk.mul(air.y).mul(0.8)))), this.distance))

    // A sweet: clear at the heart, deeper at the rim, with one soft light on it.
    const shine = smoothstep(0.9, 0.985, skin.dot(positionViewDirection.add(vec3(-0.45, 0.62, 0)).normalize()))
    const jelly = tint.mul(mix(float(0.84), float(1.1), facing.pow(1.4))).add(vec3(1, 0.93, 0.8).mul(shine.mul(0.34)))
    // The sun burns from within: white-hot at the heart, and the light comes through its jelly and out into the petals, which are
    // brightest in the middle where a solid thing would be, with next to no shine on top. The fire swells and sinks very slowly.
    const out = positionLocal.xy.length()
    const breath = time.mul(0.6).sin().mul(0.5).add(0.5)
    const heat = float(1).sub(smoothstep(0.012, mix(float(0.07), float(0.081), breath), out))
    const ember = tint.mul(mix(float(1.02), float(1.3), facing.pow(1.5))).add(vec3(0.2, 0.08, 0.01).mul(facing.pow(2)))
    const sugar = solid(mix(ember, vec3(1.06, 1, 0.84), heat.pow(1.15).mul(0.92)).add(vec3(1, 0.93, 0.8).mul(shine.mul(0.1))), this.sunlight)
    const chalk = solid(tint.mul(mix(vec3(0.62, 0.6, 0.82), vec3(1.04), smoothstep(-0.35, 0.8, skin.dot(positionViewDirection.add(vec3(-0.68, 0.6, 0)).normalize())))), this.moonlight)

    const random = rand(41)
    const fleece = mix(this.cloudShade, this.cloudTone, lit).add(this.cloudTone.mul(edge).mul(0.08))
    const cloudClay = solid(fleece, userData('presence', 'float') as unknown as THREE.Node<'float'>)
    for (let i = 0; i < CLOUDS; i++) {
      // Nearer clouds are bigger, quicker and whiter.
      const near = 0.45 + random() * 0.55
      const mesh = pin(new THREE.Mesh(cloud(random), cloudClay), DEPTH.cloud + (1 - near) * 0.12 + i * 0.0004)
      mesh.position.y = 0.325 + random() * 0.1
      mesh.scale.setScalar(0.95 + near * 0.8)
      mesh.rotation.set(0.12, 0, 0, 'YXZ')
      mesh.userData.presence = 0
      this.clouds.push({
        mesh, y: mesh.position.y, x: ((i + random() * 0.7) / CLOUDS) * BELT, speed: 0.5 + near * 0.6,
        from: (((i * 7) % CLOUDS) / CLOUDS) * 0.88, weight: 0.86 + near * 0.14,
      })
      this.backdrop.add(mesh)
    }

    const twinkle = varying(time.mul(0.6).add(instanceIndex.toFloat().mul(2.4)).sin().mul(0.22).add(0.78))
    const starPaint = solid(color(C.star).mul(mix(float(0.8), float(1.05), facing)), this.stars.mul(twinkle))
    this.starField = pin(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), starPaint, STARS), DEPTH.stars)
    this.bigStars = pin(new THREE.InstancedMesh(starShape(), starPaint, BIG_STARS), DEPTH.stars)
    const place = new THREE.Object3D()
    for (const [field, count, small, large] of [[this.starField, STARS, 0.0028, 0.0045], [this.bigStars, BIG_STARS, 0.0085, 0.007]] as const) {
      for (let i = 0; i < count; i++) {
        // More of them high up than near the horizon.
        place.position.set((random() - 0.5) * BELT * 1.3, 0.6 - random() ** 1.6 * 0.42, 0)
        place.rotation.z = random() * 6
        place.scale.setScalar(small + random() ** 3 * large)
        place.updateMatrix()
        field.setMatrixAt(i, place.matrix)
      }
      this.backdrop.add(field)
    }

    // The glow in the air round the sun and the moon.
    const near = positionLocal.xy.length().oneMinus().clamp(0, 1)
    const disc = new THREE.CircleGeometry(1, 48)
    // The sun's own light runs over its edges, and over whatever stands before it: clouds, hills, the tops of the cranes. It is
    // laid in front of the sun, so that the sun is what shines and not the sky behind it.
    const away = positionLocal.xy.length()
    const spill = new THREE.MeshBasicNodeMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })
    const bloom = float(1).sub(smoothstep(0.1, 1, away)).pow(2.6)
    spill.colorNode = this.halo.mul(bloom).mul(mix(float(0.3), float(0.39), breath)).mul(this.sunlight)
    spill.fog = false
    this.haloes = {
      sun: pin(new THREE.Mesh(disc, solid(this.halo, this.sunlight.mul(near.pow(2)).mul(0.22))), DEPTH.halo),
      spill: pin(new THREE.Mesh(disc, spill), DEPTH.burst),
      moon: pin(new THREE.Mesh(disc, solid(color(C.moon), this.moonlight.mul(near.pow(2.4)).mul(0.3))), DEPTH.halo),
    }
    this.haloes.spill.renderOrder = 4
    this.backdrop.add(this.haloes.sun, this.haloes.moon, this.haloes.spill)

    const sparks = solid(tint.mul(mix(float(0.8), float(1.15), facing)), userData('presence', 'float') as unknown as THREE.Node<'float'>)
    const lights = (sun: THREE.Group, moon: THREE.Group, colors: [string, string][] = []): Lights => {
      const heads = colors.map((pair) => bake(burst(pair))[0])
      const set: Lights = {
        sun: pin(new THREE.Mesh(bake(sun)[0], sugar), DEPTH.sun), moon: pin(new THREE.Mesh(bake(moon)[0], chalk), DEPTH.sun),
        shells: heads.length ? Array.from({ length: SHELLS }, (_, k): Shell => ({
          heads: heads.map((head) => pin(new THREE.Mesh(head, sparks), DEPTH.burst)), rocket: pin(new THREE.Mesh(bake(rocket(colors[k % colors.length][0]))[0], sparks), DEPTH.burst),
          lit: -99, wait: k * 1.1, x: 0, y: 0, size: 0, head: 0,
        })) : [],
      }
      this.backdrop.add(set.sun, set.moon)
      for (const { heads, rocket } of set.shells) this.backdrop.add(rocket, ...heads)
      return set
    }
    this.common = lights(sunOf(C.lampWarm, C.signalYellow, [C.amber], 12), moonOf(C.moon, C.enamelEdge))
    const art = artOf('malaga')
    if (art) this.own = { art, moods: toned(art.day), lights: lights(art.sky.sun(), art.sky.moon(), art.sky.fireworks) }

    // One unit of the backdrop is the height of the strip.
    this.backdrop.position.z = -BACK
    this.backdrop.scale.setScalar(2 * BACK * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
    camera.add(this.backdrop)
    camera.layers.enable(AIR)
    camera.layers.enable(SMALL)
    scene.add(camera)

    const drop = new THREE.PlaneGeometry(0.0034, 1).translate(0, 0.5, 0)
    this.rain = new THREE.InstancedMesh(
      drop, new THREE.MeshBasicMaterial({ color: C.rain, transparent: true, opacity: 0, depthWrite: false, fog: false }), RAIN.drops,
    )
    this.rain.frustumCulled = false
    this.rain.renderOrder = 2
    this.rain.layers.set(AIR)
    for (let i = 0; i < this.seeds.length; i++) this.seeds[i] = random()
    scene.add(this.rain)
  }

  // Has the land behind a port made before it is needed.
  prepare(look: Look, art: Art | null): void {
    ;(art ? this.landOf(art, art.sky.land) : this.landOf(look, HORIZONS[look])).visible = false
  }

  // The land behind a port, in a few meshes however much stands on it. It runs on well past the edges of most screens.
  private landOf(key: Look | Art, make: () => THREE.Group): THREE.Group {
    let land = this.lands.get(key)
    if (!land) {
      land = new THREE.Group()
      // Each row of it goes by at a pace of its own.
      for (const row of make().children) {
        const { depth = 0, pace = paceOf(depth) } = row.userData.air as { depth?: number; pace?: number }
        const layer = new THREE.Group()
        layer.userData.pace = pace
        for (const part of bake(row, 3)) {
          const mesh = new THREE.Mesh(part, this.clay)
          mesh.layers.set(AIR)
          layer.add(mesh)
        }
        land.add(layer)
      }
      land.rotation.x = TILT
      this.lands.set(key, land)
      this.backdrop.add(land)
    }
    return land
  }

  // Lets go of the land behind every port but these.
  forget(but: (Look | Art)[]): void {
    for (const [key, land] of this.lands) {
      if (but.includes(key)) continue
      discard(land)
      this.lands.delete(key)
    }
  }

  // Keeps the land where it belongs behind the port. It is drawn for the close view, and grows and shrinks with the port as the
  // view goes in and out, so that its feet stay on the back edge of the quay. As the view goes along the quay each row of it
  // goes along too, the slower the further off it lies, and as the view draws off to the whole port the far rows shrink the least,
  // as hills do. Called again once the camera has moved, or it would trail a frame behind.
  private behind: THREE.Group | null = null
  private readonly edge = new THREE.Vector3()
  follow(view: { x: number }): void {
    const land = this.behind
    if (!land) return
    // Where the back edge is on the screen now, and how much height fits in at that distance.
    this.camera.updateMatrixWorld()
    const at = this.edge.copy(EDGE).setX(this.camera.position.x).applyMatrix4(this.camera.matrixWorldInverse)
    const fits = -at.z * 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))
    const scale = CLOSE_VIEW / fits
    land.position.y = at.y / fits
    for (const row of land.children) {
      const pace: number = row.userData.pace
      const size = scale < 1 ? scale ** Math.min(1, 0.27 + pace * 1.1) : scale
      row.scale.setScalar(size)
      row.position.x = (0.1 - (view.x * pace) / CLOSE_VIEW) * size
    }
  }

  // `jump` takes the weather over at once, for a change of port.
  // `speed` is how many times faster than life the game runs, which the whole sky keeps up with.
  // `view` is the stretch of quay on screen: where it is centred, how wide it is and how much height it shows.
  update(dt: number, hour: number, goal: Weather, view: { x: number; span: number; tall: number }, water: Water, look: Look, art: Art | null = null, jump = false, speed = 1): void {
    const w = this.weather
    // Seconds of the game's own time. Past this the clouds would only flicker.
    const passed = dt * Math.min(speed, 60)
    const ease = jump ? 1 : 1 - Math.exp(-passed / 18)
    for (const key of Object.keys(w) as (keyof Weather)[]) w[key] += (goal[key] - w[key]) * ease

    const own = art && this.own?.art === art ? this.own : null
    const moods = own?.moods ?? MOODS_EVERYWHERE
    const next = moods.findIndex((mood) => mood.hour > hour)
    const a = moods[next - 1]
    const b = moods[next]
    const t = (hour - a.hour) / (b.hour - a.hour)
    const { now } = this
    for (const tone of TONES) now.tones[tone].lerpColors(a.tones[tone], b.tones[tone], t)
    now.sunIntensity = a.sunIntensity + (b.sunIntensity - a.sunIntensity) * t
    now.skyIntensity = a.skyIntensity + (b.skyIntensity - a.skyIntensity) * t
    now.night = a.night + (b.night - a.night) * t
    this.night = now.night

    // Cloud greys the paper, mist pales it, a storm darkens it.
    const { tones } = now
    const top = this.top.value.copy(tones.top).lerp(tones.veil, w.cover * 0.85)
    const horizon = this.horizon.value.copy(tones.horizon).lerp(tones.veil, w.cover * 0.6)
    const floor = this.floor.value.copy(tones.floor).lerp(tones.veil, w.cover * 0.2)
    const cloud = this.cloudTone.value.copy(tones.cloud).lerp(tones.veil, w.cover ** 2 * 0.45)
    const pale = this.scratch.copy(horizon).lerp(cloud, 0.6)
    top.lerp(pale, w.mist * 0.7)
    horizon.lerp(pale, w.mist * 0.7)
    floor.lerp(pale, w.mist * 0.25)
    const dark = this.scratch.copy(this.storm).multiplyScalar(1 - 0.6 * now.night)
    top.lerp(dark, w.gloom * 0.6)
    horizon.lerp(dark, w.gloom * 0.45)
    floor.lerp(dark, w.gloom * 0.2)
    cloud.lerp(dark.multiplyScalar(0.82), w.gloom * 0.7)
    this.hazeTone.value.copy(horizon)
    this.distance.value = (1 - 0.75 * w.mist) * (1 - 0.3 * w.cover ** 3) * (1 - 0.3 * w.gloom)
    const shown = own ? this.landOf(own.art, own.art.sky.land) : this.landOf(look, HORIZONS[look])
    for (const land of this.lands.values()) land.visible = land === shown
    this.behind = shown
    this.follow(view)
    this.haze.value = 0.06 + 0.05 * w.cover
    this.mist.value = w.mist

    // Under cloud the sun is weaker and whiter, the shadows fade and more of the light comes from the sky.
    const veiled = Math.max(w.cover, w.mist)
    this.sun.color.copy(tones.sun).lerp(tones.sky, w.cover * 0.5)
    this.sun.intensity = now.sunIntensity * (1 - 0.55 * w.cover) * (1 - 0.45 * w.gloom) * (1 - 0.3 * w.mist)
    this.sun.shadow.intensity = 1 - 0.65 * veiled
    this.fill.color.copy(tones.sky)
    this.fill.groundColor.copy(tones.bounce)
    this.fill.intensity = now.skyIntensity * (1 + 0.22 * w.cover) * (1 - 0.3 * w.gloom)
    this.scene.environmentIntensity = LIGHT.environmentIntensity * (1 - 0.55 * now.night) * (1 - 0.25 * w.gloom)

    // The sun comes up over the town, passes behind the viewer and goes down over the sea. The moon is up
    // from nine in the evening until five and goes the same way round; they change places at twilight,
    // when neither throws any light.
    const offset = this.sun.position
    const up = (hour + 3) % 24
    if (up > 8) {
      const arc = ((hour - 5) / 16) * Math.PI
      offset.set(6.5 * Math.cos(arc), 3 + 6.5 * Math.sin(arc), 6)
    } else {
      offset.set(4 * Math.cos((up / 8) * Math.PI), 8, 6)
    }
    // The shadow map covers what is on screen, moved along in steps so that the edges of the shadows do not crawl.
    const wide = view.span / 2 + 2 > NEAR_SHADOW
    const before = this.centre.x
    this.centre.x = wide ? (BLOCK.x0 + BLOCK.x1) / 2 : Math.round(view.x / 2) * 2
    this.centre.z = wide ? 0.9 : -0.3
    this.sun.target.position.copy(this.centre)
    const lens = this.sun.shadow.camera
    const reach = wide ? (BLOCK.x1 - BLOCK.x0) / 2 + 3 : NEAR_SHADOW + 1
    if (lens.top !== reach) {
      lens.top = reach
      lens.bottom = -reach
      lens.right = wide ? 5.6 : 3
      lens.left = -lens.right
      lens.updateProjectionMatrix()
      this.sun.shadow.needsUpdate = true
    }
    if (this.centre.x !== before) this.sun.shadow.needsUpdate = true
    offset.setLength(24).add(this.centre)

    // Storm light brings the lamps on as night does.
    nightfall(Math.max(now.night, w.gloom * 0.6))

    // The same light falls on the land and the clouds as on the port.
    this.camera.updateMatrixWorld()
    this.aim.value.copy(offset).sub(this.centre).transformDirection(this.camera.matrixWorldInverse)
    const strength = this.sun.intensity * 0.2
    this.bright.value.copy(tones.sky).multiplyScalar(this.fill.intensity * 0.5)
    this.dim.value.copy(tones.sky).multiplyScalar(this.fill.intensity * 0.36).lerp(this.scratch.copy(top).multiplyScalar(0.72), 0.25)
    this.bright.value.add(this.scratch.copy(this.sun.color).multiplyScalar(strength))
    this.cloudShade.value.copy(cloud).lerp(top, 0.62).multiplyScalar(0.88)
    this.dusk.value = smooth((Math.max(now.night, w.gloom * 0.6) - 0.35) / 0.4)

    // What hangs further back is moved out by as much as the distance draws it in.
    const hang = (mesh: THREE.Mesh, x: number, y: number, size: number, z: number): void => {
      const out = 1 + z * this.backdrop.scale.x / BACK
      mesh.position.set(x * out, y * out, -z)
      mesh.scale.setScalar(size * out)
      // It turns its face to the viewer, or out at the ends of a wide strip it would be seen from the side.
      mesh.rotation.order = 'YXZ'
      mesh.rotation.y = -Math.atan2(x * this.backdrop.scale.x, BACK)
    }
    this.drift += passed * w.wind * 0.03
    for (const c of this.clouds) {
      const x = (((c.x + this.drift * c.speed - view.x * 0.03) % BELT) + BELT) % BELT
      const out = 1 - c.mesh.position.z * this.backdrop.scale.x / BACK
      c.mesh.position.x = (x - BELT / 2) * out
      c.mesh.position.y = c.y * out
      c.mesh.rotation.y = -Math.atan2((x - BELT / 2) * this.backdrop.scale.x, BACK)
      c.mesh.userData.presence = c.weight * smooth((w.cover - c.from) / 0.14) * (1 - 0.5 * w.mist)
      c.mesh.visible = c.mesh.userData.presence > 0.002
    }
    this.stars.value = smooth((now.night - 0.6) / 0.4) * (1 - w.cover) ** 1.5 * (1 - 0.8 * w.mist)
    for (const field of [this.starField, this.bigStars]) {
      field.visible = this.stars.value > 0.002
    }

    // The sun is up out of the hills in the east, high at noon, and down over the sea; the moon follows it by night.
    // In the east both keep low until they are clear of the status chips.
    const ride = (arc: number): [number, number] => {
      const high = Math.sin(arc)
      return [this.camera.aspect * 0.38 * Math.cos(arc), 0.29 + 0.105 * (arc < Math.PI / 2 ? high ** 5 : high)]
    }
    const lights = own?.lights ?? this.common
    for (const set of [this.common, this.own?.lights]) if (set && set !== lights) for (const mesh of [set.sun, set.moon, ...set.shells.flatMap(({ heads, rocket }) => [rocket, ...heads])]) mesh.visible = false
    const day = (hour - 5.4) / 15.2
    const arc = day * Math.PI
    this.sunlight.value = smooth(Math.min(day, 1 - day) / 0.04) * (1 - 0.92 * smooth((w.cover - 0.45) / 0.5)) * (1 - 0.7 * w.mist)
    lights.sun.visible = this.haloes.sun.visible = this.haloes.spill.visible = this.sunlight.value > 0.002
    if (lights.sun.visible) {
      const [x, y] = ride(arc)
      hang(lights.sun, x, y, 1.16, DEPTH.sun)
      hang(this.haloes.sun, x, y, 0.36, DEPTH.halo)
      hang(this.haloes.spill, x, y, 0.26, DEPTH.burst)
      lights.sun.rotation.z = -arc * 0.25
      this.halo.value.copy(tones.sun).lerp(this.gold, 0.6)
    }
    this.moonlight.value = up > 8 ? 0 : smooth(Math.min(up, 8 - up) / 0.7) * (1 - 0.85 * w.cover) * (1 - 0.5 * w.mist)
    lights.moon.visible = this.haloes.moon.visible = this.moonlight.value > 0.002
    if (lights.moon.visible) {
      const [x, y] = ride((up / 8) * Math.PI)
      if (dt > 0) this.moonPace = Math.abs(x - this.moonX) < 0.2 ? (x - this.moonX) / (dt * hurry(speed)) : 0
      this.moonX = x
      hang(lights.moon, x, y, 1.2, DEPTH.sun)
      hang(this.haloes.moon, x, y, 0.26, DEPTH.halo)
    }
    this.celebrate(dt * hurry(speed), lights.shells, smooth(Math.min(up, 5 - up) / 0.6) * (1 - 0.7 * w.cover), hang)

    if (own) {
      const low = (1 - Math.max(0, Math.sin(arc))) ** 1.5 * (1 - now.night)
      water.film(this.scratch.copy(horizon).lerp(top, now.night), 0.2 * low + 0.02 * now.night, now.night)
      nightnet.value.set(own.art.water.glow).multiplyScalar(0.75 * smooth((now.night - 0.4) / 0.6))
      sunnet.value = (now.sunIntensity / 2.7) * (1 - w.cover) * (1 - now.night)
    }

    this.fall(dt, view, water)
  }

  // The fair's fireworks: each climbs, opens fast and then ever slower, sinks a little and goes out. Then another goes up
  // somewhere else in another colour.
  private celebrate(dt: number, shells: Shell[], show: number, hang: (mesh: THREE.Mesh, x: number, y: number, size: number, z: number) => void): void {
    this.party += dt
    const { climb, open, fade } = FLIGHT
    for (const shell of shells) {
      let age = this.party - shell.lit
      if (age > climb + open + fade + shell.wait) {
        shell.lit = this.party
        shell.wait = 0.6 + Math.random() * 3
        // Clear of the tabs at the left and the status chips at the right.
        shell.x = (-0.4 + Math.random() * 0.62) * this.camera.aspect
        // Nor in front of the moon, now or by the time it has gone out: when the game races, so does she.
        const later = this.moonX + this.moonPace * (climb + open + fade)
        const [from, to] = [Math.min(this.moonX, later) - 0.2, Math.max(this.moonX, later) + 0.2]
        if (shell.x > from && shell.x < to) shell.x = (shell.x - from < to - shell.x && from > -0.42 * this.camera.aspect) || to > 0.3 * this.camera.aspect ? from : to
        shell.y = 0.385 + Math.random() * 0.03
        shell.size = 0.06 + Math.random() * 0.03
        shell.head = Math.floor(Math.random() * shell.heads.length)
        age = 0
      }
      const { rocket, heads } = shell
      const up = Math.min(1, age / climb)
      rocket.userData.presence = show * smooth(up * 8) * smooth((1 - up) * 7)
      rocket.visible = rocket.userData.presence > 0.002
      if (rocket.visible) hang(rocket, shell.x, shell.y - 0.2 * (1 - up) ** 2, 1, DEPTH.burst)
      const since = age - climb
      heads.forEach((head, k) => {
        head.userData.presence = k === shell.head && since > 0 ? show * smooth(since * 6) * (1 - smooth((since - open) / fade)) : 0
        head.visible = head.userData.presence > 0.002
        if (!head.visible) return
        const spread = 1 - Math.exp(-since * 3.2)
        hang(head, shell.x, shell.y - 0.009 * since ** 1.6, shell.size * (0.12 + 0.88 * spread + 0.04 * since), DEPTH.burst)
        head.rotation.z = since * 0.08
      })
    }
  }

  private fall(dt: number, view: { x: number; span: number }, water: Water): void {
    const w = this.weather
    this.clock += dt
    const drops = Math.round(RAIN.drops * Math.min(1, w.rain))
    this.rain.count = drops
    this.rain.visible = drops > 0
    if (!drops) return
    ;(this.rain.material as THREE.MeshBasicMaterial).opacity = 0.34 * (1 - 0.45 * this.night)
    const width = view.span + 2
    const slant = 0.1 + 0.16 * w.wind
    const speed = RAIN.fall * (1 + 0.4 * w.gloom)
    const length = 0.07 + 0.05 * w.gloom
    const { streak, seeds } = this
    streak.rotation.z = Math.atan(slant)
    streak.scale.set(1, length, 1)
    for (let i = 0; i < drops; i++) {
      const fallen = (this.clock * speed * (0.8 + seeds[i * 3 + 2] * 0.4) + seeds[i * 3 + 1] * RAIN.top) % RAIN.top
      const x = seeds[i * 3] * width + fallen * slant
      streak.position.set(
        view.x - width / 2 + ((((x - view.x) % width) + width) % width),
        RAIN.top - fallen,
        LAND_Z0 + ((seeds[i * 3 + 1] * 7.3 + seeds[i * 3 + 2]) % 1) * (BLOCK.z1 - LAND_Z0 + 0.3),
      )
      streak.updateMatrix()
      this.rain.setMatrixAt(i, streak.matrix)
    }
    this.rain.instanceMatrix.needsUpdate = true

    // Every so often a drop rings the water.
    this.splashes += dt * w.rain * 30
    while (this.splashes >= 1) {
      this.splashes--
      water.disturb(view.x + (Math.random() - 0.5) * view.span, QUAY_Z + 0.08 + Math.random() * 0.95, -0.003, 0.04)
    }
  }
}
