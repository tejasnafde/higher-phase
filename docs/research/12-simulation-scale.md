# 12. Simulation scale: how far the sim grows, and what to build

**How to read this.** **Measured** numbers come from the bench in `tests/bench` and `scripts/bench`. Every **estimate** is marked. "Today" is commit 926b214, whose `src/` is that of 06dc743. Measured 2026-12-29.

## The answer

- **The largest world that fits all budgets today is about 9 regions on the test laptop, and about 12 on a fast server core** (estimate, between measured sizes 4 and 16). With one prototype, the laptop reaches about 12.
- **The close of a round breaks first, with the bots' thinking just behind it.** Both have one cause: to judge one local act, the sim copies the world and plays all of it for eight rounds.
- **State size is not a problem.** 300 regions start at 2.6 MB. The budget is 200 MB.
- **TypeScript is not the main limit; the repeated work is.** At 16 regions one act changes about one region, and 46% of replays start from a world already replayed.
- **300 to 1,000 regions look reachable** (estimate), if replays follow only what changed. A compiled core is the last step, not the first.

## Budgets

| Budget | 4 regions | 16 | 64 | 152 | 300 | Fits up to |
|---|---|---|---|---|---|---|
| Plain turn < 4 ms, median | yes | yes | yes | yes | yes | 300 |
| Same, on a turn when a train leaves | yes | server only | no | no | no | about 7 on the laptop (estimate) |
| Close of a round < 100 ms | yes | **no** | no | no | no | about 9 (estimate) |
| Bots of a round < 7.5 s | yes | at the edge | no | no | no | about 11 (estimate) |
| State < 200 MB | yes | yes | yes | yes | yes | far past 300 |
| Joining from a full save < 10 s | yes | yes | yes | yes | not measured | past 152 |
| Catching up 1,500 missed turns < 10 s | yes | **no** (estimate) | no | no | no | about 11 (estimate) |

A round at the fastest speed is 30 s, so a quarter is 7.5 s. Catching up replays up to 2.5 rounds with their thinking. Today the sim runs on the drawing thread, so the longest thinking turn is a freeze: 0.3 s at worst with 4 regions, 5.0 to 6.6 s with 16.

## Growth

Same processor in every column (AMD EPYC 9V74), today's code, medians in ms. The last column is the power of the number of regions by which the cost grows from 152 to 300: 1 is linear, 2 is quadratic.

| | 4 | 16 | 64 | 152 | 300 | Ratio 16 to 152 (9.5x regions) | Power, 152 to 300 |
|---|---|---|---|---|---|---|---|
| State, KB | 28 | 143 | 559 | 1,320 | 2,593 | 9.2x | 1.0 |
| Snapshot | 0.49 | 3.5 | 15.5 | 46 | 78 | 13x | 0.8 |
| Hash | 0.53 | 3.7 | 16.3 | 47 | 79 | 13x | 0.8 |
| Restore | 0.16 | 0.7 | 2.6 | 5.7 | 11 | 8x | 1.0 |
| Plain turn | 0.007 | 0.02 | 0.16 | 0.71 | 2.2 | 31x | 1.7 |
| Turn a train leaves | 1.3 | 3.0 | 13.9 | 50 | 193 | 17x | 2.0 |
| Books of one round | 0.56 | 3.1 | 17.7 | 79 | 317 | 25x | 2.1 |
| One replay, 8 rounds | 3.4 | 22.5 | 135 | 609 | 2,595 | 27x | 2.1 |
| Forecast (the planner) | 6.4 | 111 | 2,310 | 23,300 | 197,500 | 210x | 3.1 |
| Closing turn | 15.6 | 153 | 2,520 | 24,400 | 198,900 | 160x | 3.1 |
| Bots' thinking, one round | 153 | 5,900 | 73,500 to 121,000 | 664,000 to 1,433,000 | not finished | 113 to 243x | not measured |

- **Linear:** state, snapshot, hash, restore.
- **Worse than linear:** the books, because lookups walk all sites and buildings for each site.
- **Much worse:** the forecast (one more replay for every shortage card: 1, 4, 16, 38, 75) and the bots (148 replays a round at 16 regions, 1,036 to 1,318 at 152).
- **300 regions:** opening a game took 4 to 6.7 minutes. On an EPYC 9V45 with the prototypes, the first call of the 16 bots took 28 minutes. No whole round finished before I stopped the runs at two hours.

Worst cases for a plain turn were 0.9 ms at 16 regions, 5.5 ms at 152 and 14 ms at 300. Other processors gave 0.7 to 1.5 times these numbers.

**One bot's decision** (median and worst of one stage): 0.35 to 0.58 s and 0.54 to 0.97 s at 16 regions; 4.1 to 6.2 s median at 64; 31 to 32 s and 107 s at 152.

**The laptop** (Intel i5-10300H, commit 2c3dbfa, both prototypes in; the owner's game was open around that time):

| | 4 regions | 16 regions |
|---|---|---|
| Bots' thinking a round, median / worst | 0.14 / 0.33 s | 6.5 / 9.7 s |
| Closing turn, median / worst | 5 / 28 ms | 178 / 300 ms |
| Turn a train leaves | 2.7 ms | 6.9 ms |

**Memory.** At 16 regions with bots the state is 257 KB after 40 rounds and 343 KB after 159; without bots, 201 and 281 KB. At 64 regions without bots: 792 KB and 1.1 MB. Whole test processes stayed near 600 MB.

## Where the time goes

| Share of a bot game | 4 regions | 16 | 64 |
|---|---|---|---|
| Bots | 84 to 85% | 87% | 81 to 85% |
| of the whole, bots replaying rounds ahead | 66% | 84% | 79 to 84% |
| Forecast after they act | 10% | 10% | 12 to 17% |
| Working out which trains are late (within replays) | not split | 45 to 47% | 39 to 43% |

The hot spots are `lateTrains` and its `tick` (every train, 600 steps, every replayed round), then `reliefs`, `servedBy`, `homeOwed`, `lostAt` and `builtKey` (walks over all buildings). While a 300-region game opens, `lostAt` and `builtKey` alone take 41%.

**What one act changes.** Each replay is compared with the one before. Things without a region are left out, so this is a lower bound.

| | 4 regions | 16 | 64 |
|---|---|---|---|
| Regions changed, median | 1 | 1 | 1 |
| Mean share of the world | 25% | 6.7% | 1.7% |
| Worst share | 75% | 37.5% | 36% |
| Replays that change nothing | 29% | 24% | 23% |

Replays that start from a world already replayed: 32% at 4 regions, 46% at 16 over 40 years.

## Two prototypes, before and after

Same workload, same job, versions taking turns. State hashes are equal in all 15 rounds at 4 regions and the first 27 at 16. The test suite passed.

**1. Remember which trains will be late** (926b214 to 139da03). Keep it.

| Workload | Processor | Before, median / worst | After, median / worst | Gain |
|---|---|---|---|---|
| 16 regions, 4 rounds, all bots, 3 runs each | EPYC 9V74 | 24,549 / 24,614 ms | 13,314 / 13,547 ms | 1.84x |
| same | EPYC 9V45 | 18,173 / 18,390 ms | 9,661 / 9,661 ms | 1.88x |
| same | EPYC 9V45, second machine | 18,136 / 18,218 ms | 9,737 / 9,901 ms | 1.86x |
| 64 regions, first call of 12 bots, 3 runs each | Xeon 6975P-C | 51.3 / 52.0 s | 22.2 / 23.6 s | 2.3x |
| same | EPYC 7763 | 78.5 / 80.9 s | 37.7 / 38.8 s | 2.1x |
| same | EPYC 7763, second machine | 77.7 / 78.1 s | 36.2 / 36.4 s | 2.1x |

With both prototypes in, 152 regions gained 1.73 to 1.77x on three EPYC 9V74 machines (one run on each). At 300, one replay gained only 1.17 to 1.23x: there the lookups weigh more.

**2. Copy the state without writing it as text** (139da03 to f6b5176). Not proposed. It gained 7 to 9% at 4 regions. At 16 the three machines gave 0%, 3% slower and 1% faster; at 64, 11% slower, 0% and 0%. It is reverted on this branch.

## Steps 2 and 3, before and after

73eb02f to 0a75b5d, bots in every seat, three runs of each version on each machine, versions taking turns. State hashes are equal in every round both reached: all 75 of five whole games of the real grain line, and the first 97 to 130 of 160 at 16 regions, where the old version ran out of its 12 minutes.

| Workload | Processor | Before, median / worst | After, median / worst | Gain | Longest turn, median before / after |
|---|---|---|---|---|---|
| Grain line, five games | Xeon 6975P-C | 12.90 / 12.90 s | 9.38 / 9.49 s | 1.38x | 259 / 211 ms |
| same | Xeon 6975P-C, second machine | 12.85 / 13.07 s | 9.32 / 9.34 s | 1.38x | 260 / 208 ms |
| same | EPYC 9V45 | 10.89 / 10.93 s | 8.09 / 8.28 s | 1.34x | 238 / 204 ms |
| 16 regions, 130 rounds | Xeon 6975P-C | 717 / 722 s | 306 / 311 s | 2.34x | 5.4 / 2.4 s |
| 16 regions, 97 rounds | EPYC 7763 | 718 / 724 s | 316 / 316 s | 2.27x | 7.1 / 3.4 s |
| 16 regions, 118 rounds | EPYC 9V74 | 704 / 721 s | 312 / 313 s | 2.26x | 5.8 / 2.7 s |

- **What is looked up:** which crops a site can bring in, plots by ground, sites that lose work to buildings, and once for each call what stands on a ground.
- **What is reused:** only the last replay of the plan as it stands. At 4 regions half of those questions repeat, and one kept answer catches nearly all of them. Keeping every replay was 3 to 5% slower at 4 regions and 1% faster at 16.
- **What is left:** about three quarters of the replays still played try an act first, and only about one in ten of those repeats. Only step 6 makes them cheaper.

## The ladder

In order of gain for effort. All gains are estimates unless marked.

| Step | Gain | Effort | Before the campaign? |
|---|---|---|---|
| 1. Remember late trains | 1.85x at 16 regions, 2.1 to 2.3x at 64 (**measured**) | done, 21 lines | **Yes** |
| 2 and 3. Look up by index; reuse a replay already made from the same world | together 1.34 to 1.38x at 4 regions, 2.3x at 16 (**measured**) | done | **Yes** |
| 4. Sim in one Web Worker behind `Session` | no speed; removes the freeze | about a week | **Yes** |
| 5. Only the host runs the bots and sends their commands | no speed; the slowest peer no longer sets the pace | about a week, with host migration | **Yes** |
| 6. Replay only the regions an act touches | about 15x at 16, more above | weeks; the hard one | **Yes: it shapes the state** |
| 7. Spread decisions over the round | flattens the peak; total unchanged | changes when bots act, so a rule change | Only if 1 to 6 fall short |
| 8. State as flat integer arrays | 2 to 5x on what is left | weeks | Design the layout now, move later |
| 9. Compiled kernel | 1.3 to 2.3x over flat arrays (**measured** on one loop) | weeks | No |
| 10. Bots on several workers | up to the number of cores | needs a rule change, see below | No |

**Who runs the bots.** Today every peer runs every bot. ARCHITECTURE says "Bots cost nothing extra"; that is true of bandwidth, not of time. I recommend that the host alone runs them and sends their acts as ordinary commands (2 to 109 acts per bot and stage, so a few KB). The log keeps their order. The next host takes over the bots if the first one leaves. The price: other peers no longer check the bots' choices, only the legality of their commands.

**Why bots cannot simply run side by side.** Within a turn, each bot sees what the bot before it did. Letting all of them think from one common world changes their choices, so it is a rule change for the owner to decide.

## The engine we would build

### 1. The target, and its cost today

300 to 1,000 regions, 40 goods, 16 delegations with full bots, 40 years (160 rounds). My worlds use 39 goods and 16 seats from 152 regions up. Estimates from the curves:

| | 152 (measured) | 300 | 1,000 |
|---|---|---|---|
| Bots' thinking a round | 11 to 24 minutes | 40 to 80 minutes | half a day to two days |
| Closing turn | 24 s | 2.3 to 3.8 minutes (measured) | 1 to 2 hours |
| 160 rounds | 1 to 3 days | 4 to 9 days | months |

### 2. The design

```mermaid
flowchart LR
  ui["Drawing thread: three.js, input"] -->|"commands"| sim["Sim worker: the one true state"]
  sim -->|"what changed, after each turn"| ui
  sim -->|"state, 1 to 3 MB"| bots["Bot worker, host only"]
  bots -->|"bot commands"| net["Lockstep log"]
  net -->|"ordered commands"| sim
```

- **State** is a set of `Int32Array` columns (one row per site, group, building, train) with a fixed order. Text and names stay outside.
- **Work only on what changed.** Each region keeps its own books. An act marks its region; marks spread along freight orders, shared stocks and grid links only when a value really differs.
- **One shared base replay.** The eight rounds ahead are played once. A bot's trial act replays only the marked regions over it, then drops the difference. The next bot starts from the base as the last act left it, so the order of today's game is kept.
- **The drawing thread never waits.** It draws the last finished turn and moves things between turns itself.
- **Threads and SIMD** only on whole numbers, with results written to private memory and joined in a fixed order. The WebAssembly project lists NaN bits, thread timing and relaxed SIMD as sources of different results [1]; whole-number code in separate memories avoids all three.

Paradox describes the same discipline: its slides say the unit and combat update relies on sequence to be deterministic, and its newer model does the heavy work under a read lock and applies results in a fixed order [2]. They give Hearts of Iron 4 as 13,236 provinces and 835 states. I found no Firaxis source on how Civilization 6 works its turns, so I claim nothing about it.

**Shared memory** (tested in Electron 45.8.2 on Linux):

| Served with | Shared memory | WebAssembly |
|---|---|---|
| Today's headers | no | **refused by our own content policy** |
| `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` | works between threads | still refused |
| Those, and `'wasm-unsafe-eval'` in `script-src` | works | works |

The change belongs in `desktop/main.mjs`. A browser build needs the same headers from its web host. We do not need shared memory at first: the state is small enough to copy.

### 3. Steps, gains and proof

| Order | Step | Expected gain (estimate) and why | Proof |
|---|---|---|---|
| A | Ladder 1 to 3 | 3 to 5x: measured 1.85x, times the repeats and the lookups | same hash each round, many seeds |
| B | Worker, host-only bots | no freeze | two-peer test: same hash, host leaves mid-round |
| C | Changed regions only | 15x at 16, about 60x at 64 before overhead: one region of N changes | each trial also played in full by today's code; results compared |
| D | Flat arrays, one module at a time | 2 to 5x: the proof loop gained far more, but is the best case | old and new side by side, same hash |
| E | Compiled kernel | 1.3 to 2x: measured on one loop | TypeScript version kept as the oracle |

The game stays playable after each step: today's code remains the reference and the fallback.

With A to D, I estimate about 7 s of bot thinking a round for 300 regions on one core, and 20 to 25 s for 1,000. The first just fits. The second needs E and more than one bot worker, or a lower limit on trial acts.

### 4. The proof: one hot loop, five ways

The loop in `homeOwed` matches unpaid housework to creches and kitchens. Time for all captured questions, median / worst in ms, 10 passes. All versions gave equal answers on every captured question and 400 made-up ones, and the same state hash in the game.

| | Today | Flat TypeScript | Blood (WASM) | Rust (WASM) | C (WASM) | Rust, native |
|---|---|---|---|---|---|---|
| 16 regions, EPYC 9V74 | 5.39 / 5.94 | 0.22 / 0.23 | 0.16 / 0.16 | 0.15 / 0.15 | 0.11 / 0.13 | 0.09 / 0.11 |
| 16 regions, EPYC 9V45 | 4.08 / 4.39 | 0.15 / 0.17 | 0.12 / 0.13 | 0.10 / 0.14 | 0.08 / 0.09 | 0.07 / 0.09 |
| 16 regions, EPYC 9V45, second | 3.84 / 4.12 | 0.15 / 0.43 | 0.11 / 0.11 | 0.10 / 0.11 | 0.08 / 0.08 | 0.07 / 0.07 |
| 64 regions, Xeon 6975P-C | 31.6 / 31.9 | 1.16 / 1.19 | 0.75 / 0.76 | 0.73 / 0.77 | 0.50 / 0.58 | 0.41 / 0.46 |

- **Layout gives 25 to 31x here. The compiled language adds 1.3 to 2.3x.** Part of that is looking only at pairs that can meet.
- Counting the copy from today's objects into arrays, the gain at 16 and 64 regions falls to about 8 to 12x. A kernel pays only when the state already lives in arrays.
- **In the whole game: no gain.** Two rounds at 16 regions changed by under 3%, and a forecast at 64 by 1 to 3%. This loop alone is not worth replacing.

### 5. Which language

| | Rust | C | C++ | Blood |
|---|---|---|---|---|
| Speed in WASM here (Rust = 1; lower is faster) | 1 | 0.68 to 0.78 | not timed; expect about C | 0.87 to 1.16 |
| Same bits on every peer | yes, whole numbers | yes, but signed overflow is undefined | as C | yes; overflow is checked |
| Tools | stable, with a test runner | stable | stable | pre-alpha 0.0.26, several releases a week, no compatibility promised before 1.0 [3] |
| Threads in WASM | nightly compiler only | yes | yes | one thread only [3] |
| Agents and tests | compiler catches memory errors | errors pass silently | errors pass silently | few examples; it did compile this kernel at the first try |

**Recommendation: Rust, when step E comes.** C was fastest here, but a silent memory error in a lockstep game is a desync that is hard to find. Rust native was about 1.5 to 1.8x faster than Rust in WASM; a published study found WASM 1.55x slower than native in Chrome on average [4]. I would still ship WASM: one file for Windows, macOS and the browser.

**What would change my mind.** Blood, if it promises compatibility, runs our kernel unchanged through several releases and stays within 10% of Rust. Today it can serve as an optional second version. C, if the kernel stays a few hundred lines and its lead holds on real loops.

### 6. What might fail

- **Changes may spread further than one region.** Shared stocks, the grid and freight tie regions together, and real players trade more than my worlds do. If a typical act touches a tenth of the world, step C gives under 10x.
- **A missed mark is a desync or a wrong forecast.** The full replay must stay as a test for ever.
- **Bots may need more trials** as the game deepens. That eats the gain directly.
- **1,000 regions may stay out of reach on an old laptop.** Then the choice is fewer trials for each bot, not a faster language.

## Where the engine refuses a size

- **Seats:** `MAX_SEATS` is 10 in the lobby and messages. The sim takes 16; `src/net` does not.
- **Goods:** the ceiling is 40.
- **Saves:** 64 MB of text in `src/net/messages.ts`; not near.
- **Routes:** `waysBetween` lists all simple paths, which grows explosively on a dense rail net. My worlds use a ring. A meshed net at 64 regions cost 35 to 40% more thinking in the second round.

## What was not measured

- A whole round at 300 regions, and anything at 1,000. 40 and 160 rounds with bots at 64 regions and above.
- Today's code without the prototypes on the laptop, or 300 regions there.
- A real lobby over a network, and the drawing of the map at any size. Whether 60 fps holds is open.
- Electron's headers on Windows and macOS; a kernel in C++; SIMD; threads in the kernel.
- Real scenarios. The made-up worlds are short of grain everywhere, which gives many shortage cards, so the forecast is on the pessimistic side. They share one water table. "150" is 152 regions.

## Follow-up: region-scoped incremental replay (2026-12-30)

Built on commit `6c4e92c` (reused plain replays and index lookups), landed at `7ba81d5`. Changes:

1. **Hot loops, cloning, and lookups (`4c97ce8`):** precomputed static scenario tables in `Index`, per-round `WorksSnap`, typed `cloneWorldForReplay` replacing JSON round-trips, binary-search `carry`/`remainder`, component-decomposed typed-array `homeOwed`, and direct loops in `serve`, `balanceRota`, `timetable`, `lateTrains`, `cost`, and `shareGrain`.
2. **Region-scoped incremental replay (`c3f691d`):** `src/sim/incremental.ts` records a base replay once and replays only regions touched by an act, expanding dynamically across trains, slots, handling, kits, crews, and pledges whenever an effect crosses region boundaries, and falling back to `fullReplay` on global changes or `>= R/2` dirty regions. `fullReplay` remains in `src/sim/planner.ts` as the permanent oracle, verified in `tests/sim/incremental.test.ts`.
3. **Cross-edit base reuse, typed diffing, and structural cloning (`067cbb3`):** reuses `lastBase` incrementally across small bot mutations within a round, replaces generic `for..in` reflection in `diffDirty` with typed comparisons, adds `cloneWorld` / `cloneTrace` for `Desk`, `applyCommand`, `cutsFor`, `trains`, and `planner`, and reuses base capacities in partial `open()`.
4. **Exact capacity non-interference and remaining hot paths (`7ba81d5`):** `verifyPartialRound` only expands clean services/paths when capacity is contested or a path has a fractional ecology remainder (`pathEco` / `pathHasRem`); bursts of drifted trials refresh `lastBase`; `plansFor` uses plot-indexed `firstSpots`; `balanceRota` precomputes seasonal `shareTable`; `sheltered()` filters via `hasHousesEffect`; `finishWorks` reuses `rw.snap` when buildings do not change.

### Measured results (`6c4e92c` -> `7ba81d5`, identical hashes on every round)

| Machine and workload | `6c4e92c` | `7ba81d5` | Gain |
|---|---|---|---|
| Apple M1 (Node v24.22.1), 4 regions, 5 whole games (3 interleaved runs) | 7,786 ms median (7,876 worst); longest 148 ms (155 worst) | 2,570 ms median (3,392 worst); longest 51 ms (90 worst) | 3.03x total, 2.88x longest |
| Apple M1 (Node v24.22.1), 16 regions, 4 rounds (3 interleaved runs) | 7,149 ms median (7,218 worst); longest 2,100 ms (2,259 worst) | 1,328 ms median (1,396 worst); longest 400 ms (412 worst) | 5.38x total, 5.25x longest |
| Apple M1 (Node v24.22.1), 16 regions, all 16 rounds | 33,885 ms | 5,191 ms (all 16 round hashes match) | 6.53x |
| AMD EPYC 9V45 (Node v24.24.0), `play 16` (16 rounds) | 22,075 ms think; longest 1,547 ms | 4,259 ms think; longest 465 ms | 5.18x think, 3.33x longest |
| AMD EPYC 9V74 (Node v24.24.0), `play 16` (16 rounds) | 29,538 ms think; longest 2,200 ms | 5,655 ms think; longest 568 ms | 5.22x think, 3.87x longest |
| AMD EPYC 7763 (Node v24.24.0), `play 16` (16 rounds) | 37,943 ms think; longest 2,933 ms | 7,765 ms think; longest 755 ms | 4.89x think, 3.88x longest |
| AMD EPYC 9V45 / 9V74 / 7763, `game 16` (64 / 48 / 38 common rounds, all hashes match) | 119.4 / 121.1 / 122.2 s | 17.2 / 18.1 / 20.2 s | 6.94x / 6.68x / 6.04x |
| AMD EPYC 9V45, `play 64` (4 common rounds / all 16 finished) | 95,444 ms think; longest 27,985 ms (cut at r4) | 10,394 ms think; longest 2,863 ms (all 16 done) | 9.18x think, 9.77x longest |
| AMD EPYC 9V74, `play 64` (3 common rounds / all 16 finished) | 91,769 ms think; longest 34,212 ms (cut at r3) | 10,585 ms think; longest 3,779 ms (all 16 done) | 8.67x think, 9.05x longest |
| Intel Xeon 8573C, `play 64` (3 common rounds / all 16 finished) | 106,087 ms think; longest 39,649 ms (cut at r3) | 12,934 ms think; longest 4,695 ms (all 16 done) | 8.20x think, 8.44x longest |

### Post-merge with worker (`build` `11aec86` -> `cf7b24f`, 16 regions, Apple M1, Node v24.22.1)

Measured with 3 interleaved runs each, identical hashes (`3134764867` after 604 turns on the worker; same per-round hashes vs `6c4e92c`). Worker latency uses the `scripts/bench/stall/page.js` protocol in Node `worker_threads` (no browser):

| Metric (16 regions) | Before | After (`cf7b24f`) | Gain |
|---|---|---|---|
| Sim alone vs `6c4e92c` (4 rounds, all bots) | 8,674 ms med (8,855 worst); longest 2,561 ms (2,673 worst) | 1,544 ms med (1,565 worst); longest 446 ms (447 worst) | 5.62x total, 5.74x longest |
| Worker command-to-applied vs `11aec86` (24 commands, dispatch) | 244.8 ms med (660.7 worst) | 107.0 ms med (305.3 worst) | 2.29x med, 2.16x worst |
| Worker `previewPlan` (cards, 12 asks) vs `11aec86` | 60.5 ms med (72.5 worst) | 11.9 ms med (67.2 worst) | 5.08x med |
| Worker `previewWorks` (building, 12 asks) vs `11aec86` | 18.1 ms med (41.8 worst) | 2.7 ms med (34.6 worst) | 6.70x med |

### Next limits on the way to 300 regions

- **Per-trial O(R) overhead:** `cloneWorldForReplay(state, true)`, `diffDirty`, final state array merges (`runs`, `buildings`, `tracks`, `remainders`), and copying all `P` path / `S` service capacity arrays in `open()` still scan the full world on every trial replay. At 64 regions (526 to 742 replays/round) this is already visible; at 300 regions (~2,500+ replays/round) it becomes the main cost. Moving to persistent/region-partitioned state or a copy-on-write overlay for `prepare()` removes the O(R) clone and diff per trial.
- **Sequential bot burst in one turn:** all seats plan in the same lockstep turn, so longest turn scales with total seats and candidates even when each trial is O(1) regions.
- **Leading-round sharing and candidate deduplication:** trials that only change future-season runs, later-stage projects, or future-round orders still replay unchanged leading rounds from round 0.

## Repeat it

Push a branch named `bench/<name>`; `bench-parts.txt` says what to run. Delete the branch afterwards.

## Sources

1. WebAssembly, Nondeterminism: https://webassembly.org/docs/nondeterminism/
2. Paradox Interactive, multi-threading slides, ACCU 2023: https://accu.org/conf-docs/PDFs_2023/XMultiThreadingModelinParadoxGamesPastPresentandFuture.pdf
3. Blood, repository, documentation and releases as of 2026-12-29: https://github.com/anomalyco/blood
4. Jangda et al., "Not So Fast", USENIX ATC 2019: https://www.usenix.org/conference/atc19/presentation/jangda
