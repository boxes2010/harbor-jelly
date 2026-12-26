# Harbor Jelly style guide

The look is a soft, toy-like diorama: a cut block of harbour sitting on warm paper, lit like a product photo.
Colour and shape values live in `src/style.ts`. This file explains the rules behind them.

## Principles

1. **Soft, never sharp.** Every solid has rounded or bevelled edges. No raw boxes, no hard 90° corners on props.
2. **Matte clay, not metal.** Surfaces are flat, rough paint. No textures, no noise, no metalness (the light net on Málaga's sea floor, baked from a formula, is the one exception). Detail comes from shape and colour blocks.
3. **Candy on paper.** Saturated props sit on a warm paper background and warm neutrals, so the colourful things are the things that matter: containers, ships, cranes.
4. **A cut diorama.** The world is a block sliced flat at its sides. Cut faces show cross-sections (soil bands, the jelly sea).
5. **Readable at strip size.** The game runs in a strip about 280 px tall. Anything the player must read is at least ~12 px on screen; decoration can be smaller.

## Colour

- Use only named tokens from `C` in `src/style.ts`. Never write a hex value anywhere else. If a new colour is needed, add a named token first.
- The backdrop is one sweep of paper behind the block: by day it is `C.paper` with a pale wash of sky at the top
  of the strip. Its colours through the day are the `MOODS` in `src/style.ts`; the hours between are blended.
  Every mood is a soft, low-contrast pair of tints that sits behind the candy colours, never beside them:
  peach and periwinkle at dawn, apricot and lilac in the evening, dusty indigo at night. Night is never black.
- **Signal colours** (`signalRed`, `signalBlue`, `signalYellow`) are for machinery and things that move or matter: cranes, spreaders, quay markings, buoys.
- **Liveries** (`LIVERIES` in `src/kit.ts`) are the only container colours.
- **Neutrals** (`white`, `cream`, `concrete`, `stone`, `asphalt`, `iron`, `rubber`) carry the land and structures. Whites are warm, darks are blue-grey; never pure white or pure black on a solid.
- **Nordic house colours** (`faluRed`, `ochre`, `white`, `paleBlue`, `mint`, `pink`) with `roofTile`, `roofTerracotta` or `slate` roofs.
- Each port has its own surroundings (`LOOKS` in `src/harbor.ts`). The sunbelt look uses `white`, `cream`, `ochre`, `pink`
  and `clay` houses under `roofTerracotta` or `roofTile`, `sand` land, palms, and a `signalBlue` and `white` lighthouse.
  The working gear looks the same everywhere: ships, cranes, vehicles, boxes, bollards, fenders and yellow markings.
- Ship hulls are a deep colour above the waterline (`navy`, `tealDeep`, `maroon`, `iron`) and `antifoul` below,
  with a white boot-top between them, a `deck` red deck, and one accent colour on the funnel band and the stripe under the deck.
  Warships are the exception: `slate` hulls and `steel` upperworks, with no accent.
- A crane's colour says whose it is: `signalYellow` for a yard's own gear (the shipyard gantry, the winch houses
  of a slip or ship lift), the signal colours for quay cranes.
- Glowing things (`lampWarm`, `lampWhite`, `lampGreen`, `lampRed`, `lampAmber`, `lampIce`) are small emissive spheres or
  cylinders (`bulb()`), never large surfaces. Red marks the top of something tall, amber something that moves.

## Shape

- Build boxes with `rbox()` from `src/kit.ts`. Corner radius defaults to `FORM.cornerRatio` (18%) of the smallest dimension.
  Details a few pixels across (windows, doors, stripes) are `chip()`: the same soft corners with far fewer faces.
- Struts and braces are `bar()`, gables and roofs `prism()`.
- Build round things with `cyl()` and `ball()` (at least `FORM.curveSegments` sides). Use smooth shading.
- Extruded shapes (hulls, roofs) always have a bevel with 3 segments.
- Rocks and stones are subdivided dodecahedra, squashed and randomly rotated.
- Only the big ground slabs (`slab()`) have sharp edges, because they are the cut faces of the block.
- Proportions are chunky and slightly exaggerated: thick crane legs, fat hulls, big lamps. Avoid thin wires except for cables.
- Scale reference: a container is 0.18 × 0.08 × 0.08 (`BOX`). Size everything else relative to it.
  One unit is about 32 m: a storey is about 0.1, a car 0.135 long, a person 0.065. A cathedral is many houses big, a kiosk is not.

## Models

Models live in `src/models/`. A model is built from as many pieces as it needs and then passed through `fuse()`,
which bakes it into a few meshes; only parts that move on their own stay separate.

- **Detail has to mean something.** A window band is a deck, a funnel band is the line's colour, a red lamp is a
  high point. Do not add greebles.
- **Variety comes from real differences.** A ship's design follows from its name (`rigFor`): where the house
  stands, the funnel, the accent colour. A quay crane's generation follows from its berth. A yard crane and a
  tractor change model when their speed upgrade reaches a new tier. Trucks come in three makes, until faster ones take their place.
- **The machines of tomorrow** are what the last levels of speed bring: `white` shells with soft ends and splayed or
  slim legs, one band of the machine's own colour, nobody aboard, and small `lampIce` bulbs in a row. `lampIce` is
  kept for them. They stay toys: chunky, matte, no large glowing surfaces.
- **State is shown by the model.** A quay crane lifts its boom while its berth is empty. A berthed ship is made
  fast with a head and a stern line. Funnels smoke only while a ship manoeuvres. One tug lies at the service
  quay for every tug the port owns. Better crane drives put a switch house, then two and an amber beacon, on a
  quay crane's portal beam. A berth with rules of its own flies a signal mast at its east end: a pennant in
  the hull colour of each line kept for it, and a gold burgee for first call on tractors. The dredger's hopper
  fills with sand as it works along the channel.
- **Keep the skyline low at the back.** The strip is short: anything taller than about 0.3 on the back row is
  hidden by the status chips. Tall landmarks go at the front (the lighthouse on the mole, the Oriental Pearl in
  the town hall's place). A tower on the terrace may lose its tip behind the chips, never the part it is known by.
- Better goods come in boxes of a colour kept for them: cars `steel`, medicine `mint`, electronics `signalYellow`, luxury
  goods `rubber`. Never use those for an ordinary box. Their buildings wear the same colours, the front pair kept low
  so that the pair behind shows over it.
- Goods from the market come in a box of their own shape: slatted crates of peaches, sacks of coffee, a block of marble on a flat
  rack, panes on edge, trays of blooms, a tank of perfume, bells in a timber frame, a white case with gilt frames. Each fills
  exactly the room of a box and is one mesh of plain paint.
- **Ships grow up as they grow bigger** (`AGES` in `ships.ts`). A coaster is an old tramp: rust, a wooden house, a tall funnel, derricks, tyres
  along her side. A feeder is a freighter of the fifties. The middle sizes are the ships of today, with rails, stairs and radar. The three biggest are
  of tomorrow: white shells, ribbons of glass, domes, sails and lines of light.
- **Every step up shows**, on cranes as on ships: the first quay crane already has ladders, walkways, wheels and striped feet, and each tier of
  its drives adds gear (`fitOut` in `cranes.ts`). But the working gear stays plainer than the sights of the town, which are the finest things here.
- **An ordinary box is painted, not modelled** (`crate.ts`): a few ribs, and one pale band round the better goods. Nothing more: there are hundreds of them.
- **People are little wooden dolls**: a round head with hair, a shirt, trousers or a skirt, arms and legs. Plain clothes in the common colours, and
  skin from the four `skin` tokens. No faces beyond two eyes and a nose.
- **Trees have a trunk, boughs and clumps of leaves in three greens**, darker below. A few bear fruit or blossom. No two are quite alike.
- The town is a waterfront street round a market square, an upper row on a terrace, a jetty of small boats and a
  mole. Every look shares the layout; the palette, the roofs, the trees and the landmarks change.
- **A famous harbour is told by its skyline** (`src/models/landmarks.ts`): two or three things nobody could take
  for anywhere else, built as toys from the same blocks, and one of them moving if it can (the big wheel, the
  mills). Shanghai is stone banks under glass towers and the Pearl, with junks and red lanterns; Yokohama is
  tiled town houses, a shrine behind its gate, cherry trees and brick warehouses; Rotterdam is brick gables,
  mills on the dike and stripes of bulbs; Los Angeles is pastel blocks, palms, the sign on the hill and the old
  liner. Write no words on anything but that sign.
- **Far land and sky are toys too** (`src/horizon.ts`, `src/models/heavens.ts`): gumdrop hills darker at the foot, little rounded
  houses, puffed clouds, a jelly sun and a chalk moon, all solid and lit like the port, never flat cut-outs. Far things are
  paler and simpler than near ones, with white only for snow, and fade in mist and under cloud.

- **A port with an art of its own** (`src/malaga/art/`) is painted in the character of its city wherever nothing works:
  the water and all that lives in it, the quay wall, the paving, the harbour's buildings, the sun, the moon and the colours of the day.
  Málaga is the living bay (`BAY`: turquoise water, seagrass, octopus, a sunken beach boat) under the August fair (`FERIA`:
  a flamenco dress for each berth, magenta sundowns, violet nights with fireworks). Take shapes and colours from
  the real city and draw them afresh; never copy a known work. Such a day may be stronger in colour than the common one, but the boxes must
  still stand out against it. Warm colours under water are given some of their red back (`warmth` in `inlay.ts`).

## Material

- Roughness comes from `FINISH`: `matte` for most props, `ground` for land, `paint` for containers, `hull` for boats, `wet` for fish.
- Metalness is always 0.
- Many repeated objects use one instanced mesh with per-instance colour.
- The sea is the one glossy, see-through material: `waterSurface` tint, `waterBody` absorption, darker the deeper it has been dredged and next to clear over the beach. Nothing hangs in the air over it: whatever is strung up has posts. Keep it shallow and secondary to the land. A port with an art of its own tints it.

## Light and rendering

- One warm sun plus a soft sky and bounce fill, all taken from the mood of the hour. The sun comes up over the
  town, passes behind the viewer and goes down over the sea, so shadows swing through the day; at night the
  moon lights the port, cooler and dimmer but still easy to read.
- Weather is gentle and stays in the background: puffy clouds that drift along the top of the strip, a
  greyer sky and softer shadows under cloud, thin rain that rings the water, low mist that thins with height.
  Nothing flashes: a firework climbs, opens, droops and fades over some five seconds, always as a whole.
- At dusk the lamps come up and windows light in two lots (`pane()` in `src/kit.ts`); coloured signal lamps
  always burn. Gulls fly off for the night and the jellies glow brighter.
- The sun itself glows, like a lamp made of jelly: white-hot at the heart, the light coming out through its petals and running a
  little over its edges and over clouds and hills near it. No rays and no bright patch behind it. The moon has only a quiet halo.
- After dark every lamp has a soft halo of its own colour, tall lamps throw a pool of light, ships' lamps streak the water and
  the lighthouse sweeps its beam round (`src/gleam.ts`). The lamp stays small; only the air round it glows. Turn it down before
  it hides what it stands on.
- Shadows are soft and filtered. No hard shadow edges.
- Contact shading darkens the crevices where surfaces meet (`LIGHT.contactRadius`, `LIGHT.contactStrength`).
  It only dims the sky's light, never the sun, so it stays soft. Keep it subtle: it should be missed when off,
  not noticed when on.
- Render at the screen's full device pixel ratio with 4x anti-aliasing. A machine that cannot keep up gets three quarters or
  half of it by itself (`src/sharpness.ts`): check a new thing at `sharp=.5` too.
- Triangles are for edges the player can see. Something two pixels across needs eight faces, not a hundred (`detail.light` in
  `src/malaga/fine.ts` is for things seen from afar), and `kit.ts` picks the steps of a rounded edge by its size.
- Neutral tone mapping, so the candy colours are not washed out.
- Camera: near-orthographic (12° field of view), looking from the front about 24° above horizontal. The close view shows about
  13 units of the quay and is the scale everything is designed for; the whole-port view is for finding your way.

## Lettering

- Text painted on objects (ship names): heavy sans-serif capitals with wide letter spacing, in `C.white`, on a flat side.
- Title wordmark: serif italic, with a small wide-spaced line above it. The serif is used nowhere else.

## Interface

The interface is part of the toy: enamel pieces and painted tokens, not app chrome. Light theme only.

- **Typeface.** M PLUS Rounded 1c (bundled). 500 for running text, 700 for captions, 800 for names and buttons,
  900 for numbers. Sentence case everywhere; capitals only on a ship's side plate.
- **Plates** (status chips, tabs, panel, cards, event card) are opaque `enamel` or `tile` with a 1.5 px ink outline at
  13% and a soft shadow, corners 10 to 16 px. No frosted glass.
- **Buttons are the only pieces with a lip**: a 3 px darker edge under the face, and they sink when pressed.
  Gold (`signalYellow` on `coinEdge`) spends money or commits. Red destroys. A flat grey well cannot be pressed yet.
- **Money** is always written `$1,234`, with the coin token beside it on the cash counter and on price buttons.
  A price the player cannot afford fills like a gauge as they save up.
- **Earning and spending are shown, not just counted.** The amount floats up where it was earned and coins fly to
  the cash counter, which rolls to the new balance. Spending sends coins from the counter to the button pressed.
- **A big bonus is celebrated.** From `WINDFALL` up the amount is written in gold with a dark gold outline, runs
  up from nothing, and sends a shower of fat coins to the counter, which swells as they land. Nothing else is
  ever written in gold.
- **Choices** (`.pick`) are flat pills: tile when off, ink with white lettering when on. A line's pill carries a
  dot in its hull colour.
- **Permits and crews** each have one token, used wherever they appear: a red council seal and a yellow hard
  hat. Permits follow the cash on a price button, and one the player lacks turns red. A hat stands on a card's
  picture only when there is nobody to work the thing. In the world a waiting crew is a docker in a hard hat
  outside the terminal office.
- **Chain colours.** Berth `signalBlue`, Cranes `signalRed`, Yard `amber`, Gate `green`: on the level
  marks of a card. The town is no link of the chain and is `berry`. The goods yard is `violet`, other yards `navy`.
- **Dots** lead the player and are the only marks on tabs and folders: red on the folder that would mend the
  slowest link in the port, yellow where there is something new to buy or take on. A yellow dot goes once the folder
  has been opened.
- **Blueprint blue** (`blueprint` outline, `blueprintFill` body) means "not built yet": the outline of the card
  under the pointer and the same thing drawn in the world. Use it for nothing else.
- **Icons** are small pictures built from the same blocks and colour tokens as the world. No line icons.
- **Six tabs and one panel.** The tabs stand down the left edge and are all there is while the port runs itself. A
  tab opens the panel beside them, 300 px wide, with its things sorted into folders along the top. A folder holds a
  few cards, three to a view. Nothing lies along the bottom of the strip.
- **The picture is the card.** A card shows what it is as a picture 48 px across, its name in one line, its level as
  marks (or a count past eight) and its price as the button. No sentence is ever printed on a card.
- **A row that goes on says so.** Cards that run past the panel fade out at that edge, under a dark arrow button with
  the number of cards still to come, and a short track below shows how far along the row is. The arrow back is plain.
- **Three round buttons** stand in the bottom right corner: nearer, further off, and the settings. The settings open
  as a small sheet beside them. Nothing else goes in that corner.
- **One line of words.** Under a folder's name there are two rows of 12 px type at most, some 90 letters: what the
  card under the pointer does, or else the port's advice if this is the folder it is about, or else how things stand.
  Whatever needs more (`data-tip`) stands in a dark note beside the panel while the pointer is on it, never over
  the cards. There are no info buttons.
- **Quiet corners.** Only the cash is always on show. Any other chip comes out with the tab it belongs to
  (`data-with`), or when it means trouble, and permits also when a stamp lands.
- **People are hard hats.** A worker is a hat in the colour of their grade (yellow hand, orange skilled hand,
  blue leading hand, white foreman) over three pips for their skill at the post they hold. A dashed tile is
  someone asking for work or a post with nobody on it; a gold arrow means ready for promotion.
- **A ship is her side plate**, as long as her class, with what she carries as a small picture beside it.
- **A rush job is `orange`**: the rim of its card and of its chip, and the stopwatch. The chip is in the
  status row only while there is one, first as the offer and then as the time left. The ship herself flies three
  signal flags at the bow, and no other ship does.
- **Motion** only answers an action or a real event (a payment, a ship leaving, a purchase).
- **Pointing at the world.** Whatever can be clicked shows its name beside the pointer and gets the blueprint
  outline (a machine) or a blueprint pad on the ground (a place not built yet). A click opens the folder it belongs
  to, and a berth has folders of its own. A card that is waiting on something else has a lock for a price, and the
  line says in red what it waits for.
- **The camera goes with the folder** (`UI.look`): to the cranes, the yard, the gate, the town, framed in the part of
  the strip that the panel leaves clear. It eases there in about half a second, and can be dragged on from there.
- **While the game is got ready** a ship stands on plain paper and takes on boxes, column by column from the bow. She is as full as the work
  is done, never by the clock, and one line under her says what is being done.
- Changing port is a sheet of paper sliding across the view; the diorama is swapped while it is covered.

## Prompt for generating new content in this style

Paste this before describing a new object or scene:

> Match the Harbor Jelly style. Soft toy-like diorama on a warm paper background. Every solid has rounded or bevelled
> edges and smooth shading; no sharp corners, no textures, no metal. Flat matte paint in saturated candy colours for
> the important objects, warm neutrals for land and structures, warm whites and blue-grey darks instead of pure white
> or black. Chunky, slightly exaggerated proportions. One warm sun from the upper front-left with soft filtered
> shadows. Build it in TypeScript with Three.js using the helpers in `src/kit.ts` (`rbox`, `cyl`, `ball`, `hull`,
> `mat`) and only the colour tokens in `src/style.ts`. Size it relative to a container of 0.18 × 0.08 × 0.08.
