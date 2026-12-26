import type * as THREE from 'three/webgpu'

// How sharp the picture is drawn, from every pixel the screen has down to some two in five of them. With fewer it looks hazy close up. A machine that cannot
// keep up is given fewer pixels, which the eye forgives far sooner than a picture that jerks.
const STEPS = [1, 0.8, 0.65]
// Judged anew since the game got lighter: what was kept as `harbor-sharpness` no longer holds.
const KEPT = 'harbor-sharpness-2'
// A frame that takes this long is one the player sees. The game aims for a thirtieth of a second.
const SLOW = 0.041
// Seconds of play each judgement rests on, how many slow ones in a row it takes, since any other program may hold things up for a moment,
// and how long before a better picture is tried again: twice as long each time it fails, up to a point.
const SPAN = 4
const SURE = 3
const RETRY = 40
const LONGEST = 640

export class Sharpness {
  private level = 0
  private frames = 0
  private spent = 0
  private worked = 0
  private steady = 0
  private slow = 0
  private patience = RETRY
  private trial = false
  // The machine falls behind, whatever it is that holds it up: a slow graphics chip, or other programs that want the processor.
  strained = false

  // `fixed` is a share of the screen's pixels each way that never changes, for testing.
  constructor(private renderer: THREE.WebGPURenderer, private resize: () => void, private fixed: number | null) {
    try {
      this.level = Math.min(STEPS.length - 1, Math.max(0, Number(localStorage.getItem(KEPT)) || 0))
    } catch { /* Kept for this session only. */ }
    this.apply()
  }

  get share(): number {
    return this.fixed ?? STEPS[this.level]
  }

  apply(): void {
    this.renderer.setPixelRatio(Math.max(Math.min(1, window.devicePixelRatio), window.devicePixelRatio * this.share))
  }

  // One frame went by: `elapsed` since the last, of which the game itself was busy for `work` seconds.
  frame(elapsed: number, work: number): void {
    // Opening, waking up and a town going up are no measure of anything.
    if (elapsed > 0.5) return
    this.frames++
    this.spent += elapsed
    this.worked += work
    if (this.spent < SPAN) return
    const [each, busy] = [this.spent / this.frames, this.worked / this.frames]
    this.frames = this.spent = this.worked = 0
    this.strained = each > (this.strained ? 0.035 : 0.038)
    if (this.fixed !== null) return
    // Fewer pixels help only when it is the drawing that is slow.
    if (each > SLOW && busy < each * 0.75) {
      if (++this.slow < SURE || this.level === STEPS.length - 1) return
      if (this.trial) this.patience = Math.min(LONGEST, this.patience * 2)
      this.go(1)
      return
    }
    this.slow = 0
    if (each <= SLOW) {
      // A better picture that has held for as long as it takes to be sure is no longer on trial.
      if (this.steady >= SPAN * SURE) this.trial = false
      this.steady += SPAN
      if (this.level && this.steady > this.patience) {
        this.go(-1)
        this.trial = true
      }
    }
  }

  private go(by: number): void {
    this.level += by
    this.steady = this.slow = 0
    try {
      localStorage.setItem(KEPT, String(this.level))
    } catch { /* As above. */ }
    this.apply()
    this.resize()
  }
}
