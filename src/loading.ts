// What stands on the screen while the game is got ready: a ship at the quay, taking on boxes. She is as full as the work is done, and
// the line under her says what is being done. As much as can be is done behind her, so that nothing has to be waited for afterwards.
import { C } from './style'

const COLUMNS = 14
const ROWS = 3
const COLORS = ['signalRed', 'signalBlue', 'teal', 'signalYellow', 'violet', 'orange', 'green'] as const
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))

export class Loading {
  // How far along it is, from 0 to 1. It never goes back.
  private done = 0
  private boxes: HTMLElement[] = []
  private readonly sheet = document.getElementById('load')!
  private readonly line: HTMLElement
  words = ''
  private readonly began = performance.now()
  // What each part took, for `perf=`.
  readonly log: string[] = []

  constructor() {
    for (const [name, value] of Object.entries(C)) document.documentElement.style.setProperty(`--c-${name}`, value)
    this.sheet.innerHTML = `<h1>Harbor Jelly</h1><div class="vessel" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="deck">${
      Array.from({ length: COLUMNS * ROWS }, (_, k) => `<i style="--hue: var(--c-${COLORS[(k * 5 + Math.floor(k / COLUMNS) * 2) % COLORS.length]})"></i>`).join('')
    }</div><b class="bridge"></b><b class="hull"></b></div><p></p>`
    this.line = this.sheet.querySelector('p')!
    // Stowed column by column from the bow aft, from the deck up.
    const all = [...this.sheet.querySelectorAll<HTMLElement>('.deck i')]
    for (let x = COLUMNS - 1; x >= 0; x--) for (let y = ROWS - 1; y >= 0; y--) this.boxes.push(all[y * COLUMNS + x])
  }

  get open(): boolean {
    return this.sheet.isConnected
  }

  // Says what comes next and how far things are, and waits until that is on the screen.
  async next(words: string, done: number): Promise<void> {
    if (words.split(',')[0] !== this.words.split(',')[0]) this.log.push(`${Math.round(performance.now() - this.began)} ${words}`)
    this.words = this.line.textContent = words
    this.done = Math.max(this.done, Math.min(1, done))
    this.boxes.forEach((box, k) => box.classList.toggle('on', k < Math.round(this.done * this.boxes.length)))
    this.sheet.querySelector('.vessel')!.setAttribute('aria-valuenow', `${Math.round(this.done * 100)}`)
    // No pictures are drawn for a window that nobody sees, so that is not waited for long.
    await Promise.race([new Promise<void>((shown) => requestAnimationFrame(() => setTimeout(shown))), pause(120)])
  }

  async finish(): Promise<void> {
    await this.next('Ready', 1)
    await pause(180)
    this.sheet.classList.add('gone')
    setTimeout(() => this.sheet.remove(), 500)
  }
}
