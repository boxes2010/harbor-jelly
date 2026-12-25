import type { Look, UpgradeId } from './sim/game'
import type { WareId } from './sim/wares'

// Small pictures of the port's machines, drawn in the same blocky shapes and colours as the world.
type Tone = string
const fill = (tone: Tone) => `fill="var(--c-${tone})"`
const rect = (x: number, y: number, w: number, h: number, r: number, tone: Tone, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${fill(tone)} ${extra}/>`
const edge = 'stroke="var(--c-inkSoft)" stroke-width=".8"'
const line = (d: string, tone: Tone, width: number) =>
  `<path d="${d}" fill="none" stroke="var(--c-${tone})" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const svg = (body: string, size = 32) => `<svg viewBox="0 0 ${size} ${size}" aria-hidden="true">${body}</svg>`

const faster = `<circle cx="25" cy="25" r="6.6" ${fill('ink')} stroke="var(--c-tile)" stroke-width="1.6"/>`
  + line('M21.7 22.2l2.8 2.8-2.8 2.8M25.7 22.2l2.8 2.8-2.8 2.8', 'signalYellow', 1.9)

const crane = rect(7, 9, 3, 19, 1, 'signalRed') + rect(18, 9, 3, 19, 1, 'signalRed')
  + rect(7, 17, 14, 2.6, 1, 'signalRed') + rect(2, 6.4, 28, 3.6, 1.6, 'signalRed')
  + rect(4, 2.4, 8, 4.6, 1.4, 'cream', edge) + rect(23.2, 10, 4.6, 2.2, 0.8, 'ink')
  + line('M25.5 12.2v5.6', 'ink', 1) + rect(22, 17.8, 7, 5, 1.2, 'signalBlue')

const tractor = rect(3, 10, 17, 8, 1.5, 'teal') + rect(2, 18, 20, 3, 1, 'iron')
  + rect(21.5, 11, 8, 10, 2.2, 'signalYellow') + rect(24.6, 13, 3.4, 3.4, 0.9, 'glass')
  + [7.5, 16.5, 25.5].map((x) => `<circle cx="${x}" cy="23.6" r="2.7" ${fill('rubber')}/>`).join('')

const gantry = rect(3.5, 7, 2.8, 21, 1, 'slate') + rect(25.7, 7, 2.8, 21, 1, 'slate')
  + rect(2, 4.6, 28, 3.6, 1.6, 'slate') + rect(12.5, 8.2, 7, 2.2, 0.8, 'ink')
  + line('M16 10.4v3', 'ink', 1) + rect(11.5, 13.2, 9, 1.8, 0.8, 'signalYellow')
  + rect(11.5, 15.2, 9, 5, 1.2, 'teal') + rect(9, 23, 6.6, 5, 1.2, 'orange') + rect(16.4, 23, 6.6, 5, 1.2, 'signalBlue')

// The box that some kind of goods comes in, at the corner of its picture.
const crate = (tone: Tone) => rect(17, 21, 13, 8, 1.6, tone, 'stroke="var(--c-tile)" stroke-width="1.4"')
  + [20.4, 23.5, 26.6].map((x) => line(`M${x} 23.2v3.6`, 'inkSoft', 0.8)).join('')

// A gang: three hard hats and a spanner.
const spanner = line('M20.5 11.5l6.5 6.5', 'steel', 3) + `<circle cx="19.2" cy="10.2" r="3.4" ${fill('steel')}/>`
  + `<circle cx="18" cy="9" r="1.7" ${fill('tile')}/>` + `<circle cx="27.6" cy="18.6" r="2" ${fill('steel')}/>`
const helmet = (x: number, y: number, tone: Tone, band: Tone) =>
  `<path d="M${x} ${y}a6 6 0 0112 0z" ${fill(tone)}/>` + rect(x - 1.6, y - 0.4, 15.2, 2.8, 1.4, band)
const gang = helmet(3, 16, 'signalYellow', 'amber') + helmet(10, 24, 'signalYellow', 'amber') + spanner

const house = (x: number, y: number, w: number, h: number, wall: Tone, roof: Tone) =>
  rect(x, y, w, h, 1, wall, edge) + `<path d="M${x - 1.6} ${y + 0.6}L${x + w / 2} ${y - w * 0.55}L${x + w + 1.6} ${y + 0.6}z" ${fill(roof)} stroke="var(--c-${roof})" stroke-width="1.2" stroke-linejoin="round"/>`
const dot = (x: number, y: number, r: number, tone: Tone) => `<circle cx="${x}" cy="${y}" r="${r}" ${fill(tone)}/>`
const ground = (tone: Tone) => rect(2, 26.6, 28, 2.6, 1.3, tone)

// Two boxes held together, for whatever carries more of them at a time.
const pair = rect(19.4, 18.4, 11, 6, 1.4, 'signalBlue', 'stroke="var(--c-tile)" stroke-width="1.2"')
  + rect(19.4, 24.4, 11, 6, 1.4, 'orange', 'stroke="var(--c-tile)" stroke-width="1.2"')
const lorry = rect(2, 9, 17, 9, 1.5, 'orange') + rect(2, 18, 20, 3, 1, 'iron') + `<path d="M21 21V10.4q0-1.4 1.4-1.4h3.2q1.2 0 1.8 1.2l2.2 5q.4.8.4 1.8v4z" ${fill('signalBlue')}/>`
  + `<path d="M23.4 11.2h2.2l1.8 4.2h-4z" ${fill('glass')}/>` + [7, 16, 25.5].map((x) => `<circle cx="${x}" cy="23.4" r="2.7" ${fill('rubber')}/>`).join('')

export const ICONS: Record<UpgradeId, string> = {
  homes: svg(
    ground('cobble') + house(4, 14, 10, 13, 'faluRed', 'slate') + house(17, 17, 11, 10, 'ochre', 'roofTile')
    + rect(6.4, 16.6, 2.2, 2.8, 0.5, 'windowGlow') + rect(10, 16.6, 2.2, 2.8, 0.5, 'windowGlow') + rect(7.6, 21.6, 3, 5.2, 0.6, 'timberDark')
    + rect(19.4, 19.6, 2.4, 2.8, 0.5, 'windowGlow') + rect(23.6, 21.6, 2.8, 5.2, 0.6, 'timberDark'),
  ),
  gardens: svg(
    ground('grass') + rect(11, 17, 2.8, 10, 1, 'timber') + dot(12.4, 10.6, 7.4, 'leaf') + dot(17, 13.4, 4.4, 'leafLight')
    + rect(18.4, 22.6, 11, 4.6, 2, 'moss') + dot(20.8, 22.4, 1.7, 'pink') + dot(24.2, 21.8, 1.7, 'signalYellow') + dot(27.4, 22.6, 1.7, 'coral'),
  ),
  lamps: svg(
    ground('cobble') + dot(20.6, 9.6, 6.4, 'lampWarm') + rect(10.4, 6, 2.6, 21, 1.2, 'iron') + rect(8, 24.6, 7.4, 2.6, 1.2, 'iron')
    + rect(10.4, 5, 11.4, 2.4, 1.2, 'iron') + dot(20.6, 9.8, 3, 'lampAmber'),
  ),
  market: svg(
    ground('cobble') + rect(5, 12, 2, 15, 0.8, 'timber') + rect(25, 12, 2, 15, 0.8, 'timber') + rect(4, 19.4, 24, 3.2, 1, 'timber')
    + [0, 1, 2, 3, 4, 5].map((k) => rect(3 + k * 4.4, 6, 4.4, 7.4, 1.2, k % 2 ? 'white' : 'signalRed')).join('')
    + dot(9.6, 18, 2.2, 'orange') + dot(14, 18, 2.2, 'leaf') + dot(18.4, 18, 2.2, 'signalYellow') + dot(22.6, 18, 2.2, 'signalRed'),
  ),
  cafes: svg(
    ground('cobble') + rect(14.8, 8, 2.4, 19, 1, 'white', edge)
    + `<path d="M3 13.4q13-14.6 26 0z" ${fill('teal')}/><path d="M11.6 13.4q4.4-14 8.8 0z" ${fill('cream')}/>`
    + rect(8, 19, 16, 2.6, 1.2, 'timber') + rect(19, 15.4, 3.6, 3.8, 1, 'tile', edge),
  ),
  promenade: svg(
    ground('stone') + line('M2 30.6h28', 'teal', 1.6) + rect(3.4, 14.4, 17.2, 3, 1.2, 'timber') + rect(3.4, 19.4, 17.2, 2.8, 1.2, 'timber')
    + rect(5, 21, 2, 6, 0.8, 'iron') + rect(17, 21, 2, 6, 0.8, 'iron') + rect(23.6, 16.4, 5.2, 10.4, 2.4, 'violet') + dot(26.2, 13, 2.9, 'clay'),
  ),
  jetty: svg(
    line('M2 28.4q3.5-2.6 7 0t7 0 7 0 7 0', 'teal', 2.2) + rect(14.8, 4, 1.8, 17, 0.8, 'timber')
    + `<path d="M17.8 5.4L26.6 18H17.8z" ${fill('white')} ${edge}/><path d="M13.6 8L6.4 18h7.2z" ${fill('signalRed')}/>`
    + `<path d="M3.6 20h24.8l-3 5.2q-.6 1-1.8 1H8.6q-1.2 0-1.8-1z" ${fill('navy')}/>`,
  ),
  landmarks: svg(
    ground('cobble') + rect(5, 17, 22, 10, 1.2, 'cream', edge) + rect(12, 9, 8, 18, 1, 'white', edge)
    + `<path d="M10.8 9.4L16 2l5.2 7.4z" ${fill('copper')}/>` + dot(16, 13, 2.4, 'signalYellow') + rect(14.2, 21, 3.6, 6, 1.4, 'timberDark')
    + rect(7.2, 20, 2.6, 3.4, 0.6, 'windowGlow') + rect(22.2, 20, 2.6, 3.4, 0.6, 'windowGlow'),
  ),
  cats: svg(
    ground('cobble') + line('M22 24.6q6 0 5.4-7', 'orange', 3) + `<ellipse cx="16" cy="21.4" rx="7" ry="6.6" ${fill('orange')}/>`
    + `<path d="M8.6 11V3.6l5 3.4zM23.4 11V3.6l-5 3.4z" ${fill('orange')} stroke="var(--c-orange)" stroke-width="1.2" stroke-linejoin="round"/>`
    + `<ellipse cx="16" cy="11.6" rx="8" ry="6.6" ${fill('orange')}/><ellipse cx="16" cy="14.4" rx="3.6" ry="2.6" ${fill('cream')}/>`
    + dot(12.6, 10.8, 1.3, 'ink') + dot(19.4, 10.8, 1.3, 'ink') + dot(16, 13.2, 0.9, 'berry') + dot(12.6, 26, 2, 'cream') + dot(19.4, 26, 2, 'cream'),
  ),
  // The goods: what is inside, and the box it comes in.
  cars: svg(
    `<path d="M3 17.5q0-3 3-3.4l3-.4 3.4-4.4q1-1.3 2.8-1.3h5q1.7 0 2.7 1.4l3 4.3q3.1.4 3.1 3.6v2.2H3z" ${fill('signalRed')}/>`
    + `<path d="M11.4 13.6l2.5-3.2q.5-.6 1.3-.6h1.3v3.8zM18.2 9.8h1.7q.8 0 1.3.7l2.1 3.1h-5.1z" ${fill('glass')}/>`
    + dot(9, 19.6, 3, 'rubber') + dot(23, 19.6, 3, 'rubber') + dot(9, 19.6, 1.1, 'rope') + dot(23, 19.6, 1.1, 'rope') + crate('steel'),
  ),
  medicine: svg(
    rect(9, 3, 11, 4.2, 1.4, 'buoyGreen') + rect(7.4, 6.6, 14.2, 18, 3, 'white', edge) + rect(7.8, 11, 13.4, 9.4, 0.6, 'mint')
    + rect(13.2, 12, 2.6, 7.4, 0.6, 'buoyGreen') + rect(10.8, 14.4, 7.4, 2.6, 0.6, 'buoyGreen') + crate('mint'),
  ),
  electronics: svg(
    [9, 14, 19].map((y) => rect(2.6, y - 1, 22, 2, 0.8, 'steel')).join('') + [8.6, 13.6, 18.6].map((x) => rect(x - 1, 3, 2, 22, 0.8, 'steel')).join('')
    + rect(5, 5.4, 17.2, 17.2, 2.4, 'iron') + rect(9, 9.4, 9.2, 9.2, 1.4, 'signalYellow') + rect(11.4, 11.8, 4.4, 4.4, 0.8, 'iron') + crate('signalYellow'),
  ),
  luxury: svg(
    `<path d="M8.6 5h13.8l5 6.4L15.5 25 3.6 11.4z" ${fill('paleBlue')}/>`
    + `<path d="M3.6 11.4h23.8L15.5 25z" ${fill('teal')}/><path d="M10.6 11.4h9.8L15.5 25z" ${fill('paleBlue')}/><path d="M12 5h7l1.4 6.4h-9.8z" ${fill('white')}/>` + crate('rubber'),
  ),
  gang: svg(gang),
  berth: svg(
    `<path d="M2 16h25.5q2.8 0 2.2 2.6l-1.6 5.2q-.5 1.7-2.3 1.7H5.6q-1.7 0-2.2-1.6z" ${fill('navy')}/>`
    + `<path d="M3 22h25.3l-.6 1.8q-.5 1.7-2.3 1.7H5.6q-1.7 0-2.2-1.6z" ${fill('antifoul')}/>`
    + rect(4, 8.5, 6.5, 7.5, 1.3, 'white', edge)
    + rect(12, 11, 5.2, 5, 1, 'orange') + rect(17.7, 11, 5.2, 5, 1, 'teal') + rect(23.4, 11, 4.4, 5, 1, 'signalYellow')
    + rect(14.8, 5.6, 5.2, 5, 1, 'signalRed'),
  ),
  dredge: svg(
    line('M2 8.4q3.5-3 7 0t7 0 7 0 7 0', 'teal', 2.4)
    + `<path d="M2 30V15h8l3 10.5h6L22 15h8v15z" ${fill('stone')} stroke="var(--c-stone)" stroke-width="2" stroke-linejoin="round"/>`
    + line('M16 12.5v8M12.6 17.6l3.4 3.6 3.4-3.6', 'ink', 2.4),
  ),
  tug: svg(
    `<path d="M3 17h26l-2.4 7q-.5 1.6-2.2 1.6H7.6q-1.7 0-2.3-1.6z" ${fill('maroon')}/>`
    + rect(9, 10, 10, 7, 1.6, 'white', edge) + rect(11, 12, 3, 2.6, 0.7, 'glass') + rect(15, 12, 3, 2.6, 0.7, 'glass')
    + rect(20.5, 6.5, 4.2, 10.5, 1.2, 'signalYellow') + rect(20.5, 8.6, 4.2, 2, 0, 'ink'),
  ),
  crane: svg(crane),
  craneSpeed: svg(crane + faster),
  carrier: svg(tractor),
  carrierSpeed: svg(tractor + faster),
  yardBlock: svg(
    rect(2, 25, 28, 3, 1.4, 'asphalt')
    + rect(3, 18.5, 8, 6, 1.2, 'signalRed') + rect(12, 18.5, 8, 6, 1.2, 'signalBlue') + rect(21, 18.5, 8, 6, 1.2, 'amber')
    + rect(3, 11.5, 8, 6, 1.2, 'green') + rect(12, 11.5, 8, 6, 1.2, 'violet'),
  ),
  stackHeight: svg(
    rect(5, 22, 13, 6, 1.2, 'signalBlue') + rect(5, 15, 13, 6, 1.2, 'amber')
    + rect(5, 8, 13, 6, 1.2, 'blueprintFill', 'stroke="var(--c-blueprint)" stroke-width="1.4" stroke-dasharray="2.4 1.6"')
    + line('M25 26V10.5M20.6 14.6L25 9.8l4.4 4.8', 'ink', 2.6),
  ),
  yardCrane: svg(gantry + faster),
  spreader: svg(crane + pair),
  trailer: svg(rect(3, 2.6, 17, 7.4, 1.5, 'orange') + tractor),
  yardSpreader: svg(gantry + pair),
  dispatch: svg(tractor + `<path d="M12 6.4a5.4 5.4 0 017.6 0M9.4 3.6a9.2 9.2 0 0112.8 0" fill="none" stroke="var(--c-ink)" stroke-width="1.8" stroke-linecap="round"/>` + dot(15.8, 8.4, 1.5, 'signalRed')),
  truckSpeed: svg(lorry + faster),
  truckLoad: svg(rect(2, 1.6, 17, 7.4, 1.5, 'teal') + lorry),
  tools: svg(helmet(4, 20, 'signalYellow', 'amber') + spanner + faster),
  gate: svg(
    rect(2, 26.5, 28, 2.5, 1.2, 'asphalt') + rect(3, 12.5, 10, 14, 1.6, 'cream', edge)
    + rect(2, 9, 12, 4, 1.4, 'signalRed') + rect(5.6, 15.5, 4.8, 4.4, 1, 'glass')
    + rect(13, 17, 17, 3, 1.5, 'white', edge) + rect(17, 17.4, 3, 2.2, 0, 'signalRed') + rect(23, 17.4, 3, 2.2, 0, 'signalRed'),
  ),
}

export const LOCK = svg(
  `<rect x="2" y="5.2" width="8" height="5.6" rx="1.4" fill="currentColor"/>`
  + `<path d="M4 5.2V3.8a2 2 0 014 0v1.4" fill="none" stroke="currentColor" stroke-width="1.5"/>`, 12)
export const CHECK = svg(
  `<path d="M2.2 6.4l2.6 2.6 5-5.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`, 12)
export const CLOSE = svg(
  `<path d="M3 3l6 6M9 3l-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`, 12)

// The two things besides cash that building can take: a council permit and a trained crew.
export const SEAL = svg(
  `<path d="M5 10.4L3.4 15.4l2.9-1.3 1.5 2.3 1.3-5z" ${fill('maroon')}/><path d="M11 10.4l1.6 5-2.9-1.3-1.5 2.3-1.3-5z" ${fill('maroon')}/>`
  + `<circle cx="8" cy="6.6" r="5.6" ${fill('signalRed')}/><circle cx="8" cy="6.6" r="3" fill="none" stroke="var(--c-tile)" stroke-width="1.3"/>`, 16)
// The company's house flag: money that founds new ports.
export const FLAG = svg(
  rect(2.6, 1.2, 1.7, 14, 0.8, 'timberDark') + `<path d="M4.3 2.2h9.5q1 0 .5.9L12.6 6l1.7 2.9q.5.9-.5.9H4.3z" ${fill('signalBlue')}/>`
  + `<circle cx="8" cy="6" r="1.8" ${fill('white')}/>`, 16)
export const HAT = svg(
  `<path d="M2.8 10.4a5.2 5.2 0 0110.4 0z" ${fill('signalYellow')}/>` + rect(6.9, 4.2, 2.2, 6.2, 1.1, 'amber')
  + rect(1.2, 10, 13.6, 2.6, 1.3, 'amber'), 16)
// A run of ships on time: the gold pennant a berth flies in the world.
export const PENNANT = svg(
  rect(3, 1.6, 1.8, 13, 0.9, 'ink')
  + `<path d="M5.6 2.6l8.6 3.3-8.6 3.3z" ${fill('signalYellow')} stroke="var(--c-coinEdge)" stroke-width="1" stroke-linejoin="round"/>`, 16)

// The trades, as the machine each one works.
export const TRADE_ICONS = { crane: svg(crane), tractor: svg(tractor), yard: svg(gantry), gate: ICONS.gate, fitter: ICONS.gang }

// What a stretch of quay can be given over to besides containers.
const sea = line('M2 27.4q3.5-2.4 7 0t7 0 7 0 7 0', 'teal', 2.2)
export const WORKS_ICONS = {
  // A hull on the slip under a gantry crane, half built.
  shipyard: svg(
    rect(4, 5, 2.6, 19, 1, 'signalYellow') + rect(25.4, 5, 2.6, 19, 1, 'signalYellow') + rect(2, 3, 28, 3.4, 1.6, 'signalYellow')
    + rect(14, 6.4, 4, 2, 0.8, 'ink') + line('M16 8.4v3.2', 'ink', 1)
    + `<path d="M7 16h11v7.4H9.4q-1.6 0-2-1.6z" ${fill('antifoul')}/>`
    + line('M18 16h5.5q1.6 0 1.2 1.6l-1 4.4q-.4 1.4-1.8 1.4H18', 'blueprint', 1.3)
    + rect(5, 24, 22, 2.4, 1, 'concrete', edge)),
  // A ship lifted clear of the water between two piers.
  repair: svg(
    rect(2, 9, 3.4, 16, 1, 'slate') + rect(26.6, 9, 3.4, 16, 1, 'slate') + rect(1.4, 6.6, 4.6, 3, 1, 'signalYellow') + rect(26, 6.6, 4.6, 3, 1, 'signalYellow')
    + `<path d="M7 11h18l-1.6 6q-.5 1.6-2.2 1.6H10.8q-1.7 0-2.2-1.6z" ${fill('tealDeep')}/>`
    + `<path d="M7.8 14.4h16.4l-.8 2.6q-.5 1.6-2.2 1.6H10.8q-1.7 0-2.2-1.6z" ${fill('antifoul')}/>`
    + rect(11, 7.4, 6, 3.6, 1, 'white', edge) + rect(5, 20, 22, 2.6, 1, 'steel') + sea),
  // A grey warship.
  navy: svg(
    `<path d="M1.5 17h29l-2.6 5.6q-.6 1.4-2.2 1.4H6.4q-1.6 0-2.4-1.4z" ${fill('slate')}/>`
    + rect(9, 12.4, 11, 4.6, 1, 'steel') + rect(12, 8.6, 5, 4, 1, 'steel') + rect(14, 3.4, 1.4, 5.4, 0.7, 'iron')
    + rect(11.6, 5, 6, 1.3, 0.6, 'iron') + rect(22, 14.6, 3.4, 2.4, 1, 'steel') + line('M24.6 15.4h4', 'iron', 1.3)
    + `<circle cx="14.7" cy="3" r="1.2" ${fill('signalRed')}/>` + sea),
  // A white ferry with a blue band on her funnel.
  ferry: svg(
    `<path d="M2 17.4h28l-1.8 5q-.6 1.6-2.3 1.6H6q-1.7 0-2.3-1.6z" ${fill('navy')}/>`
    + rect(4, 11.4, 22, 6, 1.4, 'white', edge) + rect(7, 7.4, 14, 4.2, 1.2, 'white', edge)
    + [6.4, 10.6, 14.8, 19, 23.2].map((x) => rect(x, 13.4, 2.6, 2, 0.6, 'glass')).join('')
    + rect(15.6, 3, 4, 4.6, 1, 'white', edge) + rect(15.6, 4.2, 4, 1.6, 0, 'signalBlue') + sea),
}

// What a ship carries: an ordinary box, a chilled one, and a piece of machinery on a flat.
export const CARGO_ICONS = {
  goods: svg(
    rect(2, 4, 12, 9, 1.6, 'orange') + line('M5 6v5M8 6v5M11 6v5', 'coinEdge', 0.9), 16),
  food: svg(
    rect(2, 4, 12, 9, 1.6, 'cream', edge) + line('M8 5.4v6.2M5.3 7l5.4 3M10.7 7l-5.4 3', 'teal', 1.3), 16),
  machines: svg(
    rect(1.5, 11.4, 13, 2.2, 1, 'iron')
    + `<circle cx="8" cy="7" r="3.6" ${fill('amber')}/><circle cx="8" cy="7" r="1.4" ${fill('tile')}/>`
    + line('M8 2.2v1.4M8 10.4v1M3.3 7h1.3M11.4 7h1.3M4.7 3.7l.9.9M10.4 9.4l.9.9M11.3 3.7l-.9.9M5.6 9.4l-.9.9', 'amber', 1.6), 16),
}

// A hard hat in the colour of a grade: yellow for a hand, orange for a skilled hand, blue for a leading
// hand and white for a foreman.
const HATS: [Tone, Tone][] = [['signalYellow', 'amber'], ['orange', 'coinEdge'], ['signalBlue', 'navy'], ['white', 'inkSoft']]
export const hat = (grade: number) => svg(
  `<path d="M2.8 10.4a5.2 5.2 0 0110.4 0z" ${fill(HATS[grade][0])} stroke="var(--c-${HATS[grade][1]})" stroke-width=".7"/>`
  + rect(6.9, 4.2, 2.2, 6.2, 1.1, HATS[grade][1]) + rect(1.2, 10, 13.6, 2.6, 1.3, HATS[grade][1]), 16)

export const HAMMER = svg(
  line('M7 28L19 13', 'timber', 4)
  + `<path d="M12 6.5l13 10.6 3-3.6q1-1.3-.3-2.4L18.5 3.7q-1.4-1-2.6.2z" ${fill('slate')} stroke="var(--c-slate)" stroke-width="1.5" stroke-linejoin="round"/>`)
export const NEXT = svg(
  `<path d="M4.2 2.4L8 6l-3.8 3.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`, 12)
export const SLIDERS = svg(
  line('M4 9h24M4 16h24M4 23h24', 'slate', 2.6) + `<circle cx="20" cy="9" r="4" ${fill('signalRed')}/><circle cx="10" cy="16" r="4" ${fill('signalYellow')}/>`
  + `<circle cx="22" cy="23" r="4" ${fill('signalBlue')}/>`)
export const UP = svg(
  `<path d="M6 9.6V2.8M2.9 5.6L6 2.4l3.1 3.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`, 12)
export const SWAP = svg(
  `<path d="M2 4.2h7.6M7.4 2l2.4 2.2-2.4 2.2M10 8h-7.6M4.6 5.8L2.2 8l2.4 2.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`, 12)
export const PLUS = svg(
  `<path d="M6 2.6v6.8M2.6 6h6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`, 12)
export const MINUS = svg(
  `<path d="M2.6 6h6.8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>`, 12)
// A ship seen from the side, for counting sailings.
// A stopwatch, for a rush job and the time it allows.
export const WATCH = svg(
  rect(6.4, 0.8, 3.2, 2.4, 0.8, 'ink') + rect(11.6, 2.6, 2.6, 2, 0.8, 'ink', 'transform="rotate(42 12.9 3.6)"')
  + `<circle cx="8" cy="9.2" r="5.9" ${fill('tile')} stroke="var(--c-orange)" stroke-width="2"/>` + line('M8 5.9v3.5l2 1.4', 'ink', 1.5), 16)

export const SHIP = svg(
  `<path d="M1 7h14l-1.6 4.2q-.4 1-1.5 1H4q-1.1 0-1.5-1z" fill="currentColor"/>`
  + `<rect x="3" y="3.4" width="3.4" height="3.6" rx=".8" fill="currentColor"/><rect x="7.4" y="4.6" width="5" height="2.4" rx=".6" fill="currentColor"/>`, 16)

// A harbour is known by its skyline: one small picture for each.
const land = (tone: Tone) => rect(1, 26, 30, 4, 1.5, tone)
const palm = (x: number, top: number) => line(`M${x} 27V${top}`, 'timber', 1.6)
  + `<path d="M${x} ${top}q-5-3.6-7.6-.4 4.4-.9 7.6.4zM${x} ${top}q5-3.6 7.6-.4-4.4-.9-7.6.4zM${x} ${top}q-1.8-5.4-6-4.8 3.8 1.5 6 4.8zM${x} ${top}q1.8-5.4 6-4.8-3.8 1.5-6 4.8z" ${fill('leaf')}/>`
const PORT_ICONS: Record<Look, string> = {
  nordic: svg(
    land('grass') + rect(4.5, 15, 11, 11, 1, 'faluRed') + `<path d="M3.5 15.6l6.5-7.2 6.5 7.2z" ${fill('roofTile')}/>`
    + rect(8, 18.6, 4, 4, 0.6, 'white') + rect(21, 9, 5, 17, 1, 'white') + rect(21, 13, 5, 3, 0, 'signalRed')
    + rect(21, 20, 5, 3, 0, 'signalRed') + rect(20, 5.8, 7, 3.6, 1, 'iron') + `<circle cx="23.5" cy="7.6" r="1.3" ${fill('lampAmber')}/>`,
  ),
  sunbelt: svg(
    land('sand') + rect(3.5, 15, 13, 11, 1.2, 'white', edge) + `<path d="M6 15a4 4 0 018 0z" ${fill('signalBlue')}/>`
    + rect(8.2, 19.4, 3.6, 6.6, 0.6, 'signalBlue') + palm(23.5, 12),
  ),
  rotterdam: svg(
    land('grass') + rect(2, 24.6, 28, 1.6, 0.6, 'signalRed') + rect(2, 22.8, 28, 1.6, 0.6, 'signalYellow') + rect(2, 21, 28, 1.6, 0.6, 'violet')
    + `<path d="M12.4 21l2.2-11h2.8l2.2 11z" ${fill('brick')}/>` + `<path d="M13.4 10.4a2.6 2.6 0 015.2 0z" ${fill('timberDark')}/>`
    + line('M16 9.4L8 3.6M16 9.4l8-5.8M16 9.4l-5.6 8.2M16 9.4l5.6 8.2', 'timberDark', 1.5)
    + line('M9.6 4.8l3.6 2.6M22.4 4.8l-3.6 2.6M12 15.6l2.2-3.4M20 15.6l-2.2-3.4', 'cream', 2.6),
  ),
  yokohama: svg(
    `<path d="M1 27L12.4 8.4h7.2L31 27z" ${fill('mackerel')}/>`
    + `<path d="M12.4 8.4h7.2l2.4 3.9-2.3 1.2-1.9-1.7-1.7 1.9-1.8-1.9-2 1.7-2.3-1.2z" ${fill('white')}/>`
    + land('grass') + rect(9, 17.4, 2.2, 9.6, 0.5, 'signalRed') + rect(20.8, 17.4, 2.2, 9.6, 0.5, 'signalRed')
    + rect(6.4, 14.8, 19.2, 2.6, 1, 'signalRed') + rect(8.2, 19.4, 15.6, 1.7, 0.5, 'signalRed') + rect(5.6, 13.6, 20.8, 1.5, 0.7, 'rubber'),
  ),
  losangeles: svg(
    `<circle cx="22.5" cy="8.5" r="5" ${fill('signalYellow')}/>` + `<path d="M1 27q7-12.5 15-7.5 8-3.5 15 7.5z" ${fill('stone')}/>`
    + rect(5.5, 18.6, 11, 2.2, 0.5, 'white') + land('sand') + palm(24.5, 15),
  ),
  shanghai: svg(
    land('cobble') + rect(2.6, 12, 5.2, 14, 1, 'mackerel') + rect(24.4, 8, 5, 18, 1, 'herring')
    + line('M11 26.4l4-9M21 26.4l-4-9', 'concrete', 1.8) + `<path d="M14.9 26l.6-21h1l.6 21z" ${fill('concrete')}/>`
    + `<circle cx="16" cy="17" r="4.7" ${fill('berry')}/>` + `<circle cx="16" cy="8.8" r="3" ${fill('berry')}/>` + line('M16 5.6V1.8', 'steel', 1),
  ),
}
// Harbours that share their scenery with another have a picture of their own.
const OWN_ICONS: Record<string, string> = {
  portland: svg(
    land('grass') + `<path d="M1 27q3-6 8-5l5-3.4h9l3 4 5 4.4z" ${fill('stone')}/>` + rect(16.4, 6.4, 5.2, 13, 1, 'white', edge)
    + rect(15.4, 5, 7.2, 2, 0.8, 'iron') + rect(17, 2.2, 4, 3.2, 0.8, 'lampAmber') + rect(6, 14.6, 8.4, 6, 0.8, 'white', edge)
    + `<path d="M5 15l5.2-4.6 5.2 4.6z" ${fill('signalRed')}/>`,
  ),
  gulfport: svg(
    rect(1, 25, 30, 5, 1.5, 'signalBlue') + `<path d="M3.6 19.4h24.8l-2.6 5.6q-.5 1-1.6 1H8q-1.1 0-1.6-1z" ${fill('white')} ${edge}/>`
    + rect(18, 12.6, 6.6, 7, 1, 'signalBlue') + line('M12 19.4V5M12 6l-7 8M12 6l5 8', 'timberDark', 1.3)
    + `<path d="M5.4 16.4q4.6 3.6 9.6-1.8-.6 6-5.4 5.4-3-.4-4.2-3.6z" ${fill('signalYellow')}/>`,
  ),
  bergen: svg(
    `<path d="M1 27L10 9l7 9 5-6 9 15z" ${fill('leaf')}/>` + land('timber')
    + ([['faluRed', 3], ['cream', 11.6], ['ochre', 20.2]] as [Tone, number][]).map(([tone, x]) =>
      rect(x, 17, 8, 9.4, 0.6, tone) + `<path d="M${x - 0.6} 17.4l4.6-6 4.6 6z" ${fill('roofTile')}/>` + rect(x + 2.6, 19.4, 2.8, 3, 0.4, 'timberDark')).join(''),
  ),
  malaga: svg(
    land('sand') + rect(14.6, 12, 2.8, 15, 1, 'timber') + `<circle cx="16" cy="11" r="8.6" ${fill('leaf')}/>`
    + [[11.6, 9], [17.6, 6.4], [20.4, 12], [14.6, 14.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.1" ${fill('amber')}/>`).join(''),
  ),
}
export const portIcon = (def: { id: string; look: Look }): string => OWN_ICONS[def.id] ?? PORT_ICONS[def.look]

// The wares with a risk to them.
const leafy = (d: string) => `<path d="${d}" ${fill('leaf')}/>`
export const WARE_ICONS: Record<WareId, string> = {
  peaches: svg(
    dot(11, 14, 7.4, 'wrasse') + dot(21, 13, 7.4, 'clay') + line('M21 6.4q-3.4 5 .4 12', 'coral', 1.2) + leafy('M20 6q2-5 8-4-1 5-8 4z')
    + rect(3, 18, 26, 11, 1.6, 'ochre') + line('M4 22h24M4 26h24', 'timber', 1.3),
  ),
  coffee: svg(
    `<path d="M7 9q9-3 18 0l2.4 14q.6 6-4.4 6H9q-5 0-4.4-6z" ${fill('cobble')} stroke="var(--c-stone)" stroke-width="1"/>` + rect(9, 4.4, 14, 5, 2.2, 'stone')
    + `<ellipse cx="16" cy="19.4" rx="5.4" ry="6.6" ${fill('timberDark')}/>` + line('M16.8 13.6q-3 5.4-.4 11.4', 'cobble', 1.4),
  ),
  marble: svg(
    `<path d="M4 12l7-6h17v14l-6 7H4z" ${fill('white')} ${edge}/>` + line('M4 12h18v15M22 12l6-6', 'gullGrey', 1.4) + line('M7 16q4 1 6 5t6 3M9 9.4q5 0 8-2', 'stone', 1.2)
    + rect(2, 26, 23, 3, 1.4, 'iron'),
  ),
  glassware: svg(
    `<path d="M6 4h11l-1 9q-.6 4-4.5 4T7 13z" ${fill('paleBlue')} ${edge}/><path d="M7 9.4h9l-.5 3.8q-.5 2.8-4 2.8t-4-2.8z" ${fill('berry')}/>` + line('M11.5 17v9M7.6 27h8', 'paleBlue', 2)
    + rect(20.6, 4, 4, 8, 1.4, 'teal') + `<path d="M20.6 11h4q4 2.6 4 6.4V26q0 2.4-2.4 2.4H19q-2.4 0-2.4-2.4v-8.6q0-3.8 4-6.4z" ${fill('teal')}/>` + rect(18.4, 18.6, 8.6, 5.4, 1, 'white'),
  ),
  flowers: svg(
    line('M16 29V14M16 26q-5-2-7-9M16 26q5-2 7-9', 'weed', 1.8)
    + ([[16, 9, 'coral'], [8.4, 14, 'signalYellow'], [23.6, 14, 'violet']] as const).map(([x, y, tone]) =>
      [0, 1, 2, 3, 4].map((k) => dot(x + Math.cos(k * 1.257 - 1.57) * 3.4, y + Math.sin(k * 1.257 - 1.57) * 3.4, 2.7, tone)).join('') + dot(x, y, 2.1, 'cream')).join(''),
  ),
  perfume: svg(
    rect(12.6, 3, 6.8, 5, 1.4, 'signalYellow') + rect(14, 7.6, 4, 3.4, 0.6, 'coinEdge') + rect(6, 10.6, 20, 18, 4, 'jellyBell', edge)
    + `<path d="M7.4 17.6h17.2v7.2q0 2.6-2.6 2.6H10q-2.6 0-2.6-2.6z" ${fill('jellyGlow')}/>` + rect(11, 16, 10, 7, 1.2, 'white'),
  ),
  bells: svg(
    rect(4, 3, 24, 3.4, 1.4, 'timber') + dot(16, 26.6, 2.6, 'iron')
    + `<path d="M16 6.4q7 0 7.4 9 .2 6 4 8.4v1.8H4.6v-1.8q3.8-2.4 4-8.4.4-9 7.4-9z" ${fill('ochre')}/>` + line('M7.6 21.4h16.8', 'coinEdge', 1.6) + line('M12.6 11q-1 2-1 5', 'signalYellow', 1.6),
  ),
  paintings: svg(
    rect(3, 5, 26, 22, 1.6, 'ochre') + rect(6, 8, 20, 16, 0.6, 'signalBlue') + dot(20.6, 12.6, 2.4, 'signalYellow')
    + `<path d="M6 20l6-6 5 5 3-2.6 6 4.6v3H6z" ${fill('leaf')}/>` + line('M16 5l-4-3.4M16 5l4-3.4', 'timber', 1.2),
  ),
}
// A stall under a striped awning.
export const STALL = svg(
  rect(5, 12, 22, 16, 1.4, 'white', edge) + rect(8, 18, 16, 10, 1, 'timber') + dot(12, 18, 2.6, 'wrasse') + dot(17, 17.6, 2.8, 'signalRed') + dot(21.4, 18, 2.4, 'leaf')
  + `<path d="M4.6 4h22.8l2.2 8.4H2.4z" ${fill('signalRed')}/><path d="M9.4 4h4.2l-.4 8.4H7.9zM18.4 4h4.2l1.5 8.4h-5.3z" ${fill('white')}/>`
  + [5.2, 16, 26.8].map((x) => dot(x, 12.4, 2.7, 'signalRed')).join('') + [10.6, 21.4].map((x) => dot(x, 12.4, 2.7, 'white')).join(''),
)
