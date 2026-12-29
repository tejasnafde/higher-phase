// The ending: each goal with a clock of its own, and each measure of life for
// each group, 2030 beside now.
import { focusable, h, type VNode } from '../vnode';
import { fixed, hrs, real, sector } from './ink';
import { smallDay, workOf } from './day';
import type { Ending, Goal, GroupLife } from './types';

export const shareHeld = (g: Goal): number => (g.needed > 0 ? Math.min(1, real(g.held) / g.needed) : g.proved !== null ? 1 : 0);

function clock(g: Goal, r: number): VNode {
  const share = shareHeld(g);
  const n = Math.min(24, Math.round(real(g.needed)));
  return h('svg', { class: `goalclock${g.proved !== null ? ' proved' : ''}`, width: r * 2 + 6, height: r * 2 + 6, viewBox: `${-r - 3} ${-r - 3} ${r * 2 + 6} ${r * 2 + 6}`, 'aria-hidden': 'true' },
    h('circle.dial', { r }), share > 0 ? h('path.run', { d: sector(0, 0, 0, r, 0, share * 2 * Math.PI) }) : null,
    ...Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI; return h('path.notch', { d: `M${fixed(Math.sin(a) * r)} ${fixed(-Math.cos(a) * r)}L${fixed(Math.sin(a) * (r - 6))} ${fixed(-Math.cos(a) * (r - 6))}` }); }),
    g.proved !== null ? h('path.yes', { d: `M${-r * 0.42} 0L${-r * 0.1} ${r * 0.34}L${r * 0.46} ${-r * 0.34}` }) : null);
}

/** Goals stand on the line of years where they were proved, and climb: those proved early are low, the last is high. */
function climb(e: Ending, w: number, on: string | null): VNode {
  const goals = [...e.goals].sort((a, b) => (a.proved ?? Infinity) - (b.proved ?? Infinity) || shareHeld(b) - shareHeld(a));
  const span = Math.max(1, e.year - e.from);
  const step = 148;
  const n = goals.length;
  const x: number[] = [];
  goals.forEach((g, i) => { x[i] = Math.max(((g.proved ?? e.year) - e.from) / span * (w - step), (x[i - 1] ?? -step) + step); });
  for (let i = n - 1, most = w - step; i >= 0; i -= 1, most -= step) x[i] = Math.max(0, Math.min(x[i]!, most));
  const high = 190; const rise = n > 1 ? 70 / (n - 1) : 0;
  return h('div.climb', { style: `height:${high}px` },
    ...goals.map((g, i) => focusable(h('div', { class: `goal cell${g.proved === null ? ' open' : ''}${on === `goal:${g.id}` ? ' on' : ''}`, style: `left:${fixed(x[i]!)}px;top:${fixed((n - 1 - i) * rise)}px;width:${step - 8}px` },
      clock(g, 25), h('b', null, g.proved === null ? 'not proved' : g.proved === e.year ? `${g.proved}, just now` : String(g.proved)), h('span', null, g.name)),
    { id: `goal:${g.id}`, x: i, y: 0, hint: `${g.name}. ${g.proved === null ? `Held ${real(g.held)} of the ${real(g.needed)} years it must hold.` : `Proved in ${g.proved}, and it has held for ${real(g.held)} years.`}` })));
}

/** Ten people, first as they were and then as they are. */
function ten(pair: readonly [number | null, number | null] | undefined): VNode {
  const [was, is] = pair ?? [null, null];
  if (is === null || !Number.isFinite(is)) return h('td.none', null, 'not counted');
  const row = (n: number | null, cls: string): VNode => h('span', { class: `tenrow ${cls}` }, ...Array.from({ length: 10 }, (_, i) => h('i', { class: n !== null && i < Math.round(n) ? 'has' : '' }, '')));
  const worse = was !== null && is < was;
  return h('td', { class: worse ? 'worse' : '' }, h('div.tens', null, h('div', null, row(was, 'was'), row(is, 'is')), h('b', null, `${Math.round(real(is))}`, worse ? h('small', null, 'worse') : null)));
}

export const worseIn = (g: GroupLife): string[] => Object.entries(g.life).filter(([, [was, is]]) => was !== null && is !== null && is < was).map(([k]) => k);

export function endingView(e: Ending, on: string | null, w: number): VNode {
  const room = w - 112;
  return h('section.camp.endview', { key: 'ending', class: e.came },
    h('header', null, h('h1', null, e.title)),
    climb(e, room, on),
    h('table.lives', null,
      h('thead', null, h('tr', null, h('th', null, h('span.lifekey', null, h('i.was', null, ''), ' 2030', h('i.is', null, ''), ` ${e.year}`)), h('th', null, 'Hours of work a day'), ...e.measures.map((x) => h('th', null, x.name)))),
      h('tbody', null, ...e.groups.map((g, n) => {
        const [was, is] = [workOf(g.day.then), workOf(g.day.now)];
        const worse = worseIn(g).map((id) => e.measures.find((x) => x.id === id)?.name.toLowerCase() ?? id);
        return h('tr', { class: on === `life:${g.id}` ? 'on' : '' },
          focusable(h('th', { class: `cell${on === `life:${g.id}` ? ' on' : ''}` }, h('b', null, g.name), h('small', null, g.place)), { id: `life:${g.id}`, x: 0, y: n + 1, hint: `${g.name}, ${g.place}. ${hrs(was)} hours of work a day in 2030, ${hrs(is)} now. ${worse.length > 0 ? `Worse than in 2030: ${worse.join(', ')}.` : 'Nothing is worse than in 2030.'}` }),
          h('td.dayin', { class: is > was ? 'worse' : '' }, h('div.tens', null, smallDay({ id: g.id, name: g.name, place: g.place, at: [0, 0], year: e.year, days: [g.day] }, 'wedge', 28), h('span', null, h('s', null, hrs(was)), h('b', null, g.day.now ? hrs(is) : 'not counted')))),
          ...e.measures.map((x) => ten(g.life[x.id])));
      }))),
    h('footer', null, h('p', null, 'Ten squares stand for ten people. A filled square is a person who has it.'),
      focusable(h('div', { class: `go cell${on === 'goon' ? ' on' : ''}`, role: 'button' }, 'Keep playing this world'), { id: 'goon', x: 0, y: 90, hint: e.came === 'won' ? 'This result is recorded. Nothing you do from here on can undo it.' : 'This result is recorded as it is. You can keep playing.' })));
}
