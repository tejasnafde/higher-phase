# Build plan

Stage one is the corridor scenario, "The Last Compulsory Delivery". Six jobs
run in parallel, one agent each, then an integrator merges, plays the result
and rewrites anything that looks or feels generic. Read `AGENTS.md`,
`docs/DESIGN.md` and `docs/ARCHITECTURE.md` first; this file adds the scope of
each job. The types in `src/shared` are the contract and their comments are
part of it.

## For every job
- Work in your own git worktree and branch, never in the main checkout. Commit
  as you go. Do not push, do not merge, do not open a pull request.
- You own only the paths listed for your job, plus additive edits to
  `src/shared`: a new optional field, a new variant, a new file. A rename, a
  removal or a changed meaning goes into your report for the integrator.
  `src/main.ts`, `package.json` and `src/shared/scenarios/corridor.ts` belong
  to the integrator too; ask for changes in your report.
- The other folders hold stubs that other agents are replacing at the same
  time. Import siblings only through `src/shared`. For a real `WorldState`
  before the sim exists, call `openingState(corridor, 1, [seat])` from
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
shows its work alone. The integrator serves it with `corepack pnpm dev` and
sends the link and screenshots.

| What the owner reviews | Page | Job |
|---|---|---|
| Step the corridor round by round, stocks and receipts as text | `dev/sim.html` | 1 and 2 |
| A Congress of four bots, played stage by stage, with reasons | `dev/bots.html` | 1 and 2 |
| Two tabs in one game: lobby, a lost peer, save and resume | `dev/net.html` | 3 |
| Delegation sheet, timetable, shortage card | `dev/planner.html` | 4 |
| Comparison, amendment and voting screens | `dev/congress.html` | 4 |
| The corridor as a diorama, in each state of trouble | `dev/map.html` | 5 |
| Controller, keyboard and mouse: live intents, radial menu, snapping cursor | `dev/pad.html` | 6 |
| Score and effects, with an intensity slider | `dev/score.html` | 7 |

A page's own script lives beside its module (`src/ui/dev/`, for example).

## Job 1 and 2: simulation, planner, Congress and bots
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

## Job 3: netcode and signalling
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
   game's own room namespace; the relay is new. Whether it goes out as part of
   voidstrike's Worker or as its own is the owner's choice. Test it locally. Do not deploy it and do not
   touch any Cloudflare account. Ask before adding `wrangler`: it is large.
7. Until the sim exists, test against a small fake `Sim` that keeps the
   contract.

Acceptance: ten peers over the in-memory transport with delay stay on equal
hashes for a thousand turns; a forced desync heals; save, resume, rejoin and
host migration each have a test; malformed messages are dropped without a
throw.
Must not touch: `src/sim`. It never looks inside `WorldState` except for the
clock and seat control.

## Job 4: interface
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

## Job 5: the map
Owns `src/render/`, `dev/map.html`.
Reads `render.ts`, `view.ts`, `scenarios/corridor.ts`, `state.ts`, `events.ts`.
1. The corridor as a district diorama in three.js, placed by the `at` points:
   the Plain, the Junction, the Works and the Harbour on one line.
2. Trains run by the timetable state: every wagon is a load, and a waiting
   wagon stands in the siding. Shortage is physical: two empty places on the
   quay, a dark kitchen, an idle crane, a figure left on the platform.
3. Highlights by `HighlightReason`, one meaning to one colour. `pick`,
   `pickToward` and `project` for every `Target` the corridor has.
4. A camera that moves between district, region and globe on one path; the
   globe may be a plain sphere at this stage.
5. Mosaic, concrete, enamel red, deep blue-black, warm sodium light. No default
   three.js look: own materials, own light, own fog. Geometry is made in code
   now; Blender models come later and must be able to replace it by site kind.
6. 60 frames a second at 1440 by 900 on an integrated GPU, no allocation per
   frame in hot paths.

Acceptance: `dev/map.html` switches between the opening, eight loads, a waiting
wagon, a fitted kitchen and a repaired shed, from edited copies of
`openingState`; screenshots of each have been looked at.
Must not touch: `src/ui`. It draws no panels and no text beyond signs in the
world.

## Job 6: input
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

## Job 7: audio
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

## After the six jobs
1. The integrator merges, plays the first hour with four people, and fixes the
   seams.
2. Move the sim into a Web Worker behind the same `Session`, once a round has
   been measured.
3. Test with strangers against "Done when" in DESIGN.md.

## Later stages, listed so that nobody designs against them
- `desktop/`: Electron shell, signed macOS and unsigned Windows installers.
- Assets: Blender Python scripts in `assets/blender/`, see
  `docs/assets/README.md`.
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

## Decisions the documents did not settle
1. **Quantities are thousandths.** `FIXED_ONE` is 1000, exact at any size
   through BigInt, rounded down with the remainder kept.
2. **`step` is one lockstep turn, not one dispatch round.** The clock moves
   inside it, so speed, pause and ready are commands like any other.
3. **Bots act inside `step`.** Their commands are never sent or logged.
   `botCommands` is exported for previews and tests.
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
