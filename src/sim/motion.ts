// How fast everything in a port moves. The machines run by these numbers, and `rates.ts` works out from the same ones how long each job
// takes, so that a port nobody is looking at keeps up with any change made here.
export interface Glide { ease: number; creep: number }

// The step towards a target: at full speed, but slower over the last stretch the nearer it gets.
export function glide(by: Glide, current: number, target: number, maxSpeed: number, dt: number, brisk = 1): number {
  const diff = target - current
  const step = Math.min(maxSpeed, (Math.abs(diff) * by.ease + by.creep) * brisk) * dt
  return Math.abs(diff) <= step ? target : current + Math.sign(diff) * step
}

// How long that takes over a distance: the stretch at full speed, then the slowing down, which is a logarithm.
export function glideTime(by: Glide, distance: number, maxSpeed: number, brisk = 1): number {
  const far = Math.abs(distance)
  const slow = Math.min(far, Math.max(0, (maxSpeed / brisk - by.creep) / by.ease))
  return (far - slow) / maxSpeed + Math.log((by.ease * slow + by.creep) / by.creep) / (by.ease * brisk)
}

// Quay cranes. `usual` is the best speed of the first ones: past it, pulling up and gripping get quicker too.
export const QUAY = { ease: 5, creep: 0.04, run: 0.3, trolley: 0.45, hoist: 0.45, grip: 0.25, usual: 1.75, top: 0.66 }
// Yard cranes, and the seconds they take to put aside a box that lies on the one wanted.
export const YARD_LIFT = { ease: 10, creep: 0.1, run: 0.5, trolley: 1.1, hoist: 0.7, usual: 1.8, dig: 1.5 }
// Tractors and lorries at their first speed, how much faster traffic goes on the open road, how long a lorry stands at its booth, and how
// many a lane keeps on the road at once.
export const ROLL = { tractor: 1.4, lorry: 1.2, open: 1.9, booth: 1.2, perLane: 5 }
// Ships. The approach is a long way on a big port, so a ship makes most of it at sea speed: a few seconds to slow down, plus the distance
// at that pace. `side` is the time to move in to the quay or out from it. On her way out she gathers speed all the way, and `cruise` is how
// fast she has gone on average once she is past the terminal. One with nothing left to load waits `starve` seconds before she gives up.
export const SAIL = { settle: 5, speed: 2.75, side: 4, cruise: 0.9, starve: 8 }
