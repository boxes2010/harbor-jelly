// Little things to add on top of a design, fitted to whatever size it is.
import { ball, bar, chip, cyl, rand, rbox } from '../kit'
import { C } from '../style'
import { at, awning, azulejos, barrel, climber, farolillo, fruitTree, group, palm, parasol, person, pot, string, table, type Model, type Size } from './parts'
import type { KindId } from './catalog'

export interface Extra { id: string; name: string; from: number; add: (s: Size) => Model }
const flags = (from: [number, number, number], to: [number, number, number], n: number): Model => {
  const g = group()
  for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n
    const y = from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.02
    g.add(chip(0.013, 0.014, 0.002, [C.signalRed, C.signalYellow, C.green, C.white, C.signalBlue][k % 5], from[0] + (to[0] - from[0]) * t, y - 0.007, from[2] + (to[2] - from[2]) * t))
  }
  return g
}
const cat = (x: number, y: number, z: number, color: string): Model => at(group(ball(0.0095, color, 0, 0.008, 0), ball(0.0068, color, 0.009, 0.014, 0.003), chip(0.0034, 0.005, 0.0024, color, 0.0055, 0.0205, 0.003), chip(0.0034, 0.005, 0.0024, color, 0.0125, 0.0205, 0.003), bar([-0.008, 0.005, 0], [-0.018, 0.013, 0], 0.0018, color, 5)), x, y, z)

const HOUSE: Extra[] = [
  { id: 'pots', name: 'Flower pots', from: 1, add: ({ w, d }) => group(...[-0.42, -0.24, 0.24, 0.42].map((t, k) => pot(w * t, d / 2 + 0.034, [C.signalRed, C.coral, C.pink, C.signalYellow][k], 1.1))) },
  { id: 'climber', name: 'Bougainvillea', from: 2, add: ({ w, h, d }) => climber(0.075, h * 0.95, w / 2 - 0.022, d / 2 + 0.006, C.berry, 17) },
  { id: 'laundry', name: 'Washing line', from: 2, add: ({ w, h, d }) => {
    const y = h * 0.62
    const g = group(bar([-w * 0.46, y, d / 2 + 0.036], [w * 0.46, y, d / 2 + 0.036], 0.0011, C.iron, 4), bar([-w * 0.46, y, d / 2], [-w * 0.46, y, d / 2 + 0.036], 0.0016, C.iron, 4), bar([w * 0.46, y, d / 2], [w * 0.46, y, d / 2 + 0.036], 0.0016, C.iron, 4))
    for (let k = 0; k < 6; k++) g.add(chip(k % 2 ? 0.018 : 0.024, k % 2 ? 0.024 : 0.018, 0.002, [C.white, C.paleBlue, C.coral, C.signalYellow, C.white, C.mint][k], ((k + 0.5) / 6 - 0.5) * w * 0.84, y - (k % 2 ? 0.013 : 0.01), d / 2 + 0.036))
    return g
  } },
  { id: 'tree', name: 'Orange tree', from: 3, add: ({ w, d }) => fruitTree(0.024, C.orange, -w / 2 - 0.004, d / 2 + 0.04) },
  { id: 'lights', name: 'Fairy lights', from: 4, add: ({ w, h, d }) => group(string([-w / 2, h * 0.96, d / 2 + 0.012], [w / 2, h * 0.96, d / 2 + 0.012], 12, [C.lampWarm], 0.0044, 0.022), string([-w / 2, h * 0.55, d / 2 + 0.03], [w / 2, h * 0.55, d / 2 + 0.03], 12, [C.lampAmber, C.lampWarm], 0.0038, 0.018)) },
  { id: 'fair', name: 'Fair flags', from: 5, add: ({ w, h, d }) => group(flags([-w / 2 - 0.01, h * 0.99, d / 2 + 0.02], [w / 2 + 0.01, h * 0.99, d / 2 + 0.02], 13), farolillo(-w * 0.36, h * 0.8, d / 2 + 0.03, C.signalRed, 0.012), farolillo(w * 0.36, h * 0.8, d / 2 + 0.03, C.green, 0.012)) },
  { id: 'cat', name: 'A cat of its own', from: 6, add: ({ w, d }) => group(rbox(0.036, 0.006, 0.022, C.maroon, w * 0.14, 0.003, d / 2 + 0.05, 0.002), cat(w * 0.13, 0.006, d / 2 + 0.05, C.orange)) },
]
const TERRACE: Extra[] = [
  { id: 'pots', name: 'Flower pots', from: 1, add: ({ w, d }) => group(...[-0.5, 0.5].map((t, k) => pot(w * t, d / 2 + 0.03, k ? C.coral : C.signalRed, 1.25))) },
  { id: 'parasols', name: 'More tables', from: 2, add: ({ w, d }) => group(...[-0.36, 0.36].flatMap((t, k) => [table(w * t, d / 2 + 0.07, C.white, C.signalBlue), parasol(w * t, d / 2 + 0.07, k ? C.signalRed : C.signalBlue)])) },
  { id: 'barrels', name: 'Wine barrels', from: 2, add: ({ w, d }) => group(barrel(w / 2 + 0.006, d / 2 + 0.012), barrel(w / 2 + 0.03, d / 2 + 0.008), barrel(w / 2 + 0.018, d / 2 + 0.012, 0.026)) },
  { id: 'guitar', name: 'Guitarist', from: 3, add: ({ w, d }) => group(person(-w * 0.12, d / 2 + 0.082, C.iron), ball(0.0075, C.orange, -w * 0.12, 0.02, d / 2 + 0.094), bar([-w * 0.12, 0.022, d / 2 + 0.095], [-w * 0.12 - 0.02, 0.032, d / 2 + 0.095], 0.0016, C.timber, 5), chip(0.014, 0.003, 0.01, C.ochre, -w * 0.12 + 0.02, 0.002, d / 2 + 0.09)) },
  { id: 'lights', name: 'Fairy lights', from: 4, add: ({ w, h, d }) => group(string([-w / 2, h * 0.95, d / 2 + 0.01], [w / 2, h * 0.95, d / 2 + 0.07], 11, [C.lampWarm], 0.0044, 0.02), string([w / 2, h * 0.95, d / 2 + 0.01], [-w / 2, h * 0.95, d / 2 + 0.07], 11, [C.lampAmber], 0.0044, 0.02)) },
  { id: 'fair', name: 'Fair flags', from: 5, add: ({ w, h, d }) => flags([-w / 2, h, d / 2 + 0.025], [w / 2, h, d / 2 + 0.025], 13) },
]
const DECK: Extra[] = [
  { id: 'flags', name: 'Dressed with flags', from: 1, add: ({ w, h }) => group(cyl(0.0018, 0.0018, 0.11, C.white, -w * 0.4, h + 0.055, 0, 5), flags([w * 0.44, h + 0.02, 0], [-w * 0.4, h + 0.11, 0], 13)) },
  { id: 'nets', name: 'Nets and floats', from: 2, add: ({ w, h, d }) => group(...[0, 1, 2, 3, 4].map((k) => ball(0.009, k % 2 ? C.orange : C.tealDeep, -w * 0.3 + k * 0.012, h + 0.008, d * 0.2 - (k % 2) * 0.012))) },
  { id: 'lantern', name: 'Night lantern', from: 3, add: ({ w, h }) => group(cyl(0.0016, 0.0016, 0.05, C.iron, w * 0.36, h + 0.025, 0, 5), farolillo(w * 0.36, h + 0.058, 0, C.lampAmber, 0.01)) },
  { id: 'cat', name: 'A cat on deck', from: 4, add: ({ w, h }) => cat(w * 0.2, h + 0.005, 0.008, C.rubber) },
]
const PLOT: Extra[] = [
  { id: 'bench', name: 'Bench', from: 1, add: ({ w, d }) => at(group(chip(0.05, 0.004, 0.015, C.timber, 0, 0.015, 0), chip(0.05, 0.013, 0.003, C.timber, 0, 0.025, -0.008), chip(0.004, 0.015, 0.013, C.iron, -0.02, 0.0075, 0), chip(0.004, 0.015, 0.013, C.iron, 0.02, 0.0075, 0)), -w * 0.26, 0, d / 2 + 0.014) },
  { id: 'tiles', name: 'Tiled edge', from: 2, add: ({ w, d }) => azulejos(w, 0.013, 0, 0.007, d / 2 + 0.002) },
  { id: 'lights', name: 'Garden lights', from: 3, add: ({ w, d }) => group(...[-0.45, -0.15, 0.15, 0.45].map((t) => farolillo(w * t, 0.012, d / 2 + 0.008, C.lampWarm, 0.0068))) },
  { id: 'butterflies', name: 'Butterflies', from: 4, add: ({ w, d }) => {
    const random = rand(5)
    const g = group()
    for (let k = 0; k < 7; k++) {
      const [x, y, z] = [(random() - 0.5) * w, 0.05 + random() * 0.07, d * 0.2 + random() * 0.04]
      for (const side of [-1, 1]) {
        const wing = chip(0.0085, 0.0014, 0.009, [C.signalYellow, C.coral, C.white, C.violet][k % 4], x + side * 0.0045, y, z)
        wing.rotation.z = side * 0.6
        g.add(wing)
      }
    }
    return g
  } },
]
export const EXTRAS: Partial<Record<KindId, Extra[]>> = { homes: HOUSE, cafes: TERRACE, boats: DECK, gardens: PLOT }
export function dress(kind: KindId, model: Model, ids: string[]): void {
  for (const id of ids) {
    const extra = EXTRAS[kind]?.find((one) => one.id === id)
    if (extra) model.add(extra.add(model.userData.size as Size))
  }
}
void [awning, palm]
