# Harbor Jelly

Desktop idle game about managing a container port. It runs as a strip along the bottom of the screen, and the strip shows the live port. TypeScript, Three.js (WebGPU renderer), Vite, Electron.

- `npm start` builds and opens the strip window. `npm run dev` runs it in a browser.
- `npm test` runs the simulation without a window (`test/`): on-time service, no seizing up, box conservation,
  save and load, and a player who follows the port's advice for three hours. Run it after any change to `src/sim/`.
- `npm run dist` packages the desktop app into `release/` (unsigned; no app icon yet).
- `npm run portraits` redraws `src/malaga/portraits.webp`, the card pictures of every design in Málaga's town. Run it after
  changing, adding or reordering a design there.
- `npm run shot` builds and saves a screenshot to `shot.png` after 7 seconds, using a throwaway save.
- Dev switches go in the URL query, or in `HARBOR_QUERY` for Electron (for example `HARBOR_QUERY="fresh=1&ff=600" npm run shot`):
  `fresh` ignores and never writes the save, `ff=<seconds>` fast-forwards and logs a `STATS` line, `speed=<n>` (as Speed in the settings),
  `money=<n>` (the port on screen), `company=<n>`, `start` (the choice of a first harbour), `levels=max`, `events` (an event every 40 s), `panel=build|goods|town|crew|ships|port`
  (`panel=build/yard` for one of its folders),
  `hover=<upgrade id>` (pins a build card and its blueprint), `press=<css selector>` (clicks it after 5 s;
  several selectors parted by `;` are clicked in turn, half a second apart),
  `demo` (replays the money effects on a loop), `ports=2` (own every port), `port=1` or `port=shanghai` (own
  that port and start on it), `typhoon=<seconds>` (brings the next typhoon that near),
  `wide` (start on the whole-port view), `x=<n>` (start the close view at that point along the quay), `up=<n>` (and that much higher up the picture),
  `perf=<seconds>` (once that long has gone by, log one `PERF` line: frame rate, time per frame in the game and on the graphics
  chip, calls, triangles and memory, over `perfs=<seconds>`; also puts `window.harbor` there to poke at), `gpu=low|high` (which
  of a laptop's two graphics chips), `sharp=<share>` (holds the sharpness; without it a slow chip lowers it and spoils the comparison),
  `fps=<seconds>` (log the work per frame, once that long has gone by: a full town takes some 15 s to go up), `permits=<n>`, `pick=<kind>:<n>` (as if that thing were clicked: `berth:0`,
  `site:1`, `block:9`, `plot:3`, `tractors`, `gate`, `channel`). `hover` also takes a place: `hover=crane@0`.
  `god` starts in god mode. `zoom=<n>` brings the close view n times nearer, for looking at models (use it with
  `HARBOR_HEIGHT=800`). `flat` draws without contact shading. `hour=<0 to 24>` and
  `weather=<clear|fair|overcast|rain|mist|storm>` hold the sky still. `homes=asiaeu@1,transpac@2` keeps those
  lines' ships for those berths, `first=1` gives a berth first call on tractors and `cranes=3,2,1` sets the
  cranes at each berth. `yards=shipyard,repair,navy` opens the next stretches of quay as those yards (not with
  `levels=max`, which opens them all as container berths) and `gangs=3` gives each that many gangs.
  `town=<n>` takes every place in the town that many steps (at Málaga, that many levels, and from 8 every sight and cat too), and `goods=<n>` every building in the goods yard.
  `wares=peaches,coffee` deals in those goods from the market, both ways (`WareId` in `sim/wares.ts`).
  `fleet=2` gives the port on screen that many ships of its own, due in from sea one after another.
  `rush` puts a rush job on offer (after any `ff`; it needs a second berth), and `rush=1` takes it on.
- All these times count from when the loading screen has gone. `HARBOR_SHOT_AT=<ms>` moves the screenshot time, `HARBOR_WIDTH=<px>` narrows the window, `HARBOR_HEIGHT=<px>`
  makes it taller.
- `HARBOR_POINT="x,y"` moves a real pointer there after 5 s, `HARBOR_CLICK="x,y"` clicks there and
  `HARBOR_DRAG="x1,y1,x2,y2"` drags, to test hover, buttons and panning through actual mouse events.
- Always pass `fresh=1` when testing, so the player's real save is untouched.

## Design rules

- What is on screen is the real simulation state: every box, ship, crane, tractor and truck. Never fake activity.
- The port is a chain: berth, quay cranes, yard, gate. Throughput is set by the slowest link, and the player's job is to find and fix it.
- The advice line must name the link that is really slow. A player who only follows it has to be able to grow
  the port; the four-hour test checks that.
- Three things pay for building (`Price` in `game.ts`). Cash buys everything. Permits, kept by each port, are
  earned as stamps from ships that leave on time and are needed for anything that changes the footprint: berths,
  dredging, the outer yard blocks. Someone to work it is needed for anything with people on it:
  quay cranes, tractors, yard blocks, gate lanes, yard gangs.
- Every port keeps its own cash, permits and income (`Port.money`, `Port.permits`, `Port.rate`), and pays for what is
  built there. The company takes `COMPANY_SHARE` of every port's takings into `Game.company`, which founds new ports
  and buys nothing else. So the fiftieth port is as much work as the first: never let one port's cash reach another.
- Most upgrades are two ladders in one (`ladder` in `game.ts`). The first levels build a young port, at the prices they
  always had. The later ones start again at a far higher price, for a full quay with good boxes crossing it. All of them
  together cost about $3 billion at the smallest ports. Worked out from measured takings (not a simulated run), that is
  some 70 hours of running for a Málaga whose goods yard is finished, on top of what the first levels took.
- What limits a full quay is the driving, not any one machine: with one box a trip, two thirds of the tractors stand
  idle while the cranes wait. So the big steps are more boxes at a time (`Terminal.capacity`): stacked loads on tractors
  (`trailer`), and spreaders on quay and yard cranes that never lift more than a tractor carries, and bigger loads on
  trucks. Measured at a finished Málaga: 45 boxes a minute with the first ladders done and four lines, about 160 with
  everything done, which is all thirteen lines on time with the berths two thirds busy. More tractors than 24 only ever
  got in the way: the quay has no bays for more to rest in, and one that rests in a bay promised to another keeps that
  one circling for good.
- Every port has the same five big lines after its own eight (`GRAND`), scaled to its size, whose ships need dredging
  past the first two steps. They are what the later ladders are for. No port can take them all early, on purpose.
- Prices follow a port's trade (`Port.size`, from its smallest line's fee), so a big harbour earns more and costs
  more and grows at the same pace as a small one. Yards other than container berths are priced alike everywhere,
  because their customers pay alike everywhere. Measure a new port's first hours against Jelly Sound's.
- The first five levels of most upgrades are cut in price (`OPENING` in `game.ts`), so that a new port has about
  ten things to buy in its first ten minutes and its second line within twenty-five. Chance moves these times a
  good deal: measure over several seeds.
- Each port has a town beside it (`TOWN` in `game.ts`), built up in steps with that port's cash. A step speeds no
  box up: it puts something new in the streets and makes ships pay `TOWN_PAYS` more (`Port.appeal`: box fees,
  bonuses, yard work and the freight of the player's own ships, not retainers or offline pay, which follows the
  rate anyway). It is kept apart from `UPGRADES`, so the advice never recommends it. Every step must show: with
  `TOWN` changed, check that each look in `town.ts` has at least as many things in a place as the place has steps.
  The whole town costs about $12 million at the smallest ports, estimated at five days of playing eight hours a
  day after the quay is built; that is an estimate, not a simulated run. Later steps are bought for their looks:
  they take weeks to pay for themselves.
- Málaga's town is of a newer kind (`PortDef.city`; `Port.city` holds its state, `src/sim/city.ts` its rules), which the other
  ports are to get in time, each with designs of its own. It is bought in levels (`LEVELS`): a level opens styles, often adds
  a plot, does a little more of that kind's one job (`JOB`) and makes ships pay `CITY_PAYS` more. What stands on a plot
  (`Thing`) is the player's to dress, free and as often as they like, in any style, colour and extra that is open. Lamps and
  promenade are one choice for the whole city. The eight sights (`SIGHTS`) are dear, wait for a rank, take three stages and
  each have a boost no other port has; they are the last thing a port finishes. Nothing here waits on time.
  There are two boats more in the harbour than the Boats level, up to seven.
  Every job and boost on a card is real: `Port.vigour`, `errands`, `callers`, `thrift`, `pardon`, `ovation`, `share`, `boost`
  and the theatre's third choices in `events.ts`. Never write a boost on a card that the simulation does not keep;
  `test/city.test.ts` holds each to its words. The prices of the sights are not yet measured against a full port's takings.
  `TOWN` cannot be bought at such a port. A save from before keeps every level and cat, and is paid back for the rest (`carryOver`).
- A full quay lifts only so many boxes, so past that point a port grows by what is in them. The goods yard west of the
  terminal has four buildings (`GOODS` in `game.ts`), bought in eight steps each. A step makes `GOODS_SHARE` more of
  the boxes on every ship one of the better goods, which pay 4, 8, 16 and 32 times the ordinary fee (bonuses stay as
  they are). `Port.paint` draws what is in each box, and a box's colour is its contents (`LIVERIES` past `PLAIN`)
  from the ship to the truck, so `Terminal.paid` pays what is really on the hook. Each building waits for the one
  before to reach `GOODS_READY`, and breaking its ground takes permits. Like the town it is kept apart from
  `UPGRADES`, so the advice never recommends it. Measured at Jelly Sound with four berths and eight lines, before the
  town's share: $3,500 a minute with no goods, then $4,400, $6,300, $10,300 and $18,500 as each building is finished.
  The whole yard costs about $37 million at the smallest ports, worked out (not simulated) at some 52 hours of a full
  port's takings.
- The market (`src/sim/wares.ts`, `Port.trade`) sells licences for eight goods with a risk to them, and the player says which are
  taken in and which are sent out just now: two each way at most (`WARES_AT_ONCE`), each filling a tenth of the boxes that way,
  ordinary ones first. Each has one way to go wrong, and the simulation keeps every one: `late` is held on the ship
  (`Ship.held`) and paid only if she leaves in time, `price` swings by the minute (`market`), `heavy` slows the crane (`HEFTY`)
  and so makes ships late, `breaks` drops one in `DROPS.one` at the port's cost, never past what cash it has. Each travels in a box
  of its own shape (`models/wares.ts`). Measured at Jelly Sound: three berths and four lines bring in $2,050 a minute, $2,220
  with peaches, $2,500 with peaches and coffee, $3,400 with marble and glassware; at a port already behind, marble takes ships
  late from 25% to 34%. A finished port goes from $17,200 to $25,700 with flowers and perfume and $33,500 with bells and
  paintings. So the first licence is paid back in some four hours, the last pair in some forty-five.
- A new port's price (`Game.portPrice`) goes up with the number of ports the company has. The first few are cheap;
  after that it keeps step with the ports paying for it, so the wait for the next one never shrinks to nothing.
- A new player picks a harbour marked `start` in `PORTS` (`Game.begin`). Famous harbours are never marked.
- Every machine is a post held by a named worker (`src/sim/crew.ts`, `Port.workers`). A worker has a skill of one
  to three stars in each trade, a grade the player raises once they have put in the time, and a pay level;
  `pace()` turns those into how fast their machine goes, and `wage()` into what they cost a minute. A machine with
  nobody on it finishes what it has in hand and takes no more. Someone new comes asking for work every few
  minutes (`Port.applicants`); buying a machine takes on the applicant best at its trade, so a player who never
  opens the Crew tab still grows, and one who does can hire for skill, promote, set pay and move people.
- A port gets its first five hands when it opens (`Port.mustered`, `restaff`), not before. Every port is in the save, owned or not, so
  one with nobody in it that has never moved a box is one that has not opened yet. It was once taken for staffed: ports picked or
  bought after the game had been closed opened dead. Test anything about a new port after a save and a load too.
- Ordinary hands on fair pay are the baseline every other number is balanced for. Better crews are worth their
  pay only in a port asked for more ships than ordinary hands can turn round; a test holds that.
- Running a port costs money: everyone on the payroll is paid each minute (`WAGE`), working or not.
- Each line carries a cargo (`CARGO`): dry goods, chilled food that trucks collect within minutes, or machinery
  that cranes handle slowly. A port has more lines on offer than it has room for, on purpose: which to sign, and
  how often each sails (`Port.sailings`), is the player's choice. Ships off the timetable also ask to call
  (`Terminal.requests`); they wait a couple of minutes for an answer.
- Rush jobs (`URGENT` in `terminal.ts`, `urgent` in the code) are the port's high stakes. Every six to eleven minutes a
  ship offers 3 to 5 times what as many boxes have lately brought in here (`Terminal.perBox`), all of it paid as she
  leaves in time, and the better the pay the tighter the time. The player puts up half as much again as she pays
  (`Game.wager`), which comes back with the pay or is lost (`Game.settleUp`). Staking it beforehand is what keeps a
  loss from ever putting a port in debt. The stake is all that is at risk: ships waiting behind her are given the
  time back, because without that the broken run of ships on time cost a busy port more than the job paid. She goes
  to the head of the queue and takes any clear berth. Only the player can take one on, one at a time, at a port with
  a second berth and `URGENT.trust` reliability; none is offered that a typhoon or the tide would spoil, and no
  event starts while one is under way. Closing the game never loses one: she comes in again with her whole time to
  run. Her pay is kept out of `Port.rate` (`Port.regauge`), or one job would be paid for all over again as time away.
  `Terminal.reckon` tells the player how long she would take, slow cargo counted in. The stake makes three wins in five the
  break-even. Measured: at a young port 11 in 20 taken blindly are done in time, which loses money (×3 8 in 10, ×5 1 in 3); taking
  only those the estimate gives a seventh to spare, 74 out of 74 were, at a young and at a middling port. A finished port
  lost none of 27 even blindly, and its takings rose by four fifths. So the risk is gone once a port is fast, and for anyone who
  reads the estimate: the terms are due a second look. Measure again before changing them.
- A stretch of quay is a yard, and a yard does one thing at a time (`Port.yards`): it is a container berth, or
  one of the `WORKS` in `game.ts`: a shipyard, a repair dock, a naval base or a ferry terminal. The first berth
  is always a container berth. Other yards have gangs (`Port.gangs`, the `fitter` trade) instead of cranes, and
  their ships bring work (`Call.work`, seconds of one gang's labour) instead of boxes. They share the channel,
  the queue offshore, the tugs, the on-time bonus and the stamps with everything else. A yard can be turned over
  to another use when it is empty; what stood on it is sold with it.
- Four of the ports are famous harbours (`PORTS` in `game.ts`): Rotterdam, Yokohama, Los Angeles and
  Shanghai. Any of them can be founded in any order, with company money. Each is known by its skyline and by
  one rule of its own (`Rules`, on the port's definition), taken from the real place, which the simulation
  keeps and something in the world shows:
  Rotterdam has a tide (`Terminal.tide`, the water really rises and falls, a tide pole shows it) that holds
  ships needing all the channel's depth until high water, and one more step of dredging that frees them.
  Yokohama has ground for seven yard blocks (`Port.plots`; the city's warehouses and park stand on the rest) and
  fines a late ship half her bonus. Los Angeles pays its hands a third more, its imports wait longer for
  trucks, and in the rush hours of the game's day few trucks come. Shanghai is deep enough for any ship from
  the first day and is crossed by typhoons, signalled two minutes ahead on a mast on the quay.
  A rule has to bite and has to leave the player a way through: measure both before adding one (the deeper
  dredge is worth about a quarter more income at Rotterdam; Yokohama turns round five big lines, not six).
- The player can build ships of their own (`Design`, `Vessel`, `Game.fleet` in `game.ts`). One is drawn up and
  ordered at a shipyard (`Game.order`, `Port.keels`): a size the slip can take (`HOLDS`: Feeder or Panamax, not
  the biggest), an engine (`ENGINES`: speed at sea against fuel), what her holds are fitted for (`FITS`), a
  livery and a name. She is paid for at once, built on the slip by the yard's gangs in place of a customer's
  hull, and joins the fleet as she is launched. She then trades from a home port to a timetable of her own:
  overseas and back, or to another of the player's ports (`Game.setTrade`), where she lands what she really took
  on at the other end. She comes into the queue like any ship (`Call.own`), earns freight on every box landed
  or taken on (`Game.freight`: the port's price level, the length of the haul, the cargo) and no bonus, and
  each time she sails the voyage is paid for (`Game.voyageCost`: crew by the day, fuel by the mile).
- The fleet is balanced against the lines by measurement: at Jelly Sound with room at the berths, a Feeder of
  the player's own cleared about $9,000 an hour and a Panamax about $20,000, each repaying her price in 35 to
  50 minutes, and four Panamaxes brought in more than the port's first three lines. The biggest ships stay the
  lines'. A test holds that a Feeder repays her price within the hour and not three times over. Reefer and
  heavy-lift holds earn about the same a voyage in fewer boxes, so they pay only where berth time is short. A
  port with no room to spare is worse off for an extra ship: measure again before changing `FREIGHT`, `HOLDS`,
  `ENGINES` or `FITS`.
- Never let a rule lock the player in. Late ships earn no stamps, so the advice offers dropping a line, and the
  Ships tab says how busy the berths would get before a line is signed.
- Never work a payment out from what a port has earned so far (`stats.earned`): time away counts in it and is itself paid by the
  pace of earning, so the two drive each other up. A diverted ship's bonus once did, and one save came to be paid $715 million
  for 52 minutes. Time away is also held to what a full quay could have moved (`FULL_QUAY`).
- God mode (`Game.god`, a switch in the settings) makes every price free: nothing is short and nothing is
  deducted, so real balances are untouched. Prerequisites still apply. Keep it working when adding a resource:
  `Game.lacks` and `Game.pay` are the only two places that need to know.
- The settings' Speed (`Game.speed`, 1 to 500 times) is for testing and is never saved. `rush()` in `main.ts`
  repeats the ordinary small step of the simulation, never a longer one, and leaves out coins, wakes, chimes and
  notifications (`Terminal.hasty` also looks the roster over only four times a second); the chip shows the speed really reached. It plays on the real save unless `fresh=1` is given.
- Environmental limits (an emissions cap) are planned but not built.
- Everything is done in one panel at the left (`#side`), opened by the six tabs beside it and sorted into folders
  (`FOLDERS` in `ui.ts`, which also says what each folder sells). A new upgrade needs a folder to be sold in.
  Clicking something in the port (`Terminal.pick` finds it, `UI.pick` says where it leads) opens its folder at that
  place. A berth has folders of its own: its cranes or gangs, how it is run, and what it can be turned into. In a tab's own
  folders the port chooses the place.
- The corner at the bottom right (`#corner`) has the zoom buttons and the one settings button. Everything that is about
  the program and not the port (sound, quiet mode, god mode, speed, starting over, quitting) goes in its menu
  (`#menu`), never in a tab. The zoom buttons go in steps (`ZOOM` in `main.ts`), and out past the close view is the whole port.
- A row of cards that goes on past the panel says so (`rowEnds` in `ui.ts`): it fades at that end and an arrow there
  carries the count of what is still to come. A new kind of row has to be found by the `row` getter to get this.
- The advice has no line of its own on screen. `UI.advice` finds the folder that holds the answer, which gets a red
  dot, shows the words, and is where its tab opens. When the answer is in no link of the chain, `Diagnosis.act`
  says whether it lies in hiring, in the lines, or in waiting. Keep every text of `Terminal.diagnosis` under some
  90 letters, or the panel cuts it off.
- Places are real: a quay crane belongs to the berth it was bought for (`Port.cranes`), and yard blocks are
  opened one by one (`Port.blocks`). `Port.levels` keeps the totals; `Port.settle()` reconciles the two.
- Nothing is offered before it makes sense. `Port.needs(offer)` holds every prerequisite; add new ones there:
  berths open in order and come with their first crane, cranes go only to open berths and a third needs
  dredging, a yard block opens only beside one already open, three tractors to a crane, a gate lane to a block.
  The advice never recommends something that is still waiting on a prerequisite, nor a step the port could not pay for
  within the hour while something nearer would help (`Terminal.diagnosis`): without that, long ladders keep a young
  port saving for one dear step and it stops growing.
- The player arranges the port as well as building it, from a berth's own folders: which lines' ships are kept
  for it (`Port.homes`), whether its cranes get idle tractors first (`Port.first`), and sending one of its
  cranes along the rails to the berth next door (`Game.moveCrane`). A berth run this way flies a signal mast.
  Left alone, ships take the first free berth and cranes are spread evenly, which works but wastes the big lines.
- Every such lever has to be able to pay. Before adding one, measure it in a stretched mid-game port: keeping the
  two biggest lines at berths of their own, with three cranes and first call for the biggest, raised earnings
  by over half. Keeping yard blocks for
  imports or exports was tried the same way and only ever cost throughput, so it was taken out.
- The advice never depends on those levers: a player who ignores them must still be able to grow the port.
- Routine trouble only costs money and reliability. Only rare decisions with real stakes (`src/sim/events.ts`) interrupt the player, each with a deadline and a safe fallback.

## Layout

- `src/sim/` is the game: `terminal.ts` runs one port, `game.ts` holds the company's money and a `Port` for each terminal (cash, permits, levels, contracts, reliability, record) plus the save, `events.ts` the rare decisions, plus `ship.ts` (seven size classes from `layout.ts`, `SIZES`; ask `afloat` and `deepest` which a channel takes), `crane.ts` (quay cranes), `gantry.ts` (yard cranes, one lift at a time per block), `vehicles.ts`, `yard.ts`.
- Everything is to one scale: a unit is about 32 metres, so a box is 0.08 high, a storey about 0.1, a car 0.135 long and
  someone walking 0.065. The designs in `town.ts`, `goods.ts` and `src/malaga/` are drawn smaller and enlarged as they are set
  down (`GROWN`, `SCALE`, `SIGHT_SCALE`, and `SIZES` in `city.ts` for each design in Málaga), sights far more than houses. No home
  there may be wider than 0.62 nor a boat longer than 1.1, which is what the plots hold. Check anything new against a box on a truck.
- A small ship is still long enough for the cranes a berth has: with feeders a bay shorter than they are, a middling port
  earned an eighth less, because only one crane at a time could reach her. Measure before shortening a class.
- A ship on her way out gathers speed by where she is (`CLEAR` in `ship.ts`), not by how far the port goes on after the
  terminal, and trucks go faster on the open road (`OPEN_ROAD`). A longer block must not slow the channel or the gate.
- Across the water is the far shore (`src/shore.ts`), so that the whole-port view is full to its lower edge; the land goes on
  to both sides as well. `src/seabed.ts` says where the bank is. Dredging lowers the channel's floor and darkens its water
  (`Harbor.dredge`, `Water.dredge`), part of a step at a time as the dredger works along.
- A port is one long block (`BLOCK` in `src/kit.ts`), the terminal between `TERMINAL_X0` and `TERMINAL_X1` with the goods
  yard west of it and the town east, with four berths (`BERTH_X`) and twelve yard blocks, more than
  the strip shows at once. The camera is the player's: dragged or wheeled any way, up and
  down as well as along, and zoomed about the point under the pointer from the whole port to one worker (`ZOOM`, `REACH` and `slide` in
  `main.ts`). Nothing may pull it back or widen it by itself. While the
  panel is open it starts from where the open folder wants it (`UI.look`, `goal`), and can be moved from there. Sizes and counts come from those constants; do not hard-code positions.
- Only the port on screen is simulated (`World.terminal` in `src/main.ts`). Every other owned port is a `Quiet` (`src/sim/quiet.ts`): numbers
  alone, no positions and no models, so that fifty ports cost what one does. The user decided this. It earns by the averages of
  `src/sim/outlook.ts`, which works out from a port's levels, lines and hands how many ships lie at its berths, how long they stay, how many wait
  and what it all pays, in a few milliseconds once a minute. The user wants this to be laws and not a curve through measurements. So how long each job
  takes is worked out (`src/sim/rates.ts`) from the speeds and distances the machines themselves run by (`src/sim/motion.ts`): change
  them there and nowhere else. Only how things get in each other's way is measured, the twelve numbers of `FIT`. They were fitted to 142
  ordinary ports run without a window: half come within 5% of what the port really takes, 134 within 20%. Of 59 lopsided ones (one thing
  at its most or least), which were not used for the fitting, 55 come within 20% and the worst is 28% off. Ports on the edge of having too
  many ships are the hardest. `test/quiet.test.ts` compares some of each.
- Behind a gate that is too slow nothing seems wrong until the yard is full of imports. A resting port therefore keeps count of them (`Quiet.stock`).
- A port opens on one of four likely pictures (`Quiet.picture`), built by calculation from the same outlook and a seed, never captured from a
  running port. For one round of ships after it is left, a port keeps a list of who lies where and how long they have to go (`Quiet.follow`), and
  opens on that instead. `Terminal.leave` and the `scene` given to its constructor are the way out and in; `rehearse` gets the machines moving behind the sheet with
  nobody paid, so that opening a port is never worth anything. Rush jobs, the player's own ships, hulls on the slip and ships off the
  timetable are settled one by one in `Quiet`, not by averages. Events and typhoon warnings only come up at the port on screen. Anything new that a
  port can earn or lose has to be put in `outlook.ts` as well, or it stops when the player looks away.
  `PORTS` in `game.ts` lists the ports, their lines, their rules and their scenery look (`harbor.ts`).
  The hour of the day is the simulation's (`src/sim/clock.ts`): trucks keep to it.
- Chance in the simulation comes only from `src/sim/random.ts`, never `Math.random`, so a seeded run repeats exactly. The game goes on in steps
  of one length (`STEP` in `main.ts`), in sight or out of it, and where the dice stand is saved. Nothing the simulation waits for may hang on
  what is only drawn: cranes work to still water (`Ship.topPos`) and merely draw themselves on the waves (`Ship.bob`).
- The land ends at the back in one straight line, `LAND_Z0`: the town, the terrace behind the yard (`src/terrace.ts`) and the goods yard all
  reach it. A town's own measures lie `TOWN_BACK` further back than the world's, which is why saved places (`Thing.at`) still hold.
- The road is one straight strip with a lane each way (`ROAD` in `layout.ts`, drawn by `carriageway` in `src/road.ts`), between the stacks and
  the quay cranes, and runs on through the town without a bend.
- Traffic goes one way round: west along the yard road (`LANE_WEST`), east along the apron under the quay cranes
  (`LANE_EAST`), turning across at the crossings (`AISLES` in `yard.ts`). Nothing stops in those two lanes: a
  vehicle pulls off to its right into a bay beside the stacks (`BAY_Z`) or under a crane (`APRON_Z`), and idle
  tractors wait in spare quay bays. `vehicles.ts` holds the rules: follow at a gap, start a move across lanes only
  when all the ground it needs is clear, give way to anything waiting to pull out, and drive on to the next
  crossing rather than block a lane. Vehicles must never overlap; a test counts overlaps and `Vehicle.knots`.
- Every bay is promised to one vehicle at a time (`Terminal.claims`), so nothing is sent where it cannot pull in.
  The yard picks stacks by the real drive there and back (`tour`), which is not symmetrical on a one-way loop.
- One ship moves in the channel at a time. Tugs (`tug.ts`) lie at the east end of the quay and always work
  ahead of a ship: they wait at the berth for an arrival and push her in, and tow a departure out. A ship
  manoeuvres faster only while tugs are actually in place beside her.
- A ship's on-time bonus grows with how early she leaves (`PACE`) and with the run of ships on time
  (`Port.streak`): `Port.reward` works it out. `Port.last` keeps how each line's last ship did.
- A line with a berth of its own waits offshore for it (`Terminal.allot`), and trucks bring its share of the
  exports to the stacks behind that berth (`Terminal.staging`).
- Dredging is done by a dredger (`dredger.ts`) that steams the length of the channel once, with the channel shut
  to ships until it has gone.
- How the other yards work, all in `Terminal`: `jobs()` brings their ships (a shipyard lays its own keels, a
  repair dock is sent a ship when free, the navy and the ferry keep their own times), `labour()` is the gangs'
  work, and `allot()` sends a ship only to a yard that does her kind of work. A hull on the slip is shown as far
  as she is built by a clipping plane and is paid for at each quarter; a ship in the repair dock is lifted clear
  of the water first (`Ship.raise`); the navy also pays a retainer each minute while reliability holds.
- `src/city.ts` puts Málaga's town in the world and has its own panel (`#city`) in place of `#side` while its Town tab is open: a page
  for each folder, and one for each thing, where the camera goes right up to it. It redraws its page only when something in it
  has changed, and `refresh()` patches prices and dots. `src/malaga/` holds the designs (`catalog.ts` lists them): the first
  drafts by kind, and the ones redrawn in more detail in `finer*.ts`, which take the drafts' place. The models use many small parts,
  so only the thing being looked at gets its full model and the rest a light one (`detail` in `fine.ts`), and a town goes up a
  few things a frame. Measure the frame rate with `town=8` after adding a design.
- The player can move what stands in that town (`City.grab`, `drag`, `drop`; the Move button on a thing's page). `Thing.at` keeps
  where it was put, and a thing without one stands on its own plot. Dropped on another, the two change places if they fit. What
  is new always gets its own plot, and whatever had been moved onto that goes home (`tidy`). Olives grow where a sight is to come.
- `src/models/` is what things look like, kept apart from how they behave: `ships.ts` (hull, house and gear for
  each design of each class), `cranes.ts` (quay crane generations, yard crane tiers, trolley and spreader),
  `vehicles.ts` (tractors, trucks, gate booth, docker, tug), `vessels.ts` (the craft that come to the other
  yards, and what stands on each of those yards), `mill.ts` (the old brick works by the gate, in every port), `town.ts` (the town for each look, made once as `lot`s that
  `Town.grow` joins up as far as the port's levels go), `goods.ts` (the goods yard, put up by the same `Town`), `landmarks.ts` (what the
  famous harbours are known by), `signals.ts` (the storm mast, the tide pole and the flags of a rush job), `smoke.ts`.
  Each builder makes its model once, runs it through `fuse()` in `src/kit.ts` and hands out clones, so detail
  costs a few draw calls. A port opens with tens of thousands of parts, so `rounded()`, `post()`, `round()` and `joined()` in `kit.ts` are kept
  fast on purpose: they took opening Málaga from ten seconds to three. Anything that moves on its own (boom, trolley, radar, windmill sails) is a separate part.
- Sizes the simulation depends on are exported next to the model (`QUAY_CRANE`, `YARD_CRANE`, `bayXs`). A ship's
  bays are not evenly spaced in every design, so always ask `Ship.colX`.
- A model may show state but never invent it: the boom lifts when the berth is empty, the tier of a tractor or
  yard crane follows its speed level (`tierOf` in `terminal.ts`, at the levels each model file lists: `DRIVES`, `GANTRIES`,
  `TRACTORS`, `RIGS`, `BOOTHS`), a quay crane's switch houses follow the crane drives until it is replaced altogether, it stands
  taller for deeper ships and more boxes on the hook (`Terminal.reach`), tugs at the service quay are `levels.tug`.
- Boxes on a ship's deck and in the yard are instanced meshes (`Stock` in `boxes.ts`), redrawn when the load changes.
- `src/sim/ghost.ts` draws blueprints: `Terminal.preview(id)` shows what an upgrade would build.
- `src/folk.ts` lets people and cats out. They are scenery: nothing waits for them, vehicles never give way to them, and their chance is
  `Math.random`. `src/ground.ts` is the map they walk by. It is read off what really stands in the scene, a few milliseconds a frame, whenever
  that has changed (`City.state`, `Town.state`), so whatever is added or moved is walked round without being told. People keep to the town
  and its steps; cats also leap walls, sit on low stacks that nobody is about to lift (`Yard.wanted`) and on ships being worked, and are
  off again before she sails. Both wait at the kerb until `Terminal.roadClear`. A cat whose page is open sits still.
- `src/models/people.ts` draws people: `figure` for one who stands about, `Troupe` for all who walk in clothes of one kind, bent at the joints
  on the graphics chip (`bent`). A graphics chip takes eight lists of corners at most, so what differs from one walker to the next goes in one.
  `stroller` in `malaga/cats.ts` puts any cat on its feet in its own coat.
- `src/fx.ts` is money feedback (flying coins, floating amounts; a bonus of `WINDFALL` or more is written in
  gold, counted up and showered with coins), `src/icons.ts` the card pictures.
- The interface builds its markup once and then patches text and classes in place. Never rebuild a live button:
  a click is lost if its element is replaced between press and release.
- The panel is pictures first. A card is its picture, its name, its level and its price; what it does is said by
  `describe()` in the one line at the top of the panel, in two rows at most. Longer words go in a `data-tip` attribute and are
  shown beside the panel (`#note`). Put no running text on a card.
- `src/harbor.ts` is the static ground, quay and terminal buildings (it calls `models/town.ts`), `src/ui.ts` and `src/ui.css` the status chips, tabs, panel and event card, `src/sound.ts` the event chime and system notification.
- `src/sky.ts` is the backdrop and the light: the hour (a day is 24 minutes of game time), the weather over each
  port (`forecast`, which follows from the time alone and is only scenery), clouds, moon, stars, rain and mist.
  The sun burns from within (`heat` in its skin), and its light is laid in front of it (`haloes.spill`), so that it runs over its own
  edges and whatever stands before it. The user asked for that in place of a glow behind it.
  The clouds and the weather keep to the game's time, so they race when it does; fireworks and the lighthouse only go some way
  with it (`hurry`), or they would flash.
  A storm is the one kind of weather the game itself causes. The moods of the day are `MOODS` in `src/style.ts`.
  The far land is tied to the port (`Sky.follow`): it grows and shrinks with it as the view goes in and out, with its feet on the back
  edge of the quay, and goes along as the view is dragged, each row at a pace of its own. Only the sky and what hangs in it stay put.
  `src/horizon.ts` holds the far land behind every look and `src/models/heavens.ts` the sun, moon, clouds, stars and fireworks: all
  solid toys, lit like the rest, which `hang()` turns to face the viewer. A firework is one `Shell` with a clock of its own that
  climbs, opens, droops and fades as a whole, keeping clear of the moon.
- `src/gleam.ts` is what light does after dark: a halo round each lamp, a pool of light on the ground, streaks on the water beside a
  ship, and the turning beam of a lighthouse (`Beam`). `fuse()` notes down every `bulb()` it bakes, so `gleam(model)` on a
  fused model is all a new one needs. It is laid over the picture and lights nothing. Lamps close together share their light,
  or a string of them would burn white.
- `src/malaga/art/` is the look of everything at Málaga that is not a ship or working gear. An `Art` (`art.ts`) holds it all: the
  colour of the water, the day's moods, the colours of the ground and the harbour's own buildings (`skin`), the quay wall, the apron,
  the sea floor, the fish, and the sun, moon, fireworks and far land. `artOf(port)` gives a port its art or null for the
  common look; `sea.ts` is the living bay and `fair.ts` the August fair. Another port gets one by adding it there, except that
  `sky.ts` so far builds only Málaga's. Flat work goes in an `Inlay`, one mesh however many shapes it has. Give each port
  its own art, but ships, cranes, vehicles, boxes and road markings stay the same everywhere.

## Speed

The game runs all day beside other work, so it has to be cheap. It aims at 30 pictures a second, and 60 while the view is dragged.
On a 2018 laptop's built-in graphics (Intel UHD 630), Málaga with everything built keeps 30 at the sharpness the game picks for it.
Measure with `perf=` at `town=8&levels=max&goods=8`, on both chips, before and after adding anything big. The work in JavaScript
is not the whole of it: read the `gpu` figure too.

- `fuse()` gives every painted model one shared material (`PAINT`), so what has the same geometry can be drawn in one go. Never give a
  model a material of its own for its colour. `fuse(model, n)` cuts a long one into lengths of `n`, so that what is out of view is skipped.
  A fused model is a `Model`, which the pointer tries part by part.
- The camera slides and zooms but never turns, so no back or underside is ever seen. `trim()` (`src/trim.ts`) leaves those triangles out of
  every solid thing once it stands where it belongs, and `front()` does it for a bare shape. What turns round (`turns`) loses only its
  underside; booms, cats and people keep everything. The whole list stays in `geometry.userData.whole`: ask `wholeOf()` in `kit.ts` for it
  wherever a shape has to be closed (picking, outlines, the ground map). Shadows are thrown by the lit faces for the same reason.
- `Crowd` (`src/crowd.ts`) draws every tractor, truck, crane and box on the move in three goes, whatever their shapes: solid parts,
  slight parts, boxes. The originals stay in the scene on the layer `STAND_IN`, which only the pointer sees. A model that is `PAINT` and
  moves needs nothing more than to be in a crowd's group.
- `PAINT` and `CRATE` are `steady` (`src/steady.ts`): a model in them is sent to the chip again only when it has moved. So whatever value
  such a paint uses has to be written at the corners or be `sharedly`, or it will lag behind. The haze and the lamps are.
- Light on matte paint is worked out by `src/matte.ts`, not by three.js, whose own shaders are over half as long again. Only the water, which mirrors,
  still has that. The first pass of the contact shading only finds out which way things face, and lights nothing.
- New kinds of paint are got ready behind the scenes (`src/ready.ts`) and a model is left out until its paint is there. When three.js was left to
  wait for them, opening the game beside other work could hang the graphics process until the system killed it. If that happens all
  the same, the game saves and opens itself afresh (`onDeviceLost` in `main.ts`). So keep the number of materials down, and test a new one cold.
- After `ahead()` in `main.ts` every shader comes late, six under way at a time, so a picture that is made once and kept (the room light)
  has to be made before it. The sheet between ports lifts when the paint is there or after a few seconds (`owed`). The first start
  after a change to the shaders is slower than the rest: judge speed on the second. Paints are never thrown away once made.
- The loading screen (`src/loading.ts`: a ship that fills with boxes as the work is really done) is where the waiting belongs. Behind it, each
  `await loading.next(…)` in `main.ts` names a piece of work: every port, the country round the last five visited, the scenery of the last two
  (remembered in `localStorage` as `harbor-jelly-lately`), the whole town (`City.hasten`), and then `prime()`, which draws one picture with
  everything in it, hidden or not (`drawAll`), so that all of it is on the chip and every paint is made. What is not about yet has a
  stand-in there (`src/rehearsal.ts`): anything new that turns up only later in play, and wears a paint of its own, needs one too.
  Measured with ten ports: some 90 paints used to come after the opening, now one or none; the next port takes 0.8 s and not 8.
- A `ClippingGroup` that cuts gives everything in it paints of its own, one set for each group. So it is `enabled` only while there is something to cut.
- `ao()` is set up once and kept (`crevices` in `main.ts`): three.js would build its long shader anew for every kind of paint.
- Boxes are on screen by the hundred. Their paint (`src/models/crate.ts`) is ribs and one pale band, worked out at the corners, on purpose:
  the user asked for far less detail there. Put none back.
- Layers: 0 solid things, `AIR` things with no body, `STAND_IN` as above, `SMALL` small things that throw no shadow and that contact shading
  skips. A new camera or raycaster has to be told which of them it sees.
- `draw()` in `main.ts` works out where everything stands once a frame. Shadows and contact shading take turns and are kept for `STALE`
  milliseconds; while the view moves the last shading is slid along with it (`slid`), and is left off wherever something else stood when it was made (`apart`). When time races shadows are drawn every time, and `still()` leaves out what is only for the eye.
- Measured with ten finished ports, Málaga on screen: the page took 64% of a core and 660 MB with every port simulated, and takes 55% and 410 MB
  now. 49 resting ports take 0.4% of a core between them. Whatever a `Terminal` makes for itself has to go in `Terminal.dispose`.
- Only the port on screen and the last one visited have their scenery up (`DRESSED`, `dress()` and `strip()` in `main.ts`); `World.harbor`
  is null for the others, and Málaga's town comes down with it (`City.leave`). Nothing the simulation needs may live there. The country
  round a port is kept a little longer (`REMEMBERED`). Going back takes up to a second or so, and the sheet that slides across waits for it.
- When nobody can see the strip (hidden, covered, under a full-screen program) no pictures are drawn, and `unseen()` in `main.ts` plays the
  game on in the same steps to a clock of its own. So nothing the game depends on may hang on a frame being drawn.
- Most of the cost on weak graphics is the number of triangles, and a solid part is drawn three times: for the picture, its shadow and the
  contact shading. Rails, rungs, stripes and the like go through `slight()` in `kit.ts` and are drawn once. Trees in rows at the back are
  `'middling'`, and people in the light models of the town are `plain`.
- Taking a model out of the scene frees nothing: the renderer holds on to it. Let go of it with `discard()` in `kit.ts`.
- The water looks through itself once (no transmission) and the net of light is a small baked texture. The far shore's town is drawn
  only when the view reaches it.
- Sharpness follows the machine (`src/sharpness.ts`): 1, 0.8 or 0.65, lowered after three slow spells of four seconds and tried again within a
  minute, and remembered. There is no setting for it. It once went down to 1/2 and stayed there, which looked hazy close up. When the game
  gets much lighter or heavier give `KEPT` a new name, or players keep what was judged before.
- What moves over the picture (coins, amounts, the bump of the cash counter) is moved on by `Fx.frame`, once for each picture of the port, and the
  cash changes eight times a second (`COUNTER`). Anything there that grows or fades all day long has to be painted once and only moved
  (`will-change: transform`, `opacity`): the amounts were painted afresh at every size they passed through. All that together took a full port from
  68% of a core to 57%, where having no coins at all takes 56%.
- Where those 57 go, measured in turns on a quiet machine: 20 for drawing the port, 9 for passes with nothing in them (most of it the contact
  shading, 6, and the shadows, 3), 5 for handing the picture over, 16 for the game, the scenery and the interface, 9 with the loop standing still.
  Two things that looked like waste were not: sending five in six of all the values to the chip less often saved under 3, and
  waking for thirty pictures a second in place of sixty saved nothing.
- Ropes and wires are one stretched unit cylinder (`strand`). Never build geometry, a material or an `Intl.NumberFormat` in a frame.

## Visual style (mandatory)

Read `STYLE.md` before adding or changing anything visible. In short:

- Colours come only from the tokens in `src/style.ts`. Never write a hex value elsewhere; add a named token if one is missing.
- Build geometry with the helpers in `src/kit.ts` (`rbox`, `chip`, `cyl`, `ball`, `bar`, `prism`, `hull`, `mat`), then `fuse()` the model. Everything has rounded or bevelled edges.
- Matte paint only: no textures, no metalness.
- Interface rules (typeface, plates, buttons, money, blueprint blue) are in the Interface section of `STYLE.md`.
- After a visual change, take a screenshot with `npm run shot` and check it against the style guide.
