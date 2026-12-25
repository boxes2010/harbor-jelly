import * as THREE from 'three/webgpu'
import {
  attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, float, normalWorld, positionLocal, positionWorld, refract, smoothstep, transformNormalToView, uniform, varying, vec2, vec3, vec4,
  viewportSharedTexture,
} from 'three/tsl'
import { BLOCK, QUAY_Z } from './kit'
import { BANK, MOST_DUG } from './seabed'
import { C } from './style'

// One column of the height field about every 6 cm along the block.
const NX = Math.round((BLOCK.x1 - BLOCK.x0) / 0.0618) + 1
const NZ = 17
// Rows of the surface beyond the height field, how far it runs on to either side, and the size of the whole sheet.
const ROWS = 10
const ASIDE = 9
const WIDE = NX + 2
const DEEP = NZ + ROWS
const WAVE_SPEED = 1.6
const STEP = 1 / 60
// How much the water bends the light, and how much of it there is to look through.
const IOR = 1.25
const THICK = 0.1

export class Water {
  private skin: THREE.MeshPhysicalNodeMaterial
  private clear = new THREE.Color()
  // The colour the surface gives to what is seen through it.
  private wash = uniform(new THREE.Color())
  readonly mesh: THREE.Mesh
  private h = new Float32Array(NX * NZ)
  private v = new Float32Array(NX * NZ)
  // How high the surface stands at each point, and how steeply it slopes either way.
  private swell: THREE.BufferAttribute
  private dx = (BLOCK.x1 - BLOCK.x0) / (NX - 1)
  private dz = (BLOCK.z1 - QUAY_Z) / (NZ - 1)
  // How deep the channel has been dredged, which the colour of the water shows.
  private dug = uniform(0)
  private carry = 0
  // How far the whole surface stands above or below its usual level: the tide.
  level = 0

  // A port with an art of its own has water of its own colour.
  constructor(tint: { surface: string; body: string; reach: number } = { surface: C.waterSurface, body: C.waterBody, reach: 1.6 }) {
    // Past the height field the surface runs on, ever calmer, to the far shore and out of sight to both sides.
    const count = WIDE * DEEP
    const pos = new Float32Array(count * 3)
    const index: number[] = []
    for (let j = 0; j < DEEP; j++) for (let i = 0; i < WIDE; i++) {
      const x = i === 0 ? BLOCK.x0 - ASIDE : i === WIDE - 1 ? BLOCK.x1 + ASIDE : BLOCK.x0 + (i - 1) * this.dx
      const z = j < NZ ? QUAY_Z + j * this.dz : BLOCK.z1 + ((j - NZ + 1) / ROWS) * (BANK.shore + 0.1 - BLOCK.z1)
      pos.set([x, 0, z], (j * WIDE + i) * 3)
      if (i === WIDE - 1 || j === DEEP - 1) continue
      const a = j * WIDE + i
      index.push(a, a + WIDE, a + 1, a + 1, a + WIDE, a + WIDE + 1)
    }

    const geo = new THREE.BufferGeometry()
    this.swell = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('swell', this.swell)
    geo.setIndex(index)

    const material = new THREE.MeshPhysicalNodeMaterial({
      color: tint.surface, roughness: 0.06, ior: IOR, envMapIntensity: 0.3, clearcoat: 1, clearcoatRoughness: 0.05,
    })
    const swell = attribute('swell', 'vec3') as unknown as THREE.Node<'vec3'>
    material.positionNode = vec3(positionLocal.x, swell.x, positionLocal.z)
    material.normalNode = varying(transformNormalToView(vec3(swell.y.negate(), 1, swell.z.negate()).normalize())).normalize()
    // The deeper the water, the less of the bottom comes through: dark in a dredged channel, next to clear on the beach.
    const z = positionWorld.z
    const channel = smoothstep(BANK.edge + 0.1, BANK.edge - 0.2, z).mul(this.dug)
    const shallow = smoothstep(BANK.shelf, BANK.shore, z)
    const reach = float(tint.reach).div(channel.mul(1.6).add(1)).mul(shallow.mul(2.5).add(1))
    // What lies below, seen bent through the surface and tinted by the water in between. The library's own see-through
    // material does the same, but first makes blurred copies of the whole picture in every size, which took longer than
    // drawing everything else.
    const eye = cameraPosition.sub(positionWorld).normalize()
    const ray = refract(eye.negate(), normalWorld, 1 / IOR).normalize().mul(THICK)
    const seen = cameraProjectionMatrix.mul(cameraViewMatrix).mul(vec4(positionWorld.add(ray), 1))
    // Below the lower edge of the picture there is nothing to see, so what is just above it is shown again.
    const at = seen.xy.div(seen.w).mul(vec2(0.5, -0.5)).add(0.5).sub(1).abs().oneMinus()
    const body = new THREE.Color(tint.body)
    const mirrored = float(1).sub(normalWorld.dot(eye).clamp(0, 1)).pow(5).mul(0.988).add(0.012)
    material.backdropNode = viewportSharedTexture(at).rgb
      .mul(this.wash).mul(vec3(body.r, body.g, body.b).pow(float(THICK).div(reach))).mul(mirrored.oneMinus())
    this.skin = material
    this.clear.copy(material.color)
    this.wash.value.copy(material.color)
    this.mesh = new THREE.Mesh(geo, material)
    this.mesh.frustumCulled = false
  }

  dredge(level: number): void {
    this.dug.value = level / MOST_DUG
  }

  // The low sun and the night sky lie on the water as a film of colour.
  // After dark the water itself is deeper.
  film(color: THREE.Color, strength: number, night: number): void {
    this.wash.value.copy(this.clear).multiplyScalar(1 - 0.5 * night)
    this.skin.emissive.copy(color)
    this.skin.emissiveIntensity = strength
  }

  contains(x: number, z: number): boolean {
    return x > BLOCK.x0 && x < BLOCK.x1 && z > QUAY_Z && z < BLOCK.z1
  }

  // While the game runs fast, many ships' worth of wakes would land between two frames: they are left out.
  calm = false

  disturb(x: number, z: number, amount: number, radius = 0.15): void {
    if (this.calm) return
    const ci = (x - BLOCK.x0) / this.dx
    const cj = (z - QUAY_Z) / this.dz
    const ri = Math.ceil(radius / this.dx) * 2
    for (let j = Math.max(0, Math.floor(cj - ri)); j <= Math.min(NZ - 1, Math.ceil(cj + ri)); j++) {
      for (let i = Math.max(0, Math.floor(ci - ri)); i <= Math.min(NX - 1, Math.ceil(ci + ri)); i++) {
        const ddx = (i - ci) * this.dx
        const ddz = (j - cj) * this.dz
        this.h[j * NX + i] += amount * Math.exp(-(ddx * ddx + ddz * ddz) / (radius * radius))
      }
    }
  }

  height(x: number, z: number): number {
    const fi = Math.min(NX - 1.001, Math.max(0, (x - BLOCK.x0) / this.dx))
    const fj = Math.min(NZ - 1.001, Math.max(0, (z - QUAY_Z) / this.dz))
    const i = Math.floor(fi)
    const j = Math.floor(fj)
    const u = fi - i
    const w = fj - j
    const a = j * NX + i
    return this.level + (
      (this.h[a] * (1 - u) + this.h[a + 1] * u) * (1 - w) +
      (this.h[a + NX] * (1 - u) + this.h[a + NX + 1] * u) * w
    )
  }

  update(dt: number): void {
    this.carry += dt
    while (this.carry >= STEP) {
      this.carry -= STEP
      this.step()
    }
    this.sync()
  }

  private step(): void {
    const { h, v } = this
    const kx = (WAVE_SPEED * WAVE_SPEED * STEP) / (this.dx * this.dx)
    const kz = (WAVE_SPEED * WAVE_SPEED * STEP) / (this.dz * this.dz)
    for (let j = 0; j < NZ; j++) {
      const jm = j > 0 ? -NX : 0
      const jp = j < NZ - 1 ? NX : 0
      for (let i = 0; i < NX; i++) {
        const a = j * NX + i
        const im = i > 0 ? -1 : 0
        const ip = i < NX - 1 ? 1 : 0
        v[a] += kx * (h[a + im] + h[a + ip] - 2 * h[a]) + kz * (h[a + jm] + h[a + jp] - 2 * h[a])
        v[a] *= 0.994
      }
    }
    for (let a = 0; a < h.length; a++) h[a] = (h[a] + v[a] * STEP) * 0.9995
  }

  private sync(): void {
    const { h, level } = this
    const to = this.swell.array as Float32Array
    const [ux, uz] = [1 / (2 * this.dx), 1 / (2 * this.dz)]
    let n = 0
    for (let j = 0; j < DEEP; j++) {
      const row = Math.min(j, NZ - 1)
      const calm = j < NZ ? 1 : (1 - (j - NZ + 1) / ROWS) ** 2
      for (let i = 0; i < WIDE; i++) {
        const col = Math.min(NX - 1, Math.max(0, i - 1))
        const a = row * NX + col
        to[n++] = level + h[a] * calm
        to[n++] = calm * (h[a + (col < NX - 1 ? 1 : 0)] - h[a - (col > 0 ? 1 : 0)]) * ux
        to[n++] = calm * (h[a + (row < NZ - 1 ? NX : 0)] - h[a - (row > 0 ? NX : 0)]) * uz
      }
    }
    this.swell.needsUpdate = true
  }
}
