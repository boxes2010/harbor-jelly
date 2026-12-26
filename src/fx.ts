import type * as THREE from 'three/webgpu'
import { SEAL } from './icons'

const figures = new Intl.NumberFormat()
const dollars = (n: number) => `$${figures.format(Math.round(n))}`
// Bonuses from this size up are celebrated: written in gold, counted up, with a shower of coins.
export const WINDFALL = 1500
const HUGE = 5000
const COUNT_UP = 650

// Money feedback drawn over the world: coins that fly between the port and the cash counter,
// amounts that float up where they were earned, and a ring where something was built. All of it passes
// behind the panel but for coins spent, which go to the button that was pressed (`front`).
export class Fx {
  // Dollars still in the air. The counter shows the balance without them until they land.
  inFlight = 0
  enabled = false
  onLand: () => void = () => {}
  // The first and the last coins of a big payout have reached the counter.
  onWindfall: () => void = () => {}
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private locator = document.createElement('i')
  // Figures that are being counted up: each is given the time that went by, and says whether it is done.
  private counts = new Set<(dt: number) => boolean>()

  // `status` is the row the counters are in, which jump when something lands on them.
  constructor(
    private camera: THREE.Camera, private layer: HTMLElement, private front: HTMLElement, private status: HTMLElement, private purse: () => HTMLElement,
  ) {
    this.locator.className = 'locator'
    this.locator.hidden = true
    layer.append(this.locator)
  }

  // Once for every picture of the port. Left to itself the browser moves these sixty times a second and more, and for each of those has the
  // whole window put together again, port and all, though the port has only thirty pictures to show. So they are held, and moved on from here.
  // Things that slide or fade when the player does something (transitions) are over in a moment, and stay the browser's.
  frame(dt: number): void {
    for (const count of this.counts) if (count(dt)) this.counts.delete(count)
    for (const part of [this.layer, this.front, this.status]) {
      for (const motion of part.getAnimations({ subtree: true })) {
        if (motion instanceof CSSTransition || motion.playState === 'finished') continue
        const at = Number(motion.currentTime ?? 0) + dt * 1000
        // Ending it this way still tells whoever waits for the end.
        if (at >= Number(motion.effect!.getComputedTiming().endTime)) motion.finish()
        else {
          if (motion.playState !== 'paused') motion.pause()
          motion.currentTime = at
        }
      }
    }
  }

  private screen(at: THREE.Vector3): { x: number; y: number } {
    const p = at.clone().project(this.camera)
    return { x: ((p.x + 1) / 2) * window.innerWidth, y: ((1 - p.y) / 2) * window.innerHeight }
  }

  private purseSpot(): { x: number; y: number } {
    const r = this.purse().getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
  }

  private label(x: number, y: number, kind: string, html: string, layer = this.layer): HTMLElement {
    const el = document.createElement('span')
    el.className = `pop ${kind}`
    el.innerHTML = html
    // A wide label near the edge of the window is kept on screen.
    el.style.left = `${Math.min(window.innerWidth - 90, Math.max(90, x))}px`
    el.style.top = `${y}px`
    el.addEventListener('animationend', () => el.remove())
    layer.append(el)
    return el
  }

  // Runs a figure up from nothing to its amount.
  private countUp(figure: HTMLElement, amount: number): void {
    let gone = 0
    this.counts.add((dt) => {
      gone += dt * 1000
      const t = Math.min(1, gone / COUNT_UP)
      figure.textContent = `+${dollars(amount * (1 - (1 - t) ** 3))}`
      return t === 1 || !figure.isConnected
    })
  }

  // One coin, or a permit seal, along a curve that rises first, then sweeps to its target.
  private fly(
    from: { x: number; y: number }, to: { x: number; y: number }, lift: number, delay: number, landed: () => void,
    seal = false, fat = false, layer = this.layer,
  ): void {
    const coin = document.createElement('i')
    coin.className = seal ? 'seal flying' : fat ? 'coin flying fat' : 'coin flying'
    if (seal) coin.innerHTML = SEAL
    layer.append(coin)
    const x0 = from.x + (Math.random() - 0.5) * (fat ? 70 : 16)
    const y0 = from.y + (Math.random() - 0.5) * (fat ? 26 : 10)
    const cx = x0 + (to.x - x0) * (0.2 + Math.random() * 0.15)
    const cy = Math.max(10, Math.min(y0, to.y) - lift * (0.6 + Math.random() * 0.6))
    const frames: Keyframe[] = []
    for (let i = 0; i <= 12; i++) {
      const t = i / 12
      const u = 1 - t
      const x = u * u * x0 + 2 * u * t * cx + t * t * to.x
      const y = u * u * y0 + 2 * u * t * cy + t * t * to.y
      frames.push({
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${i === 0 ? 0.3 : i === 12 ? 0.7 : 1})`,
        opacity: i === 0 ? 0 : 1,
      })
    }
    const flight = coin.animate(frames, {
      duration: 620 + Math.random() * 220, delay, easing: 'cubic-bezier(.4, 0, .7, .55)', fill: 'both',
    })
    flight.onfinish = () => {
      coin.remove()
      landed()
    }
  }

  // Money made at a spot in the world: the amount floats up there and coins fly to the counter.
  earn(at: THREE.Vector3, amount: number, caption = ''): void {
    if (!this.enabled) return
    const from = this.screen(at)
    const bonus = caption !== ''
    const windfall = bonus && amount >= WINDFALL
    const kind = !bonus ? 'gain' : amount >= HUGE ? 'bonus huge' : windfall ? 'bonus big' : 'bonus'
    const label = this.label(
      from.x, from.y - 6, kind, `<span class="sum">+${dollars(amount)}</span>${bonus ? `<small>${caption}</small>` : ''}`,
    )
    if (this.calm) return
    if (windfall) {
      this.countUp(label.querySelector<HTMLElement>('.sum')!, amount)
      this.ring(at, true)
    }
    const coins = !bonus ? 1 : Math.round(Math.min(windfall ? 30 : 14, 4 + amount / 300))
    const to = this.purseSpot()
    let left = coins
    this.inFlight += amount
    for (let i = 0; i < coins; i++) {
      this.fly(from, to, windfall ? 70 : 46, i * (windfall ? 45 : 55), () => {
        left--
        this.inFlight = left ? this.inFlight - amount / coins : Math.round((this.inFlight - amount / coins) * 100) / 100
        this.onLand()
        if (windfall && (left === coins - 1 || left === 0)) this.onWindfall()
      }, false, windfall)
    }
  }

  // The council's stamp for a ship that left on time: a seal flies from the ship to the permit counter.
  stamp(at: THREE.Vector3, target: HTMLElement, landed: () => void): void {
    if (!this.enabled || this.calm) return landed()
    const box = target.getBoundingClientRect()
    this.fly(this.screen(at), { x: box.left + 14, y: box.top + box.height / 2 }, 60, 500, landed, true)
  }

  // Payday: wages leave the counter for the terminal office.
  payday(at: THREE.Vector3, amount: number, what = 'wages'): void {
    if (!this.enabled) return
    const from = this.purseSpot()
    this.label(from.x, from.y + 24, 'wage', `−${dollars(amount)}<small>${what}</small>`)
    if (this.calm) return
    for (let i = 0; i < 3; i++) this.fly(from, this.screen(at), -24, i * 70, () => {})
  }

  // A ship that left too late: no coins, just the verdict, and what it cost.
  late(at: THREE.Vector3, fine = 0, what = 'Fined'): void {
    if (!this.enabled) return
    const from = this.screen(at)
    this.label(from.x, from.y - 6, 'late', `Late<small>${fine ? `${what} ${dollars(fine)}` : what === 'Fined' ? 'No bonus' : what}</small>`)
  }

  // Something fragile fell off the hook, and has to be paid for.
  dropped(at: THREE.Vector3, amount: number): void {
    if (!this.enabled) return
    const from = this.screen(at)
    this.label(from.x, from.y - 6, 'late', `Dropped<small>−${dollars(amount)}</small>`)
  }

  // Money spent: coins leave the counter for the button that was pressed.
  spend(button: DOMRect, amount: number): void {
    const from = this.purseSpot()
    this.label(from.x, from.y + 26, 'spend', `−${dollars(amount)}`, this.front)
    if (this.calm) return
    const to = { x: button.left + button.width / 2, y: button.top + button.height / 2 }
    const coins = Math.round(Math.min(12, 4 + amount / 500))
    for (let i = 0; i < coins; i++) this.fly(from, to, -30, i * 40, () => {}, false, false, this.front)
  }

  // A turning ring around a blueprint too small to spot on its own. Null takes it away.
  locate(at: THREE.Vector3 | null): void {
    this.locator.hidden = at === null
    if (!at) return
    const { x, y } = this.screen(at)
    this.locator.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
  }

  // Something new was built here.
  ring(at: THREE.Vector3, gold = false): void {
    if (!this.enabled || this.calm) return
    const { x, y } = this.screen(at)
    const el = document.createElement('i')
    el.className = gold ? 'burst gold' : 'burst'
    el.style.left = `${x}px`
    el.style.top = `${y}px`
    el.addEventListener('animationend', () => el.remove())
    this.layer.append(el)
  }
}
