# Recorded games

A test version records every game by itself, so that what happened can be looked at and played again (`EVALS.md`). A public version has none of this in it (`BEFORE-RELEASE.md`).

**To make a test version:** `HP_TEST_BUILD=1 corepack pnpm build`, or the same before `dev` and before the desktop packages. Nothing else turns it on, and the title page then says "Test version. It records how the game is played." `node desktop/release.mjs clean <folder>` fails when anything in a folder records. The workflow runs it on every package, and `release.mjs` refuses to release a test version.

## Where recordings lie
| | Place | To get one |
|---|---|---|
| Desktop | `recordings/<game>/` beside the saves and the log. `own-<id>.ndjson` was made here, `player-<number>.ndjson` came from a player | Copy the file |
| Browser | IndexedDB, `higher-phase-recordings` | **Shift+F8** saves the last game's, one file each |

In a room every player's recording goes to the host over the links of the game: one piece of 24,000 characters at a time, half a second after the last was taken, or three seconds over the relay. What was not sent goes the next time that player sits with the same host, who is known by a random key and not by name. Nothing goes anywhere else.

**Limits.** A recording is written every 2 seconds, so a crash costs about that much. 12 MB of everything, then only turns and hashes up to 16 MB. 20 games are kept, the oldest goes first. A host takes only recordings of games it played itself, 40 from one game and 300 MB in all, checks every line, and gives each file its own number: no name comes from a player.

## The file, format 1
Text, one JSON value on each line, only ASCII. The first line is the head, every other an entry `[kind, ...]`. The types, with a word on each, are in `src/monitor/record/format.ts`.

**The head:** `kind`, `format`, `game` (the same for all who played it), `id`, `made`, `seat` of whoever recorded, `version`, `commit`, `rules` (the protocol version), `scenario`, `settings`, `seed`, and `seats`, each with its opening line and `person` or `bot`.

| To play it again | |
|---|---|
| `state` turn, hash, snapshot | The game goes on from here: a loaded save, a late joiner, or after two worlds differed |
| `from` ms, id | It was loaded, and this is the recording it goes on from |
| `turn` turn, commands, bots | A turn in which somebody did something. A command names its seat. Turns that are missing were empty |
| `hash` turns, hash | The state after so many turns, every 25 |

| To understand it | Times are in ms since it began |
|---|---|
| `screen` ms, name, how long | A screen and the panel over it, written when it is left |
| `press` ms, control | A press or key, and the control by its name in the code |
| `refused` ms, control, why | A press that did nothing, with the words the player saw |
| `pause` ms, how long | Nobody touched anything for 15 seconds or more |
| `figures` ms, figures | Every 10 seconds: times, memory and network, as in a report (`ARCHITECTURE.md`) |
| `machine`, `fault`, `note` | The machine and its settings, each error, and what happened |
| `full` ms, what is left | The limit was reached |

**Kept out:** whatever is typed, chat, names of players, room codes, addresses, folders. Players are seats.

## To read one
`readRecording(text)` gives the head and the entries, and leaves out a last line that a crash cut off. `playAgain(recording, open)` plays it with any engine that keeps the contract in `src/shared/sim.ts`, and stops at the first hash that differs. Neither needs a screen, and neither knows a command of any engine. `open` makes the sim; the one of today's game is `tests/monitor/record/open.ts`.

    HP_RECORDINGS=<file or folder> corepack pnpm exec vitest run tests/monitor/record/files.test.ts

plays them all and prints turns, checkpoints and time. A recording fits the rules it was played on, so check out its `commit` first. **Recordings never go into this repository.**

A change to the form raises `FORMAT`.
