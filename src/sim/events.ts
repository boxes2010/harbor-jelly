import { C } from '../style'
import type { Game, Port } from './game'
import { random } from './random'
import type { Call } from './ship'

export interface Choice {
  label: string
  hint: string
  run: () => void
}

export interface PortEvent {
  // Where it is happening. Shown when the player runs more than one port.
  port: Port
  title: string
  body: string
  choices: Choice[]
  fallback: number
  deadline: number
}

// The port the player is at, and who takes in a ship sent there. By the time they answer, the player may have gone on to another.
export interface Site {
  port: Port
  terminal: { enqueue: (call: Call) => void }
}

const FIRST = [480, 720]
const GAP = [1800, 3600]
const between = ([a, b]: number[]) => a + random() * (b - a)

// Rare decisions that are worth pulling the player back for. Ignoring one applies its fallback.
export class Events {
  current: PortEvent | null = null
  expires = 0
  private nextAt: number
  private outcome = ''

  constructor(private game: Game, private sites: () => Site[], private fast: boolean) {
    this.nextAt = fast ? 20 : between(FIRST)
  }

  get lastOutcome(): string {
    return this.outcome
  }

  announce(text: string): void {
    this.outcome = text
  }

  update(): void {
    const now = this.game.time
    if (this.current) {
      if (now >= this.expires) this.choose(this.current.fallback)
      return
    }
    if (now < this.nextAt || this.game.quiet) return
    // Nothing else is asked of a port in the middle of a rush job: a walkout then would cost the player their stake.
    const sites = this.sites().filter(({ port }) => !port.urgent)
    if (!sites.length) return
    const site = sites[Math.floor(random() * sites.length)]
    const good = [this.charter, this.hearing]
    // A port with La Farola never has to stop for a storm, and the Roman Theatre brings more good news.
    const makers = [
      ...(site.port.boost('farola') ? [] : [this.storm]), this.charter, this.wages, this.customs, this.hearing,
      ...(site.port.boost('teatro') > 1 ? good : []),
    ]
    const make = makers[Math.floor(random() * makers.length)]
    this.current = make.call(this, site)
    if (site.port.boost('teatro')) this.current.choices.push(this.staged(make, site))
    this.expires = now + this.current.deadline
  }

  choose(index: number): void {
    if (!this.current) return
    this.current.choices[index].run()
    this.current = null
    this.nextAt = this.game.time + (this.fast ? 40 : between(GAP))
    this.game.save()
  }

  // The way out that the Roman Theatre offers in each event.
  private staged(make: (site: Site) => PortEvent, { port, terminal }: Site): Choice {
    const g = this.game
    if (make === this.storm) {
      return {
        label: 'Sit it out in the theatre', hint: 'Only 10 seconds lost. No risk.',
        run: () => {
          port.holdUntil = port.stormUntil = g.time + 10
          this.outcome = 'Everyone sheltered in the theatre. Work goes on.'
        },
      }
    }
    if (make === this.charter) {
      return {
        label: 'Welcome her with a show', hint: 'Twice the bonus, and 10 minutes to do it.',
        run: () => {
          terminal.enqueue(this.stray(port, 2, 600))
          this.outcome = 'STORMPETREL is on her way in.'
        },
      }
    }
    if (make === this.wages) {
      return {
        label: 'Offer them theatre seats', hint: 'No raise and no strike.',
        run: () => (this.outcome = 'The dockers took the seats. Wages stay as they are.'),
      }
    }
    if (make === this.customs) {
      return {
        label: 'Ask them to the play', hint: 'The gate keeps its pace, for nothing.',
        run: () => (this.outcome = 'The inspectors loved it. The gate is unaffected.'),
      }
    }
    return {
      label: 'Hold it in the theatre', hint: 'One permit, for nothing.',
      run: () => {
        port.permits++
        this.outcome = 'The council loved the theatre, and issued a permit.'
      },
    }
  }

  // The diverted ship that asks for an unscheduled call.
  private stray(port: Port, times = 1, window = 360): Call {
    return {
      name: 'STORMPETREL', ship: port.levels.dredge ? 'panamax' : 'feeder', hull: C.berry, unload: 24, load: 16, fee: 28,
      bonus: this.strayBonus(port) * times, window, arrivedAt: this.game.time, contract: null, cargo: 'goods',
    }
  }
  // Half as much again as the best line signed here pays. It must not follow from what the port has earned so far: that
  // counts what came in while the game was closed, which follows from the pace of earning, which this would push up.
  private strayBonus = (port: Port): number => {
    const best = Math.max(0, ...port.contracts.map((id) => port.contract(id).bonus))
    return Math.round((1200 * port.size + 1.5 * best) / 10) * 10
  }

  private storm({ port }: Site): PortEvent {
    const g = this.game
    return {
      port,
      title: 'Storm front on the forecast',
      body: 'High wind is due within the minute. Cranes cannot work safely in it.',
      fallback: 0,
      deadline: 60,
      choices: [
        {
          label: 'Secure the cranes',
          hint: 'Stop work now for about 45 seconds. No risk.',
          run: () => {
            port.holdUntil = port.stormUntil = g.time + 45
            this.outcome = 'Cranes secured. Work resumes after the storm.'
          },
        },
        {
          label: 'Work until it hits',
          hint: 'Lose only about 20 seconds, but a 1 in 3 chance of crane damage.',
          run: () => {
            port.holdUntil = port.stormUntil = g.time + 20
            if (random() < 0.35) {
              const repair = Math.max(200, Math.round(port.money * 0.12))
              port.money -= repair
              this.outcome = `A gust caught a boom. Repairs cost $${repair.toLocaleString()}.`
            } else {
              this.outcome = 'The storm passed without damage.'
            }
          },
        },
      ],
    }
  }

  private charter({ port, terminal }: Site): PortEvent {
    const bonus = this.strayBonus(port)
    return {
      port,
      title: 'Unscheduled call requested',
      body: `A diverted ship, the STORMPETREL, asks to discharge 24 boxes and load 16. Turn her round in 6 minutes and the line pays a $${bonus.toLocaleString()} bonus. A late departure hurts your reliability.`,
      fallback: 1,
      deadline: 75,
      choices: [
        {
          label: 'Accept the call',
          hint: 'She joins the queue now.',
          run: () => {
            terminal.enqueue(this.stray(port))
            this.outcome = 'STORMPETREL is on her way in.'
          },
        },
        { label: 'Decline', hint: 'Nothing changes.', run: () => (this.outcome = 'The call went to another port.') },
      ],
    }
  }

  private wages({ port }: Site): PortEvent {
    const g = this.game
    return {
      port,
      title: 'Dockers ask for a raise',
      body: 'The union wants better pay. Agreeing raises wages at every port for good. Refusing risks a walkout here.',
      fallback: 0,
      deadline: 90,
      choices: [
        {
          label: 'Agree to the raise',
          hint: 'Wages rise by 10% for good.',
          run: () => {
            g.wageLevel *= 1.1
            this.outcome = 'The raise is agreed. Work continues.'
          },
        },
        {
          label: 'Refuse',
          hint: '40% chance of a 90 second strike.',
          run: () => {
            if (random() < 0.4) {
              port.holdUntil = g.time + 90
              this.outcome = 'The dockers have walked out for 90 seconds.'
            } else {
              this.outcome = 'The union backed down, for now.'
            }
          },
        },
      ],
    }
  }

  private hearing({ port }: Site): PortEvent {
    const g = this.game
    const gift = Math.max(600, Math.round(port.money * 0.15))
    return {
      port,
      title: 'Council hearing on the port',
      body: 'Residents want the waterfront tidied before the council approves anything more. Pay for a harbour park and it will issue a permit now.',
      fallback: 1,
      deadline: 90,
      choices: [
        {
          label: `Fund the park for $${gift.toLocaleString()}`,
          hint: 'One permit, straight away.',
          run: () => {
            port.money -= gift
            port.permits++
            this.outcome = 'The park is funded. The council has issued a permit.'
          },
        },
        { label: 'Decline', hint: 'Nothing changes.', run: () => (this.outcome = 'The council moved on to other business.') },
      ],
    }
  }

  private customs({ port }: Site): PortEvent {
    const g = this.game
    const fee = Math.max(150, Math.round(port.money * 0.08))
    return {
      port,
      title: 'Customs crackdown',
      body: 'Inspectors are checking every truck. The gate will run at half speed for five minutes unless you pay for extra inspection lanes.',
      fallback: 1,
      deadline: 75,
      choices: [
        {
          label: `Pay $${fee.toLocaleString()}`,
          hint: 'The gate keeps its normal pace.',
          run: () => {
            port.money -= fee
            this.outcome = 'Extra inspectors are on site. The gate is unaffected.'
          },
        },
        {
          label: 'Wait it out',
          hint: 'Half-speed gate for five minutes.',
          run: () => {
            port.gateSlowUntil = g.time + 300
            this.outcome = 'The gate is running at half speed.'
          },
        },
      ],
    }
  }
}
