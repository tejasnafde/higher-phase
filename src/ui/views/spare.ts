// Grain that nobody here needs: how much goes on to other cities, and how far
// the store for a bad round is kept filled. Two figures, and what they come to.
import type { Fixed } from '../../shared/fixed';
import { spareOutlook } from '../../shared/forecast';
import { planned } from '../look';
import type { Game, Model } from '../model';
import { amount } from '../controls';
import { h, type VNode } from '../vnode';
import { cap, fig, pathName, peopleFed, plural, regionName, serviceName, siteName, uncap } from '../words';
import { lay, stepped } from './parts';
import { fact, part, trouble } from './sides';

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
    ? amount([h('b', null, label), h('small', null, value)], fig(plan[to]), {
      id: `spare:${to}`, x: 0, y: y + k * 0.1, hint,
      adjust: (mm, by, large) => lay(mm, env, { type: 'setSpare', to, amount: stepped(plan[to], by, large, 0.25, 1, 0, most) }, 'In your draft: where the spare grain goes.'),
    }, on, to === 'cities' ? 'out' : 'store')
    : fact(to === 'cities' ? 'out' : 'store', [h('b', null, label), ' ', h('small', null, value)], fig(plan[to])));
  const lacks = Math.max(0, x.need - x.sent - x.planned) as Fixed;
  const free = Math.max(0, x.slots - x.trains) as Fixed;
  return [
    part('Spare grain', 'spare'),
    dial('cities', 'Sent to other cities', 'loads a round', `Their own crews and trains collect it by ${line}. It costs you no shifts.`, x.slots, 0),
    fact('meals', `${cap(peopleFed(env, (x.sent + x.planned) as Fixed))} in other cities fed for a year, of ${peopleFed(env, x.need)}`),
    lacks > 0 ? trouble(`${cap(peopleFed(env, lacks))} there would go without`) : null,
    plan.cities > 0 ? fact(plan.cities > free ? 'warn' : 'freight', x.trains > 0 ? `slots on ${line}. Trains for ${city} go first and take ${fig(x.trains)}` : `slots on ${line}`, `${fig(plan.cities)} of ${fig(x.slots)}`, plan.cities > free ? 'warn' : '') : null,
    dial('store', `Kept for ${city}`, `of ${fig(def.store.holds)} loads, ${store}`, `What is missing goes there on the ${uncap(serviceName(env, def.store.service))}, with the slots and crews left over once the grain for meals is loaded.`, def.store.holds, 1),
    storeLine(env, x.held, x.eaten),
    h('p.small', null, 'How much other cities need is invented for this scenario.'),
  ].filter((v): v is VNode => v !== null);
}

/** What the store comes to in weeks of eating. */
function storeLine(env: Game, held: Fixed, eaten: Fixed): VNode {
  const def = env.scenario.spare!;
  const city = regionName(env, env.scenario.sites[def.store.site]!.region);
  const weeks = eaten > 0 ? Math.round((held * WEEKS) / env.scenario.length.roundsPerYear / eaten) : 0;
  return held === 0 ? trouble(`The store is empty. ${city} has no reserve for a bad round`)
    : fact('store', `${city} can eat for ${plural(weeks, 'week')} from it. It opens by itself when a kitchen runs out`, fig(held));
}
/** The same line on the panel of the store itself. */
export function storeStands(env: Game, m: Model): VNode[] {
  const x = spareOutlook(env.scenario, planned(env, m));
  return x ? [storeLine(env, x.held, x.eaten)] : [];
}
