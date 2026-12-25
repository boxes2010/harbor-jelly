// Everything there is to choose from in Málaga, and how a choice is turned into a model.
import * as THREE from 'three/webgpu'
import { rbox } from '../kit'
import { C } from '../style'
import { BOATS } from './boats'
import { CAFES } from './cafes'
import { dress } from './extras'
import { FINER } from './finer'
import { FINER2 } from './finer2'
import { SIGHTS2 } from './finer3'
import { GARDENS } from './gardens'
import { HOMES, type Design } from './homes'
import { group, type Model, type Paint } from './parts'
import { CATS } from './cats'
import { SIGHTS, type Sight } from './sights'
import { LAMPS, PROMENADES, type Lamp } from './streets'

export type KindId = 'homes' | 'cafes' | 'gardens' | 'boats' | 'lamps' | 'promenade' | 'sights' | 'cats'
export interface Kind { id: KindId; designs: Design[] }
export const CATALOG: Kind[] = [
  { id: 'homes', designs: HOMES }, { id: 'cafes', designs: CAFES }, { id: 'gardens', designs: GARDENS }, { id: 'boats', designs: BOATS },
  { id: 'lamps', designs: LAMPS }, { id: 'promenade', designs: PROMENADES }, { id: 'sights', designs: SIGHTS as Design[] }, { id: 'cats', designs: CATS },
]
// The designs that were asked for in more detail take the place of the first ones.
const REDONE: Record<string, Record<string, object>> = { ...FINER, ...FINER2, sights: SIGHTS2 }
for (const { id: kind, designs } of CATALOG) for (const design of designs) Object.assign(design, REDONE[kind]?.[design.id])
export const designOf = (kind: KindId, id: string): Design => CATALOG.find((one) => one.id === kind)!.designs.find((one) => one.id === id)!

export function build(kind: KindId, id: string, paint: Paint, extras: string[] = [], stage = 3, studio = false): Model {
  const design = designOf(kind, id)
  if (kind === 'sights') return (design as unknown as Sight).build(paint, stage)
  const model = design.build(paint)
  if (extras.length) dress(kind, model, extras)
  const { span } = design as Lamp
  if (studio && span) {
    const g = group(model)
    const other = design.build(paint)
    model.position.x = -0.14
    other.position.x = 0.14
    return g.add(other, span(paint, [-0.14, 0, 0], [0.14, 0, 0])) as Model
  }
  if (studio && kind === 'boats') {
    const sea = rbox(0.4, 0.05, 0.22, C.waterBody, 0, -0.026, 0, 0.02)
    return group(model, sea)
  }
  return model
}
export type { Design, Model, Paint, Sight }
void THREE
