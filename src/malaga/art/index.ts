import type { Art } from './art'
import { fair } from './fair'
import { sea } from './sea'

export type { Art }
// Everything at Málaga that is not a ship or working gear: the living bay under the light of the August fair.
export const MALAGA: Art = { ...fair, ...sea }
// The art of each port that has its own. The others keep the common look.
export const artOf = (port: string): Art | null => (port === 'malaga' ? MALAGA : null)
