// Where the freed hours went: one block for each hour a week, laid down under
// what it was used for. A group with nothing under governing has an empty chair.
import { focusable, h, type VNode } from '../vnode';
import { at, glyph, hourWord, hrs, real, USE_NAME } from './ink';
import { mapOf } from './ground';
import { USES, type GroupHours, type Look, type RegionHours, type Use } from './types';

export const freedOf = (g: GroupHours): number => g.freed.reduce((n, f) => n + real(f.hours), 0);
export const usedOf = (g: GroupHours, use: Use): number => real(g.to?.[use]);
/** Hours that were freed and that nobody can place. Below nothing when more was used than came free. */
export const unplaced = (g: GroupHours): number => freedOf(g) - USES.reduce((n, u) => n + usedOf(g, u), 0);
/** Whether anyone in the group has time to sit on a council, and so to recall one. */
export const canRecall = (g: GroupHours): boolean | null => (g.to === null ? null : usedOf(g, 'governing') > 0);

/** Past this the blocks can no longer be counted at a glance, and a figure takes over. */
const MOST = 8;
function blocks(use: Use, hours: number): VNode {
  const n = Math.ceil(hours - 0.001);
  const shown = Math.min(n, MOST);
  return h('span.blocks', { 'aria-hidden': 'true' }, ...Array.from({ length: shown }, (_, i) => {
    const part = i === n - 1 && hours % 1 > 0.001 ? hours % 1 : 1;
    return h('i', { class: `block u-${use}`, style: part < 1 ? `clip-path:inset(0 ${Math.round((1 - part) * 100)}% 0 0)` : '' }, glyph(use, 28));
  }), null);
}

export function regionSays(r: RegionHours): string {
  const silent = r.groups.filter((g) => canRecall(g) === false).length;
  if (r.groups.length === 0) return 'Nobody has been counted here yet';
  if (silent === 0) return r.groups.some((g) => canRecall(g) === null) ? 'Some groups have not been counted' : 'Every group has time to govern';
  return silent === r.groups.length ? 'No group here has time to govern' : `${silent} of ${r.groups.length} groups ${silent === 1 ? 'has' : 'have'} no time to govern`;
}

export function hoursView(r: RegionHours, { on, ground }: Look): VNode {
  const width = Math.round(Math.min(960, ground.w * 0.67));
  const bad = r.groups.some((g) => canRecall(g) === false);
  return h('section.camp.hoursview', { key: 'hours' },
    mapOf(ground),
    ...r.groups.map((g, n) => {
      const [x, y] = ground.at(g.at);
      return h('div', { class: `letter${canRecall(g) === false ? ' silent' : ''}${on === `group:${g.id}` ? ' on' : ''}`, style: at(x, y) }, h('i', null, 'ABCDEFGHIJ'[n] ?? ''), on === `group:${g.id}` ? h('span', null, g.name) : null);
    }),
    h('div.sheetlet', { style: `width:${width}px` },
      h('header', null, h('h2', { class: bad ? 'bad' : '' }, regionSays(r)), h('p', null, `${r.region}. Hours that came free, ${r.from} to ${r.until}. A block is one hour a week for each person.`)),
      h('div.useline.top', { 'aria-hidden': 'true' }, h('span', null, ''), ...USES.map((u) => h('b', null, USE_NAME[u]))),
      h('ul.uses', null, ...r.groups.map((g, n) => {
        const total = freedOf(g);
        const left = unplaced(g);
        const recall = canRecall(g);
        const from = g.freed.filter((f) => real(f.hours) > 0).map((f) => `${f.what} ${hrs(f.hours)}`).join(', ');
        const hint = recall === null ? `${g.name}: nobody has reported where the hours went.` : `${g.name}: ${total === 0 ? 'no hour came free' : `${hrs(total)} ${hourWord(total)} a week came free. ${from}`}. ${recall ? 'They sit on the council and can recall it.' : 'Nobody has time for the council, so they cannot recall it.'}`;
        return focusable(h('li', { class: `useline cell${recall === false ? ' silent' : ''}${on === `group:${g.id}` ? ' on' : ''}` },
          h('div.whose', null, h('i', null, 'ABCDEFGHIJ'[n] ?? ''), h('b', null, g.name), h('span', null, total === 0 ? 'no hour came free' : h('em', null, `${hrs(total)} ${hourWord(total)} free`))),
          ...(g.to === null ? [h('p.unknown', null, 'Not reported')] : USES.map((u) => {
            const used = usedOf(g, u);
            if (u === 'governing' && used === 0) return h('div.use.empty', null, h('span.chair', null, glyph('governing', 60)), h('b', null, 'Cannot recall anyone'));
            return h('div', { class: `use${used === 0 ? ' none' : ''}` }, used === 0 ? h('span.nought', null, 'none') : [blocks(u, used), used % 1 > 0.01 || used > MOST ? h('b', null, hrs(used)) : null]);
          })),
          Math.abs(left) >= 0.25 && g.to !== null ? h('p.left', null, left > 0 ? `${hrs(left)} ${hourWord(left)} not accounted for` : `${hrs(-left)} ${hourWord(-left)} more used than came free`) : null),
        { id: `group:${g.id}`, x: 0, y: n, hint });
      }))));
}
