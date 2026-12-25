import { SEABED } from './kit'

// The bottom of the sea from the quay to the far shore: the channel, which dredging lowers, then a bank, then a beach.
export const BANK = { edge: 1.9, shelf: 2.15, beach: 2.5, shore: 3.05 }
// How much lower each step of dredging leaves the channel.
export const DIG = 0.055
export const MOST_DUG = 5
// How high the bottom lies past the channel.
export const bankAt = (z: number): number => SEABED + 0.27 * Math.min(1, Math.max(0, (z - BANK.beach) / (BANK.shore - BANK.beach)))
