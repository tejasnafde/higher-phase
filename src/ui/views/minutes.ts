// The minutes: every decision with its picture, whose it is and what it was.
// What each line says is worded in menus.ts, which the end of the game shares.
import type { MinuteEntry } from '../../shared/state';
import type { Game } from '../model';
import { buildingSign, sign, type Sign } from '../pictograms';
import { orderSign, seatSign } from '../signs';
import { h, type VNode } from '../vnode';
import { cap, roundName, seatName } from '../words';
import { minuteLine } from './menus';
import { proposalLines } from './panels';
import { caption, cell } from './parts';
import { part } from './sides';

function minuteSign(env: Game, e: MinuteEntry): Sign {
  const w = e.what;
  switch (w.kind) {
    case 'orderAdopted': case 'orderChanged': case 'orderEnded': { const o = env.state.orders.find((x) => x.id === w.order); return o ? orderSign(env.scenario, o) : 'freight'; }
    case 'draftAdopted': case 'draftFell': return 'people';
    case 'pledgeMade': case 'pledgeReleased': return 'signature';
    case 'pledgeKept': case 'exoneration': case 'returned': return 'tick';
    case 'workBegun': case 'workFinished': case 'workGivenUp': {
      const t = w.work.kind === 'building' ? w.work.type : null;
      return w.kind === 'workGivenUp' ? 'stopped' : t === null ? w.work.kind === 'line' ? 'rail' : 'down' : buildingSign(env.scenario, t);
    }
    case 'pledgeMissed': case 'powerNotRetired': case 'settlementBroken': case 'withdrew': case 'crisisOpened': case 'deaths': return 'warn';
    case 'powerInvoked': case 'powerRetired': case 'forceRaised': case 'forceRetired': case 'ruling': return 'order';
    case 'goodFreed': return 'out';
    default: return 'minutes';
  }
}

export function minutesSheet(env: Game, on: string | null): VNode {
  const entries = [...env.state.minutes].reverse();
  const open = env.state.proposals.filter((p) => p.status === 'open');
  let round = -1;
  return h('section.sheet.minutes', { key: 'minutes' }, h('div.main', null, caption('The minutes', 'Every decision, newest first. Entries are never changed.'),
    entries.length === 0 ? h('p.plain', null, 'Nothing has been decided yet.') : h('div.scroll', null, h('dl.entries', null, ...entries.flatMap((e, n) => {
      const first = e.round !== round; round = e.round;
      return [first ? h('dt', null, cap(roundName(env.scenario.length, e.round))) : null,
        cell('dd', null, { id: `entry:${n}`, x: 0, y: 100 + n }, on, sign(minuteSign(env, e)), h('b', null, e.seat === null ? 'The Congress' : seatName(env, e.seat)), h('span', null, minuteLine(env, e)))].filter((x) => x !== null);
    })))),
  h('aside.dock', null, part('Promises, by delegation', null), h('table.trust', null,
    h('thead', null, h('tr', null, h('th', null, ''), h('th.n', null, sign('tick'), 'Kept'), h('th.n', null, sign('warn'), 'Broken'), h('th.n', null, sign('back'), 'Made good'))),
    h('tbody', null, ...env.state.seats.map((s) => h('tr', null, h('th', null, sign(seatSign(env.scenario, s.id)), h('span', null, seatName(env, s.id))), ...(['kept', 'broken', 'madeGood'] as const).map((k) => h('td.n', null, String(s.trust.reduce((a, t) => a + t[k], 0)))))))),
  open.length > 0 ? part('Proposals waiting for an answer', null) : null, ...open.flatMap((p, n) => proposalLines(env, p.id, 100 + n, on))));
}
