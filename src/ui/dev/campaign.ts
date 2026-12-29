// The five pictures of the campaign on one dev page, with a switch between them
// and between a good, a middling and a bad state. ?bare hides the reviewer's bar.
import coast from '../../render/globe/coast.json';
import marks from '../../render/globe/marks.json';
import survey from '../../render/globe/region.json';
import type { Intent } from '../../shared/input';
import '../ui.css';
import '../campaign/campaign.css';
import { dayView, type Treatment } from '../campaign/day';
import { endingView } from '../campaign/ending';
import { groundOf, highFor, regionOf } from '../campaign/ground';
import { hoursView } from '../campaign/hours';
import { inks } from '../campaign/ink';
import { plantView, turn } from '../campaign/plant';
import { traceView } from '../campaign/trace';
import { SLOTS, type Choice, type Ground, type Look, type Place, type Slot } from '../campaign/types';
import { patch } from '../dom';
import { fociOf, h, moveFocus, type VNode } from '../vnode';
import { CHOICES, days, ending, freed, move, STATES, trace, type State } from './campaign-data';
import { devInput } from './input';

const PIECES = ['day', 'hours', 'trace', 'plant', 'ending'] as const;
type Piece = (typeof PIECES)[number];
const NAMES: Record<Piece, string> = { day: 'A day', hours: 'The freed hours', trace: 'Follow it back', plant: 'Moving a plant', ending: 'The ending' };
/** The middle of the map in each picture, and how many degrees wide it is. What a paper covers is left out of the middle. */
function windowOf(p: Piece, w: number, high: number): [Place, number] {
  switch (p) {
    case 'day': return [[146, 20], 277];
    case 'trace': return [[94, 14.5], 128];
    // From Chemnitz down to Mbeya in what the four lines at the foot leave free.
    default: { const k = (high - 270) / 67; return [[50, 20.9 - 85 / k], w / k]; }
  }
}
const FIRST: Record<Piece, string> = { day: 'group:malwa', hours: 'group:landless', trace: 'stop:pumps', plant: 'slot:ask', ending: 'goon' };

const query = new URLSearchParams(location.search);
const one = <T extends string>(name: string, all: readonly T[], first: T): T => (all as readonly string[]).includes(query.get(name) ?? '') ? (query.get(name) as T) : first;
let piece = one('piece', PIECES, 'day');
let state: State = one('state', STATES, 'good');
let how: Treatment = one('treatment', ['hours', 'wedge'] as const, 'hours');
let focus: string | null = query.get('focus') ?? FIRST[piece];
let group = focus?.startsWith('group:') && piece === 'day' ? focus.slice(6) : 'malwa';
// ?from=pune&to=khulna and so on open the plant on another choice.
let choice: Choice = { ...CHOICES[state], ...Object.fromEntries(SLOTS.flatMap((s) => { const v = query.get(s); return v === null ? [] : [[s, v]]; })) };
let sent = query.has('sent');
let figures = query.has('figures');
let said = '';

document.body.classList.toggle('bare', query.has('bare'));
const root = document.getElementById('ui')!;
const host = document.createElement('div');
host.className = 'ui-host';
root.append(host);
const input = devInput();
input.setContext('sheet');

const HEAD = 50; const FOOT = 40;
let ground: Ground | null = null;
let before: VNode | null = null;
let page: VNode = h('div', null);

const NAMED = [...marks.stations.filter((s) => ['Ludhiana', 'Bathinda', 'Ambala'].includes(s.name)).map((s) => ({ name: s.name, at: [s.x, s.z] as const })), { name: 'Sangrur', at: [-3500, -9000] as const }];
const malwa = (w: number, high: number): Ground => regionOf({ rivers: [...survey.great, ...survey.small, ...survey.ghaggar], canals: [...survey.canals, ...survey.courses], towns: survey.towns }, NAMED, [-3250, -8950], 6000, w, high);
function traced(look: Look): VNode {
  const t = trace(state);
  const b = t.inset!; const w = 320;
  return traceView(t, look, groundOf(coast.land, [], [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], b[2] - b[0], w, highFor(b, w)));
}

function draw(): void {
  const [w, full] = [root.clientWidth, root.clientHeight];
  const high = full - HEAD - FOOT;
  if (!ground || ground.w !== w || ground.h !== high) ground = null;
  const g = ground ??= piece === 'hours' ? malwa(w, high) : groundOf(coast.land, coast.rivers, ...windowOf(piece, w, high), w, high);
  const look = { on: focus, ground: g };
  const view = piece === 'day' ? dayView(days(state), group, how, look) : piece === 'hours' ? hoursView(freed(state), look, figures) : piece === 'trace' ? traced(look) : piece === 'plant' ? plantView(move(choice, sent), look) : endingView(ending(state), focus, w);
  const hint = said || fociOf(view).find((f) => f.id === focus)?.hint || '';
  const key = (name: Intent['type'], word: string): VNode => h('span', null, h('kbd', null, input.label(name)), word);
  page = h('div.ui.campaign', null, inks(),
    h('nav.pieces', null, ...PIECES.map((p) => h('span', { class: p === piece ? 'here' : '', 'data-piece': p }, NAMES[p]))), view,
    h('footer.saying', null, h('p', { role: 'status' }, hint), h('div.keys', null, ...(input.device === 'mouse' ? [key('confirm', 'choose')] : [key('navigate', 'move'), key('confirm', 'choose'), ...(piece === 'hours' ? [key('inspect', 'figures')] : []), key('page', 'turn')]))));
  patch(host, 0, before, page); before = page;
  if (!fociOf(page).some((f) => f.id === focus)) { focus = fociOf(page)[0]?.id ?? null; if (focus) draw(); }
}

function show(p: Piece): void { piece = p; focus = FIRST[p]; ground = null; said = ''; keep(); }
function keep(): void {
  query.set('piece', piece); query.set('state', state); query.set('treatment', how); query.delete('focus');
  history.replaceState(null, '', `?${query.toString()}`);
  for (const [name, value] of [['piece', piece], ['state', state], ['treatment', how]] as const) { const el = document.querySelector<HTMLSelectElement>(`select[name=${name}]`); if (el) el.value = value; }
}

function press(id: string, step = 0): void {
  said = '';
  if (id.startsWith('group:') && piece === 'day') group = id.slice(6);
  if (id.startsWith('slot:') && !sent) choice = turn(move(choice), id.slice(5) as Slot, step || 1);
  if (id === 'send') sent = !sent;
  if (id === 'figures') figures = !figures;
  if (id === 'goon') said = 'The clock runs again.';
}

function take(i: Intent): void {
  if (i.type === 'navigate') {
    const next = moveFocus(fociOf(page), focus, i.direction);
    // The group under the focus is the group on the paper: no second press is asked for.
    if (next !== focus) { focus = next; said = ''; if (next?.startsWith('group:') && piece === 'day') group = next.slice(6); }
  } else if (i.type === 'confirm' && focus) press(focus);
  else if (i.type === 'adjust' && focus?.startsWith('slot:')) press(focus, i.steps);
  else if (i.type === 'inspect' && piece === 'hours') figures = !figures;
  else if (i.type === 'back' && figures) figures = false;
  else if (i.type === 'page') show(PIECES[(PIECES.indexOf(piece) + i.by + PIECES.length) % PIECES.length]!);
  else if (i.type === 'pointerMove' || i.type === 'pointerDown') {
    const el = document.elementFromPoint(i.at.x, i.at.y);
    const tab = el?.closest('[data-piece]')?.getAttribute('data-piece') as Piece | null | undefined;
    if (tab && i.type === 'pointerDown') { show(tab); return; }
    const id = el?.closest('[data-f]')?.getAttribute('data-f');
    if (!id) return;
    if (id !== focus) { focus = id; said = ''; }
    if (i.type === 'pointerDown') press(id, Number(el?.closest('[data-step]')?.getAttribute('data-step') ?? 0));
  }
}

const bar = document.querySelector<HTMLFormElement>('.dev')!;
function pick(name: string, all: readonly string[], now: string, set: (v: string) => void): void {
  const el = document.createElement('select'); el.name = name;
  for (const x of all) el.add(new Option(x, x, false, x === now));
  el.addEventListener('change', () => { set(el.value); keep(); draw(); el.blur(); });
  const label = document.createElement('label'); label.append(`${name} `, el); bar.append(label);
}
pick('piece', PIECES, piece, (v) => show(v as Piece));
pick('state', STATES, state, (v) => { state = v as State; choice = CHOICES[state]; sent = false; });
pick('treatment', ['hours', 'wedge'], how, (v) => { how = v as Treatment; });

addEventListener('resize', draw);
draw();
let last = performance.now();
let device = input.device;
const loop = (now: number): void => {
  const got = input.poll(Math.min(0.1, (now - last) / 1000)); last = now;
  for (const i of got) take(i);
  if (got.length > 0 || device !== input.device) { device = input.device; draw(); }
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
