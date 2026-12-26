# Harbor Jelly

An idle game about running a container port. It lives in a strip along the bottom of your screen and works away while you do
something else.

![A busy port at Málaga, with ships at the quay, cranes, and stacks of containers](docs/malaga.jpg)

Everything you see is the real state of the simulation: every ship, crane, tractor, truck and box. If boxes pile up on
the quay, that is where your port is slow.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer (an even-numbered release).

```sh
git clone https://github.com/boxes2010/harbor-jelly.git
cd harbor-jelly
npm install
npm start
```

`npm start` builds the game and opens the strip. To play in a browser instead, use `npm run dev`. The game is drawn with
Three.js's WebGPU renderer.

## How to play

Pick a first harbour, then keep the boxes moving. A port is a chain, and its slowest link sets the pace:

**berth → quay cranes → yard → gate**

Find the slow link and improve it. A red dot marks the tab that can help, and the panel there says what is wrong.

![The Build tab open on the cranes folder, with advice above the upgrade cards](docs/build.jpg)

| Tab | What it is for |
| --- | --- |
| **Build** | Berths, cranes, tractors, yard blocks, gate lanes and docks |
| **Goods** | Better-paid goods, and a market for risky ones |
| **Town** | The town beside the port; ships pay more as it grows |
| **Crew** | Hiring, promoting, paying and moving your workers |
| **Ships** | Which shipping lines call, and how often |
| **Port** | Opening new harbours, what is causing delays, and your record |

Ships that leave on time pay a bonus and earn stamps towards permits, which you need to enlarge the port. Later you can build
ships of your own and open more ports, including Rotterdam, Yokohama, Los Angeles and Shanghai, each with a rule of its own.

### Controls

| To | Do this |
| --- | --- |
| Look around | Drag, scroll, or use the arrow keys |
| Zoom | Pinch, Ctrl/Cmd + scroll, `+` / `-`, or the buttons at the bottom right |
| Manage something | Click it in the port |
| Close a panel | `Esc` |
| Move the strip | Drag the grip above the tabs |
| Change sound, quiet mode or speed, or quit | The settings button at the bottom right |

## Development

Written in TypeScript with Three.js, Vite and Electron.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the game in a browser |
| `npm test` | Runs the simulation tests, without a window |
| `npm run build` | Checks types and builds into `dist/` |
| `npm run shot` | Builds and saves a screenshot to `shot.png` |
| `npm run portraits` | Redraws the card pictures for Málaga's town |
| `npm run dist` | Packages the desktop app into `release/` (unsigned) |

Switches in the URL query, or in `HARBOR_QUERY` for Electron, set up a situation to test. Include `fresh=1` to leave your own
save alone:

```sh
HARBOR_QUERY="fresh=1&port=malaga&levels=max&town=6" npm run shot
```

### Where things are

| Path | Contents |
| --- | --- |
| `src/sim/` | The game's rules and simulation |
| `src/models/` | What ships, cranes, vehicles and buildings look like |
| `src/malaga/` | Málaga's town and art |
| `src/main.ts`, `src/ui.ts` | The view and the interface |
| `electron/` | The desktop window |
| `test/` | Simulation tests |

Before changing anything, read [CLAUDE.md](CLAUDE.md) for the design rules, the architecture and every test switch, and
[STYLE.md](STYLE.md) for the visual style.
