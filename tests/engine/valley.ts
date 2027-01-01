// A small world in which everything of step 0 happens: bread by the month, coal and current, a mill, a clinic with meals by hand, a river, trains on single
// and double track, floods and washed-out stretches. All amounts are invented.
import {
  type BlowData, COAL, EVENING, GOODS, GRAIN, MEDICINE, MINUTES, NOON, PARTS, type RegionData, STATION, STEEL, type StretchData, type WorkData, type WorldData, WATER,
} from '../../src/engine/world';
import { dice } from './dice';

const T = 1000;
const trip = (group: number, evening: number) => ({ group, minutes: 50_000, noon: evening, evening });
const coalStation = [[STATION, 1], [GOODS + COAL, 580], [MINUTES + 1, 12], [WATER, 2]] as const;

const regions: RegionData[] = [
  { name: 'Hills', people: 40_000, gives: [[MINUTES, 9e7], [MINUTES + 1, 9e7], [NOON, 3000], [EVENING, 900], [STATION, 30_000], [WATER, 90_000]], stock: [[COAL, 60_000 * T], [GRAIN, 900 * T], [PARTS, 90 * T]], reserve: [[GRAIN, 300 * T]], restart: 400 * T, noon: [[[NOON, 1]], coalStation], evening: [[[EVENING, 1]], coalStation] },
  { name: 'Plain', people: 90_000, gives: [[MINUTES, 2e8], [MINUTES + 1, 2e8], [NOON, 5000], [EVENING, 500], [STATION, 9000], [WATER, 60_000]], stock: [[COAL, 9000 * T], [GRAIN, 30_000 * T]], reserve: [[GRAIN, 2000 * T]], restart: 200 * T, noon: [[[NOON, 1]], coalStation], evening: [[[EVENING, 1]], coalStation] },
  { name: 'Harbour', people: 120_000, gives: [[MINUTES, 2e8], [MINUTES + 1, 2e8], [NOON, 1500], [EVENING, 300], [STATION, 20_000], [WATER, 50_000]], stock: [[COAL, 6000 * T], [GRAIN, 5000 * T], [STEEL, 400 * T]], reserve: [[GRAIN, 1500 * T]], restart: 300 * T, noon: [[[NOON, 1]], coalStation], evening: [[[EVENING, 1]], coalStation] },
  // No station of its own: the sun, and a wire from Hills that pays with the coal, hands and water there.
  { name: 'Island', people: 15_000, gives: [[MINUTES, 3e7], [MINUTES + 1, 3e7], [NOON, 400], [EVENING, 60], [WATER, 9000]], stock: [[GRAIN, 300 * T]], needs: [[STEEL, 300 * T], [MEDICINE, 2 * T]], noon: [[[NOON, 1]], coalStation.map(([t, x]) => [t, x, 'Hills'] as const)], evening: [[[EVENING, 1]], coalStation.map(([t, x]) => [t, x, 'Hills'] as const)] },
  { name: 'Delta', people: 70_000, gives: [[MINUTES, 2e8], [MINUTES + 1, 1e8], [NOON, 2500], [EVENING, 200], [WATER, 20_000]], stock: [[GRAIN, 2000 * T], [MEDICINE, 90 * T]], reserve: [[GRAIN, 800 * T]], needs: [[COAL, 500 * T]], noon: [[[NOON, 1]]], evening: [[[EVENING, 1]]] },
];
const stretches: StretchData[] = [
  { name: 'pass', a: 'Hills', b: 'Plain', days: 3, home: 'Hills', single: true, paths: 60, sets: 6, crews: 9, trip: trip(0, 12) },
  { name: 'trunk', a: 'Plain', b: 'Harbour', days: 4, home: 'Plain', paths: 40, sets: 5, crews: 5, trip: trip(0, 16) },
  { name: 'coast', a: 'Harbour', b: 'Delta', days: 6, home: 'Harbour', single: true, paths: 20, sets: 2, crews: 4, trip: trip(1, 20) },
  { name: 'river line', a: 'Plain', b: 'Delta', days: 9, home: 'Delta', paths: 12, sets: 2, crews: 2, trip: trip(0, 30) },
  { name: 'ferry', a: 'Harbour', b: 'Sound', days: 2, home: 'Harbour', paths: 9, sets: 2, crews: 2, trip: trip(1, 8) },
  { name: 'ferry out', a: 'Sound', b: 'Island', days: 86, home: 'Island', paths: 9, sets: 6, crews: 6, trip: trip(1, 5) },
];
const works: WorkData[] = [
  { name: 'pit', at: 'Hills', kind: 0, rank: 5, units: 9000, noon: 1, takes: [[MINUTES, 4000], [GOODS + PARTS, 2]], makes: [[COAL, 4000]] },
  { name: 'repair', at: 'Hills', kind: 1, rank: 0, units: 20, evening: 1, takes: [[MINUTES + 1, 6000], [GOODS + STEEL, 200]], makes: [[PARTS, 900]] },
  { name: 'mill', at: 'Harbour', kind: 2, rank: 5, units: 4000, evening: 3, takes: [[GOODS + COAL, 700], [MINUTES, 9000], [WATER, 9]], makes: [[STEEL, 1000]] },
  { name: 'fields', at: 'Plain', kind: 3, rank: 4, units: 20_000, takes: [[MINUTES, 3000], [MINUTES + 1, 3000], [WATER, 2]], makes: [[GRAIN, 900]] },
  { name: 'paddy', at: 'Delta', kind: 3, rank: 4, units: 5000, noon: 1, takes: [[MINUTES, 9000], [WATER, 9]], makes: [[GRAIN, 700]] },
  { name: 'kitchen', at: 'Harbour', kind: 4, rank: 1, units: 900, evening: 1, takes: [[MINUTES + 1, 900]] },
  { name: 'meals by hand', at: 'Harbour', kind: 5, rank: 2, units: 0, takes: [[MINUTES + 1, 9000]], instead: 'kitchen' },
  { name: 'clinic', at: 'Island', kind: 4, rank: 1, units: 70, evening: 1, takes: [[MINUTES + 1, 900], [GOODS + MEDICINE, 20]] },
  { name: 'dispensary', at: 'Delta', kind: 6, rank: 5, units: 10, noon: 2, takes: [[MINUTES, 9000], [GOODS + STEEL, 50]], makes: [[MEDICINE, 400]] },
];
/** Hard blows for 160 rounds, thrown once from a seed. */
function blows(seed: number): BlowData[] {
  const d = dice(seed), out: BlowData[] = [];
  for (let round = 0; round < 160; round++) {
    if (d(4) === 0) out.push({ round, at: regions[d(regions.length)]!.name, good: [GRAIN, COAL, STEEL][d(3)]!, kg: (1 + d(4000)) * T });
    if (d(6) === 0) out.push({ round, stretch: stretches[d(stretches.length)]!.name, rounds: 1 + d(3) });
  }
  return out;
}

/** The valley. With `shuffle` the same names stand in other rows. */
export function valley({ seed = 1, shuffle = 0, seats = ['Ana', 'Bo'] }: { seed?: number; shuffle?: number; seats?: string[] } = {}): WorldData {
  const d = dice(shuffle), mixed = <T>(list: readonly T[]): T[] => (shuffle === 0 ? [...list] : list.map((x) => [d(1e6), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  const own: Record<string, string[]> = { Ana: ['Hills', 'Plain'], Bo: ['Harbour', 'Island', 'Delta'] };
  return {
    key: 'valley', ration: 15, zones: ['Sound'], river: [['Hills', 'Plain'], ['Plain', 'Delta']], regions: mixed(regions), stretches: mixed(stretches), works: mixed(works), blows: blows(seed),
    seats: seats.map((name) => ({ name, regions: own[name] ?? [], control: name.startsWith('Bot') ? 'bot' as const : 'player' as const })),
  };
}
