// The owner's page for the music: dev/soundtrack.html. He picks a delegation and a moment
// and hears what the game would play, by the same code. Nothing here is a recording.
import { createDesk, type AudioDesk } from '..';
import { REGION } from '../../shared/scenarios/corridor';
import type { ViewState } from '../../shared/view';
import { needsOf } from '../player';
import { SEAT_KEYS, type Cause, type SeatKey } from '../score/scene';
import { take } from '../take';
import { wav } from './wav';
import { arranged, frameOf, OPENING, type Controls, type Place } from './world';

const find = <T extends HTMLElement>(name: string): T => document.getElementById(name) as T;
const SEATS: Readonly<Record<SeatKey, string>> = { plain: 'The plain: strings', harbour: 'The harbour: club band', works: 'The works: brass and iron', junction: 'The junction: steel and pulse' };

const EARLY = { kits: 0, freed: 0, shifts: 0, without: 0 };
const LATER = { kits: 3, freed: 1, shifts: 1, without: 0 };
type Moment = 'title' | 'planning' | 'early' | 'later' | 'trouble' | 'congress' | 'ballot' | 'won' | 'lost';
const MOMENTS: Readonly<Record<Moment, { name: string; to: Partial<Controls> & { place: Place } }>> = {
  title: { name: 'Opening and title', to: { place: 'title' } },
  planning: { name: 'Planning, clock stopped', to: { place: 'planning' } },
  early: { name: 'A round, first years', to: { place: 'round', ...EARLY } },
  later: { name: 'A round, later years', to: { place: 'round', ...LATER } },
  trouble: { name: 'Trouble: people go without', to: { place: 'round', without: 40 } },
  congress: { name: 'Congress', to: { place: 'amendments' } },
  ballot: { name: 'Congress, a ballot', to: { place: 'draftVote' } },
  won: { name: 'Ending, won', to: { place: 'won' } },
  lost: { name: 'Ending, lost', to: { place: 'lost' } },
};

const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 } };
let world: Controls = { ...OPENING };
let moment: Moment | null = null;
let desk: AudioDesk = createDesk();
let deaths = false;

function again(): void {
  desk.dispose();
  desk = createDesk();
}

function choose(next: Moment): void {
  moment = next;
  world = { ...world, ...(world.without > 0 && next !== 'trouble' ? { without: 0 } : {}), ...MOMENTS[next].to };
  desk.resume();
  show();
}

const button = (into: string, text: string, act: () => void, name?: [string, string]): void => {
  const b = document.createElement('button');
  b.textContent = text;
  b.onclick = act;
  if (name) b.dataset[name[0]] = name[1];
  find(into).append(b);
};
for (const key of SEAT_KEYS) button('seats', SEATS[key], () => { world.seat = key; choose(moment ?? 'early'); }, ['seat', key]);
for (const key of Object.keys(MOMENTS) as Moment[]) button('moments', MOMENTS[key].name, () => choose(key), ['moment', key]);
button('events', 'Something is won: a shift given back', () => {
  world.without = 0;
  world.shifts = Math.min(3, world.shifts + 1);
  if (world.place !== 'planning') world.place = 'round';
  moment = world.place === 'planning' ? 'planning' : 'later';
  desk.resume();
  show();
});
button('events', 'People die: the score goes quiet', () => { deaths = true; });
button('events', 'Stop', () => { moment = null; again(); show(); });

const SLIDERS = [['kits', 'Machine kits in use', 4], ['freed', 'Compulsory orders now given freely', 2], ['shifts', 'Shifts given back', 3], ['without', 'Groups going without, in hundredths', 100]] as const;
const sliders = SLIDERS.map(([key, name, max]) => {
  const label = document.createElement('label');
  const line = document.createElement('span');
  const output = document.createElement('output');
  const input = document.createElement('input');
  Object.assign(input, { type: 'range', min: '0', max: String(max), step: '1' });
  input.oninput = () => { world[key] = Number(input.value); show(); };
  line.append(name, output);
  label.append(line, input);
  find('world').append(label);
  return { key, input, output };
});

const CAUSES: Readonly<Record<Cause, string>> = {
  ground: 'always', kit: 'a machine kit in use', order: 'an order given freely', shift: 'a shift given back', win: 'the moment of a win', fill: 'just before somebody joins',
};
let frame = frameOf(world);
let rows = new Map<string, HTMLTableRowElement>();
let listed = '';
function show(): void {
  frame = frameOf(world);
  for (const b of document.querySelectorAll<HTMLElement>('[data-seat]')) b.setAttribute('aria-pressed', String(b.dataset['seat'] === world.seat));
  for (const b of document.querySelectorAll<HTMLElement>('[data-moment]')) b.setAttribute('aria-pressed', String(b.dataset['moment'] === moment));
  for (const { key, input, output } of sliders) output.textContent = input.value = String(world[key]);
}
show();

setInterval(() => {
  if (moment !== null) {
    desk.update(frame && { ...frame, events: deaths ? [{ type: 'deaths', region: REGION.harbour, people: 12, cause: 'hunger' }] : [] }, view, 0.05);
    deaths = false;
  }
  const { wanted, playing, sounds, running, bytes } = desk.look();
  if (listed !== wanted.scene.id) {
    listed = wanted.scene.id;
    const body = find<HTMLTableElement>('parts').tBodies[0]!;
    body.replaceChildren();
    rows = new Map(wanted.scene.parts.map((p) => {
      const tr = body.insertRow();
      for (const text of [`${p.heard[0]!.toUpperCase()}${p.heard.slice(1)}`, CAUSES[p.cause]]) tr.insertCell().textContent = text;
      return [p.id, tr];
    }));
  }
  const now = running && playing?.scene === wanted.scene.id ? playing : null;
  for (const [id, tr] of rows) tr.classList.toggle('on', now !== null && (now.parts.includes(id) || (now.mood === 'win' && id === 'win')));
  find('status').textContent = moment === null ? 'Silent. Pick a moment.'
    : !now ? 'Getting the sounds ready.' : `${MOMENTS[moment].name}. ${now.parts.length} of ${wanted.parts.length} parts playing${now.mood === 'win' ? ', and the missing note' : ''}. ${sounds} sounds at once, ${Math.round(bytes / 1e6)} MB held.`;
}, 50);

// For scripts: renders a list of moments and hands back the samples as base64.
type Step = Partial<Controls> & { at: number; win?: boolean };
Object.assign(window, {
  async render(seconds: number, steps: Step[], gain = 1, only?: string[]) {
    const { buffer, measured, cost } = await take({
      seconds, steps: steps.map(({ at, win = false, ...c }) => {
        const a = arranged(c);
        return { at, win, arrangement: { ...a, parts: only ?? a.parts } };
      }),
    });
    const bytes = new Uint8Array(await wav(buffer, gain).arrayBuffer());
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { measured, cost, wav: btoa(text) };
  },
  /** Milliseconds the page needs to list what a scene uses. */
  listing: (c: Partial<Controls>) => {
    const from = performance.now();
    needsOf(arranged(c).scene);
    return performance.now() - from;
  },
});
