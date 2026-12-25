import type * as THREE from 'three/webgpu'

// Measures the game as a player has it: `?perf=<seconds>` waits that long, watches the real frames for `perfs` more (8 if not
// given) and logs a `PERF` line. Without it nothing here costs anything.
type Part = 'play' | 'scene' | 'ui' | 'draw'

interface Timed { backend: { device?: { adapterInfo?: { vendor: string; architecture: string; description: string } } } }

export class Perf {
  private at = 0
  private from = 0
  private frames: { gap: number; work: number; parts: Record<Part, number>; calls: number; triangles: number }[] = []
  private gpu: number[] = []
  private parts: Record<Part, number> = { play: 0, scene: 0, ui: 0, draw: 0 }
  private began = 0
  private last = 0
  private asking = false
  private done = false

  constructor(private renderer: THREE.WebGPURenderer, private wait: number, private span: number, private live: () => unknown) {}

  begin(): void {
    this.began = this.at = performance.now()
    this.from ||= this.began
    this.parts = { play: 0, scene: 0, ui: 0, draw: 0 }
  }

  // Everything since the last mark was this part of the frame.
  mark(part: Part): void {
    const now = performance.now()
    this.parts[part] += now - this.at
    this.at = now
  }

  end(): void {
    const now = performance.now()
    const { render } = this.renderer.info
    const watching = !this.done && this.began - this.from > this.wait * 1000
    if (watching && this.last) this.frames.push({ gap: this.began - this.last, work: now - this.began, parts: this.parts, calls: render.drawCalls, triangles: render.triangles })
    this.last = this.began
    // The card is asked how long it took only now and then: the answer itself takes a moment.
    if (!this.asking) {
      this.asking = true
      void this.renderer.resolveTimestampsAsync('render').then((ms) => {
        if (watching && ms) this.gpu.push(ms)
        this.asking = false
      }, () => (this.asking = false))
    }
    if (watching && this.began - this.from > (this.wait + this.span) * 1000) this.report()
  }

  private report(): void {
    this.done = true
    const { frames, gpu } = this
    const of = (list: number[], share: number) => +([...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))] ?? 0).toFixed(2)
    const mean = (list: number[]) => +(list.reduce((a, b) => a + b, 0) / Math.max(1, list.length)).toFixed(2)
    const gaps = frames.map((f) => f.gap)
    const card = (this.renderer as unknown as Timed).backend.device?.adapterInfo
    console.log('PERF ' + JSON.stringify({
      card: card ? [card.vendor, card.architecture].join(' ') : 'webgl',
      fps: +(1000 / mean(gaps)).toFixed(1), gap50: of(gaps, 0.5), gap95: of(gaps, 0.95), gap99: of(gaps, 0.99),
      work: mean(frames.map((f) => f.work)), work95: of(frames.map((f) => f.work), 0.95),
      play: mean(frames.map((f) => f.parts.play)), scene: mean(frames.map((f) => f.parts.scene)), ui: mean(frames.map((f) => f.parts.ui)), draw: mean(frames.map((f) => f.parts.draw)),
      gpu: mean(gpu), gpu95: of(gpu, 0.95), calls: mean(frames.map((f) => f.calls)), mtri: +(mean(frames.map((f) => f.triangles)) / 1e6).toFixed(2),
      live: this.live(),
    }))
  }
}
