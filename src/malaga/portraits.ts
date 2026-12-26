// Takes a portrait of every design in the town, all on one sheet, for the cards. Run by `npm run portraits`, whenever a
// design changes, and never by the game itself.
import * as THREE from 'three/webgpu'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { SMALL } from '../gleam'
import { fuse } from '../kit'
import { C } from '../style'
import { CATALOG, build } from './catalog'
import '../matte'

const TILE = 240
// `portrait()` in `city.ts` cuts the sheet up again, in the same number of columns.
const COLS = 12
const renderer = new THREE.WebGPURenderer({ antialias: true, alpha: true })
renderer.setPixelRatio(1)
renderer.setSize(TILE * 2, TILE * 2, false)
renderer.shadowMap.enabled = true
renderer.toneMapping = THREE.NeutralToneMapping
await renderer.init()
const scene = new THREE.Scene()
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
scene.environmentIntensity = 0.55
const sun = new THREE.DirectionalLight(C.sun, 2.6)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
sun.shadow.normalBias = 0.002
scene.add(sun, sun.target, new THREE.HemisphereLight(C.sky, C.bounce, 0.9))
const eye = new THREE.PerspectiveCamera(14, 1, 0.05, 40)
eye.layers.enable(SMALL)

const all = CATALOG.flatMap(({ id, designs }) => designs.map((design) => ({ kind: id, design })))
const sheet = document.createElement('canvas')
sheet.width = TILE * COLS
sheet.height = TILE * Math.ceil(all.length / COLS)
const pen = sheet.getContext('2d')!
pen.imageSmoothingQuality = 'high'
for (const [n, { kind, design }] of all.entries()) {
  const model = fuse(build(kind, design.id, design.paint, [], 3, true))
  scene.add(model)
  const box = new THREE.Box3().setFromObject(model)
  const middle = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  // The promenade runs on past the edges of its picture.
  const reach = Math.max(size.y * 1.02 + size.z * 0.25, size.x * 1.02 + size.z * 0.25) * (kind === 'promenade' ? 0.27 : 0.56)
  const far = reach / Math.tan(THREE.MathUtils.degToRad(7))
  eye.position.set(middle.x + far * 0.27, middle.y + far * 0.27, middle.z + far * 0.92)
  eye.lookAt(middle)
  const r = Math.max(size.x, size.y, size.z)
  sun.position.set(middle.x - r * 1.6, middle.y + r * 2.6, middle.z + r * 2.4)
  sun.target.position.copy(middle)
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.01, far: r * 8 })
  sun.shadow.camera.updateProjectionMatrix()
  await renderer.renderAsync(scene, eye)
  pen.drawImage(renderer.domElement, (n % COLS) * TILE, Math.floor(n / COLS) * TILE, TILE, TILE)
  scene.remove(model)
}
;(window as unknown as { sheet: string }).sheet = sheet.toDataURL('image/webp', 0.9)
