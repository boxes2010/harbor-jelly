import * as THREE from 'three/webgpu'
import { GROUND_Y } from '../../sim/layout'
import { BLOCK_PITCH, YARD, YARD_SIZE } from '../../sim/yard'
import { SEABED, bar, fuse, glow } from '../../kit'
import { BAY, FERIA as F, FERIA_DAY } from '../../style'
import type { Art, Piece } from './art'
import { cut, move, ring, star, type Inlay, type Point } from './inlay'
import { EAST, SEAMS, WEST, skyline } from './shared'

// The August fair of Málaga: everything on land that is not working gear, and the sky over it.

// One flounce of a flamenco dress: a band with a scalloped hem, trimmed and spotted.
function flounce(flat: Inlay, x0: number, x1: number, top: number, drop: number, cloth: string, dots: string, trim: string, layer: number): void {
  const n = Math.round((x1 - x0) / 0.115)
  const w = (x1 - x0) / n
  const hem = (deep: number): Point[] => {
    const out: Point[] = [[x0, top], [x1, top]]
    for (let k = n - 1; k >= 0; k--) for (let a = 0; a <= 6; a++) out.push([x0 + (k + 0.5 + Math.cos((a / 6) * Math.PI) * 0.5) * w, top - deep - Math.sin((a / 6) * Math.PI) * w * 0.28])
    return out
  }
  flat.poly(hem(drop), trim, layer).poly(hem(drop - 0.011), cloth, layer + 1)
  for (let k = 0; k < n; k++) {
    flat.disc(x0 + (k + 0.5) * w, top - drop * 0.62, 0.0155, dots, layer + 2, 1, 14)
    if (drop > 0.06) flat.disc(x0 + (k + 1) * w, top - drop * 0.24, 0.0105, dots, layer + 2, 1, 12)
    // The folds between the scallops.
    flat.line([[x0 + k * w, top - drop * 0.6], [x0 + k * w, top - drop + 0.008]], 0.003, trim, layer + 2)
  }
}

const spark = (n: number, r: number, color: string, x: number, y: number): Piece[] => [
  ...Array.from({ length: n }, (_, k): Piece => [cut(move([[0.3, -0.018], [1, -0.034], [1.08, 0], [1, 0.034], [0.3, 0.018]], x, y, r, (k / n) * 6.283)), color]),
  ...Array.from({ length: n }, (_, k): Piece => [cut(move(ring(8, 0.05), x + Math.cos(((k + 0.5) / n) * 6.283) * r * 0.8, y + Math.sin(((k + 0.5) / n) * 6.283) * r * 0.8, r)), F.white]),
]

const DRESSES = [[F.red, F.white, F.white], [F.white, F.red, F.pink], [F.pink, F.white, F.carmine], [F.sky, F.white, F.white], [F.marigold, F.white, F.red], [F.violet, F.white, F.blossom], [F.red, F.white, F.marigold]]

export const fair: Omit<Art, 'water' | 'bed' | 'shoals'> = {
  day: FERIA_DAY,
  skin: {
    sand: BAY.sand, under: BAY.honey, apron: F.albero, joint: F.alberoDark, road: F.road, yard: F.yard, line: F.white, coping: F.white, edge: F.red,
    house: F.white, roof: F.red, trim: F.pink, shop: F.white, vault: F.red, door: F.sky, tank: F.white, band: F.pink,
  },
  wall(flat) {
    flat.box(WEST, EAST, SEABED, 0.08, F.white)
    // Each stretch of the quay wears a dress of its own, and the seams fall between the berths.
    const seams = [EAST, ...SEAMS, WEST].sort((a, b) => a - b)
    seams.slice(0, -1).forEach((x0, k) => {
      const x1 = seams[k + 1]
      const [cloth, dots, trim] = DRESSES[k % DRESSES.length]
      flat.box(x0, x1, SEABED, -0.1, cloth, 1)
      flounce(flat, x0, x1, -0.128, 0.092, cloth, dots, trim, 2)
      flounce(flat, x0, x1, -0.042, 0.078, k % 2 ? cloth : dots, k % 2 ? dots : cloth, trim, 5)
      flounce(flat, x0, x1, 0.08, 0.108, cloth, dots, trim, 8)
    })
  },
  apron(flat, live) {
    // The ochre earth of the fairground, limed in white, and paper lanterns strung from mast to mast behind the stacks.
    for (const z of [-0.1, -0.226]) flat.box(WEST, 3.9, z - 0.004, z + 0.004, F.white, 0)
    for (let x = WEST + 0.1, k = 0; x < 3.8; x += 0.2, k++) flat.poly(move(k % 2 ? ring(16, 0.022) : star(0, 0, 0.034, 5, 0.45, -Math.PI / 2), x, -0.163), k % 2 ? F.white : F.red, 0)
    const tints = [F.red, F.marigold, F.white, F.lime, F.pink, F.sky]
    const strings = new THREE.Group()
    let k = 0
    for (let aisle = -1; aisle < YARD.blocks; aisle++) {
      const x = YARD.x0 + aisle * BLOCK_PITCH + YARD_SIZE.x - 0.09 + YARD.blockGap / 2
      const hang = (t: number): [number, number, number] => [x + t * BLOCK_PITCH, GROUND_Y + 0.6 - 4 * 0.07 * t * (1 - t), -1.15]
      for (let n = 0; n < 8; n++) {
        strings.add(bar(hang(n / 8), hang((n + 1) / 8), 0.0025, F.white, 4))
        const [lx, ly, lz] = hang((n + 0.5) / 8)
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 8), glow(tints[k++ % tints.length], 0.55))
        lamp.scale.y = 1.15
        lamp.position.set(lx, ly - 0.034, lz)
        strings.add(lamp)
      }
      if (aisle >= 0) strings.add(bar([x, GROUND_Y + 0.4, -1.165], [x, GROUND_Y + 0.62, -1.165], 0.006, F.white, 6))
    }
    live.add(fuse(strings))
  },
  sky: {
    sun: [
      ...Array.from({ length: 14 }, (_, k): Piece => [cut(move(ring(14, 0.017), Math.cos((k / 14) * 6.283) * 0.053, Math.sin((k / 14) * 6.283) * 0.053)), k % 2 ? F.marigold : F.red]),
      [cut(ring(40, 0.052)), F.marigold], [cut(ring(40, 0.043)), F.albero], [cut(ring(40, 0.03)), F.white],
    ],
    moon: [
      ...Array.from({ length: 14 }, (_, k): Piece => [cut(move(ring(14, 0.015), Math.cos((k / 14) * 6.283) * 0.049, Math.sin((k / 14) * 6.283) * 0.049)), F.blossom]),
      [cut(ring(40, 0.048)), F.white], [cut(move(ring(14, 0.007), -0.016, 0.012)), F.blossom], [cut(move(ring(14, 0.007), 0.016, 0.008)), F.blossom], [cut(move(ring(14, 0.007), 0, -0.018)), F.blossom],
    ],
    star: new THREE.CircleGeometry(1.1, 10),
    bursts: [...spark(14, 0.1, F.marigold, -1.55, 0.37), ...spark(12, 0.075, F.pink, -1.28, 0.42), ...spark(14, 0.095, F.sky, 0.35, 0.38), ...spark(12, 0.08, F.lime, 0.72, 0.42), ...spark(12, 0.085, F.red, -0.42, 0.41), ...spark(14, 0.09, F.white, 1.85, 0.39)],
    ...skyline(),
  },
}
