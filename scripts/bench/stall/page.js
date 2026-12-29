// Plays an offline game as src/main.ts does, with nothing drawn, and notes how long the thread that draws was held up:
// at the close of a round, when the bots think, and for a preview. '@src' is the src/ that is timed (stall.mjs sets it).
import { createNet } from '@src/net';
import { simApi } from '@src/sim';
import { grainLine } from '@src/shared/scenarios/grain-line';
import { madeWorld, SIZES } from '../../../tests/bench/world';

const query = new URLSearchParams(location.search);
const regions = query.get('regions') ?? '4';
const rounds = Number(query.get('rounds') ?? 4);
const s = regions === '4' ? grainLine : madeWorld({ ...SIZES[regions], links: 'ring' });
// Missing in a src/ from before there was one.
const link = await Object.values(import.meta.glob('@src/sim/worker-link.ts'))[0]?.();
const worker = link?.openWorker() ?? null;
const frame = () => new Promise((done) => requestAnimationFrame(done));
const session = createNet(simApi.createSim, () => s, worker ? { engine: worker.engine } : {})
  .playOffline({ scenario: s, seed: 1, seat: s.seats[0].id, line: null });

let last = performance.now();
let state = session.update(0).state;
/** One frame, `dt` seconds of game time long, or as long as it took: the longest time between two frames, and the part of it spent in update(). */
async function next(dt) {
  await frame();
  const at = performance.now();
  const gap = at - last;
  last = at;
  const shown = session.update(dt ?? Math.min(0.1, gap / 1000));
  state = shown.state;
  return { gap, held: performance.now() - at, events: shown.events };
}
const real = () => next(null);
const send = (act) => session.send({ seat: s.seats[0].id, round: state.clock.round, ...act });
/** Frames until one more turn has been played, so that every command falls in the same turn whoever plays them. */
async function turn() {
  const { turn: was } = state.clock;
  const seen = [await next(0.2)];
  while (state.clock.turn === was) seen.push(await next(0));
  return seen;
}
const until = async (test, step = turn) => { const seen = []; while (!test()) seen.push(...[await step()].flat()); return seen; };
const worst = (list) => list.reduce((a, b) => Math.max(a, b), 0);
const middle = (list) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

const out = { regions: Number(regions), worker: worker !== null, close: [], think: [], quiet: [], applied: [], previews: {} };
// The first turn is due at once. A worker has it a few frames later, and nothing may be asked before.
while (state.clock.turn === 0) await next(0);
// How far it is, for whoever waits.
window.at = () => ({ ...state.clock, close: out.close.length, applied: out.applied.length });
await until(() => state.clock.turn > 2);
send({ type: 'setSpeed', speed: 3 });
for (let n = 0; n < rounds && state.clock.phase !== 'ended'; n += 1) {
  const { round } = state.clock;
  // Before the dispatch: the bots plan, and this seat says it is ready.
  const thinking = [];
  while (state.clock.phase !== 'dispatch' && state.clock.phase !== 'ended') {
    // Said again when a new draft has opened the floor once more.
    if (state.seats[s.seats[0].id].readyStage !== state.clock.stage) send({ type: 'ready', stage: state.clock.stage });
    thinking.push(...await turn());
  }
  if (thinking.length > 0) out.think.push(worst(thinking.map((x) => Math.max(x.held, x.gap))));
  const seen = [...await until(() => state.clock.round !== round || state.clock.phase === 'ended'), await next(0), await next(0)];
  const last5 = seen.splice(-5);
  out.close.push(worst(last5.map((x) => Math.max(x.held, x.gap))));
  out.quiet.push(worst(seen.map((x) => x.held)));
}
// Both versions stand at the same turn here, with the same commands behind them.
const { hash, replay } = session.save('');
Object.assign(out, { hash, turns: replay.turns });
// From a command to the frame that shows it, on the real clock, asked at uneven moments.
await until(() => state.clock.phase === 'dispatch' || state.clock.phase === 'ended', () => { send({ type: 'ready', stage: state.clock.stage }); return turn(); });
for (let n = 0; n < 24; n += 1) {
  for (let k = 0; k < 7 + ((n * 5) % 13); k += 1) await real();
  const speed = n % 2 === 0 ? 1 : 0;
  const at = performance.now();
  send({ type: 'setSpeed', speed });
  await until(() => state.clock.speed === speed, real);
  out.applied.push(performance.now() - at);
}
// A preview of a changed plan while frames go on, each a new question.
const run = state.planned.runs[0];
const draft = (n) => ({ seat: s.seats[0].id, name: 'A', commands: [{ seat: s.seats[0].id, round: state.clock.round, type: 'setRuns', site: run.site, process: run.process, byRound: run.byRound.map((x) => Math.max(0, x - 100 * n)) }] });
for (const [name, kind, call] of [['cards', 'plan', 'previewPlan'], ['building', 'works', 'previewWorks']]) {
  const [held, answered] = [[], []];
  for (let n = 1; n <= 12; n += 1) {
    await real();
    const at = performance.now();
    let there = false;
    if (worker) worker.asker.ask('x', { kind, draft: draft(n) }, () => { there = true; answered.push(performance.now() - at); });
    else { simApi[call](state, s, draft(n)); there = true; answered.push(performance.now() - at); }
    const inCall = performance.now() - at;
    const seen = [await real(), ...await until(() => there, real)];
    held.push(Math.max(inCall, ...seen.map((x) => x.gap)));
  }
  out.previews[name] = { held: worst(held), heldMedian: middle(held), answered: middle(answered), answeredWorst: worst(answered) };
}
out.runs = worker?.runs ?? null;
window.result = out;
