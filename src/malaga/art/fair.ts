import * as THREE from 'three/webgpu'
import { SEABED } from '../../kit'
import { DIG } from '../../seabed'
import { BAY, FERIA as F, FERIA_DAY } from '../../style'
import { malagaLand } from '../../horizon'
import { moonOf, sunOf } from '../../models/heavens'
import type { Art } from './art'
import { move, ring, star, type Inlay, type Point } from './inlay'
import { SEAMS, WEST } from './shared'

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

const DRESSES = [[F.red, F.white, F.white], [F.white, F.red, F.pink], [F.pink, F.white, F.carmine], [F.sky, F.white, F.white], [F.marigold, F.white, F.red], [F.violet, F.white, F.blossom], [F.red, F.white, F.marigold]]

export const fair: Omit<Art, 'water' | 'bed' | 'shoals'> = {
  day: FERIA_DAY,
  skin: {
    sand: BAY.sand, under: BAY.honey, apron: F.albero, joint: F.alberoDark, road: F.road, yard: F.yard, line: F.white, coping: F.white, edge: F.red,
    house: F.white, roof: F.red, trim: F.pink, shop: F.white, vault: F.red, door: F.sky, tank: F.white, band: F.pink,
  },
  wall(flat, from, to) {
    // Down below, where only dredging shows it, the old courses of stone.
    const courses = [BAY.joint, BAY.shade, BAY.joint, BAY.shade, BAY.joint]
    courses.forEach((color, k) => flat.box(from, to, SEABED - (k + 1) * DIG, SEABED - k * DIG, color))
    flat.box(from, to, SEABED, 0.08, F.white)
    // Each stretch of the quay wears a dress of its own, and the seams fall between the berths.
    const seams = [from, ...SEAMS.filter((x) => x > from + 0.5 && x < to - 0.5), to].sort((a, b) => a - b)
    seams.slice(0, -1).forEach((x0, k) => {
      const x1 = seams[k + 1]
      const [cloth, dots, trim] = DRESSES[k % DRESSES.length]
      flat.box(x0, x1, SEABED, -0.1, cloth, 1)
      flounce(flat, x0, x1, -0.128, 0.092, cloth, dots, trim, 2)
      flounce(flat, x0, x1, -0.042, 0.078, k % 2 ? cloth : dots, k % 2 ? dots : cloth, trim, 5)
      flounce(flat, x0, x1, 0.08, 0.108, cloth, dots, trim, 8)
    })
  },
  apron(flat) {
    // The ochre earth of the fairground, limed in white.
    for (const z of [-0.1, -0.226]) flat.box(WEST, 3.9, z - 0.004, z + 0.004, F.white, 0)
    for (let x = WEST + 0.1, k = 0; x < 3.8; x += 0.2, k++) flat.poly(move(k % 2 ? ring(16, 0.022) : star(0, 0, 0.034, 5, 0.45, -Math.PI / 2), x, -0.163), k % 2 ? F.white : F.red, 0)
  },
  sky: {
    sun: () => sunOf(F.white, F.marigold, [F.marigold, F.red], 14),
    moon: () => moonOf(F.white, F.blossom, F.blossom),
    fireworks: [[F.marigold, F.white], [F.pink, F.blossom], [F.sky, F.white], [F.lime, F.marigold], [F.red, F.blossom], [F.white, F.pink]],
    land: malagaLand,
  },
}
