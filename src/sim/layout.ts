import { BLOCK, BOX, QUAY_TOP } from '../kit'

// Berths in the order they open, from the town end westwards.
export const BERTH_X = [-1.0, -4.3, -7.6, -10.9]
// The channel lies far enough out for the biggest ship to pass another at the quay.
export const LANE_Z = 0.965
// Ships come in from the west and leave to the east, out of the picture even when it shows the whole port.
export const OFF_WEST = BLOCK.x0 - 2.3
export const OFF_EAST = BLOCK.x1 + 2.3

export type ClassId = 'coaster' | 'feeder' | 'panamax' | 'neo' | 'mega' | 'malacca' | 'titan'
export interface ShipClass {
  id: ClassId
  name: string
  length: number
  beam: number
  draft: number
  // How high her side stands out of the water.
  freeboard: number
  bays: number
  rows: number
  tiers: number
  dredge: number
}
// dredge: channel depth level a ship of this class needs before it can call. The first line's ship is four containers
// long, and the last step of dredging lets in one that all but fills a berth.
export const CLASSES: Record<ClassId, ShipClass> = {
  coaster: { id: 'coaster', name: 'Coaster', length: 1.2, beam: 0.21, draft: 0.06, freeboard: 0.085, bays: 4, rows: 2, tiers: 2, dredge: 0 },
  feeder: { id: 'feeder', name: 'Feeder', length: 1.68, beam: 0.31, draft: 0.08, freeboard: 0.115, bays: 6, rows: 3, tiers: 2, dredge: 0 },
  panamax: { id: 'panamax', name: 'Panamax', length: 2.06, beam: 0.4, draft: 0.11, freeboard: 0.145, bays: 7, rows: 4, tiers: 4, dredge: 1 },
  neo: { id: 'neo', name: 'Neo-Panamax', length: 2.42, beam: 0.49, draft: 0.14, freeboard: 0.17, bays: 8, rows: 5, tiers: 5, dredge: 2 },
  mega: { id: 'mega', name: 'Megamax', length: 2.84, beam: 0.57, draft: 0.17, freeboard: 0.19, bays: 10, rows: 6, tiers: 5, dredge: 3 },
  malacca: { id: 'malacca', name: 'Malaccamax', length: 3.06, beam: 0.58, draft: 0.185, freeboard: 0.2, bays: 11, rows: 6, tiers: 5, dredge: 4 },
  titan: { id: 'titan', name: 'Titan', length: 3.24, beam: 0.59, draft: 0.2, freeboard: 0.21, bays: 11, rows: 6, tiers: 6, dredge: 5 },
}
// Smallest first: each step of dredging lets in the next.
export const SIZES = Object.keys(CLASSES) as ClassId[]
// The sizes a channel dredged so far can take, and the biggest of them.
export const afloat = (dredge: number): ClassId[] => SIZES.filter((size) => CLASSES[size].dredge <= dredge)
export const deepest = (dredge: number): ShipClass => CLASSES[afloat(dredge).at(-1)!]
// Her deck lies a little above her side.
export const deckOf = (spec: { freeboard: number }): number => spec.freeboard + 0.024
export const BAY_PITCH = 0.19
export const ROW_PITCH = 0.09

// Mooring bollards stand along the whole quay edge; a berthed ship makes fast to the nearest ones.
export const BOLLARDS = { x0: BLOCK.x0 + 0.5, pitch: 0.6, z: -0.03 }
export const bollardNear = (x: number) => BOLLARDS.x0 + Math.round((x - BOLLARDS.x0) / BOLLARDS.pitch) * BOLLARDS.pitch

// Traffic keeps to the right and goes round one way: west along the yard road, east along the apron under
// the quay cranes. Nothing stops in those two lanes. A vehicle pulls off to its right to be served: into a
// bay beside the stacks, or under a quay crane. Idle tractors wait in quay bays no crane is using.
// The two lanes are one road, between the landside rail of the quay cranes and the stacks, and it runs straight on into the town.
export const BAY_Z = -0.775
export const LANE_WEST = -0.68
export const LANE_EAST = -0.52
export const APRON_Z = -0.33
export const TOWN_IN_Z = LANE_WEST
export const TOWN_OUT_Z = LANE_EAST
// The edges of that road.
export const ROAD = { z0: -0.735, z1: -0.462 }
export const GATE_X = 4.15
export const GATE_STOP_X = 3.74
// Trucks come out of the tunnel at the far end of the town.
export const TRUCK_SPAWN_X = BLOCK.x1 + 0.9
// Where trucks leave the apron lane for the gate, and where they are on the town road again.
export const GATE_OUT = { from: 3.6, to: 4.45 }
// Tugs lie at the east end of the quay, past the last berth, and tow from ahead.
export const TUG_QUAY = { x: 1.45, z: 0.14, pitch: 0.5, room: 3 }

export const GROUND_Y = QUAY_TOP + 0.006
export const DECK_LOCAL_Y = 0.04 + BOX.h / 2
export const VEHICLE_BOX_Y = GROUND_Y + DECK_LOCAL_Y
