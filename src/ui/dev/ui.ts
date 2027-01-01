// Every control of docs/UI.md in every state, and every pictogram with its name.
// The first column of each works: point at it, press it, or use the arrow keys.
import { amount, away, becomes, figure, goal, lister, picks, press, tag, task, toggle } from '../controls';
import { patch } from '../dom';
import { openingModel, type Model, type Result } from '../model';
import { repeated, sign, SIGN_NAMES, type Sign } from '../pictograms';
import { fociOf, h, moveFocus, type Kid, type VNode } from '../vnode';
import '../ui.css';

const host = document.createElement('div');
host.className = 'ui-host';
host.style.overflow = 'auto';
document.querySelector('#ui')!.append(host);

const now = { works: 'kit', train: 2, shown: true, loads: 3, said: 'Nothing pressed yet' };
let model: Model = openingModel();
const put = (change: Partial<typeof now>) => (m: Model): Result => { Object.assign(now, change); return { model: m }; };
const said = (word: string) => put({ said: word });
const TRAINS = ['Grain train', 'Relief grain train by Bathinda', 'Faridabad freight to Mumbai', 'Morning passenger train', 'Harvest workers\' train'];

const row = (name: string, rule: string, live: Kid, ...states: [string, Kid][]): VNode => h('section', null, h('div', null, h('h3', null, name), h('p.small', null, rule)),
  h('div.live', null, live), ...states.map(([word, kid]) => h('div', null, kid, h('span.small', null, word))));
/** One state of a control, drawn and not pressed. */
const still = (n: VNode): VNode => { const { focus: _, ...rest } = n; return { ...rest, kids: rest.kids.map((k) => (typeof k === 'string' ? k : still(k))) }; };
const show = (word: string, look: Parameters<typeof press>[3] = {}, lit = false): VNode => still(press(word, { id: 'x', x: 0, y: 0 }, lit ? 'x' : null, look));

function page(on: string | null): VNode {
  const at = (id: string, y: number, x = 0): { id: string; x: number; y: number } => ({ id, x, y });
  const pressed = show('Show me'); pressed.attrs['class'] += ' down';
  const states = (what: (lit: boolean) => VNode): [string, Kid][] => [['at rest', what(false)], ['pointed at', what(true)]];
  return h('div.ui.controls', null,
    h('h1', null, 'The controls'), h('p.small', null, now.said),
    row('Way', 'It opens another place and changes nothing', press('Sangrur grain market', { ...at('goes', 0), confirm: said('Went there') }, on, { sign: 'store', goes: true }), ...states((lit) => show('Sangrur grain market', { sign: 'store', goes: true }, lit))),
    row('Plate', 'It does something', press('Show me', { ...at('plate', 1), confirm: said('Show me') }, on, { sign: 'rail' }), ...states((lit) => show('Show me', { sign: 'rail' }, lit)), ['pressed', pressed], ['cannot be used, and says why', show('Railhead', { sign: 'railhead', off: 'Lay a siding first' })]),
    h('div.night', null, row('Goal and way out', 'One goal, lower right. One way out, lower left', [away('Back', { ...at('away', 2), confirm: said('Back') }, on), goal('Start', { ...at('goal', 2, 1), confirm: said('Start') }, on)], ...states((lit) => still(goal('Start', { id: 'x', x: 0, y: 0 }, lit ? 'x' : null))), ...states((lit) => still(away('Back', { id: 'x', x: 0, y: 0 }, lit ? 'x' : null))))),
    row('Picks', 'A few named things, all in sight', picks('Where it goes', [{ value: 'kit', word: 'Railhead', sign: 'railhead' as Sign }, { value: 'meals', word: 'Common kitchen', sign: 'meals' as Sign }], now.works, at('works', 3), (m, works) => put({ works })(m), on),
      ['at rest', show('Common kitchen', { sign: 'meals', chosen: false })], ['chosen', h('div.picks', null, h('div', null, show('Railhead', { sign: 'railhead', chosen: true })))], ['chosen and pointed at', h('div.picks', null, h('div', null, show('Railhead', { sign: 'railhead', chosen: true }, true)))]),
    row('List', 'Six or more named things', lister('Train', TRAINS.map((word, value) => ({ value, word, sign: (value > 2 ? 'seats' : 'freight') as Sign })), now.train, { ...at('train', 4), place: 'dev' }, (m, train) => put({ train })(m), on), ['closed', still(lister('Train', [{ value: 0, word: TRAINS[0]!, sign: 'freight' }], 0, { ...at('x', 0), place: 'dev' }, (m) => ({ model: m }), null))]),
    row('Switch', 'Yes or no', toggle('Animation', now.shown, at('anim', 5), (m, shown) => put({ shown })(m), on), ['on', still(toggle('Animation', true, at('x', 0), (m) => ({ model: m }), null))], ['off', still(toggle('Animation', false, at('x', 0), (m) => ({ model: m }), null))]),
    row('Amount', 'The only thing with a minus and a plus', amount('Round II', String(now.loads), { ...at('loads', 6), adjust: (m, n) => put({ loads: Math.max(0, now.loads + n) })(m) }, on, 'grain'), ...states((lit) => still(amount('Round II', '3', at('x', 0), lit ? 'x' : null, 'grain')))),
    row('Figure', 'Symbol, number, word. Flat: it is only read', figure('grain', '3.25', 'Grain'), ['in trouble', figure('meals', '5', 'Meals', '3.7 short in round II')], ['as many as there are', h('span', null, repeated('freight', 2, 1))], ['women and men', h('span', null, repeated('women', 3), ' ', repeated('men', 2))]),
    row('Tag', 'A state in a word. Never pressed', tag('order', 'Compulsory'), ['sound', tag('tick', 'Working', 'sound')], ['neither', tag(null, 'Not ready', 'plain')]),
    row('Before and after', 'What a choice would change, before it is sent', becomes('freight', '2', '5', 'loads'), ['for the worse', becomes('shifts', '8', '10', 'shifts a week', true)]),
    row('What to do now', 'One action, its place, and how or why', task('rail', 'Choose Siding', 'Mandi yard', [press('Show me how', { ...at('task', 7), confirm: said('Show me how') }, on), press('Why', { ...at('why', 7, 1), confirm: said('Why') }, on)])),
    h('h1', null, 'The pictograms'), h('div.signs', null, ...(Object.keys(SIGN_NAMES) as Sign[]).map((s) => h('figure', null, sign(s), h('span', null, sign(s)), h('figcaption.small', null, SIGN_NAMES[s])))));
}

let shown: VNode | null = null;
function draw(): void { const next = page(model.focus['dev'] ?? null); patch(host, 0, shown, next); shown = next; }
const lit = (id: string | null): void => { if (id !== null && model.focus['dev'] !== id) { model = { ...model, focus: { ...model.focus, dev: id } }; draw(); } };
const cellAt = (e: Event): string | null => (e.target as Element).closest('[data-f]')?.getAttribute('data-f') ?? null;
host.addEventListener('pointermove', (e) => lit(cellAt(e)));
host.addEventListener('click', (e) => {
  const f = fociOf(shown!).find((x) => x.id === cellAt(e));
  const step = Number((e.target as Element).closest('[data-step]')?.getAttribute('data-step') ?? 0);
  const r = step !== 0 && f?.adjust ? f.adjust(model, step, false) : f?.confirm?.(model);
  if (r) { model = r.model; draw(); }
});
addEventListener('keydown', (e) => {
  const way = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.key as 'ArrowUp'];
  const all = fociOf(shown!);
  const f = all.find((x) => x.id === model.focus['dev']);
  if (way) { e.preventDefault(); lit(moveFocus(all, f?.id ?? null, way)); }
  const r = e.key === 'Enter' ? f?.confirm?.(model) : e.key === '-' ? f?.adjust?.(model, -1, false) : e.key === '=' ? f?.adjust?.(model, 1, false) : undefined;
  if (r) { model = r.model; draw(); }
});
draw();
