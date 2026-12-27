// The owner's page for the audio: dev/score.html. Every voice and every effect can be
// heard here, and measured.
import { createDesk } from '..';
import { fx } from '../../shared/fixed';
import { id, type KitId, type TechniqueId } from '../../shared/ids';
import type { Frame } from '../../shared/net';
import { openingState } from '../../shared/opening';
import { corridor, GOOD, REGION, SEAT, SERVICE, SITE } from '../../shared/scenarios/corridor';
import type { CongressStage, WorldState } from '../../shared/state';
import type { SimEvent } from '../../shared/events';
import type { ViewState } from '../../shared/view';
import { EFFECT_IDS, EFFECTS } from '../effects';
import { INSTRUMENTS } from '../instruments';
import { paletteFor } from '../palettes';
import { take, type Measured } from '../take';
import { arrange, movementOf, type Arrangement, type Piece } from '../world';

const find = <T extends HTMLElement>(name: string): T => document.getElementById(name) as T;

type Scene = 'title' | 'work' | 'revision' | CongressStage | 'won' | 'lost';
const SCENES: Record<Scene, string> = {
  title: 'Title', work: 'Plan year', revision: 'Annual revision', readback: 'Congress: readback', dispute: 'Congress: dispute', drafts: 'Congress: drafts',
  amendments: 'Congress: amendments', draftVote: 'Congress: first vote', finalVote: 'Congress: final vote', won: 'Won', lost: 'Lost',
};
const scenes = Object.keys(SCENES) as Scene[];

const world = { scene: 'title' as Scene, kits: 0, freed: 0, shifts: 0, without: 0 };
let events: SimEvent[] = [];

/** A real opening state, moved to where the controls say. */
function frame(w = world): Frame | null {
  if (w.scene === 'title') return null;
  const scenario = structuredClone(corridor);
  // The corridor opens with one compulsory order. A second one here lets both voices of that kind be heard.
  const grain = scenario.orders[0]!;
  scenario.orders.push({ ...grain, id: id(scenario.orders.length) });
  const state: WorldState = openingState(scenario, 1, [SEAT.harbour]);
  state.clock.phase = w.scene === 'revision' ? 'revision' : 'dispatch';
  state.kits = Array.from({ length: w.kits }, (_, n) => ({
    id: id<KitId>(n), kitType: scenario.kitTypes[0]!.id, status: 'inUse', site: SITE.kitchen, technique: id<TechniqueId>(4), readyRound: 0, way: 'fitter', custody: 'commonPlan',
    lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null },
  }));
  for (const o of state.orders.filter((x) => x.basis === 'compulsory').slice(0, w.freed)) o.basis = 'voluntary';
  state.groups[0]!.freeTime.women = fx(w.shifts);
  const hungry = Math.round((w.without / 100) * state.groups.length);
  for (const g of state.groups.slice(0, hungry)) g.missed = [{ good: GOOD.meals, amount: fx(1) }];
  if (w.scene === 'won' || w.scene === 'lost') state.end = { round: 15, outcome: w.scene, defeat: null, honour: null };
  else if (w.scene !== 'work' && w.scene !== 'revision') {
    state.clock.phase = 'congress';
    state.congress = {
      session: 1, stage: w.scene, readback: [], audit: [], dispute: null, appeal: null, appeals: [], drafts: [], amendments: [], ballots: [], surviving: null,
    };
  }
  return { scenario, state, events, sessionEvents: [], localSeat: SEAT.harbour, alpha: 0 };
}

const view: ViewState = {
  scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 },
};
const desk = createDesk();
const palette = paletteFor('corridor');
let current = frame();

find('source').textContent = palette.source;
find('start').onclick = () => desk.resume();

for (const s of scenes) {
  const b = document.createElement('button');
  b.textContent = SCENES[s];
  b.onclick = () => {
    world.scene = s;
    changed();
  };
  b.dataset['scene'] = s;
  find('pieces').append(b);
}

function slider(into: string, name: string, max: number, value: number, act: (v: number) => void, show: (v: number) => string = String): HTMLInputElement {
  const label = document.createElement('label');
  const line = document.createElement('span');
  const output = document.createElement('output');
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: '0', max: String(max), step: '1', value: String(value) });
  output.textContent = show(value);
  input.oninput = () => {
    output.textContent = show(Number(input.value));
    act(Number(input.value));
  };
  line.append(name, output);
  label.append(line, input);
  find(into).append(label);
  return input;
}
const percent = (v: number): string => `${v}%`;
const count = (key: 'kits' | 'freed' | 'shifts' | 'without') => (v: number): void => {
  world[key] = v;
  changed();
};
slider('world', 'Machine kits in use', 4, 0, count('kits'));
slider('world', 'Compulsory orders now given freely', 2, 0, count('freed'));
slider('world', 'Shifts given back', 3, 0, count('shifts'));
slider('world', 'Groups going without', 100, 0, count('without'), percent);

let holding = false;
let intensity = 50;
const hold = (): void => {
  desk.setIntensity(holding ? intensity / 100 : null);
  find('hold').setAttribute('aria-pressed', String(holding));
};
find('hold').onclick = () => {
  holding = !holding;
  hold();
};
slider('mix', 'Intensity', 100, intensity, (v) => {
  intensity = v;
  holding = true;
  hold();
}, percent);
slider('mix', 'Everything', 100, 90, (v) => desk.setVolume('master', v / 100), percent);
slider('mix', 'Score', 100, 85, (v) => desk.setVolume('score', v / 100), percent);
slider('mix', 'Effects', 100, 90, (v) => desk.setVolume('effects', v / 100), percent);

const body = (table: string): HTMLTableSectionElement => find<HTMLTableElement>(table).tBodies[0]!;
function row(table: string, cells: (string | HTMLElement)[]): HTMLTableRowElement {
  const tr = body(table).insertRow();
  for (const c of cells) tr.insertCell().append(c);
  return tr;
}

const CAUSES = { ground: 'always there', kit: 'a machine kit in use', order: 'an order given freely', shift: 'a shift given back' } as const;
let shown: Piece | null = null;
let rows = new Map<string, HTMLTableRowElement>();
function listVoices(piece: Piece): void {
  if (piece === shown) return;
  shown = piece;
  body('voices').replaceChildren();
  rows = new Map(movementOf(palette, piece).voices.map((v) => [
    v.id, row('voices', [v.id, CAUSES[v.cause], `${v.heard[0]!.toUpperCase()}${v.heard.slice(1)}. ${INSTRUMENTS[v.instrument].heard}`]),
  ]));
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

find('deaths').onclick = () => void events.push({ type: 'deaths', region: REGION.harbour, people: 12, cause: 'hunger' });
find('opening').onclick = () => {
  if (world.scene === 'title') world.scene = 'work';
  changed();
  events.push(
    { type: 'dispatched', receipt: id(0), good: GOOD.grain, amount: fx(3), service: SERVICE.grainTrain },
    { type: 'dispatched', receipt: id(1), good: GOOD.kits, amount: fx(1), service: SERVICE.worksFreight },
    { type: 'deliveryMade', receipt: id(0), order: null, good: GOOD.grain, amount: fx(3), to: REGION.harbour },
    { type: 'worked', site: SITE.kitchen, process: id(7), runs: fx(8) },
  );
};

function changed(): void {
  current = frame();
  for (const b of document.querySelectorAll<HTMLElement>('[data-scene]')) b.setAttribute('aria-pressed', String(b.dataset['scene'] === world.scene));
}
changed();

setInterval(() => {
  if (current) current.events = events;
  desk.update(current, view, 0.05);
  events = [];
  const look = desk.look();
  listVoices(look.wanted.piece);
  for (const [v, tr] of rows) tr.classList.toggle('on', look.running ? look.playing.includes(v) : look.wanted.voices.includes(v));
  if (look.running) {
    find('status').textContent = `${SCENES[world.scene]}. ${look.playing.length} voices playing, ${look.wanted.voices.length} asked for, ${look.sounds} sounds at once.`;
  }
}, 50);

// Measuring. window.measureAll lets a script do the same without a person.
const at = (scene: Scene, more: Partial<typeof world> = {}): Arrangement => arrange(frame({ scene, kits: 0, freed: 0, shifts: 0, without: 0, ...more }), null, palette);
const FULL = { kits: 4, freed: 2, shifts: 3 };

async function measureAll(show: (name: string, m: Measured) => void): Promise<Record<string, Measured>> {
  const out: Record<string, Measured> = {};
  const go = async (name: string, q: Omit<Parameters<typeof take>[0], 'palette'>): Promise<void> => {
    const { measured } = await take({ ...q, palette });
    out[name] = measured;
    show(name, measured);
  };
  const steady = (name: string, a: Arrangement, seconds: number): Promise<void> => go(name, { seconds, steps: [{ at: 0, arrangement: a }] });
  await steady('title', at('title'), 48);
  await steady('work, opening', at('work'), 48);
  await steady('work, opening, all go without', at('work', { without: 100 }), 24);
  await steady('work, two kits and an order', at('work', { kits: 2, freed: 1 }), 48);
  await steady('work, everything', at('work', FULL), 48);
  for (const s of ['readback', 'amendments', 'finalVote'] as const) await steady(`congress, ${s}`, at(s), 34);
  await steady('congress, amendments, everything', at('amendments', FULL), 34);
  await steady('won', at('won'), 80);
  await steady('lost', at('lost'), 24);
  await go('growing, then hunger, then Congress', {
    seconds: 60, steps: [{ at: 0, arrangement: at('work') }, { at: 8, arrangement: at('work', FULL) }, { at: 30, arrangement: at('work', { ...FULL, without: 60 }) }, { at: 44, arrangement: at('dispute', FULL) }],
  });
  await go('nothing at all', { seconds: 3, steps: [] });
  await go('worst case: everything and all effects at full volume', {
    seconds: 14, volumes: { master: 1, score: 1, effects: 1 }, steps: [{ at: 0, arrangement: at('work', FULL) }],
    effects: EFFECT_IDS.flatMap((sound, n) => [1, 1.2, 7].map((t) => ({ sound, at: t + n * 0.01, gain: 1, pan: 0, near: n % 2 === 0 }))),
  });
  for (const e of EFFECT_IDS) await go(`effect: ${e}`, { seconds: EFFECTS[e].seconds + 1.5, steps: [], effects: [{ sound: e, at: 0.05, gain: 0.8, pan: 0, near: e.length < 7 && e !== 'train' }] });
  return out;
}
(window as unknown as { measureAll: () => Promise<Record<string, Measured>> }).measureAll = () => measureAll(() => {});

find('measure').onclick = async () => {
  body('measured').replaceChildren();
  row('measured', ['What', 'Peak', 'Average', 'Quietest second', 'Loudest second', 'Sounds at once']);
  await measureAll((name, m) => {
    const tr = row('measured', [name, m.peak.toFixed(2), `${m.rms.toFixed(1)} dB`, `${m.low.toFixed(1)} dB`, `${m.high.toFixed(1)} dB`, String(m.voices)]);
    for (const td of [...tr.cells].slice(1)) td.className = 'num';
  });
};
