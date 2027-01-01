// The row of tabs under the strip: one for each full table, in sight on the map
// and on every table. The same tab or key that opens a table puts it away again.
import type { Scenario } from '../../shared/scenario';
import { weeksOver } from '../../shared/opening';
import { press } from '../controls';
import { cards, localRegions, planned, setsTrains } from '../look';
import { go, looking, SHEETS, type Env, type Game, type Model, type Result, type Sheet } from '../model';
import { sign, type Sign } from '../pictograms';
import { h, type VNode } from '../vnode';
import { plural } from '../words';
import { openKits } from './kits';

const TABS: Record<Sheet, { sign: Sign; word: string; hint: string }> = {
  plan: { sign: 'plan', word: 'Plan', hint: 'What is made, used and kept in each round of the year.' },
  timetable: { sign: 'timetable', word: 'Trains', hint: 'When each train runs and what it carries.' },
  weeks: { sign: 'shifts', word: 'Weeks', hint: 'How long everybody works, paid and unpaid.' },
  kits: { sign: 'kit', word: 'Kits', hint: 'Where the machine kits go.' },
  congress: { sign: 'people', word: 'Congress', hint: 'Promises, appeals and votes.' },
  minutes: { sign: 'minutes', word: 'Minutes', hint: 'Every decision, and who made it.' },
};
/** Tables that leave a part of the map in sight beside them. */
export const BESIDE: readonly Sheet[] = ['minutes'];

/** What waits on a table, as a number and in words; nothing where nothing does. */
export function waiting(env: Game, m: Model, tab: Sheet): { count: number; words: string } | null {
  const say = (count: number, words: string): { count: number; words: string } | null => (count > 0 ? { count, words } : null);
  const own = localRegions(env);
  if (env.seat === null || env.state.end) return null;
  switch (tab) {
    case 'plan': { const n = cards(env, m).filter((c) => own.includes(c.region)).length; return say(n, `${plural(n, 'shortage')} in your district.`); }
    case 'timetable': { const n = setsTrains(env) ? env.state.services.reduce((a, s) => a + (s.asks ?? []).filter((x) => x.answer === undefined).length, 0) : 0; return say(n, `${plural(n, 'request')} to answer.`); }
    case 'weeks': { const s: Scenario = env.scenario; const n = weeksOver(s, planned(env, m).groups).filter((x) => own.includes(s.groups[x.group]!.region)).length; return say(n, `${plural(n, 'week')} too long to win with.`); }
    case 'kits': { const n = openKits(env, planned(env, m).orders).filter((o) => o.giver === env.seat && o.terms.kind === 'kit' && o.terms.site === null).length; return say(n, `${plural(n, 'kit')} without a place.`); }
    case 'congress': { const c = env.state.congress; const n = c && (c.stage === 'draftVote' || c.stage === 'finalVote') && env.state.seats[env.seat]!.readyStage !== env.state.clock.stage ? 1 : 0; return say(n, 'A vote is open.'); }
    case 'minutes': return null;
  }
}

/** Opens a table, or puts it away when it is the one that is open. */
export function turnTo(env: Env, m: Model, tab: Sheet): Result {
  if (m.screen === tab && m.panels.length === 0) return go(m, { screen: env.state?.end ? 'end' : 'map', held: null }, 'back');
  return go({ ...looking(m), panels: [], held: null }, { screen: tab, notice: null }, 'paper');
}

export function tabs(env: Game, m: Model, on: string | null): VNode {
  const turn = env.label('page');
  return h('nav.tabs', { key: 'tabs', 'aria-label': 'Full tables' }, ...SHEETS.map((s, n) => {
    const t = TABS[s];
    const w = waiting(env, m, s);
    return press([h('kbd', null, String(n + 1)), h('b', null, t.word), w ? h('i.waits', null, sign('warn'), String(w.count)) : null],
      { id: `tab:${s}`, x: n * 10, y: 1, hint: `${w ? `${w.words} ` : ''}${m.screen === s ? 'Closes this table.' : t.hint}`, confirm: (mm) => turnTo(env, mm, s) }, on, { sign: t.sign, chosen: m.screen === s, kind: 'tab' });
  }), m.screen !== 'map' && turn ? h('kbd.turns-by', null, turn) : null);
}
