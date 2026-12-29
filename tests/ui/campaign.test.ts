// The campaign's pictures: shares add up, holes in the data break nothing, and
// every cell is reached by the stick alone.
import { describe, expect, it } from 'vitest';
import { apart, dayView, hoursOf, largeDay, pieces, smallDay, workOf } from '../../src/ui/campaign/day';
import { endingView, shareHeld } from '../../src/ui/campaign/ending';
import { groundOf, highFor, regionOf } from '../../src/ui/campaign/ground';
import { canRecall, freedOf, hoursView, regionSays, unplaced } from '../../src/ui/campaign/hours';
import { hrs, sector } from '../../src/ui/campaign/ink';
import { idle, plantView, turn } from '../../src/ui/campaign/plant';
import { inOrder, linkLines, traceView } from '../../src/ui/campaign/trace';
import { KINDS, SLOTS, type Day, type GroupDay, type Look, type Move, type Trace } from '../../src/ui/campaign/types';
import { COLOURS } from '../../src/ui/colours';
import { CHOICES, days, ending, freed, move, STATES, trace } from '../../src/ui/dev/campaign-data';
import { fociOf, moveFocus, textOf, type VNode } from '../../src/ui/vnode';

const ground = groundOf([], [], [60, 20], 180, 1280, 710);
const look = (on: string | null = null): Look => ({ on, ground });
const near = groundOf([], [], [121.4, 23.4], 4.6, 320, 468);
const all = (n: VNode, pass: (v: VNode) => boolean, out: VNode[] = []): VNode[] => { if (pass(n)) out.push(n); for (const k of n.kids) if (typeof k !== 'string') all(k, pass, out); return out; };
const has = (n: VNode, name: string): number => all(n, (v) => String(v.attrs['class'] ?? '').split(' ').includes(name)).length;

/** Nothing unfinished in the words or in the drawing. */
function sound(view: VNode, where: string): void {
  const attrs = all(view, () => true).flatMap((v) => Object.values(v.attrs).map(String)).join('\n');
  expect(attrs, where).not.toMatch(/NaN|Infinity|undefined/);
  expect(textOf(view), where).not.toMatch(/NaN|Infinity|undefined|\[object|\bnull\b/);
  expect(textOf(view) + fociOf(view).map((f) => f.hint).join(), where).not.toMatch(/[\u2013\u2014\u2190-\u21ff\u2600-\u27bf]/);
}
/** From the first cell to every other, and back. */
function reached(view: VNode, where: string): void {
  const foci = fociOf(view);
  expect(new Set(foci.map((f) => f.id)).size, where).toBe(foci.length);
  for (const start of foci) {
    const seen = new Set([start.id]); const queue = [start.id];
    while (queue.length > 0) { const from = queue.pop()!; for (const d of ['up', 'down', 'left', 'right'] as const) { const to = moveFocus(foci, from, d); if (to && !seen.has(to)) { seen.add(to); queue.push(to); } } }
    expect(foci.map((f) => f.id).filter((id) => !seen.has(id)), `${where}, from ${start.id}`).toEqual([]);
  }
}

describe('every picture in every state', () => {
  for (const s of STATES) it(s, () => {
    const views: [string, (on: string | null) => VNode][] = [
      ['hours', (on) => dayView(days(s), 'malwa', 'hours', look(on))], ['wedge', (on) => dayView(days(s), 'clinic', 'wedge', look(on))],
      ['freed', (on) => hoursView(freed(s), look(on))], ['figures', (on) => hoursView(freed(s), look(on), true)], ['trace', (on) => traceView(trace(s), look(on), near)], ['trace without the inset', (on) => traceView(trace(s), look(on))],
      ['plant', (on) => plantView(move(CHOICES[s]), look(on))], ['sent', (on) => plantView(move(CHOICES[s], true), look(on))], ['ending', (on) => endingView(ending(s), on, 1280)],
    ];
    for (const [name, make] of views) {
      sound(make(null), name); reached(make(null), name);
      for (const f of fociOf(make(null))) {
        expect(f.hint, `${name} ${f.id}`).toBeTruthy();
        const view = make(f.id);
        sound(view, `${name} on ${f.id}`);
        expect(fociOf(view).map((x) => x.id), 'the focus moves nothing').toEqual(fociOf(make(null)).map((x) => x.id));
      }
    }
  });
});

describe('a day', () => {
  const group = (now: Day | null): GroupDay => ({ id: 'a', name: 'A', place: 'B', at: [10, 10], year: 2040, days: [{ who: 'women', then: null, now }] });
  it('has 24 hours in every made-up case', () => {
    for (const s of STATES) for (const g of days(s)) for (const d of g.days) for (const day of [d.then, d.now]) {
      expect(hoursOf(day, ...KINDS), `${s} ${g.id} ${d.who}`).toBeCloseTo(24, 6);
      expect(pieces(day).some((p) => p.kind === 'unknown')).toBe(false);
    }
  });
  it('fills the face whatever was reported', () => {
    for (const parts of [[], [{ kind: 'paid', hours: 8 }], [{ kind: 'paid', hours: 20 }, { kind: 'rest', hours: 10 }], [{ kind: 'paid', hours: NaN }, { kind: 'rest', hours: -3 }]] as Day['parts'][]) {
      const day = { from: 5, parts };
      expect(pieces(day).reduce((n, p) => n + p.hours, 0)).toBeCloseTo(24, 6);
      for (const how of ['hours', 'wedge'] as const) { sound(dayView([group(day)], 'a', how, look()), how); sound(largeDay(group(day), how, 800, 400, 'rest'), how); sound(smallDay(group(day), how), how); }
    }
  });
  it('says so when it does not add up', () => {
    expect(textOf(dayView([group({ from: 0, parts: [{ kind: 'paid', hours: 26 }] })], 'a', 'hours', look()))).toContain('adds up to 26 hours');
    expect(textOf(dayView([group(null)], 'a', 'wedge', look()))).toContain('Not counted');
    sound(dayView([], 'a', 'hours', look()), 'no group');
  });
  it('counts travel as work and study as free', () => {
    expect(workOf({ from: 0, parts: [{ kind: 'paid', hours: 3 }, { kind: 'travel', hours: 1 }, { kind: 'unpaid', hours: 2 }, { kind: 'study', hours: 5 }] })).toBe(6);
  });
  it('draws a whole turn, and keeps small faces off each other', () => {
    expect(sector(0, 0, 0, 10, 0, 2 * Math.PI).match(/Z/g)).toHaveLength(2);
    const laid = apart([[100, 100], [104, 110], [90, 105]], 60, 50, 400);
    for (const [i, a] of laid.entries()) for (const b of laid.slice(i + 1)) expect(Math.abs(a[1] - b[1])).toBeGreaterThanOrEqual(50);
  });
  it('writes quarters', () => { expect([0, 0.25, 6.5, 13, NaN, -2].map(hrs)).toEqual(['0', '\u00bc', '6\u00bd', '13', '0', '0']); });
});

describe('the freed hours', () => {
  it('are all placed, in every made-up case', () => { for (const s of STATES) for (const g of freed(s).groups) expect(unplaced(g), `${s} ${g.id}`).toBeCloseTo(0, 6); });
  it('leave an empty chair for each group with none for governing', () => {
    for (const s of STATES) {
      const r = freed(s); const silent = r.groups.filter((g) => canRecall(g) === false).length;
      expect(has(hoursView(r, look()), 'chair')).toBe(silent);
      expect(textOf(hoursView(r, look(), true)).split('Cannot recall anyone').length - 1).toBe(silent);
      expect(has(hoursView(r, look()), 'folk')).toBe(r.groups.length);
    }
  });
  it('are a sign on the map for each hour, and no figure', () => {
    for (const s of STATES) for (const g of freed(s).groups) {
      const view = hoursView({ ...freed(s), groups: [g] }, look());
      const signs = Object.values(g.to!).reduce((n, x) => n + Math.ceil(x), 0);
      expect(has(view, 'block') - 4, `${s} ${g.id}`).toBe(signs);
      expect(textOf(all(view, (v) => String(v.attrs['class']).startsWith('folk'))[0]!)).toBe(g.name);
    }
  });
  it('do not take a missing report for silence', () => {
    const r = { region: 'R', from: 2030, until: 2035, groups: [{ id: 'a', name: 'A', at: [0, 0] as const, freed: [], to: null }] };
    const view = hoursView(r, look());
    expect(has(view, 'chair')).toBe(0); expect(textOf(view)).toContain('not reported'); expect(regionSays(r)).toBe('Some groups have not been counted');
  });
  it('name what nobody can place, both ways', () => {
    const g = (to: number) => ({ id: 'a', name: 'A', at: [0, 0] as const, freed: [{ what: 'Tap', hours: 5 }], to: { rest: to, governing: 1 } });
    const text = (to: number): string => textOf(hoursView({ region: 'R', from: 2030, until: 2035, groups: [g(to)] }, look(), true));
    expect(freedOf(g(1))).toBe(5);
    expect(text(1)).toContain('3 hours not accounted for'); expect(text(6)).toContain('2 hours more used than came free'); expect(text(4)).not.toContain('accounted');
    sound(hoursView({ region: 'R', from: 0, until: 0, groups: [] }, look()), 'no group');
  });
});

describe('the way back', () => {
  it('starts at the shortage and ends at the act', () => {
    const order = inOrder(trace('bad')).map((s) => s.id);
    expect(order[0]).toBe('pumps'); expect(order.at(-1)).toBe('vote'); expect(order).toHaveLength(7);
  });
  it('draws each kind of link its own way', () => {
    const kinds = ['track', 'sea', 'wire', 'water', 'people', 'promise'] as const;
    const drawn = kinds.map((k) => JSON.stringify(linkLines(k, [[0, 0], [10, 3], [20, 0], [30, 9]]).map((v) => v.attrs)));
    expect(new Set(drawn).size).toBe(kinds.length);
  });
  it('bears a circle, a link to nowhere, an undated stop and no stop', () => {
    const stop = (id: string) => ({ id, title: id, at: [0, 0] as const, card: [0, 0] as const, when: null, paid: null });
    const t: Trace = { title: 'T', stops: [stop('a'), stop('b')], links: [{ effect: 'a', cause: 'b', kind: 'track', delay: '1' }, { effect: 'b', cause: 'a', kind: 'sea', delay: '1' }, { effect: 'a', cause: 'z', kind: 'wire', delay: '1' }], also: [] };
    expect(inOrder(t)).toHaveLength(2);
    sound(traceView(t, look()), 'circle'); sound(traceView({ title: 'T', stops: [], links: [], also: [{ name: 'L', what: 'w', at: [0, 0] }] }, look()), 'empty');
  });
});

describe('the enlarged part', () => {
  it('leaves every stop at its true place, on one map or the other', () => {
    for (const s of STATES) {
      const t = trace(s); const [west, south, east, north] = t.inset!;
      for (const x of t.stops) expect(x.near === true, x.id).toBe(x.at[0] > west && x.at[0] < east && x.at[1] > south && x.at[1] < north);
    }
    expect(highFor([0, 0, 10, 10], 100)).toBe(112);
  });
  it('counts a region in its own metres', () => {
    const g = regionOf({ rivers: [[0, 0, 100, 0]], canals: [], towns: [] }, [], [0, 0], 1000, 500, 400);
    expect(g.at([100, 0])).toEqual([300, 200]); expect(g.rivers).toBe('M250.0 200.0L500.0 200.0');
  });
});

describe('moving a plant', () => {
  it('turns each line round and comes back', () => {
    for (const s of SLOTS) { let m = move(CHOICES.good); for (let i = 0; i < m.options[s].length; i += 1) m = move(turn(m, s, 1)); expect(m.choice).toEqual(CHOICES.good); expect(turn(m, s, -1)[s]).not.toBe(m.choice[s]); }
  });
  it('shows what asking changes: the crew on the train, the town, the time, the answers', () => {
    const [bad, good] = [move(CHOICES.bad), move(CHOICES.good)].map((m) => plantView(m, look())) as [VNode, VNode];
    expect(has(bad, 'aboard')).toBe(0); expect(has(good, 'aboard')).toBe(5);
    expect(has(bad, 'shop')).toBe(0); expect(has(good, 'shop')).toBe(1);
    expect(has(bad, 'is-against')).toBe(4); expect(has(good, 'is-against')).toBe(0);
    const time = (m: Move): number => idle(m) + m.result!.learn;
    expect(time(move(CHOICES.bad))).toBeGreaterThan(time(move(CHOICES.good)));
  });
  it('says every line by keyboard in the order it is read, then the button', () => {
    const foci = fociOf(plantView(move(CHOICES.good), look()));
    let at = foci[0]!.id; const seen = [at];
    for (let i = 0; i < 3; i += 1) { at = moveFocus(foci, at, 'right')!; seen.push(at); }
    seen.push(moveFocus(foci, at, 'down')!);
    expect(seen).toEqual(['slot:from', 'slot:to', 'slot:crew', 'slot:ask', 'send']);
  });
  it('stands without a result or a choice', () => {
    const m = move(CHOICES.good);
    sound(plantView({ ...m, result: null }, look()), 'no result');
    const none: Move = { options: { from: [], to: [], crew: [], ask: [] }, places: {}, choice: { from: '', to: '', crew: '', ask: '' }, sent: false, result: null };
    sound(plantView(none, look()), 'nothing'); expect(turn(none, 'from', 1)).toEqual(none.choice);
  });
});

describe('the ending', () => {
  it('has nobody over four hours when it is won, and not one number for all', () => {
    const hours = days('good').flatMap((g) => g.days.map((d) => workOf(d.now)));
    for (const x of hours) expect(x).toBeLessThan(4);
    expect(new Set(hours).size).toBeGreaterThanOrEqual(3);
  });
  it('fills a clock by the years held, never past the full turn', () => {
    const g = { id: 'a', name: 'A', needed: 10, proved: null };
    expect([0, 5, 40, NaN].map((held) => shareHeld({ ...g, held }))).toEqual([0, 0.5, 1, 0]);
    expect(shareHeld({ ...g, held: 0, needed: 0 })).toBe(0);
  });
  it('names what is worse and what was not counted', () => {
    const text = textOf(endingView(ending('bad'), null, 1280));
    expect(text).toContain('worse'); expect(text).toContain('not counted'); expect(text).toContain('Keep going in this world');
    expect(textOf(endingView(ending('good'), null, 1280))).not.toContain('worse');
    sound(endingView({ came: 'won', title: 'T', from: 2030, year: 2030, goals: [], measures: [], groups: [] }, null, 1280), 'empty');
  });
});

describe('ink', () => {
  it('stands apart from its ground in the pairs the campaign adds', () => {
    const light = (hex: string): number => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
    for (const [ink, on] of [['chalk', 'soft'], ['ink', 'lamp'], ['lamp', 'ink'], ['chalk', 'sound'], ['dust', 'ink'], ['sound', 'paper'], ['red', 'paper'], ['chalk', 'red']] as const) {
      const [a, b] = [light(COLOURS[ink]), light(COLOURS[on])].sort((x, y) => y - x); expect((a! + 0.05) / (b! + 0.05), `${ink} on ${on}`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
