// Moving a plant: one decision on the map. Four lines to set, and everything
// they change is drawn: the town, the train, the time nobody works it, and four answers.
import { focusable, h, type Kid, type VNode } from '../vnode';
import { at, glyph, stamp } from './ink';
import { mapOf } from './ground';
import { linkLines, path, through } from './trace';
import { SLOTS, type Choice, type Look, type Move, type Slot, type Voice } from './types';

const ASKS: Record<Slot, string> = { from: 'Whose works goes', to: 'Who gets it', crew: 'Whose crew moves it', ask: 'The town that loses it' };

/** Turns one line by some steps, round and round. A line with no options stays as it is. */
export function turn(m: Move, slot: Slot, steps: number): Choice {
  const all = m.options[slot];
  if (all.length === 0) return m.choice;
  const now = Math.max(0, all.findIndex((o) => o.id === m.choice[slot]));
  return { ...m.choice, [slot]: all[(((now + steps) % all.length) + all.length) % all.length]!.id };
}
/** Rounds in which nobody works it. */
export const idle = (m: Move): number => (m.result ? m.result.down + m.result.carry + m.result.up : 0);

/** A row of houses and a works beside them. Lit windows mean there is work to stay for. */
function town(hall: 'gone' | 'runs' | 'idle', shop: 'nothing' | 'promise' | 'shop' | null, lit: number): VNode {
  const house = (x: number, n: number): VNode[] => [h('path.wall', { d: `M${x} 58V36l9 -8l9 8v22z` }), h('rect', { class: n < lit ? 'window lit' : 'window', x: x + 6, y: 42, width: 6, height: 7 })];
  const roof = 'M4 58V26l14 -10v10l14 -10v10l14 -10v10l14 -10v42z';
  return h('svg', { class: 'town', width: 190, height: 62, viewBox: '0 0 190 62', 'aria-hidden': 'true' },
    h('path', { class: `hall ${hall}`, d: roof }),
    hall !== 'gone' ? h('path.chimney', { d: 'M66 58V4h7v54z' }) : null,
    // Machines nobody knows stand there in outline.
    ...(hall !== 'gone' ? [stamp('machine', 12, 34, 20, 'inside'), stamp('machine', 36, 34, 20, hall === 'runs' ? 'inside' : 'absent')] : []),
    ...[0, 1, 2, 3].flatMap((n) => house(82 + n * 21, n)),
    shop === 'shop' ? h('g', null, h('path.shop', { d: 'M12 58V38h40v20z' }), h('path.door', { d: 'M28 58V46h9v12z' })) : null,
    h('path.floor', { d: 'M0 59.500H190' }));
}

/** The train: a wagon for each load of machines, then the people who know them, or their empty places. */
function train(loads: number, along: number): VNode {
  const wagons = Math.max(0, Math.min(8, Math.round(loads)));
  const w = 34 + wagons * 30 + 66;
  return h('svg', { class: 'train', width: w, height: 38, viewBox: `0 0 ${w} 38`, 'aria-hidden': 'true' },
    h('path.engine', { d: 'M2 28V14h12V6h16v22z' }),
    ...Array.from({ length: wagons }, (_, i) => [h('path.wagon', { d: `M${34 + i * 30} 28v-5h27v5z` }), stamp('machine', 38 + i * 30, 3, 20, 'load')]).flat(),
    h('path.coach', { d: `M${34 + wagons * 30} 28V6h62v22z` }),
    ...[0, 1, 2, 3, 4].map((i) => stamp('person', 36 + wagons * 30 + i * 12, 9, 13, i < Math.round(along / 2) ? 'aboard' : 'absent')),
    h('path.wheels', { d: `M6 33H${w - 4}` }));
}

const MOOD = { with: 'With you', unsure: 'Not sure', against: 'Against' } as const;
const voice = (v: Voice, cls = ''): VNode => h('div', { class: `voice is-${v.mood} ${cls}` }, h('small', null, v.who, h('b', null, MOOD[v.mood])), h('p', null, v.says));

/** The rounds from the first bolt to full work. Hatched is nobody at work, half filled is a crew that is learning. */
function rounds(m: Move): Kid {
  const r = m.result;
  if (!r) return h('p.empty', null, 'This cannot be moved that way.');
  const part = (name: string, n: number, cls: string): VNode | null => (n > 0 ? h('li', { class: cls, style: `flex:${n}` }, h('span.boxes', null, ...Array.from({ length: Math.round(n) }, () => h('i', null, ''))), h('small', null, name)) : null);
  return h('ol.rounds', { class: m.sent ? 'begun' : '' }, part('take down', r.down, 'idle'), part('carry', r.carry, 'idle'), part('put up', r.up, 'idle'), part('learning', r.learn, 'learning'), h('li.full', null, h('span.boxes', null, h('i', null, '')), h('small', null, 'full')));
}

export function plantView(m: Move, { on, ground }: Look): VNode {
  const [a, b] = [m.places[m.choice.from], m.places[m.choice.to]];
  const r = m.result;
  const legs = r?.way.map((l) => ({ by: l.by, points: through(l.places.map((p) => ground.at(p))) })) ?? [];
  const way = legs.flatMap((l) => l.points);
  const asked = m.choice.ask !== 'no';
  const passed = m.options.to.filter((o) => o.id !== m.choice.to).map((o) => m.places[o.id]).find((p) => p !== undefined);
  const stand = (p: { at: readonly [number, number] } | undefined): string => { const [x, y] = p ? ground.at(p.at) : [0, 0]; return at(x, y); };
  // Sent, the train stands at the town it leaves.
  const mid = way[Math.floor(way.length * (m.sent ? 0.3 : 0.5))];
  return h('section.camp.plantview', { key: 'plant' },
    mapOf(ground,
      ...legs.map((l) => h('path.bed', { d: path(l.points) })), ...legs.flatMap((l) => linkLines(l.by, l.points)),
      ...m.options.from.map((o) => m.places[o.id]).filter((p) => p !== undefined && p !== a).map((p) => { const [x, y] = ground.at(p!.at); return h('g', null, h('rect.spot.other', { x: x - 6, y: y - 6, width: 12, height: 12 }), h('text.placename', { x: x + 12, y: y + 5 }, p!.name)); }),
      ...[a, b, passed].filter((p) => p !== undefined).map((p) => { const [x, y] = ground.at(p!.at); return h('rect.spot', { x: x - 7, y: y - 7, width: 14, height: 14 }); })),
    a && r ? h('div.site.giver', { style: stand(a) }, h('h3', null, a.name, h('small', null, m.sent ? 'taking it down' : 'afterwards')), h('div.scene', null, town('gone', r.left, r.left === 'shop' ? 4 : r.left === 'promise' ? 2 : 0)), voice(r.town), voice(r.crew, 'second')) : null,
    b && r ? h('div.site.taker', { style: stand(b) }, h('h3', null, b.name, h('small', null, m.sent ? 'waiting for it' : 'afterwards')), h('div.scene', null, town(r.along >= 5 ? 'runs' : 'idle', null, 4)), voice(r.host)) : null,
    passed && r ? h('div.site.passed', { style: stand(passed) }, h('h3', null, passed.name, h('small', null, 'not chosen')), voice(r.passed)) : null,
    mid && r ? h('div.moving', { style: at(mid[0], mid[1]) }, train(r.loads, r.along), h('small', null, r.along >= 5 ? 'Its best crew goes along' : r.along > 0 ? 'A few of its crew go along' : 'Machines, and nobody who knows them')) : null,
    h('div.decide', null,
      h('div.lines', null, ...SLOTS.map((s, n) => {
        const o = m.options[s].find((x) => x.id === m.choice[s]);
        return focusable(h('div', { class: `line cell${s === 'ask' ? ' asking' : ''}${on === `slot:${s}` ? ' on' : ''}`, 'aria-disabled': m.sent }, h('small', null, ASKS[s]), h('b', null, h('i', { 'data-step': -1 }, '\u2039'), h('span', null, o?.name ?? 'Nobody'), h('i', { 'data-step': 1 }, '\u203a')), h('span.note', null, o?.note ?? '')),
          { id: `slot:${s}`, x: n, y: 0, hint: `${ASKS[s]}: ${o?.name ?? 'nobody'}. ${o?.note ?? ''}` });
      })),
      h('div.price', null,
        h('div.when', null, h('h4', null, h('b', null, String(idle(m))), idle(m) === 1 ? ' round with nobody at work' : ' rounds with nobody at work'), rounds(m)),
        r ? h('div.waits', null, h('h4', null, h('b', null, String(r.waits.count)), ` ${r.waits.what}`), h('span', null, ...Array.from({ length: Math.min(12, r.waits.count) }, () => glyph(r.waits.mark, 22)))) : null,
        focusable(h('div', { class: `send cell${on === 'send' ? ' on' : ''}${m.sent ? ' done' : ''}${r ? '' : ' no'}`, role: 'button' }, m.sent ? 'Call it back' : asked ? 'Put it to them' : 'Send the order'), { id: 'send', x: 3, y: 1, hint: m.sent ? 'Nothing has been taken down yet. You can still call it back this round.' : asked ? 'The town votes first. The rounds shown count from its yes.' : 'The crews begin this round. The town hears of it from them.' }))));
}
