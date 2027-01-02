# The four places: how the game is put together

`src/places` joins the campaign engine (`src/engine`), the map of real ground
(`src/render/place`) and the menus. It is played alone with bots for now. The
old railway game beside it keeps `src/sim`, `src/render` and `src/net`.

## Who does what

| File | Job |
|---|---|
| `core.ts`, `worker.ts` | The engine in a thread of its own. It gets turns and sends back the cells that changed, since the whole state is 12 MB |
| `table.ts` | Gives the thread its turns in time, keeps the page's copy of the state, writes the log, makes saves |
| `bots.ts` | What a bot orders once a round |
| `aims.ts` | What is worth doing first: a few moves are tried in a second copy of the game, and the one that helps most people is offered |
| `our-aim.ts` | What the sixteen rounds are judged by, as the foot of the screen says it. Change it here and nowhere else |
| `screen.ts`, `page.ts` | What stands over the map, as plain data |
| `index.ts` | The frame: input, the eye, when things are drawn, autosaves |
| `lines.ts` | Every word a player reads, each with its place on the screen |
| `card.ts` | The card in the list of scenarios |

- **Turns.** A turn closes a round, opens one, or plays ticks. The speed is an
  act of the game, so it is in the log like any other. Pausing orders no turns.
- **The clock stops when a round opens.** There is time to look, then Start.
- **A save is the seed and the log**, not the state. Loading plays the log
  again (about 1.6 s for a whole game) and compares the hash. A save from other
  rules is refused in words.

## What a game with friends still needs

The engine is ready for it: the same acts in the same turns give the same hash
on each machine, and `tests/places/table.test.ts` holds that for a saved game.
A turn here has the shape a room sends already: players' acts, the host's bot
acts, a hash. Missing, in this order:

1. **A check for acts that arrive.** `src/net/check-command.ts` knows only the
   commands of `src/sim`. It needs a twin for `Act`: kind, whole numbers, limits.
2. **Messages that carry either kind.** `messages.ts`, `game.ts` and
   `session.ts` name `Command`, `BotAct` and `SimEvent` directly. The contract
   in `src/shared/turns.ts` is generic already; these three would follow it.
3. **An engine that answers late.** `Game.step` expects the events at once.
   Here they come from a worker.
4. **Who may order what.** A guest's `seat` must be his own, and only the host
   closes rounds and sets the speed.
5. **Joining late.** Send the log and replay it. Do not send the 12 MB state.
6. **The lobby.** `alone: true` on the card switches rooms off for it. Remove
   that line last.

## Chosen for now

- Settings (size of text, stillness, speed of the map, autosaves) are taken as
  they stand when the game opens. They are changed from the title.
- The seed stays under 2,000,000,000, which is what the engine takes.
