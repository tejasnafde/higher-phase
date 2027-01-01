// Which pictogram stands for what a side panel speaks of: a group of people, a
// piece of work, an order, a link in the chain behind a shortage. The drawings
// are in pictograms.ts. Names come from the scenario, and a place is never named here.
import type { PlanningAct } from '../shared/commands';
import type { Scenario } from '../shared/scenario';
import type { OrderState, Remedy, ShortageLink, WorldState } from '../shared/state';
import type { BuildingEffect } from '../shared/works';
import { buildingSign, giftsOf, goodSign, siteSign, type Sign } from './pictograms';

const GROUP_SIGNS: Record<string, Sign> = {
  owners: 'owner', labourers: 'labourer', fieldCrews: 'labourer', worksGardeners: 'labourer', junctionGardeners: 'labourer', migrants: 'seasonal', settlement: 'settlement', dockers: 'crew', barnCrews: 'crew', fishCrews: 'crew',
  instructors: 'instructor', engineers: 'fitter', fitters: 'fitter', worksCooks: 'cook', trainCrews: 'trainCrew', railCrews: 'trainCrew', colony: 'gang',
};
export const groupSign = (s: Scenario, group: number): Sign => GROUP_SIGNS[s.groups[group]?.key ?? ''] ?? 'people';

const PROCESS_SIGNS: Record<string, Sign> = {
  cookAtHome: 'home', canteen: 'canteen', worksCanteen: 'canteen', colonyCanteen: 'canteen', kitchen: 'meals', localKitchen: 'meals', creche: 'care', sow: 'seed', sowWheat: 'seed', paddy: 'seed', otherCrop: 'seed', harvest: 'harvest', harvestWheat: 'harvest',
  stackHarvest: 'plinth', coverStacks: 'plinth', loadByHand: 'crew', unloadByHand: 'crew', trainedUnloading: 'trained', unloadTrained: 'trained', runRailhead: 'railhead', runYard: 'rail', yard: 'rail', workDocks: 'dock', workQuay: 'dock', workFish: 'dock',
  steelwork: 'steel', masonry: 'masonry', kitByHand: 'kit', kitWithJig: 'kit', benchClass: 'school', workshopClass: 'school', tendLand: 'water', turnGrain: 'grain', runDryer: 'grain', workshops: 'works', dampLoss: 'rain', plinthLoss: 'rain',
};
export function processSign(s: Scenario, process: number): Sign {
  const p = s.processes[process];
  if (!p) return 'works';
  return PROCESS_SIGNS[p.key] ?? (p.kind === 'household' ? 'home' : p.outputs[0] ? goodSign(s, p.outputs[0].good) : 'works');
}

const CONDITION_SIGNS: Record<string, Sign> = { harvestRain: 'rain', monsoon: 'rain', waterOnTheLine: 'flood', winterFog: 'fog', springHeat: 'heat' };
export const conditionSign = (key: string | undefined): Sign => CONDITION_SIGNS[key ?? ''] ?? 'rain';

const TRAVELLER_SIGNS: Record<string, Sign> = { instructor: 'instructor', 'harvest workers': 'seasonal' };
export const orderSign = (s: Scenario, o: Pick<OrderState, 'terms'>): Sign => {
  const t = o.terms;
  return t.kind === 'delivery' ? goodSign(s, t.good) : t.kind === 'kit' ? 'kit' : t.kind === 'travel' ? TRAVELLER_SIGNS[t.who] ?? 'seats' : 'signature';
};
/** A train by what it is mostly for. */
export const trainSign = (s: Scenario, service: number): Sign => { const x = s.services[service]; return x && x.freightSlots > 0 ? 'freight' : 'seats'; };
export const EFFECT_SIGNS: Record<BuildingEffect['kind'], Sign> = { process: 'works', takesOver: 'stopped', loading: 'freight', relieves: 'care', ecology: 'water', houses: 'homes' };

export const LINE_SIGNS = { siding: 'rail', loop: 'rail', secondTrack: 'rail', repair: 'gang' } as const;

/** A link of the chain: its picture, and one or two words. */
export function linkSign(s: Scenario, l: ShortageLink): { sign: Sign; word: string } {
  switch (l.kind) {
    case 'need': return { sign: groupSign(s, l.group), word: 'Go without' };
    case 'good': return { sign: goodSign(s, l.good), word: s.goods[l.good]?.name ?? '' };
    case 'process': return { sign: processSign(s, l.process), word: s.processes[l.process]?.name ?? '' };
    case 'mastery': return { sign: 'trained', word: 'Still learning' };
    case 'shifts': return { sign: 'shifts', word: 'Shifts' };
    case 'path': return { sign: l.what === 'freight' ? 'freight' : 'seats', word: l.what === 'freight' ? 'Trains full' : 'Seats full' };
    case 'reserve': return { sign: 'store', word: 'Held back' };
    case 'ecology': return { sign: 'water', word: 'Over the limit' };
    case 'project': return { sign: 'stopped', word: 'Building stopped' };
    case 'stretch': return { sign: 'rail', word: 'Line full' };
    case 'loading': return { sign: 'crew', word: 'Loading' };
  }
}
export function remedySign(s: Scenario, r: Remedy): Sign {
  switch (r.kind) {
    case 'cutUse': return goodSign(s, r.good);
    case 'switchTechnique': return 'works';
    case 'drawReserve': return 'store';
    case 'askSeat': return 'ask';
    case 'lengthenWeek': return groupSign(s, r.group);
    case 'fitKit': return 'kit';
    case 'build': return buildingSign(s, r.building);
    case 'lineWork': return 'rail';
    case 'staffProject': return 'gang';
  }
}

/** A delegation by the main thing it gives, and a region by its delegation. */
export const seatSign = (s: Scenario, seat: number | null): Sign => { const x = seat === null ? undefined : s.seats[seat]; return (x && giftsOf(s, x)[0]) ?? 'people'; };
export const regionSign = (s: Scenario, w: WorldState, region: number): Sign => seatSign(s, w.regions[region]?.seat ?? null);

/** A change in a draft by what it touches. */
export function actSign(s: Scenario, w: WorldState, c: PlanningAct): Sign {
  const order = (id: number): Sign => { const o = w.orders.find((x) => x.id === id); return o ? orderSign(s, o) : 'freight'; };
  switch (c.type) {
    case 'setFinalUse': case 'setFloor': case 'freeGood': return goodSign(s, c.good);
    case 'setLimit': return 'limit';
    case 'setReserve': return 'store';
    case 'setRuns': return processSign(s, c.process);
    case 'setSpare': return c.to === 'cities' ? 'out' : 'store';
    case 'setRota': case 'assignCrews': return groupSign(s, c.group);
    case 'train': return 'school';
    case 'setOrder': return order(c.order);
    case 'offerOrder': return orderSign(s, c);
    case 'signOrder': return 'signature';
    case 'setService': return 'timetable';
    case 'askForTrain': case 'answerTrain': case 'askForGoods': return 'ask';
    case 'setKit': return 'kit';
    case 'setTechnique': return siteSign(s, c.site);
    case 'setGovernance': case 'setSocialProduct': return 'people';
    case 'placeBuilding': return buildingSign(s, c.building);
    case 'placeLineWork': return 'rail';
    case 'startProject': return 'go';
    case 'pauseProject': return 'pause';
    case 'cancelProject': case 'demolish': return 'down';
    case 'rankProject': return 'works';
    case 'setBuildingUse': { const b = w.works?.buildings.find((x) => x.id === c.building); return b ? buildingSign(s, b.type) : 'works'; }
    case 'setRoute': return 'route';
  }
}
