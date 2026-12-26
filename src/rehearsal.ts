// Stand-ins for what is not about yet when the game opens: the ships of every line that calls here, a lorry, a box in the air, somebody
// out for a walk. They are in the one picture that is drawn behind the loading screen (`drawAll` in `main.ts`) and in no other, so that
// the first real one does not hold anything up when it comes.
import * as THREE from 'three/webgpu'
import { rigFor, shipBody } from './models/ships'
import { tractor, truck } from './models/vehicles'
import { stroller } from './malaga/cats'
import { BoxPool } from './sim/boxes'
import { CATS } from './sim/city'
import type { Port } from './sim/game'
import { CLASSES } from './sim/layout'
import { C, FINISH } from './style'

// What goes about on the ground. It has to be put in a crowd's group to be drawn as such things are.
export function movers(): THREE.Group {
  return new THREE.Group().add(truck(0, C.signalBlue), tractor(0), new BoxPool().get(0))
}

// The ships are put together one at a time, each by a call of its own, since a big one takes a moment.
export function fleetOf(port: Port): (() => THREE.Object3D)[] {
  const seen = new Set<string>()
  const coat = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: FINISH.hull })
  const paint = { line: coat(C.navy), trim: coat(C.white) }
  return port.def.contracts.filter(({ id }) => port.contracts.includes(id)).flatMap(({ ship, ships }) => ships.flatMap((name) => {
    const rig = rigFor(CLASSES[ship], name)
    if (seen.has(rig.key)) return []
    seen.add(rig.key)
    return [() => shipBody(CLASSES[ship], rig, paint)]
  }))
}

export const walkingCat = (): THREE.Object3D => stroller(CATS[0]).model
