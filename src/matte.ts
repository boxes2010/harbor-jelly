// How light falls on matte paint, which is all there is here but the water. three.js works it out for every sort of surface there is:
// polished metal, mirrors, a room reflected in them. That made long shaders, and each kind of paint kept the graphics driver busy for
// a second or more the first time it was seen, with the picture standing still. Here is only what can be told apart by eye.
import * as THREE from 'three/webgpu'
import { diffuseColor, float, materialRoughness, max, normalView, normalWorld, positionViewDirection, roughness, uniform, vec3 } from 'three/tsl'
import { sharedly } from './steady'

type Num = THREE.Node<'float'>
type Vec = THREE.Node<'vec3'>
interface Sum { addAssign: (light: unknown) => void }
interface Light { lightDirection: Vec; lightColor: Vec; reflectedLight: Record<'directDiffuse' | 'directSpecular', Sum> }
interface Around { context: { irradiance: Vec; ambientOcclusion: Num; reflectedLight: Record<'indirectDiffuse' | 'indirectSpecular', Sum> } }

// The soft light from all round comes from a picture of a room (`RoomEnvironment`). Paint this rough only ever sees it as a smooth
// change from light to dark, so nine numbers do instead of looking it up. They were fitted to that picture, which is all in greys,
// and are right to within a twenty-fifth.
const ROOM = [1.1804, 0.5443, 0.5023, 0.0798, 0.0577, 0.3254, 0.3751, -0.1061, -0.1862]
const [K0, K1, K2, K3, K4] = [0.886227, 1.023328, 0.858086, 0.743125, 0.429043]
const strength = sharedly(uniform(0).onRenderUpdate((frame) => (frame as unknown as { scene: THREE.Scene | null }).scene?.environmentIntensity ?? 0))
function room(): Num {
  const { x, y, z } = normalWorld
  return y.mul(ROOM[1] * K1).add(z.mul(ROOM[2] * K1)).add(x.mul(ROOM[3] * K1)).add(ROOM[0] * K0 - ROOM[6] * 0.247708)
    .add(x.mul(y).mul(ROOM[4] * K2)).add(y.mul(z).mul(ROOM[5] * K2)).add(x.mul(z).mul(ROOM[7] * K2))
    .add(z.mul(z).mul(ROOM[6] * K3)).add(x.mul(x).sub(y.mul(y)).mul(ROOM[8] * K4)).mul(strength).toVar() as unknown as Num
}

// The part of the light that glances off the surface before it takes on the colour: of a lamp, and of what comes from all round.
const GLANCE = 0.04
const SHEEN = 0.033

class Matte extends THREE.LightingModel {
  direct(light: unknown): void {
    const { lightDirection, lightColor, reflectedLight } = light as Light
    const lit = lightColor.mul(normalView.dot(lightDirection).clamp()).toVar()
    reflectedLight.directDiffuse.addAssign(lit.mul(diffuseColor.rgb).mul((1 - GLANCE) / Math.PI))
    const half = lightDirection.add(positionViewDirection).normalize().toVar()
    const [across, along] = [normalView.dot(half).clamp(), lightDirection.dot(half).clamp()]
    const a = roughness.mul(roughness)
    const spread = across.mul(across).mul(a.mul(a).sub(1)).add(1)
    reflectedLight.directSpecular.addAssign(
      lit.mul(a.mul(a).mul(GLANCE / Math.PI / 4)).div(spread.mul(spread).mul(max(along.mul(along), 0.1)).mul(roughness.add(0.5))),
    )
  }
  indirect(builder: unknown): void {
    const { irradiance, ambientOcclusion, reflectedLight } = (builder as Around).context
    const around = room()
    reflectedLight.indirectDiffuse.addAssign(irradiance.div(Math.PI).add(around).mul(diffuseColor.rgb).mul(ambientOcclusion).mul(1 - GLANCE))
    reflectedLight.indirectSpecular.addAssign(around.mul(ambientOcclusion).mul(SHEEN))
  }
}

interface Builder { renderer: THREE.Renderer }
type Setup = (this: THREE.MeshStandardNodeMaterial, builder: Builder, ...rest: unknown[]) => unknown
const standard = THREE.MeshStandardNodeMaterial.prototype as unknown as Record<string, Setup>
const every = THREE.NodeMaterial.prototype as unknown as Record<string, Setup>
const mirrors = (material: THREE.Material) => (material as THREE.MeshPhysicalNodeMaterial).isMeshPhysicalNodeMaterial === true

const { setupEnvironment, setupLightingModel, setupVariants } = standard
standard.setupEnvironment = function (builder) {
  return mirrors(this) ? setupEnvironment.call(this, builder) : null
}
standard.setupLightingModel = function (builder) {
  return mirrors(this) ? setupLightingModel.call(this, builder) : new Matte()
}

// The first pass of the contact shading only asks which way each surface faces. It is told apart by its list of outputs.
const facing = (builder: Builder) => builder.renderer.getMRT() !== null
standard.setupVariants = function (builder) {
  if (facing(builder)) return
  if (mirrors(this)) return setupVariants.call(this, builder)
  roughness.assign(max(this.roughnessNode ? float(this.roughnessNode as Num) : materialRoughness, 0.045))
}
const { setupLighting, setupAmbientOcclusion, setupOutput } = every
every.setupLighting = function (builder) {
  return facing(builder) ? vec3(0) : setupLighting.call(this, builder)
}
every.setupAmbientOcclusion = function (builder) {
  if (!facing(builder)) setupAmbientOcclusion.call(this, builder)
}
every.setupOutput = function (builder, output) {
  return facing(builder) ? output : setupOutput.call(this, builder, output)
}
