// Grain that nobody here needs: how much goes on to other cities, and how far
// the store for a bad round is kept filled. Two figures, and what they come to.
import type { Fixed } from '../../shared/fixed';
import { spareOutlook } from '../../shared/forecast';
import { planned } from '../look';
import type { Game, Model } from '../model';
import { h, type VNode } from '../vnode';
import { cap, fig, goodName, pathName, peopleFed, plural, regionName, serviceName, siteName, uncap } from '../words';
import { lay, setting, stepped } from './parts';

const WEEKS = 52;

/** The choice, which its council makes and everybody can read. */
export function spareChoice(env: Game, m: Model, y: number, on: string | null): VNode[] {
  const { scenario, state } = env;
  const def = scenario.spare;
  const w = planned(env, m);
  const x = spareOutlook(scenario, w);
  if (!def || !x || !w.planned.spare) return [];
  const plan = w.planned.spare;
  const own = state.regions[scenario.sites[def.from]!.region]!.seat === env.seat;
  const city = regionName(env, scenario.sites[def.store.site]!.region);
  const store = siteName(env, def.store.site);
  const line = uncap(pathName(env, def.path));
  const dial = (to: 'cities' | 'store', label: string, value: string, hint: string, most: Fixed, k: number): VNode => (own
    ? setting(label, value, {
      id: `spare:${to}`, x: 0, y: y + k * 0.1, hint,
      adjust: (mm, by, large) => lay(mm, env, { type: 'setSpare', to, amount: stepped(plan[to], by, large, 0.25, 1, 0, most) }, 'In your draft: where the spare grain goes.'),
    }, on, plan[to] !== state.planned.spare![to] ? '.changed' : '')
    : h('p', null, `${label}: ${value}`));
  const lacks = Math.max(0, x.need - x.sent - x.planned) as Fixed;
  const free = Math.max(0, x.slots - x.trains) as Fixed;
  return [
    h('h4', null, 'Spare grain: send it to other cities, or store it'),
    dial('cities', 'Sent to other cities', `${fig(plan.cities)} loads a round`, `Their own crews and trains collect it by ${line}. It costs you no shifts.`, x.slots, 0),
    h('p', null, `${cap(peopleFed(env, x.sent))} fed for a year so far, and ${peopleFed(env, (x.sent + x.planned) as Fixed)} by the end if the grain is there each round. They need food for ${peopleFed(env, x.need)}, or ${fig(x.need)} loads.`),
    lacks > 0 ? h('p.warn', null, `With this plan ${peopleFed(env, lacks)} in other cities would go without.`) : null,
    plan.cities > 0 ? h(plan.cities > free ? 'p.warn' : 'p', null, `It takes ${fig(plan.cities)} of the ${fig(x.slots)} slots on ${line}. ${x.trains > 0 ? `Trains for ${city} take ${fig(x.trains)} in this round, and they go first.` : `That is also the way round for grain trains to ${city} when the main line is shut.`}`) : null,
    dial('store', `Kept for ${city}`, `${store} filled to ${fig(plan.store)} of ${fig(def.store.holds)} loads`, `What is missing goes there on the ${uncap(serviceName(env, def.store.service))}, with the slots and crews left over once the grain for meals is loaded.`, def.store.holds, 1),
    storeLine(env, x.held, x.eaten),
    h('p.note', null, 'Both use grain left at the grain market, wheat included, after the trains have taken what is ordered. How much other cities need is invented for this scenario.'),
  ].filter((v): v is VNode => v !== null);
}

/** What the store comes to in weeks of eating. */
function storeLine(env: Game, held: Fixed, eaten: Fixed): VNode {
  const def = env.scenario.spare!;
  const city = regionName(env, env.scenario.sites[def.store.site]!.region);
  const weeks = eaten > 0 ? Math.round((held * WEEKS) / env.scenario.length.roundsPerYear / eaten) : 0;
  return held === 0 ? h('p.warn', null, `The store is empty. ${city} has no reserve for a bad round.`)
    : h('p', null, `It has ${fig(held)} now: ${city} can eat for ${plural(weeks, 'week')} from it. It is opened automatically when a kitchen would run out of ${uncap(goodName(env, def.good))}, and must then be filled again.`);
}
/** The same line on the panel of the store itself. */
export function storeStands(env: Game, m: Model): VNode[] {
  const x = spareOutlook(env.scenario, planned(env, m));
  return x ? [storeLine(env, x.held, x.eaten)] : [];
}
