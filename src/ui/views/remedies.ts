// A way out of a shortage as a plate: its picture, what it is and where, the
// number it changes as it is and as it would be, and what it costs.
import { loadingOf, stretchSlots } from '../../shared/ground';
import { sum, type Fixed } from '../../shared/fixed';
import type { GroundId } from '../../shared/ids';
import type { Remedy, ShortageCard } from '../../shared/state';
import { becomes, press } from '../controls';
import { planned } from '../look';
import type { Game, Model } from '../model';
import { goodSign, sign, type Sign } from '../pictograms';
import { remedySign } from '../signs';
import { h, type VNode } from '../vnode';
import { buildingName, fig, goodName, goods, groupName, projectName, regionName, remedyLine, roundName, seatName, siteName, stretchName, techniqueName, uncap, unitOf } from '../words';
import { remedy } from './plan';

/** More of something where how much there is now is not one number. */
const plus = (what: Sign, much: string, word: string): VNode => h('span.becomes', null, sign(what), h('b', null, much), h('span.small', null, word));

interface Told { name: string; where: string | null; change: VNode | null; costs: [Sign, string] | null }
function told(env: Game, m: Model, r: Remedy): Told {
  const s = env.scenario;
  const w = planned(env, m);
  const ready = (round: number): [Sign, string] => ['round', `Ready ${roundName(s.length, round)}`];
  const unit = (good: number, v: Fixed): string => unitOf(env, good as never, v);
  switch (r.kind) {
    case 'cutUse': {
      const now = (w.planned.finalUses.find((u) => u.region === r.region && u.good === r.good)?.perRound ?? 0) as Fixed;
      return { name: `Give less ${uncap(goodName(env, r.good))}`, where: regionName(env, r.region), change: becomes(goodSign(s, r.good), fig(now), fig(Math.max(0, now - r.by) as Fixed), 'a round', true), costs: ['warn', 'People go without'] };
    }
    case 'switchTechnique': return { name: techniqueName(env, r.technique), where: siteName(env, r.site), change: null, costs: ready(r.readyRound) };
    case 'fitKit': return { name: techniqueName(env, r.technique), where: siteName(env, r.site), change: plus('kit', '1', 'kit'), costs: ready(r.readyRound) };
    case 'drawReserve': {
      const now = (w.sites[r.site]!.reserves.find((x) => x.good === r.good)?.amount ?? 0) as Fixed;
      return { name: 'Use the reserve', where: siteName(env, r.site), change: becomes(goodSign(s, r.good), fig(now), fig(Math.max(0, now - r.amount) as Fixed), 'kept'), costs: r.costsLater.length === 0 ? null : ['warn', `${r.costsLater.map((q) => goods(env, q.amount, q.good)).join(', ')} less later`] };
    }
    case 'askSeat': return { name: `Ask ${seatName(env, r.seat)}`, where: null, change: plus(goodSign(s, r.good), `+${fig(r.amount)}`, unit(r.good, r.amount)), costs: ['signature', 'They decide'] };
    case 'lengthenWeek': return { name: 'Work more', where: groupName(env, r.group), change: plus('shifts', `+${fig(r.shifts)}`, 'shifts a week'), costs: null };
    case 'build': {
      const ground = s.map?.grounds.find((g) => g.region === r.region)?.id ?? 0;
      const effects = s.map!.buildingTypes[r.building]!.uses[0]?.effects ?? [];
      const loads = sum(effects.map((e) => (e.kind === 'loading' ? e.slots : 0) as Fixed));
      const freed = sum(effects.map((e) => (e.kind === 'relieves' ? e.shifts : 0) as Fixed));
      const can = w.works ? loadingOf(s, w.works, ground as GroundId) : (0 as Fixed);
      return { name: `Build: ${uncap(buildingName(env, r.building))}`, where: regionName(env, r.region), change: loads > 0 ? becomes('freight', fig(can), fig((can + loads) as Fixed), 'loads') : freed > 0 ? plus('home', `\u2212${fig(freed)}`, 'shifts') : null, costs: ready(r.readyRound) };
    }
    case 'lineWork': {
      const now = w.works!.stretches[r.stretch]!;
      const def = s.map!.stretches[r.stretch]!;
      const { kind, name } = s.map!.lineWorks[r.work]!;
      const then = kind === 'loop' ? { ...now, loops: now.loops + 1 } : kind === 'secondTrack' ? { ...now, tracks: 2 as const } : kind === 'repair' ? { ...now, damage: 0 as Fixed } : now;
      const [a, b] = [stretchSlots(def, now), stretchSlots(def, then)];
      return { name, where: stretchName(env, r.stretch), change: a === b ? null : becomes('freight', fig(a), fig(b), 'loads'), costs: ready(r.readyRound) };
    }
    case 'staffProject': return { name: 'More crews', where: projectName({ ...env, state: w }, r.project), change: plus('shifts', `+${fig(r.shifts)}`, 'shifts a week'), costs: null };
  }
}

/** The plates of a card, two beside each other. The whole sentence is in the line at the foot. */
export function remedyTiles(env: Game, m: Model, card: ShortageCard, on: string | null, at: { x: number; y: number }, most = Infinity): VNode {
  const names = { ...env, state: planned(env, m) };
  return h('div.tiles', null, h('div', null, ...card.remedies.slice(0, most).map((r, n) => {
    const t = told(env, m, r);
    const line = remedyLine(names, r);
    return press([h('b', null, t.name), t.where ? h('small', null, t.where) : null, t.change, t.costs ? h('span.costs', null, h('span', null, sign(t.costs[0]), t.costs[1])) : null],
      { id: `remedy:${n}`, x: at.x + (n % 2) * 10, y: at.y + Math.floor(n / 2), hint: `${line.what}. ${line.cost}.`, confirm: (mm) => remedy(mm, env, card, n) }, on, { sign: remedySign(env.scenario, r), kind: 'tile' });
  })));
}
