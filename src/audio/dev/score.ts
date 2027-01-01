// The owner's page for the effects, and the measures of everything: dev/score.html. The
// music has a page of its own, dev/soundtrack.html.
import { createDesk } from '..';
import { fx } from '../../shared/fixed';
import { id } from '../../shared/ids';
import { GOOD, REGION, SERVICE, SITE } from '../../shared/scenarios/corridor';
import type { SimEvent } from '../../shared/events';
import type { ViewState } from '../../shared/view';
import { EFFECT_IDS, EFFECTS } from '../effects';
import { SEAT_KEYS } from '../score/scene';
import { take, type Measured } from '../take';
import { arranged, frameOf, OPENING } from './world';

const find = <T extends HTMLElement>(name: string): T => document.getElementById(name) as T;
const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 } };
const desk = createDesk();
desk.setVolume('score', 0);
find('start').onclick = () => desk.resume();

for (const [part, name, value] of [['master', 'Everything', 90], ['score', 'Score', 0], ['effects', 'Effects', 90]] as const) {
  const label = document.createElement('label');
  const line = document.createElement('span');
  const output = document.createElement('output');
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: '0', max: '100', step: '1', value: String(value) });
  output.textContent = `${value}%`;
  input.oninput = () => {
    output.textContent = `${input.value}%`;
    desk.setVolume(part, Number(input.value) / 100);
  };
  line.append(name, output);
  label.append(line, input);
  find('mix').append(label);
}

const body = (table: string): HTMLTableSectionElement => find<HTMLTableElement>(table).tBodies[0]!;
function row(table: string, cells: (string | HTMLElement)[]): HTMLTableRowElement {
  const tr = body(table).insertRow();
  for (const c of cells) tr.insertCell().append(c);
  return tr;
}
for (const e of EFFECT_IDS) {
  const b = document.createElement('button');
  b.textContent = e;
  b.onclick = () => {
    desk.resume();
    desk.effect(e);
  };
  row('effects', [b, EFFECTS[e].heard]);
}

const frame = frameOf(OPENING)!;
let events: SimEvent[] = [];
find('round').onclick = () => {
  desk.resume();
  events.push(
    { type: 'dispatched', receipt: id(0), good: GOOD.grain, amount: fx(3), service: SERVICE.grainTrain },
    { type: 'dispatched', receipt: id(1), good: GOOD.kits, amount: fx(1), service: SERVICE.worksFreight },
    { type: 'deliveryMade', receipt: id(0), order: null, good: GOOD.grain, amount: fx(3), to: REGION.harbour },
    { type: 'worked', site: SITE.kitchen, process: id(7), runs: fx(8) },
  );
};
setInterval(() => {
  desk.update({ ...frame, events }, view, 0.05);
  events = [];
  const look = desk.look();
  if (look.running) find('status').textContent = `${look.sounds} sounds at once.`;
}, 50);

const FULL = { kits: 4, freed: 2, shifts: 3 };
async function measureAll(show: (name: string, m: Measured) => void): Promise<Record<string, Measured>> {
  const out: Record<string, Measured> = {};
  const go = async (name: string, q: Parameters<typeof take>[0]): Promise<void> => show(name, (out[name] = (await take(q)).measured));
  const steady = (name: string, seconds: number, c: Parameters<typeof arranged>[0]): Promise<void> => go(name, { seconds, steps: [{ at: 0, arrangement: arranged(c) }] });
  await steady('title', 60, { place: 'title' });
  for (const seat of SEAT_KEYS) {
    await steady(`${seat}, planning`, 80, { seat, place: 'planning' });
    await steady(`${seat}, a round, first years`, 80, { seat });
    await steady(`${seat}, a round, everything`, 80, { seat, ...FULL });
    await steady(`${seat}, a round, trouble`, 50, { seat, ...FULL, without: 40 });
  }
  for (const place of ['readback', 'amendments', 'finalVote'] as const) await steady(`congress, ${place}`, 50, { place });
  await steady('congress, amendments, everything', 50, { place: 'amendments', ...FULL });
  await steady('won', 60, { place: 'won' });
  await steady('lost', 60, { place: 'lost' });
  await go('nothing at all', { seconds: 3, steps: [] });
  await go('worst case: everything, a win and all effects at full volume', {
    seconds: 24, volumes: { master: 1, score: 1, effects: 1 }, steps: [{ at: 0, arrangement: arranged({ seat: 'works', ...FULL }) }, { at: 4, arrangement: arranged({ seat: 'works', ...FULL }), win: true }],
    effects: EFFECT_IDS.flatMap((sound, n) => [8, 8.2, 14].map((t) => ({ sound, at: t + n * 0.01, gain: 1, pan: 0, near: n % 2 === 0 }))),
  });
  for (const e of EFFECT_IDS) await go(`effect: ${e}`, { seconds: EFFECTS[e].seconds + 1.5, steps: [], effects: [{ sound: e, at: 0.05, gain: 0.8, pan: 0, near: e.length < 7 && e !== 'train' }] });
  return out;
}
(window as unknown as { measureAll: () => Promise<Record<string, Measured>> }).measureAll = () => measureAll(() => {});

find('measure').onclick = async () => {
  body('measured').replaceChildren();
  row('measured', ['What', 'Peak', 'Loudness', 'Quietest second', 'Loudest second', 'Sounds at once']);
  await measureAll((name, m) => {
    const tr = row('measured', [name, m.peak.toFixed(2), `${m.lufs.toFixed(1)} LUFS`, `${m.low.toFixed(1)} dB`, `${m.high.toFixed(1)} dB`, String(m.voices)]);
    for (const td of [...tr.cells].slice(1)) td.className = 'num';
  });
};
