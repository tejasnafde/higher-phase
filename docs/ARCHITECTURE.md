# Architecture (v1)

## Stack
- TypeScript, Vite, three.js (WebGL2). Same stack as the owner's `voidstrike`
  so tooling, the signaling Worker and the input lessons carry over.
- Desktop shell: Electron, in `desktop/` as its own package so game work never
  downloads it. One Chromium on both systems gives the same WebRTC, the same
  Gamepad API (wired and Bluetooth) and the same JavaScript number behaviour.
- The same build runs in a browser. That is the debug target: Playwright
  screenshots, headless sim runs, two tabs as two players.
- Tests: vitest for sim and net.
- Package manager: pnpm (decided 2026-12-27). It keeps one copy of each
  package in a shared store and links it into every worktree, so a new
  worktree costs almost no disk. `desktop/` and `signal/` are separate
  workspace packages.

## Multiplayer: peer-to-peer, no server we pay for

### Deterministic lockstep
A strategy game does not need a server that owns the world. Every peer runs
the same simulation and only **commands** travel:

1. A player's orders (place a complex, change a target, cast a vote) are
   queued for a turn a little in the future (about 200 ms).
2. Each peer sends its commands for turn N to the others.
3. When a peer holds every seat's commands for turn N, it steps the sim.
   A step is one turn. The clock of dispatch rounds moves inside the sim, so
   speed, pause and ready are commands too.
4. Every few turns peers compare a hash of the world state. A mismatch is a
   desync: the host sends a snapshot and the game resumes.

What this buys:
- **Bandwidth is tiny** (a few hundred bytes a second), no matter how big the
  world is. Ten players is easy.
- **A save file is a seed plus a command log.** Replays and bug reports come
  for free. A save also holds a snapshot, so a long game resumes at once.
- **Host migration is trivial.** Every peer already has the whole world. The
  host only orders turns; if it leaves, the next peer in join order takes over.
- **Bots cost a guest nothing.** Only the host asks them. What they do goes out
  with the turn, as commands that every peer applies (see "Turns, bots and the
  worker").

The price: the sim must be exactly deterministic (see Sim rules).

### Finding each other and connecting
- **Signaling:** a room code maps to one Durable Object on a Cloudflare Worker
  on the free plan. It passes WebRTC offers, answers and ICE candidates.
  `voidstrike/signal` already does this; this game reuses that Worker with its
  own room namespace instead of deploying a second one.
- **Transport:** WebRTC data channels, star topology through the host. Free
  public STUN servers for NAT traversal.
- **Fallback that still costs nothing:** when two peers cannot connect
  directly (strict NAT), their commands go through the signaling WebSocket.
  Lockstep traffic is small enough to stay inside the Worker free plan. A
  twitch game cannot do this; a strategy game can.
- **LAN:** direct connect by address for the same room or the same house.

Limits to be honest about: the free plan has daily request caps, so the relay
fallback is for the odd blocked peer, not for every match. If the Worker is
down, LAN and direct connect still work.

## Modules (one owner each)
| Folder | Job |
|---|---|
| `src/shared` | Contracts: world state, commands, events, module interfaces, fixed-point numbers, scenario data (goods, processes, groups, timetable, ground, buildings), and the pure placement rules in `ground.ts` |
| `src/sim` | The deterministic world: economy, planning solver, labour, ecology, contradictions, Congress, bots |
| `src/net` | Lockstep sessions (offline, host, client), lobby, desync check, migration, transports |
| `src/input` | Keyboard, mouse and gamepad to commands and menu navigation |
| `src/render` | The map, which fills the window: ground, buildings in their stages, trains, ghosts, overlays, picking, camera, weather, post-processing |
| `src/ground` | Makes a ground for any region from its kind of country and a seed: nine kinds, each place with the reason it lies there |
| `src/ui` | Everything drawn over the map: the clock, alerts, build menu, panels, plan tables; the full-screen Congress; the lobby |
| `src/places` | The game of the four real places on `src/engine`: its thread, its turns, its map and its screens. See [FOUR-PLACES.md](FOUR-PLACES.md) |
| `src/audio` | Procedural score and sound |
| `src/monitor` | What was slow and what broke, for us: timers, the report, the panel on F9 |
| `src/main.ts` | Wiring and the frame loop only |
| `signal/` | Room codes and the relay; voidstrike's Worker is the model |
| `desktop/` | Electron shell and installers |

## Tooltips and the adviser
- **The text is in two files.** `src/ui/terms.ts` is the dictionary of all terms and what the
  adviser says. `src/ui/reasons.ts` says why a figure stands where it does, and reads that
  from the state, the planner's cards, the forecasts and the alerts. It never guesses a cause.
- **`[[key|words]]` in a text opens the entry of that key.** A cell opens the entry that
  `CELLS` in `reasons.ts` names for it. Anything else on a page is given one with `data-t`.
  `tests/ui/tips.test.ts` fails when a mark has no entry, when nothing opens an entry, and
  when a new cell has no tooltip and is not named as left out.
- **`tips.ts` holds the row of open tooltips, `adviser.ts` the seven steps.** Both are drawn
  on a layer above the page. What the player has heard is kept with the settings on his own
  machine. Neither sends a command.
- **Keys:** `explain` (H, or a press of the right stick) opens the tooltip of what is in focus,
  and `advise` (N, or up on the pad while the clock layer is held) goes to the adviser's card.

## How large we aim
The aim is a world as deep as the large studios' strategy games or deeper, on an ordinary
laptop (owner, 2026-12-29). We write our own engine parts where they decide that: the
simulation core, the planner and the bots first. TypeScript is where a rule is found and
tuned, and it stays as the test of the fast version. Every step is chosen by measurement
(docs/research/12-simulation-scale.md).

- **Where we stand** (2026-12-29): about 9 regions fit on the test laptop, by estimate.
  The limit is repeated work, not the language: to judge one local act the sim plays
  the whole world for eight rounds. The campaign aims at 300 regions and more.
- **What is built before the campaign, in this order:** replays reused and buildings
  looked up by index; the sim in a worker, with bots run by the host alone and sent as
  commands; replays of only the regions an act touches. Flat integer arrays and a
  compiled core come after those. The full replay stays as the test of the short one.
- **The language of a fast part is open** (owner): Blood, Rust, C or C++, whichever
  measures best and gives the same bits on every peer.
  Rust leads today. The proof loop is kept in Blood too and timed again on its new
  releases, and what we learn goes back to Blood (owner, 2026-12-29).
- **Far consequences are never cut off.** A replay of only what changed follows an effect
  through trains, stocks, grid and people as far as it goes, and must give the same
  state as the full replay. It leaves out only what the act did not reach.
- **Every performance change comes with a before and an after** (owner): the same
  workload on the same machine, at least three runs each, median and worst, with the
  commits and the machine named, and the same state hash. The numbers go in the commit
  message. A change that does not show a gain is not merged.

## Sim rules
- No `Math.random()`, no `Date`, no DOM, no timers. One seeded generator.
- Whole numbers or fixed point for anything that feeds back into state. No
  `Math.sin`, `Math.pow` or other functions whose last digit can differ
  between engines.
- Iterate in a fixed order (arrays or sorted keys, never raw object or `Map`
  insertion order that depends on input timing).
- The sim runs in a Web Worker so a heavy plan year never drops a frame.
- `snapshot()`, `restore()` and `hash()` are part of the contract from day one.

## Who calls the sim, and what each caller needs
Written on 2026-12-29, before the sim moved to a worker: what had to be kept. Everything
here ran at once, on the thread that draws. The next section says what is there now.

| Caller | Calls | Needs |
|---|---|---|
| `Game` in `src/net/game.ts`, for every session | `createSim`, `restore`, `hash` when a game opens or is loaded | An answer at once: a damaged save is refused before a session exists |
| `Game.step`, from `OfflineSession`, the host and the guests | `step` | The events, and the state after it, before the next turn. A guest who is behind plays up to 40 turns in one frame |
| The host, before it orders a turn | `state.seats[].control` | Who holds a seat after the last turn, for `setControl` and after a host has gone |
| The host and the guests, every 25 turns | `hash` | The hash after exactly that turn |
| The host for a peer that joins or is healed, and any player who saves | `snapshot`, `hash` | State, hash and log of one and the same turn |
| `sim.step` itself, for each seat a bot holds | `botActs` | The state after the turn's commands and after the bots before it. It ran on every peer |
| `ui/look.ts`, while a page is built | `previewPlan`, `previewWorks`, `compareDraft`, `valueKits`, `previewVote` | The state on the screen. The answer is kept until the world or the desk changes |
| `ui/asks.ts` | `previewPlan` | The same, for a train that another council is asked for |
| `ui/index.ts`, `src/render`, `src/audio` | `Frame.state` | Read only, and the same object from turn to turn: a new object means another world |
| `dev/` pages and tests | all of it | At once; they stay on one thread |

## Turns, bots and the worker
- **A turn is given to an engine and taken back later** (`src/shared/turns.ts`). `Game` in
  `src/net` gives it, and only when it takes it back do the state, the log and the count of
  turns move, all three together. So a save, a hash or the game for a newcomer is
  always of one turn. The plain engine plays at once in the same thread; tests, `dev/`
  pages and replays use it. `src/sim/worker-link.ts` has the one that plays in a worker.
- **Where no worker runs, the game goes on in the page's thread,** from the same state, and
  loses no turn. What the sim throws in the worker is thrown again in `Session.update`,
  where it was thrown before.
- **Only the parts of the state that changed are copied.** The worker compares the top-level
  parts with what it last sent. In most turns that is the clock and the trains, about a tenth.
  They are put into the state on the page in place: a new object there means another world.
- **Previews are asked, not called** (`src/shared/ask.ts`). The worker has one question at a
  time, so a turn waits for one answer at most. In a slot (the cards of a desk, the ghost)
  a newer question takes the place of an older one that still waits. Until the answer has
  come the page shows the last one of the same world, or says that it is being worked out.
- **Only the host asks the bots.** It plays turn n with the players' commands, the sim
  works out what each bot does as it always did, one after the other, and the turn goes
  out with those acts and their reasons, which the state keeps. A peer that is sent acts asks no
  bot. The log keeps them, so a replay asks none either.
- **A turn goes out once the host has played it,** no longer before. A guest therefore sees a
  turn later than the host by the time the host took for it.
- **When the host goes,** the next one first plays every turn it was sent, bots and all, and then
  asks the bots itself from that state. A turn the old host had not sent never was: nobody else
  has seen what the bots did in it, and they are asked again. Players' commands that were in it are
  sent again by their owners, as before.
- **Save, load and late joiners.** A save holds the state and the log at one turn. After loading,
  the host's bots are asked in the next turn, as after every change of the state; one that has
  acted in this stage sees that it is ready and does not act twice. A newcomer gets the
  state and never has to work out what bots did.
- **Alone,** the page is its own host.
- **What it gave** (M1, Chromium 150, three runs, 16 regions, medians): the longest stall of the
  drawing thread fell from 2,823 to 18 ms while bots think and from 148 to 18 ms at a round close. The
  price: a command is applied after 267 ms, not 223, and a card preview is answered after 113 ms,
  not 72, because each may wait for a turn that is being played. `scripts/bench/stall.mjs` measures it.
  The quick replay (`src/sim/incremental.ts`) then paid that back: measured in Node and not in a
  browser, a command is applied after 107 ms, not 245. A field added to the state must be added to
  its comparison too; `tests/sim/incremental-fields.test.ts` fails if it is not.
- **Who may speak for a bot.** Acts of bots have a field of their own in a turn, and only a
  turn from the present host is read. A guest's message has no such field, and its commands count
  only for its own seat. The sim does not apply an act for a seat that a player holds, and none
  that hands out seats. The host itself is trusted with its bots, as it is with the order of turns:
  a changed host could play them badly, but only by commands the rules allow.

## How to read a report
**F8** saves a report, in the browser as a JSON file and on the desktop as a zip with the logs. In a test version
(`RECORDING.md`) **F9** shows the same figures live, and only there are `card` and `history` filled. A report is never sent anywhere. In the zip the figures are under `monitor` in
`report.json`. Read it in this order:

1. **What machine:** `machine` (graphics card, cores, window, quality, whether the sim has a worker),
   `version`, `protocol`. On the desktop also `system`, `displays` and `processes`.
2. **What broke:** `faults`, the first one first. `where` is the page or the worker. `inside` is what had
   begun and not ended, so its last name is the part that broke. `before` is what happened until then,
   `figures` how things stood. `game` has the scenario, seed, round and turn.
   If the game closed by itself, look in `lastRun`: `closed: false` means the page died, and what is there is at most about ten seconds older than that.
3. **What was slow:** `figures.frames`. `frame` is the time between two frames, `picture` the time between two pictures of the
   map, which leaves frames out while the graphics card is behind, `script` our part of a frame, and
   `input`, `session`, `screens`, `map` and `sound` are the parts of that. A long `frame` with a short `script` is
   the graphics card (`card`) or the system. `happened` names each frame that stuck out and its largest part.
   `history` has one row for every ten seconds, so a slow rise of memory or of frames shows.
4. **The simulation:** `figures.worker` is the work itself, `roundTrips` is the same as the page waits for it. The
   difference is waiting and copying. An engine that takes a `Probe` gets `watch.probe` in the worker, and its parts stand here by name.
5. **Friends:** `peers`, by seat. Links go through the host, so the host's report shows everyone and a guest's only the
   host. On the host `delayMs` is from a turn going out to the guest's answer; on a guest from its commands going out to their turn
   coming back, which includes the host's wait for the clock. `behindTurns` is how far the guest is behind the host.
   `splits` has each turn after which two worlds differed, with both hashes; `tables` is for the campaign engine.

Each figure is `mean`, `p95` and `worst` of the last values (1,024 frames), `ever` the worst since the game began, and `count`.
Times are in milliseconds, `atSec` in seconds since the page opened.

**What cannot be measured:** graphics card time without `EXT_disjoint_timer_query_webgl2` (`cardTimed: false`),
and never for the globe on the title page. Memory and long tasks outside Chromium. The card is timed in one picture of 32, because asking it costs time itself. Page memory in a browser is rounded and
refreshed rarely; on the desktop it is exact. The worker's own memory: only the desktop's `processes` hold it, together with the page.
Browsers round their clocks (0.1 ms in Chromium), so trust the mean of a very short part and not its `p95`.

**Kept out:** player names, room codes, addresses, folders. Peers are seats. Errors and the desktop's log go through
`desktop/clean.mjs`, which knows such words by their shape and is told the names and the code. The picture in the
zip is left out once there was a room, or while a name can be typed. `tests/monitor/` tests it; `browser.mjs` there runs it in a real browser.

## The map, the ground and what is built
Types in `src/shared/works.ts`; rules that everyone must answer alike in
`src/shared/ground.ts`.

- **Static:** `Scenario.map` holds grounds (rows of letters, one for each
  100 m cell), plots, stretches of line, and the catalogue of buildings and line
  works. **Changing:** `WorldState.works` holds projects, buildings, sidings,
  stretches, trains and the cards of stalled projects. Both are missing in a
  scenario without a map, so its state, hash and saves are what they were.
- **A building works under the site its plot belongs to.** It adds to that
  site and never makes a new `SiteId`. Occupancy is worked out from what stands
  there and is not stored.
- **One answer to "may it stand here".** `checkBuilding` and `checkLineWork`
  return reasons in a fixed order. The ghost shows them; the sim refuses a
  command with `badGround` when the list is not empty; bots pick from
  `validSpots`.
- **Two frames of place.** `RegionDef.at` and `GroundDef.at` are metres in one
  folded picture of the whole line, y north. `RegionDef.globe` is the true
  place. Only the renderer goes from one to the other.
- **Trains move inside a round; the books are written when it closes.** What a
  train carries is fixed when it leaves. `TrainState` is in the state so that
  every peer sees the same signal at red. Positions between turns are drawn
  from `Frame.alpha` and never go back into the sim.
- **Who knows what on the screen.** The ui owns the mode, the overlay, the
  selection and the alerts, in `ViewState`. The renderer draws them and
  answers `pick`, `pickToward`, `project` and `bearing`, and reports the camera.
  It gives a cell for a point; it never decides what a click means. The ui
  covers the canvas with one element that lets the pointer through wherever no
  panel is drawn.

## The planner and the three states (from brief 04 and review 05)
- **Three states, kept apart:** actual quantities, reported quantities and
  planned quantities. A report never creates grain.
- **Dispatch rounds.** A plan year is four rounds, the last for fitting and
  reconciliation. Each round reserves inputs from opening stocks, serves
  signed floors before other orders, and breaks equal ranks by rotating seat
  and then order ID. Outputs post in the next round, except goods that last
  only a round, such as meals and seats: those are used in it. Integer
  remainders carry.
  No shipment is consumed twice.
- **The planner** uses sparse lists, integer arithmetic, a fixed number of
  passes and fixed tie-breaking. "Until converged" always means a fixed cap.
  A preview replays a fixed number of rounds on reported stocks and shows the
  first missing input and the effect of one more unit of it.
- **Drafts** are local previews. An adopted plan travels as a command, and so
  does each amendment in Congress, so every peer votes on identical versions.
- **Not ported:** Half-Earth Socialism's planner ranks processes with
  floating-point powers (brief 04).
- **Unmeasured:** planner time across all regions. Benchmark it before the
  number of regions is fixed.

## World data
The real Earth, cut into 315 planning regions in ten seats by `assets/map/world.py`, from Natural
Earth, ETOPO 2022 (public domain) and Wikidata's population figures (CC0). It lives in
`src/render/planet/`; `seats.ts` there is the only place that says which region belongs to which
seat. Regions follow rivers, land and industry and are not states. When the simulation needs the
facts of a region, `regions.json` and `seats.ts` move to `src/shared`. 63 population figures are
marked as guesses. Every source is listed in `THIRD-PARTY.md`.

**Made grounds.** `src/ground/` turns a region and a seed into a `GroundDef` in whole numbers, so
every machine makes the same one (tested by repeat runs on one machine only).
- `profiles.ts` has sixteen kinds of country. `atlas.ts` names the kind, the houses and the sky of
  each of the 315 regions. `guessOf` in `regions.ts` answers only for a region the atlas does not know.
- `src/render/grounds/made/` lays one out for the renderer: relief (`high.ts`), houses, trees and
  works (`looks.ts`, `lay.ts`), the land beyond the edge (`wide.ts`). `Land` takes grounds of
  different sizes, so `World` can show any made ground. Land that can be built on stays level.
- The key of a ground (`keyOf`, `madeFrom`) carries its kind, seed, houses and sky, and nothing else is needed to make it again.
- To look at them: `dev/ground.html?kind=atoll&seed=3` or `?region=tarim`, and `dev/map.html?made=atoll.3` in the real `World`.
- Not yet in a scenario of the game. A map holds at most four grounds.

## Release
**No public release until the owner has played several games of both modes, the scenarios
and the global campaign (owner, 2026-12-29).** Until then no version tag, no GitHub release
and no key for signing updates. Test packages go to the owner's own machines only.

What must come out first, above all everything recorded while testing, is listed in
`docs/BEFORE-RELEASE.md`.

`desktop/README.md` says how the Windows and macOS packages are made, here or by
GitHub Actions. None is signed with a paid certificate yet, so both systems warn
at the first start.

## Blood checkpoints
Blood (github.com/anomalyco/blood) is pre-alpha; voidstrike already produced
`bloodsim` in it. This game's candidates to give back, each small and useful
on its own:
1. A fixed-point number library with exact results on native and WebAssembly.
2. A material-balance kernel (the planner), behind the same interface as the
   TypeScript one, with a parity test. Linear programming is an offline check
   on planner quality, not part of the kernel.
3. A lockstep command-log format and state hash.
Each is a checkpoint only after the TypeScript version is fun and tuned.
