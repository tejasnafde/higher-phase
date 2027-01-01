// A real opening state, moved to where the controls of the owner's pages say.
import { fx } from '../../shared/fixed';
import { id, type KitId, type TechniqueId } from '../../shared/ids';
import type { Frame } from '../../shared/net';
import { openingState } from '../../shared/opening';
import { corridor, GOOD, SEAT, SITE } from '../../shared/scenarios/corridor';
import type { CongressStage, WorldState } from '../../shared/state';
import { arrange, type Arrangement } from '../world';
import type { SeatKey } from '../score/scene';

export type Place = 'title' | 'planning' | 'round' | CongressStage | 'won' | 'lost';
export interface Controls {
  place: Place;
  seat: SeatKey;
  kits: number;
  freed: number;
  shifts: number;
  /** Share of the groups that go without, in hundredths. */
  without: number;
}
export const OPENING: Controls = { place: 'round', seat: 'harbour', kits: 0, freed: 0, shifts: 0, without: 0 };

const scenario = structuredClone(corridor);
// The corridor opens with one compulsory order. A second one here lets both parts of that kind be heard.
scenario.orders.push({ ...scenario.orders[0]!, id: id(scenario.orders.length) });
const worlds = new Map<SeatKey, WorldState>();

/** The frame for these controls. One delegation's world stays one object, as it does in a game. */
export function frameOf(c: Controls): Frame | null {
  if (c.place === 'title') return null;
  const seat = SEAT[c.seat];
  let state = worlds.get(c.seat);
  if (!state) worlds.set(c.seat, (state = openingState(scenario, 1, [seat])));
  const opening = openingState(scenario, 1, [seat]);
  Object.assign(state, opening, { end: null, congress: null });
  state.clock.phase = c.place === 'planning' ? 'revision' : 'dispatch';
  state.clock.speed = 1;
  state.kits = Array.from({ length: c.kits }, (_, n) => ({
    id: id<KitId>(n), kitType: scenario.kitTypes[0]!.id, status: 'inUse', site: SITE.kitchen, technique: id<TechniqueId>(4), readyRound: 0, way: 'fitter', custody: 'commonPlan',
    lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null },
  }));
  for (const o of state.orders.filter((x) => x.basis === 'compulsory').slice(0, c.freed)) o.basis = 'voluntary';
  state.groups[0]!.freeTime.women = fx(c.shifts);
  const hungry = Math.round((c.without / 100) * state.groups.length);
  for (const g of state.groups.slice(0, hungry)) g.missed = [{ good: GOOD.meals, amount: fx(1) }];
  if (c.place === 'won' || c.place === 'lost') state.end = { round: 15, outcome: c.place, defeat: null, honour: null };
  else if (c.place !== 'round' && c.place !== 'planning') {
    state.clock.phase = 'congress';
    state.congress = {
      session: 1, stage: c.place, readback: [], audit: [], dispute: null, appeal: null, appeals: [], drafts: [], amendments: [], ballots: [], surviving: null,
    };
  }
  return { scenario, state, events: [], sessionEvents: [], localSeat: seat, alpha: 0 };
}

export const arranged = (c: Partial<Controls>): Arrangement => arrange(frameOf({ ...OPENING, ...c }), null);
