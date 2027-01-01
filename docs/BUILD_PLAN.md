# Build plan

Stage two makes the game a map you play on. The first six jobs built the engine,
the netcode, the input, the sound and an interface of sheets. The owner looked
at it and asked whether it was a text game. DESIGN.md, "The map is where you
play", is the answer, and three jobs now build it in parallel: the simulation of
building (8), the map (5) and the interface over it (4b). Then the lead wires them
together (9).

Read `AGENTS.md`, `docs/DESIGN.md` and `docs/ARCHITECTURE.md` first; this file
adds the scope of each job. The types in `src/shared` are the contract and their
comments are part of it.

| Job | What | State |
|---|---|---|
| 1 and 2 | Simulation, planner, Congress, bots | Done, merged |
| 3 | Netcode and signalling | Done, merged |
| 4 | Interface of sheets | Done, merged; reworked by 4b |
| 6 | Input | Done, merged |
| 7 | Audio | Done, merged |
| **8** | **Building in the simulation; the grain line scenario** | **Next, in parallel** |
| **5** | **The map** | **Next, in parallel** |
| **4b** | **The interface over the map** | **Next, in parallel** |
| 9 | Integration, by the lead | After 8, 5 and 4b |

## Working side by side
Jobs 8, 5 and 4b start from the same commit and need nothing from each other to
finish. What stands in for the others:

- **A real scenario with a ground** is there: `src/shared/scenarios/grain-line.ts`
  with its ids and its map. It is a draft: complete, tested for consistency, not
  tuned. `openingState(grainLine, 1, [seat])` gives a `WorldState` with `works`.
- **Placement** is there: `src/shared/ground.ts` answers what may stand where.
- Jobs 5 and 4b make other moments (a frame half up, a held train, a stalled
  project) by editing a copy of that state in their own `dev/` folder. They do not
  wait for the sim to produce them.

Who may add to which shared file. Additions only, and only where named; anything
else goes into the report for the lead.

| File | Job 8 | Job 5 | Job 4b |
|---|---|---|---|
| `works.ts`, `state.ts`, `commands.ts`, `events.ts`, `sim.ts`, `scenario.ts`, `terms.ts`, `ids.ts`, `opening.ts` | adds | reads | reads |
| `ground.ts` | adds functions; the answers of those there stay | reads | reads |
| `scenarios/grain-line.ts`, `scenarios/index.ts` | owns | reads | reads |
| `scenarios/grain-line-map.ts` | owns every number | may change letters of `rows` outside all plots, never `r`, `l`, `k` or a plot | reads |
| `scenarios/grain-line-ids.ts` | adds at the end; no number changes | reads | reads |
| `render.ts` | no | adds | reads |
| `view.ts`, `ui.ts` | no | reads | adds |
| `input.ts`, `net.ts`, `audio.ts`, `constants.ts`, `scenarios/corridor.ts` | no | no | no |

If job 8 adds a command, it adds its row to the table in
`src/net/check-command.ts` too: the one line outside its folder it may write.

## For every job
- Work in your own git worktree and branch, never in the main checkout. Commit
  as you go. Do not push, do not merge, do not open a pull request.
- You own only the paths listed for your job, plus additive edits to
  `src/shared`: a new optional field, a new variant, a new file. A rename, a
  removal or a changed meaning goes into your report for the lead, who integrates.
  "Working side by side" says which files each job may add to now.
  `src/main.ts`, `package.json` and `src/shared/scenarios/corridor.ts` belong
  to the lead too; ask for changes in your report.
- The other folders hold stubs that other agents are replacing at the same
  time. Import siblings only through `src/shared`. For a real `WorldState`
  without the sim, call `openingState(grainLine, 1, [seat])` from
  `src/shared/opening.ts` and change the copy.
- Finish with `corepack pnpm typecheck`, `corepack pnpm test` and
  `corepack pnpm build` passing.
- This Mac has 8 GB of RAM and runs many agents. Tests run with two workers
  and never in watch mode. Start a dev server, check, stop it. One Playwright
  run at a time. Check `df -h .` before you install anything.
- No em dashes and no emoji, in code, comments, copy or commits. No work or
  employer data. New libraries and files only under the licences in
  `THIRD-PARTY.md`, with the row in the same commit. No GPL or AGPL code by
  others.
- Quality bar: this must not look, read or sound machine-made. Take a
  screenshot and look at it.
- Report in under 300 words: what you built, every change in `src/shared`,
  what you checked and how, what is not done, what a human should try.

## Owner review gates
The owner signs off before a job counts as done. Each job delivers a page that
shows its work alone. The lead serves it with `corepack pnpm dev` and
sends the link and screenshots.

| What the owner reviews | Page | Job |
|---|---|---|
| Step the corridor round by round, stocks and receipts as text | `dev/sim.html` | 1 and 2 |
| A Congress of four bots, played stage by stage, with reasons | `dev/bots.html` | 1 and 2 |
| Two tabs in one game: lobby, a lost peer, save and resume | `dev/net.html` | 3 |
| Delegation sheet, timetable, shortage card | `dev/planner.html` | 4 |
| Comparison, amendment and voting screens | `dev/congress.html` | 4 |
| Build on the grain line in text: place, step, stall, finish; and four bots that build | `dev/build.html` | 8 |
| The grain line as a living map, in each state, from street to globe | `dev/map.html` | 5 |
| The first ten minutes: alerts, build menu, ghost, panels, by pad or mouse | `dev/play.html` | 4b |
| Controller, keyboard and mouse: live intents, radial menu, snapping cursor | `dev/pad.html` | 6 |
| Score and effects, with an intensity slider | `dev/score.html` | 7 |

A page's own script lives beside its module (`src/ui/dev/`, for example).

## Job 8: building in the simulation, and the grain line
Owns `src/sim/`, `tests/sim/`, `tests/fixtures/grain-line-worked-example.ts`,
`dev/build.html`, `dev/sim.html`, `dev/bots.html`, and in `src/shared` what the
table above gives it, with `tests/shared/grain-line.test.ts`.
Reads `works.ts`, `ground.ts`, `state.ts`, `commands.ts` (`BuildAct`),
`events.ts`, `sim.ts` (`PreviewWorks`), `scenarios/grain-line*.ts`; brief 09.

Build in this order, each step tested before the next.
1. **Commands.** Every `BuildAct` is worked or refused; none throws. Placing uses
   `checkBuilding` and `checkLineWork`: a list that is not empty is `badGround`.
   `placeBuilding` with `crews` does what `assignCrews` would do straight after. A
   seat acts only on projects of regions it leads. `setRoute` needs paths that join
   the service's two ends.
2. **Projects in the ledger,** under the rules below. The planner's replay runs the
   same code, or the two will drift apart.
3. **What a finished building does:** each `BuildingEffect`; a card taken into use
   by a building with `technique`; the uses of `setBuildingUse`; demolition.
4. **Lines.** What a path carries is `tightestStretch(...)`, on every round. Loading
   is `loadingOf(...)`, a new limit for loads put on or taken off in a district.
5. **Trains in the open round,** under the rules below.
6. **People who come for the season** (`GroupDef.comes`): they are here only in
   their rounds, need a seat on their train, and count in needs and weeks while
   they are here.
7. **Cards.** A stalled project puts a card in `works.stalls` whose chain begins with
   `{ kind: 'project' }` and goes on to why the good is not there: a process, a path, a
   stretch, loading. New remedies: `build`, `lineWork`, `staffProject`. `previewWorks`
   answers for projects that are only on the desk.
8. **Bots that build,** with the same commands as people. A bot takes the first card
   that touches its regions, tries the `build` and `lineWork` remedies on it at the
   first few `validSpots` in order, asks `previewWorks`, and starts the one that is
   best by the order of judgement in job 1 and 2. At most one new project a round
   for each bot, and none it cannot staff. The Works bot puts its kit on a project
   that waits for one. `botHolding` starts nothing.
9. **The scenario.** Tune the draft by running it. Keep its places, ids and groups.
   `groupWeekCut` in `src/sim/verdict.ts` is a stub that never holds: compare each
   named group with its opening week in `scenario.groups`. Then list the scenario in
   `scenarios/index.ts` and raise its version to 1.

How a project is worked, inside the round of job 1 and 2:
- A project draws after everything else in that round: by `rank`, then id. It draws
  on what was in its region's stores when the round opened, never on a reserve.
- Goods for the present stage are brought to the ground as they come (`delivered`),
  in part if need be. A stage advances only when all its goods are there.
- It advances by the smallest share of its shifts that was met, trade by trade, at
  most one round of work a round. A stage that is done at the close lets the next
  begin in the next round. Goods move from `delivered` to `used` then.
- Shifts are those of rota lines that name it. They count in the week. Without a
  line naming it, nobody comes.
- The kit is drawn in the stage called `fitting`, in the round it arrives, as kits
  are fitted today. Two projects may wait for one kit; the order's `project` decides.
- Finished at the close of a round, it is in use when the next one opens.
- `stalled` is the first reason that holds, in the order of `StallReason`. An event
  is sent only when the reason changes.
- `yields` of the cells under it stop from the round the work starts.

How trains run inside a round:
- A service leaves when its window opens (the round's progress cut into as many
  parts as `rules.windows`). What it carries is decided at that moment by the
  serving order of the ledger, on opening stocks, and kept in `TrainState.loads`.
  A change after that is `trainGone` for this round and holds from the next.
- It moves by whole steps of `clock.progress`. On a stretch with one track, two
  trains the opposite way, or more loads than slots, hold the one without priority at
  the stretch before. A loop lets one more by.
- The books are written at the close, from `loads`. A held train that is not in by
  then arrives in the next round, as the last wagon does today.
- Without `scenario.map` none of this exists and nothing changes.

Acceptance:
- **The abstract corridor is untouched:** `tests/fixtures/corridor-worked-example.ts`
  passes unchanged and the corridor's hashes after a full bot game are the same
  before and after your work. Record them in a test first.
- The same seed and commands give the same hash with building in play, across
  `snapshot` and `restore` in the middle of a project and of a train's run.
- Property tests with random build commands: goods delivered, built in and returned
  add up; no cell is covered twice; no shift is worked twice; whole numbers only.
- One test for each stall reason, each effect, each `BuildAct` and its refusals.
- A loop on a stretch that is not the tightest changes no path. The second loop on
  the tightest gains only up to the next one.
- **The scenario works as the design says:** with no building, eight of ten loads
  leave in a year. A railhead route and a kitchen route each end `won`, as command
  lists. Drawing on the seed store loses. Four bots finish a game and build at
  least two things each. No single building decides the game: report a table of
  each building's gain in the four rows.
- A new frozen example in `tests/fixtures/grain-line-worked-example.ts`: the first
  two years by hand arithmetic, with the sum written out in comments.
- Report the time of a round, a preview, `previewWorks` and one bot's turn. The
  target is a preview under 50 ms on this Mac.
- Check every starred figure of brief 09 you put in data, or leave it off the
  screen. The Plain's pledges to other cities are invented and say so.

Must not touch: `src/render`, `src/ui`, `src/input`, `src/audio`, and `src/net`
apart from that one table.

## Job 5: the map
The largest job. It replaces a stub, and it is what the player looks at all the
time.

Owns `src/render/`, `tests/render/`, `dev/map.html`.
Reads `render.ts`, `view.ts`, `works.ts`, `ground.ts`, `scenarios/grain-line*.ts`,
`state.ts`, `events.ts`, `docs/assets/README.md`; briefs 07 and 09, section 2 and 6.

Build in this order. Show the owner step 1 before step 4.
1. **One district to the final standard.** The Malwa at Sangrur: wheat in the light
   of April, the mandi with sacks on plinths, the line, the canal, villages of brick
   with their water tank and pond. Own materials, own light, own air. If it could be
   the first picture in a book about the place, go on.
2. **The other three grounds.** Rewari: two lines meeting, signals, a goods yard, the
   railway colony. Faridabad: sawtooth roofs, a yard with steel. Mumbai: docks and
   cranes, the old mills with their chimneys, dense low housing with blue sheeting
   and narrow lanes, the sea. No postcard and no misery: people work and live there.
3. **The line between them.** Stretches from `StretchDef.at`, single and double
   track you can tell apart, loops, stations by name, the folded country between.
4. **Trains** by `works.trains`, between turns by `Frame.alpha`. A wagon is a load.
   A held train stands at a red signal. Loads on the platform, on the plinth, on the
   quay are the numbers in the stores.
5. **Construction.** Each stage by its `key` (`ground`, `frame`, `fitting`, `track`),
   progress inside a stage, goods lying beside it, gangs in the number of
   `shiftsLast`, a stalled site with nobody on it. Buildings by `BuildingTypeDef.key`,
   open, idle and shut.
6. **Building with a ghost,** from `ViewState.mode`: the footprint on its cells, sound
   or not by `reasons`, the cells at fault marked, what it must touch lit, the plot's
   edge drawn, land it displaces shown. The renderer never works out validity.
7. **Picking.** `pick`, `pickToward`, `project`, `projectCell`, `bearing`, for every
   `Target` the scenario has, and the cell under the point. `PickFor` says what wins.
8. **Overlays** by `MapOverlay`, from the state alone. Colour is never the only sign:
   use hatching, height or marks as well.
9. **One zoom** from street to globe with no cut: labels thin out, buildings gather
   into the district's sign, trains become strokes, the folded line opens out to the
   true places on the way up. `camera` reports the scale. `covered` keeps the focus
   in the clear part. `still` stops drift and weather.
10. The abstract corridor has no ground. It is drawn plainly by the `at` points of
    its sites, so that it still opens.

**Geometry in code, replaceable.** One registry from a key (`BuildingTypeDef.key`,
`SiteKind`, terrain, wagon) to a maker of geometry. A Blender model comes in later by
the same key, at the same footprint, front to the south, one unit to a metre. Nothing
else may know which it was.

**No default three.js look:** no `MeshStandardMaterial` left as it comes, no
hemisphere light on grey boxes, no bloom to hide it, no purple. Printed colour,
long shadows, dust, monsoon light, sodium lamps, enamel red for what is compulsory or
broken.

**Performance.** 60 frames a second at 1440 by 900 on the owner's 8 GB Mac with its
integrated GPU, with all four grounds, twenty projects and every train.
- Budgets: 95 of 100 frames under 16.7 ms; under 300 draw calls and 1.5 million
  triangles at any zoom; no allocation for each frame in hot paths; first picture
  within 3 seconds; under 400 MB of GPU memory.
- `dev/map.html?measure` flies a fixed path for 60 seconds from the mandi to the globe
  and into the lanes, and writes on the page: median and 95th of frame time, the
  highest draw calls and triangles from `renderer.info`, and heap growth.
- Measure in a real browser window. A headless browser draws in software and its
  numbers mean nothing.

Acceptance:
- `dev/map.html` has a switch for each of these, made from copies of `openingState`: the
  opening; a siding with a train on it; the railhead in each stage and stalled; the
  kitchen hall waiting for a kit; a held train; an empty quay; each overlay; each
  ghost, sound and not; region and globe. Screenshots of each have been looked at.
- `tests/render/`: the pure parts without a GPU: cell and world to each other, camera
  path, which target wins a pick, `pickToward`, where a train is.
- Every `Target` and every `HighlightReason` has something to show.
- The numbers of `?measure` are in the report, with what ran beside it.

Must not touch: `src/ui`, `src/sim`. No panels, and no text but signs in the world and
names of places.

## Job 4b: the interface over the map
Owns `src/ui/`, `tests/ui/`, `dev/play.html`, `dev/planner.html`, `dev/congress.html`.
Reads `ui.ts`, `view.ts`, `works.ts`, `ground.ts`, `commands.ts`, `sim.ts`, `render.ts`,
`input.ts`, `scenarios/grain-line*.ts`.

1. **From tabs to layers.** The game opens on the map. Seven tabs go. The ui's element
   lies over the canvas, lets the pointer through where nothing is drawn, and says in
   `ViewState.covered` what it hides.
2. **What is always there:** the clock with speeds and pause; the six rows as one
   narrow strip; seed, groundwater and unpaid work; the seats, their control and who is
   ready; the draft on the desk, with how many changes and "adopt".
3. **Alerts.** Made from the state by a pure function into `ViewState.alerts`: ranked,
   at most eight, stable by `key`. Drawn at `project(at)`, or at the edge by `bearing`.
   Selecting one moves there and opens the card.
4. **Build menu.** The seven entries of `BuildingTypeDef.menu`, then types; what fits
   the plot under the cursor first, and what does not with its reason. A list by mouse,
   a radial by pad. Costs in goods, shifts and rounds.
5. **Modes** as DESIGN.md, "With a controller", has them: `inspect`, `build`, `line`,
   `route`, `kit`, `demolish`. The ui keeps `ViewState.mode`, asks `checkBuilding` and
   `checkLineWork` for reasons and puts them in words. Beside the ghost: what it needs
   against what is in store, whose week it lengthens, whose land it takes, and, where
   `previewWorks` exists, the round it would be ready. The snapping cursor in `build`
   goes through `validSpots`.
6. **Panels by selection.** The table in DESIGN.md. They reuse the plan table, the
   timetable, the weeks, the kits and the shortage card, cut down to what is selected.
   New: a project (stages, delivered, crews, stall, pause, give up, ask), a building
   (use, crews, take down), a plot. The full tables open from the strip.
7. **Overlays** with one legend at a time, in words and figures.
8. **The desk.** Building acts go on it like others. `withDesk` leaves them out today:
   show projects on the desk as surveyed ones. Placing can also be sent at once.
9. **The Congress** stays full screen and as it is. New: a place named in it can be
   shown on the map while the button is held. Lobby, saves, settings and end stay.
10. The abstract corridor has no ground: the same layers, without the build menu.

Every sentence is written for this game. The brief's care in writing about Punjab and
Mumbai holds for every label. Contrast is WCAG AA over bright fields and over night
water: panels have a ground of their own. At 1280 by 800 at least half of the window
stays map with one panel open.

Acceptance:
- `handle(intents)` stays a pure step, with a test for each `BuildAct`, each mode and the
  way out of it, from intents alone.
- **By controller alone:** a test plays the first ten minutes of DESIGN.md from a fixed
  list of intents: pin, card, siding, crews, railhead, ask for steel, speed.
- Nobody needs a full table for that list. A draft sends nothing before it is adopted.
- The tests of job 4 pass, or are changed where a tab became a panel; none is dropped
  without its like. The report lists each.
- `dev/play.html` runs on a flat drawing of the ground (letters of `rows` as colours,
  in `src/ui/dev/`), since the real map is being built at the same time. The drawing
  implements `GameRenderer`, the optional members too.
- Screenshots of the opening, a ghost with reasons, a stalled project, each overlay's
  legend and the radial menu have been looked at, at 1280 by 800 and 1920 by 1080.

Must not touch: `src/input`, `src/render`, `src/sim`. Two things to know: `Intent` has
all it needs, so no new intent; and the ui may ask the renderer only through `UiDeps`.

## Job 9: integration, by the lead
After 8, 5 and 4b are merged into `build`, in that order.
1. `src/main.ts`: real sim, session, input, map, ui and audio. The canvas fills the
   window with the ui's element over it. Each frame: input, `ui.handle`, session,
   `renderer.update(frame, ui.view)`, `ui.update`, audio. `camera.scale` goes back
   into the ui's view.
2. **Bot seats:** `createSim` opens every seat as a player. The host sends `setControl`
   for each empty seat in turn 0, so that it is in the log and in every save.
3. `PROTOCOL_VERSION` rises by one: old peers would refuse the new commands.
4. `previewWorks` goes into the `SimApi` that main gives the ui.
5. The lobby lists the grain line first and the abstract corridor as the engine's test
   scenario, or not at all.
6. Audio: sounds for the new events (a stage reached, a train held, a building in
   use). `src/audio` ignores them until then.
7. Play the first ten minutes against DESIGN.md with a pad, alone and with a second
   person. Fix the seams. Measure the frame time with the sim running; if a round or a
   bot's turn drops a frame, the sim moves into a Web Worker behind the same `Session`.
8. Send the owner the build and the pictures.

## Job 10: trust in the plan (after job 9)
DESIGN.md, system 5, "Trust in the plan". Not in the first playable, so jobs 8,
5 and 4b do not wait for it and do not build it. It needs a contract of its own:
trust for each workplace and district, its causes, stock in users' yards, and
reports that lean by it. The contract is docs/JOB-10-TRUST.md (2026-12-29). It starts
when job 8 is merged: the lead lands the shared types, then simulation, interface and map
are built side by side.

# Finished jobs
Kept as they were given, because their rules still hold.

## Job 1 and 2: simulation, planner, Congress and bots (done)
One job, not two. The Congress changes orders and pledges that the ledger
works in the same step. The comparison of drafts and the bots' votes both run
the planner. Two agents would collide in every file that matters.

Owns `src/sim/`, `tests/sim/`, `dev/sim.html`, `dev/bots.html`.
Reads `sim.ts`, `state.ts`, `commands.ts`, `events.ts`, `scenario.ts`,
`terms.ts`, `opening.ts`, `calendar.ts`, `fixed.ts`.

Build in this order, each step tested before the next:
1. **Clock and ledger.** `createSim` from `openingState`. A dispatch round is
   worked in the order below.
2. **Commands.** Every variant is either worked or refused with
   `commandRefused`; none throws. The corridor needs all of `PlanningAct`,
   `CongressAct`, `WordAct`, `ClockAct` and `HostAct`, and `invokePower`
   and `retirePower`. The rest of `DefenceAct` may be refused as `notPossible`.
3. **Planner.** `previewPlan` replays `rules.previewRounds` rounds on reported
   stocks with sparse integer lists, `planning.passes` fixed passes and fixed
   tie-breaking, and fills every part of a `ShortageCard`. It must share the
   round's code with the ledger, or the two will drift apart.
4. **Congress.** The stages in `CongressStage`, as DESIGN.md and brief 05
   section 5 describe them.
5. **Bots.** `botCommands`, `previewVote`, `compareDraft` and `valueKits`.
   Order of judgement: unmet basic needs, broken signed obligations, the
   line's `tieBreak`, the lower draft id. A bot signs a burden when it protects
   local floors and honours earlier commitments. A `botHolding` seat keeps to
   the standing orders, votes to carry on, and starts nothing new.

How a round is worked:
1. When a round opens, what the last one posted is already in store: finished
   runs, arrivals, kits.
2. Losses (`kind: 'loss'`). Then cooking, common before home. Then signed
   floors and orders, equal ranks by rotating seat (the round number modulo the
   number of seats goes first) and then by order id. Then other work, by site
   id and process id.
3. All of it draws on what was in store when the round opened, in the site's
   own region, by lowest site id, and never on a reserve. Only sowing may take
   the seed reserve. Goods that last a round are made and used in it.
4. Services run. In a shared window on a shared path the one without priority
   leaves its last wagon standing until the next round. Both sides of the
   double entry are written.
5. In the last round of the year kits are fitted after they arrive. The new
   technique is in use when the next year opens.
6. The round closes: needs, weeks, stocks, pledges due, forecasts due, win
   and defeat. The next one opens.

The clock leaves a stage when every seat is ready, or when the round's
progress is full in dispatch. A vote counts as ready. A new year opens in
`revision`; the Congress sits before the round that `congress.beforeRound`
names. `clock.stage` rises by one at every such move.

Acceptance:
- `tests/fixtures/corridor-worked-example.ts` passes unchanged: turn the todos
  in `tests/sim/worked-example.test.ts` into tests. If you think a number
  there is wrong, say so in your report and leave it.
- The same seed and commands give the same hash, across two sims and across
  `snapshot` and `restore` at any stage.
- Property tests on random valid commands: no good is made from nothing, no
  stock goes below zero, no shipment is used twice, every quantity in state is
  a safe whole number.
- `previewPlan` shows the two missing loads, eight shares of meals. With the
  ten-load order the Plain itself misses six in round 3 and the Harbour two in
  round 4, and the Plain six again in round 7. With eight loads (3, 3, 2) and
  no kit, the Harbour misses all eight in round 4 and nobody misses any
  after. The remedies offer its store, the seed with its cost, and either kit.
- Both routes win: a command list for the shed and one for the kitchen, each
  ending `won`. Four bots alone finish a game.
- A refused command leaves the hash as it was, apart from the turn.
- Measure a preview and a round, and report the times.

Must not touch: anything outside its paths. No DOM, no timers, no
`Math.random`, no `Date`, no float in state.

## Job 3: netcode and signalling (done)
Owns `src/net/`, `signal/`, `tests/net/`, `dev/net.html`.
Reads `net.ts`, `sim.ts`, `commands.ts`, `constants.ts`.
1. An in-memory `Transport` that can add delay and drop peers, a WebRTC one in
   a star through the host, and the relay through the signalling WebSocket for
   a peer that cannot connect directly.
2. Lockstep: a turn is `TURN_MS`; a command goes out for
   `COMMAND_DELAY_TURNS` ahead; the sim steps when every seat's commands for
   the turn are in. Hashes are compared every `HASH_EVERY_TURNS`; on a
   difference the host sends a snapshot. The session refuses a command for a
   seat its sender does not hold, and a `HostAct` from anyone but the host.
3. Lobby for up to ten seats: code, seats, lines, ready, bots in empty seats.
4. Replay, save and resume. A save resumes from its snapshot and must match
   its hash; replaying the log from the seed must give the same hash.
5. A lost peer's seat becomes `botHolding` by a `setControl` command; on
   return the player gets it back. If the host goes, the next peer in join
   order takes over.
6. `signal/`: a Cloudflare Worker with one Durable Object per room code. The
   design is in ARCHITECTURE.md; `../voidstrike/signal` is the model, with this
   game's own room namespace; the relay is new. It goes out as its own Worker (owner, 2026-12-27). Test it locally. Do not deploy it and do not
   touch any Cloudflare account. Ask before adding `wrangler`: it is large.
7. Until the sim exists, test against a small fake `Sim` that keeps the
   contract.

Acceptance: ten peers over the in-memory transport with delay stay on equal
hashes for a thousand turns; a forced desync heals; save, resume, rejoin and
host migration each have a test; malformed messages are dropped without a
throw.
Must not touch: `src/sim`. It never looks inside `WorldState` except for the
clock and seat control.

## Job 4: interface (done; its tabs are replaced by job 4b)
Owns `src/ui/`, `tests/ui/`, `dev/planner.html`, `dev/congress.html`.
Reads `ui.ts`, `view.ts`, `input.ts`, `state.ts`, `commands.ts`, `sim.ts`.
1. **Delegation sheet:** six rows, with seed and household labour always in
   sight. A final use or an order is changed where it stands.
2. **Timetable:** the four services by round and window, drawn as a railway
   graph. A wagon is one mark that can be picked up. Compulsory loads are red.
3. **Shortage card:** the chain, the first binding limit, what one more is
   worth, who goes without, the remedies. The word "infeasible" never appears.
4. **The week:** each group's week by sex, assigned, household and care side
   by side, against the opening week.
5. **Kits:** the technique card, four rows small and nine rows open.
6. **Congress:** readback, dispute, two drafts beside carrying on as now on
   four rows, amendment, signatures, vote. Who loses a shift is lit. A bot's
   vote shows its first decisive difference while an amendment is open.
7. Lobby, saves, settings, the minutes and the end screen.

Direction: Soviet modernism and constructivist print, taken seriously. Strong
type, diagonals with a reason, enamel red kept for what is compulsory or
broken, tables set like a printed timetable. No glass, no glow, no cards with
rounded corners. Fonts from `docs/assets/README.md`, self-hosted, with Cyrillic.
Every screen works by controller alone and at 1280 by 800. Text meets WCAG AA
contrast, and colour never carries a meaning alone.

Acceptance: `handle(intents)` is tested as a pure step from intents to
commands for each planning and Congress act the corridor uses; a draft sends
nothing before it is adopted; both dev pages work with a controller and with a
keyboard.
Must not touch: `src/input`, `src/render`. It asks for picks through `UiDeps`.

## Job 6: input (done)
Owns `src/input/`, `tests/input/`, `dev/pad.html`.
Reads `input.ts`, `view.ts`.
1. Keyboard, mouse and Gamepad API to one stream of `Intent`, with hot plug
   and the device used last. Xbox, PlayStation and Switch pads, wired and
   Bluetooth, with a fallback for others. `../voidstrike/src/input` has the
   owner's own lessons on dead zones and pad families.
2. Radial menus by stick, by mouse and by number keys. Shoulder buttons change
   scale. The stick jumps the cursor in a direction (`snapCursor`); the ui
   resolves it with `pickToward`.
3. Held directions repeat with a delay, and faster for numbers.
4. `label` names the right button for each device and pad family.

Acceptance: the mapping from raw device state to intents is a pure function
with tests (dead zone, edges, repeat, context, device switch); every intent
can be reached from a controller alone and from a keyboard alone, and a test
lists them.
Must not touch: `src/ui`. The page draws its own test targets.

## Job 7: audio (done)
Owns `src/audio/`, `tests/audio/`, `dev/score.html`.
Reads `audio.ts`, `events.ts`, `state.ts`.
1. Score and effects generated in code with WebAudio. No samples at this stage
   and no recordings of songs. Melodies in the public domain are listed in
   `docs/assets/README.md`.
2. The score grows with the world: sparse at the opening, a voice more for
   each kit in use, each order that has become voluntary and each shift given
   back. It thins when people go without. The Congress has its own music.
3. Effects for trains, unloading, the kitchen, the stamp, paper, the ballot, a
   missed delivery and a kept promise.
4. A voice limit and a limiter on the master bus. No raw oscillator beeps.

Acceptance: nothing throws before `resume()` or without an `AudioContext`; the
mapping from state and events to intensity and voices is a pure function with
tests; the owner can hear every sound from `dev/score.html`.
Must not touch: other modules. Ask before adding Tone.js.

# After this stage
Test with strangers against "Done when" in DESIGN.md: they can point at the place
where a delivery failed.

## Later stages, listed so that nobody designs against them
- `desktop/`: Electron shell, signed macOS and unsigned Windows installers.
- Assets: Blender Python scripts in `assets/blender/`, see
  `docs/assets/README.md`.
- Models by Blender for each `BuildingTypeDef.key`, into job 5's registry.
- The second scenario, "The Upper Line": bands, causes, columns, rulings
  (brief 08). The types are in place; the corridor's lists are empty.
- Technique cards in full: nine rows, five lamps, custody, mastery,
  proposals (brief 07).
- The campaign: globe, ten seats, all nine systems, two waves of bands.

## Every tuning number
Marked `// tuning` in the code. The source gives the shape and we chose the
value.

| Where | Value | Why |
|---|---|---|
| Barn at the opening | 20 loads: 2 lost, 6 eaten, 4 sown, 8 to send | The design fixes 2 and 8. The rest makes the year close exactly |
| Harvest | 5 loads for each load sown | Gives the same 20 back |
| Quay at the opening | 2.5 loads | What arrives in a round is used in the next, so round one needs a start |
| The ten loads over the year | 4, 3, 3, 0 | The fourth round is for fitting |
| Harbour meals | 10 shares a round; 0.25 load each at home, 0.2 in common | Ten loads a year against eight |
| Meals elsewhere | Plain 6 from its own grain; Works 6 and Junction 4 from gardens | Nobody else draws on the line |
| Shifts per process | Turning grain 15, dryer 12, quay 14, unloading 6 by hand and 3 trained, class 10, kit 20, jig 19, refit 18, yard 15, fish sheds 20, gardens 3 a run, sowing and harvest 5 a run | Fill the opening rota. The dryer and trained unloading each free 3 |
| Every group's crews, dependants and week | See `groups` | Longest week 12 for the fish crews' women; no one else above 11 |
| Training | A quarter crew a class, half with the workshop | One or two crews a year; the doubling is brief 05's |
| Shifts per trained crew | 5 a week | One a day |
| Fitting | 2 trained shifts and 1 seat | |
| Kitchen mastery | 0.9 for one round | One round is brief 07's; the store can cover the gap |
| Line capacity | 5 slots on the trunk, 1 on the branch; 1 seat each | One seat makes the fitter and the instructor collide |
| Services and windows | Four trains; night, morning, afternoon | A shared window makes a wagon wait |
| Freight budget | 24 wagon stretches a year | The old schedule and one kit use 22 |
| West gate proposal | 1 shift | |
| Emergency dispatch | Coercive reach 1 | |
| Planner | 4 passes, no lag, no lean in reports | Honest reports for a first game |
| Crew and shift | 50 people, 6 hours | Twelve shifts is a 72-hour week, unpaid work included |
| Round length | 600 turns of 200 ms at speed 1; speeds 0, 1, 2, 4 | Sixteen rounds and stops in about an hour |
| Work team | 1 shift | In a comment in `commands.ts` |

Values in `rules` for famine, bands and columns are from briefs 05 and 08, where
they are tuning too. The corridor does not use them.

### New for the grain line
All in `src/shared/scenarios/grain-line.ts` and `grain-line-map.ts`, as job 8 tuned
them by playing both winning routes and four bots.

| Where | Value | Why |
|---|---|---|
| Cell and ground | 100 m; 32 by 20 cells | A block of buildings is one or two cells; a district fits the window at street scale |
| The Plain's year on this line | 13.5 of wheat, and in the autumn 5 of rice, 3 of maize and pulses, or 4 from half of each; 2 seed, 4.6 eaten, 0.25 lost | The grain is there. Seed is brief 09's 1.9 loads. How the year divides is invented |
| On hand in April beside the seed | 3.25 at the mandi, 1.2 of it for the Plain's own round | Two can go; the third is the seed |
| The Schedule over the year | 3, 3, 2, 2 | Never more than the single line carries |
| Loading by hand at the mandi | 2 loads a round | Eight a year; 0.79 of planned trains left (brief 09) |
| Loading elsewhere | Harbour 4, Works 2, Junction 3; an old siding at the first and last | They should not bind in year one |
| A siding | 7 to 12 cells; 0.2 steel and 0.1 masonry a cell; 8 shifts, 1 round; loads nothing by itself | A full train of about 700 m. When it loaded one, it was the cheapest answer to everything |
| Slots on the single line | 4, 3, 4, 5 by stretch; a loop adds 1; doubled 8 | No source gives a capacity (brief 09, section 13). One stretch must be the tightest |
| Slots on the older line | 2, 2, 3 | A relief route, not a second trunk |
| Rain at the harvest, from year two | Dry 0.4, showers 0.35, heavy 0.25. In the open it spoils 0.25 or 0.75 of a load more and leaves three quarters or half of the loading by hand | A covered store or the silo ends both. Invented |
| The monsoon | Good 0.3, ordinary 0.4, weak 0.3. Paddy draws 0.7, 1 or 1.4 times as much; maize half as much again in a weak one; wells give 0.4. A weak one leaves 0.8 of the paddy and 0.9 of the maize | Known only at the close. Invented |
| Heat as the grain fills | Mild 0.5, warm 0.3 with 0.95 of the wheat, hot 0.2 with 0.87 | Known at the opening. The hot step is brief 09's D2: 4,868 to 4,216 kg a hectare in Punjab in 2022, 13%. The odds and the warm step are invented |
| Water on the single line, July to September | None 0.45, shut until tick 440 0.3, a bank washed out 0.25: two slots less until it is repaired | The older line lies clear of it. Invented |
| Winter fog, January to March | None 0.4, shut until tick 260 0.3, until 440 0.3, between Ludhiana and Ambala | Past 440 a train that left in the morning is late. Invented |
| Repair of the line | 0.25 steel, 8 shifts, 1 round | One round if it is begun at once |
| The grain train | Leaves in the second window, not the first | Whoever keeps the timetable hears of a closure when the round opens, and needs time to act |
| Slots on the double line | 10 | Easy south of Dadri |
| Loop; second track | 2 steel, 1 masonry, 10 shifts, 2 rounds; 12 steel, 6 masonry, 20 shifts, 6 rounds | One is a year's choice, the other is out of reach |
| Railhead | 2 masonry; 1 steel; kit. 8, 10 and 2 shifts. Loading 3 more; 10 shifts to run, for any crew | Fits one year with no round to spare. The Plain's steel lays the siding, so the frame waits for the Works |
| Common kitchen | 2 masonry; 1 steel; kit. 6, 6 and 2 shifts. 10 shares at 0.19 grain and 0.3 shift, never more than those near it eat | Three public shifts against fifteen at home. At 0.19 the eight loads feed the Harbour and leave a little over |
| Covered store | 1 masonry, 1 steel, 10 shifts, 2 rounds; one at a site. Ends 5 shifts of covering and 0.25 load lost; loading 0.125 more | At 0.5 two stores met the Schedule without a kit |
| Canteen; creche | 1 masonry, 5 shifts, 1 round each. 2 shares at 0.8 shift; 5 shifts of care for 2 | Something to build in the first round |
| Housing | 2 masonry, 1 steel, 16 shifts, 2 rounds. 2 crews; 2 shifts of housework | |
| Recharge well; lined watercourse | 0.5 masonry, 4 shifts, -0.01 m a round; 2 masonry, 8 shifts, -0.03 | Slow on purpose |
| School workshop; jig shop | 1 masonry or 1 steel, then the kit | The gains of the first corridor |
| Fall of the water table | 0.49 m a year: paddy 0.35, wheat 0.14; another crop 0.1 in place of 0.35 | The sum is brief 09's; its page was read and says so. The split is ours |
| Limit on it | 1.5 m in all | As things are it falls 1.96 in four years, so something must change |
| Freight budget | 60 | Loose until tuned |
| Weeks | Settlement women 14 shifts, labourers' women 12, migrants 11.6 and 11.3, dockers and engineers 10, train crews 8.3 to 8.6 | Brief 09, section 6, at 6 hours a shift |
| Cooking at home | 1.5 shifts a week for each share | Near 18 hours a week for an average woman in a town (brief 09, section 5) |
| Work at the mandi by hand | 27 shifts a week to weigh, fill and stack from April to December; 11 to load two trains; 5 to cover | What the railhead ends, with the wage. 42 in all, as in the draft, but split by who does it and when |
| Steel; masonry | 1.5 loads a round at the Works; 1 a round at the Plain and at the Harbour | Steel for one project at a time |
| Roofs for those who come | 3 of 4 crews | Housing beside the mandi brings the fourth |
| Paddy | 7 loads grown, 0.35 m, 16 shifts | The loads are invented |
| Maize and pulses | 5 loads grown, 0.10 m, 18 shifts; idle until chosen | The loads are invented. That another crop needs a guarantee is brief 09's M4 [R2], [D8] |
| Need of other cities | 15 loads by the end of the fourth year, 12.5 million people fed for a year. It takes in the old pledge of 2 loads a year | Invented, and says so on screen. The people a load feeds are computed in brief 09, section 4. See "Grain to spare" |
| Seed kept to win | 1.8 of 2 loads | The store dips by rounding, not by choice |
| Freight for the instructor | One seat, given up in a fitting round | A class or a fitter, not both |
| In store at the opening | Steel 1.5, 1, 1, 2 and masonry 2, 2, 2, 2 at Plain, Harbour, Works, Junction | Each can begin one thing at once, and the last two a second |

What each building does alone, in four years played by bots that may build nothing
else, in years without weather. The four rows are those of the comparison; the grain is what is in store at the end.
Nothing alone wins.

| Built alone | Meals missed | Longest week | Grain in store | Freight, last year | What it changes besides |
|---|---|---|---|---|---|
| Nothing | 22 | 14 | 17 | 24 | |
| Railhead | 23.6 | 14 | 17.7 | 27 | None missed once it runs, in year four. Labourers' women 12 to 9.5 |
| Common kitchen | 0 | 12 | 17.8 | 22 | Settlement women 14 to 10.7 |
| Covered store | 13.5 | 14 | 15.6 | 27 | Labourers' women 12 to 11.5 |
| Canteen | 22 | 12.3 | 17 | 24 | 8 shifts a week fewer in all |
| Creche | 22 | 12 | 17 | 24 | 25 shifts fewer in all; both groups' weeks cut |
| Housing | 22 | 12 | 17 | 23 | Settlement women 14 to 12 |
| Recharge well | 22 | 14 | 17 | 24 | Water table 1.96 to 1.34 m |
| Lined watercourse | 22 | 14 | 17.1 | 24 | Water table 1.96 to 1.83 m |
| Passing loop | 22 | 14 | 17 | 24 | Nothing in the rows alone. It adds a slot |

**What differs from game to game.** `Scenario.conditions` declares it, and it may be left
out. The state holds likelihoods and never an answer: they are published two rounds ahead,
narrow to two neighbouring steps one round ahead, and are drawn from the sim's generator
when the round opens or closes. A preview counts each step by its likelihood, and
`ShortageCard.restsOn` says which forecasts a card rests on. A closure is not counted
ahead of time, since a train is late or it is not. What is worked by hand
(`tests/fixtures`) is worked without conditions.

**The Junction** alone sets the timetable (`Scenario.timetable`): windows, priority and
the way a train takes. Its gangs may lay a siding in another district, and repair a
damaged stretch even after a Congress that agreed nothing.

**Who can win.** From `SWEEP=1-30 corepack pnpm exec vitest run
tests/sim/grain-line-sweep.test.ts --silent=false`; the suite plays a small sample. The
scripts of the careful people are in `tests/sim/people.ts`: each does the daily work as a
bot would, and adds the one or two things that a bot does not settle with the others. The
game was tuned on seeds 1 to 30. Seeds 31 to 60 (`SWEEP=31-60`) are for checking only.
Games won of 30, on 2026-12-29, with the need of other cities at 15 loads and nobody allowed to
end with a longer week (commit `1636d2d`). What misses its target is in bold; no target was moved:

| Who plays | Target | Seeds 1 to 30 | Seeds 31 to 60 |
|---|---|---|---|
| Idle Plain, three bots | 7 at most | 0 | 0 |
| Idle Harbour, three bots | 7 at most | 0 | 0 |
| Idle Works, three bots | 7 at most | 0 | 0 |
| Idle Junction, three bots | 15 of 60 at most, over both sets | 7 | 6 |
| Careful Plain, three bots | 23 at least | 27 | 26 |
| Careful Harbour, three bots | 23 at least | **20** | **22** |
| Careful Works, three bots | 23 at least | 29 | 25 |
| Careful Junction, three bots | 23 at least | 28 | 27 |
| Careful Plain by the railhead, three bots | 16 at least | 24 | 25 |
| Four bots | 6 to 12 | **14** | **14** |
| Four scripted people, the kitchens | 16 at least | 25 | 26 |
| Four scripted people, the railhead | 16 at least | **15** | 16 |

Every loss of a careful Harbour is a meal missed in year three or four: under 4 shares in 16 of the
18, about 10 in the other two. The cause was not found. Hunger in years one and two loses no game,
since only years three and four are judged.

**A roof that was never built.** Four bots won 7 of 60 before `4a4f2cf` and 28 after. The bot at
the Plain began a covered store in round 1 and was offered its steel again and again, but would
not let one load of grain wait so that the steel could be loaded. In the first year it now makes
room (`makeRoom` in `src/sim/builders.ts`). The change was switched on and off on seeds 1 to 15:
2 won without it, 9 with it. It costs the careful Plain by the railhead 5 games of 60 (54 to 49).
Tried and left out, for no gain or a loss: steel only while Mumbai has a cushion, kitchen steel
first, weighing how thin Mumbai's stock is, weighing building goods to the end of the game.

**Grain to spare: send it on, or keep it** (`Scenario.spare`, command `setSpare`). The Plain sets
how much of what is left at the mandi goes on to other cities in each round, by the older line,
in slots that no train of ours needs and with no shifts of ours; and how far the store at Borivali
is kept filled for Mumbai. The store opens by itself when a kitchen would stand without grain, and
is filled again by the ordinary train. Wheat may go as well as the summer crop. By the last round
other cities must have had 15 loads (`othersFed`). *Ageing in store was considered and dropped:* dry grain in a
decent store loses about 0.3 per cent, wheat keeps some five years and paddy three.

*Why 15.* Games of 60 won, by what the need would be, from the same sweep:

| Plan | 13 | 14 | 15 | 16 | 17 |
|---|---|---|---|---|---|
| Nothing built, any crop | 0 | 0 | 0 | 0 | 0 |
| Kitchens, maize every summer | 49 | 46 | 35 | 22 | 11 |
| Kitchens, half and half | 57 | 57 | 54 | 53 | 45 |
| Kitchens, paddy every summer | 8 | 8 | 8 | 8 | 7 |
| Railhead, maize every summer | 47 | 39 | 28 | 9 | 2 |
| Railhead, half and half | 52 | 51 | 49 | 42 | 31 |
| Railhead, paddy every summer | 24 | 24 | 24 | 24 | 24 |
| Four people, the kitchens | 58 | 55 | 51 | 44 | 25 |
| Four people, the railhead | 41 | 36 | 31 | 24 | 21 |

At 14 maize alone is still the best plan in most games; at 16 the railhead of four people fails
too often. One wish is not met at any figure: paddy every summer should always break the water limit, and by the railhead
it stays inside in 24 games of 60, where the bots have dug wells or lined the watercourse.

*Loads sent are fewer than loads spare.* The older line takes 2 a round and the last wheat comes in at round 14, so
some 3 to 6 loads still lie at the mandi at the end.

**Is one summer crop always right? No longer.** The test asks that no crop held to is best in more
than 60 games of 100, and counts only plans that feed the other cities. Best means won, then fewest
meals missed, then least fall of the groundwater, then the shorter week. By the kitchens maize is best in
35 games of 60, half and half in 21, paddy in 4; by the railhead maize in 28, half in 27, paddy in 5.
Taken alone, seeds 31 to 60 by the kitchens give maize 19 of 30, one over the line.

**Lives, in the games won.** Means over both sets, commit `1636d2d`. Weeks are shifts for each crew,
paid and unpaid together:

| | At the start | Kitchens, 255 games | Railhead, 80 games | Verdict |
|---|---|---|---|---|
| Settlement women | 14 | 9.7 | 9.4 | clearly better |
| Labourers' women | 12 | 9.5 | 7.1 | clearly better |
| Women from the east | 11.6 | 9.8 | 4.6 | clearly better |
| Men from the east | 11.3 | 9.8 | 1.9 | clearly better |
| Dock workers, women; men | 10; 11 | 9.4; 9.6 | 9.3; 9.5 | better |
| Labourers' men | 10 | 9.6 | 7 | better |
| Engineering workers, women; men | 10; 10 | 9.2; 9.5 | 9; 9.3 | better |
| Train crews, women; men | 9.3; 9.3 | 7.5; 7.8 | 7.5; 7.8 | clearly better |
| Railway colony, women; men | 9; 8 | 7.8; 7.5 | 7.8; 7.5 | better |
| Canteen crews, women | 9 | 8.2 | 8 | better |
| Instructors, women; men | 8.3; 7.3 | 8.1; 7.1 | 8.1; 7.1 | hardly moves |
| Households with land, women; men | 7; 7 | 6.9; 7 | 6.9; 6.8 | hardly moves |
| Settlement men | 8.3 | 8.3 | 8.3 | the same |
| Canteen crews, men | 8 | 8 | 8 | the same, in every game |
| Unpaid work at home, women; men | 89.2; 46.6 | 46.4; 32 | 42.1; 27.5 | clearly better |
| Meals missed, year 1; 2; 3; 4 | | 1.4; 1.5; 0; 0 | 4; 9.3; 0; 0 | the railhead is paid for in year two |
| Fall of the water table a year, m | 0.49 | 0.31 | 0.31 | better, never above 0.37 |

*Who is left behind.* The four groups at the foot opened with the shortest weeks. A long week may
hand work on to a short one, up to what that one began with, so what a kitchen saves them at home
comes back as paid work. No winner has anyone with a longer week.

*What more would cost.* If every week had to end at or below the opening average of 9.8, the careful Works would win 31 of 60
in place of 54, and four people by the kitchens none in place of 51. If every group had to work less than at the start, nobody
would win a single game as these scripts and bots play. So the condition stays: one of the two longest weeks is a shift shorter, and nobody ends
with a longer one. The page "At the start, and now" shows every row, better or not.

**An idle Junction** wins 13 of 60, within the limit. A washed-out bank stays broken then, since only
the Junction may repair a stretch.

**Bots and a railhead.** Bots do not start one. When a person marks one out, or lays the
siding for it, each bot replays the rounds ahead with and without it
(`src/sim/backing.ts`) and backs it with the kit, masonry, steel, gangs, votes and
signatures, unless it cannot be ready for its kit, a week would pass the rule, or people
would miss more meals than under the plan as it stands. "By the railhead" in the table
means won, with the railhead at work in round 4; the second kit then gives a kitchen in
round 8, so it is a win with both. It costs meals first: about 11 to 17 district shares
are missed in years one and two, where kitchens first miss few. The bots compare with
sending no kit, not with kitchens first.

**Bots and asks for trains** (`src/sim/dispatch.ts`). The Junction bot answers every open
ask in its round, and the other bots may ask a Junction that a person plays. Where asks
contradict each other, the one that feeds people best goes first, then the one with fewer
late trains, then the lower seat; the rest are refused.

**The week, as ruled.** On this line nobody at all may work more in the last round than at the opening
(`nobodyWorse` on `groupWeekCut`), over all crews, women and men apart, paid and unpaid together. Until then a short week may grow
to relieve a long one. A scenario without that flag lets it grow up to the average of the opening weeks, here 9.8 shifts.
`weeksOver` in `src/shared/opening.ts` names each group past it and by how much.

**The school workshop and the jig shop** are not in this scenario. Their ids and
definitions stay for the campaign, and `tests/sim/weeks-and-shops.test.ts` keeps them working.

**Open.** For the owner or the lead to settle:
- *Four bots win a little too often*, 14 of 30 on each set against 12 at most, and *a careful Harbour a
  little too seldom*, 20 and 22 against 23. Nothing was tuned for either.
- *Four groups do not gain*, as the table of lives shows. Work handed to them is what keeps longer weeks short.
- *The covered store holds no more grain than open stacks do.* Letting it keep more would be a new rule.
- *Steel can push out grain.* Answering the forecast lost seed 8 by the kitchens with the
  same crops as the half and half that won: steel for more buildings came up the line, the
  order for grain fell to 0.25 loads, and the Harbour ran out with 15.5 loads at the mandi.
- *The railhead beside bots costs meals early.* It wins, but people go short in years one
  and two. Whether bots should weigh it against kitchens first is not settled.
- *The price of the other crop.* Only the two shifts are charged. The promise that the
  common plan takes the crop is words: no command and no row carries it.
- *The passing loop* saves 4 shares of meals in a plan in which steel goes up while three loads of grain come
  down, if the store at Borivali is empty. A full store hides the lean round. The relief train by Bathinda saves the same plan, for no steel.

## Decisions the documents did not settle
Made in stage one, and still standing:

1. **Quantities are thousandths.** `FIXED_ONE` is 1000, exact at any size
   through BigInt, rounded down with the remainder kept.
2. **`step` is one lockstep turn, not one dispatch round.** The clock moves
   inside it, so speed, pause and ready are commands like any other.
3. **Bots act inside `step`, on the host.** Until 2026-12-29 every peer asked them and
   nothing was sent. Now the host sends what they did with the turn, and the log keeps it
   (docs/ARCHITECTURE.md, "Turns, bots and the worker"). `botCommands` is exported
   for previews and tests.
4. **The Congress sits in year two before the fourth round.** DESIGN.md says
   one Congress; brief 05 puts it "just before the second fitting", while the
   second kit can still change hands. After the year would be too late.
5. **The damp shed loses two loads in the first round of the year.** So a shed
   repaired at the end of year one already saves them in year two.
6. **The school workshop is at the Harbour,** as brief 05's text implies. The
   Junction has no place for a kit; it holds the timetable and a spare crew.
7. **Works and Junction feed themselves.** The eight loads are spare "after
   local needs", and no document gives those two districts any grain.
8. **A freight wagon on two stretches of line counts twice** against the
   budget, since each stretch is worked.
9. **The giver's signature ends compulsion.** Either side may lower an order,
   only the giver may raise it, and an order is adopted when both have signed.
10. **When no order threatens a need,** the Congress takes the unsettled order
    that falls due soonest. The affected council is the recipient's, or the
    giver's if there is none.
11. **A fitter who comes with a kit** counts as the trained crew for its first
    round. That is what sending one buys over sending drawings.
12. **A sent plan is a list of commands.** A draft on the desk holds the same
    commands unsent, so a preview and an adoption cannot differ.
13. **Hidden facts are in the state** (who shelters a band, what an accused
    group is). Every peer has them; the ui and bots must not show or use them.
    Among friends that is enough.
14. **Extra files in `src/shared`:** `terms.ts` holds what scenario, state and
    commands all speak of, and prevents a circular import. `opening.ts` gives
    every job a real state. `calendar.ts`, `lines.ts` and `ui.ts` are small.
15. **Opening lines:** the Plain repairs the rift, the Harbour puts politics in
    command, the Works puts productive forces first, the Junction plans by
    measurement. Any seat may pick another.

Made for the map (2026-12-27):

16. **Ground is a grid of cells inside plots.** Anchor points would be simpler and
    make every district a puzzle with one answer. Free placing at any angle needs
    fractions, which the sim may not hold, and gives a pad nothing to snap to. Cells
    give free siting with whole numbers, one check for ghost, sim and bots, and a
    short list of spots to jump through. Plots add who holds the land and whom it
    serves, without which siting would have no politics.
17. **A building works under its plot's site** and never makes a new site. The books,
    rotas, stores and bots of the merged modules stay as they are.
18. **One ground stands for its area.** Five districts of the Malwa share one ground,
    with plots named after them. The layouts are drawn for play and are not surveyed.
19. **The line is folded at region scale.** 1,951 km cannot be seen beside a mandi.
    `at` is the folded picture, `globe` the true place, `km` the stated length.
20. **The tightest stretch sets the path.** So a loop has one right place at a time,
    and the place moves once it is built.
21. **Loading is a limit of the district,** apart from slots on the line. Brief 09 says
    what fails is despatch; without this limit a railhead would have nothing to fix.
22. **What a train carries is fixed when it leaves; the books are written at the close.**
    Trains can then run in continuous time without a change to the ledger's rounds.
23. **Projects are served last,** by rank and then id. No one goes hungry for a
    building unless a council moves the crews itself.
24. **Two projects may wait for one kit.** The choice is then seen on the ground.
25. **The kit is a stage of a building.** The railhead and the kitchen are placed and
    begun before the kit is promised. A building with a card takes that card into use
    at its site, so mastery, lamps and the nine rows are used as they are.
26. **A railhead needs a finished siding.** Two steps, two rounds, and the first is of
    use alone.
27. **Building acts are part of a plan** (`PlanningAct`). A draft can hold them, and
    bots and previews use the same ones.
28. **Placing can name its crews,** because a project has no number until it exists and
    two seats may place in the same turn.
29. **The Junction's gangs do all work on the line,** the single line included. It has
    the timetable, and it gives that seat something to build.
30. **Asking binds nobody.** `askForGoods` shows on both maps; the answer is an order.
31. **The win names two groups of women and either is enough.** Brief 09 asks for a
    named group. With one, only one of the two kit routes could win.
32. **Steelwork and masonry** are two new goods, off the six rows. With one good every
    project would wait for the same train.
33. **The langar cannot be placed or requisitioned,** and is said to be so. Brief 09 asks
    for its own standing.
34. **Another crop is a plan decision,** taken on the fields, not a building.
35. **Placement has its own file of pure functions in `src/shared`,** like `opening.ts`. Three
    modules must give the same answer.
36. **The draft scenario is not in the lobby** until job 8 has tuned it.
37. **Alerts are made by the ui, not the sim.** They are a reading of the state, and each
    player's differ.
38. **New members of `GameRenderer` and `SimApi` are optional,** so that stubs and test
    doubles of the merged jobs still hold.
39. **Migrants come for three rounds of the year** and need a seat to come. Brief 09's
    figure is for the paddy season; the wheat round is ours.
40. **The scenario keeps the name "The Last Compulsory Delivery",** as the abstract one
    does. What ends in it is called the Schedule.

## The campaign engine
Owns `src/engine/`, `tests/engine/`, `tools/engine-measure/` and `docs/ENGINE-TABLES.md`.
May add types to `src/shared/sim.ts` and `src/shared/turns.ts`, and change no
behaviour there. The design is `docs/ENGINE.md`; its section 10 lists the files
in order, each with the command that proves it. The reviews that shaped it are
in `docs/research/28-engine-review.md`.

Must not touch: `src/sim`, `src/net`, `src/ui`, `src/render`, `src/main.ts`. The
grain line stays on `src/sim`.
