import * as THREE from 'three/webgpu'
import type { Mood } from '../../style'
import type { Inlay } from './inlay'

// The colours of the plain ground and the harbour's own buildings.
export interface Skin {
  sand: string
  under: string
  apron: string
  joint: string
  road: string
  yard: string
  line: string
  coping: string
  edge: string
  house: string
  roof: string
  trim: string
  shop: string
  vault: string
  door: string
  tank: string
  band: string
}

// A shape cut from paper for the sky, in its colour. One unit is the height of the strip.
export type Piece = [shape: THREE.BufferGeometry, color: string]

export interface Shoal {
  // One fish, looking along x, painted at its corners.
  fish: THREE.BufferGeometry
  count: number
  // Where they keep to, how far they roam, and how tightly they swim.
  x: number
  roam: number
  spread: number
  depth: number
}

// The look of everything at a port that is not a ship or working gear.
export interface Art {
  // The light in the sea comes up after dark: `glow` is its colour.
  water: { surface: string; body: string; reach: number; glow: string }
  day: Mood[]
  skin: Skin
  // The quay wall, the paving of the apron and the bottom of the sea: flat work goes in the inlay, solid
  // things in `g`, which is baked into one piece, and what moves or shines in `live`.
  wall(flat: Inlay, from: number, to: number): void
  apron(flat: Inlay): void
  bed(flat: Inlay, g: THREE.Group, live: THREE.Group): void
  shoals: Shoal[]
  sky: {
    sun: Piece[]
    moon: Piece[]
    star: THREE.BufferGeometry
    cloud?: (random: () => number) => THREE.BufferGeometry
    // What bursts over the bay at night.
    bursts?: Piece[]
    far: THREE.BufferGeometry[]
    near: THREE.BufferGeometry[]
    pale: THREE.BufferGeometry[]
  }
}
