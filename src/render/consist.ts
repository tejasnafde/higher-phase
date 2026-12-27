// What a train is made of: engines, a wagon for each part of a load, coaches
// for the seats, and the guard's van. Its loads are the state's; a wagon that
// went without one is seen to be empty. Pure.
import { chance } from './chance';
import { LENGTH } from './models/rail';

/** Every sort of vehicle, by its name in the registry. */
export const SORTS = ['loco', 'coach', 'brake', 'wagon', 'wagonGrain', 'wagonGoods', 'wagonSteel', 'wagonMasonry', 'wagonKit'] as const;
export type Sort = (typeof SORTS)[number];

/** Wagons that stand for the room of one load, and coaches for one party of travellers. */
export const WAGONS = 12;
export const COACHES = 8;
const GAP = 0.35;

/** By the key of a good. What has no wagon of its own goes under a sheet. */
const CARRIED: Readonly<Record<string, Sort>> = { grain: 'wagonGrain', steelwork: 'wagonSteel', masonry: 'wagonMasonry', kits: 'wagonKit' };
const long = (s: Sort): number => (s === 'loco' || s === 'coach' || s === 'brake' ? LENGTH[s] : LENGTH.wagon) + GAP;

export interface Consist {
  /** Index into SORTS for each vehicle from the head. */
  sorts: Uint8Array;
  /** Metres from the head of the train to the middle of each. */
  mid: Float32Array;
  /** Half of the metres between the bogies of each. */
  half: Float32Array;
  length: number;
}

/**
 * Puts a train together. `slots` and `seats` are what the service has room for, `loads` what it carries by good, and
 * `left` the share that has not been unloaded yet.
 */
export function consistOf(slots: number, seats: number, loads: readonly { good: string; amount: number }[], left = 1): Consist {
  const line: Sort[] = ['loco'];
  if (slots > 2) line.push('loco');
  const room = Math.round(slots * WAGONS);
  const full: Sort[] = [];
  for (const l of loads) {
    const sort = CARRIED[l.good] ?? 'wagonGoods';
    // However little was sent, it is seen to go.
    const many = Math.max(1, Math.round(l.amount * WAGONS));
    for (let i = 0; i < many && full.length < room; i += 1) full.push(sort);
  }
  const kept = Math.ceil(full.length * left);
  // It is emptied from the head on.
  for (let i = 0; i < room; i += 1) line.push(i >= full.length - kept && i < full.length ? full[i] as Sort : 'wagon');
  for (let i = 0; i < Math.round(seats * COACHES); i += 1) line.push('coach');
  if (room > 0) line.push('brake');
  const mid = new Float32Array(line.length);
  const half = new Float32Array(line.length);
  let at = 0;
  line.forEach((s, i) => { const l = long(s); mid[i] = at + l / 2; half[i] = l * 0.33; at += l; });
  return { sorts: Uint8Array.from(line, (s) => SORTS.indexOf(s)), mid, half, length: at };
}

const COATS = ['#7a3a2a', '#6b3a2e', '#84452f', '#51585a', '#7a4a32'] as const;
/** The coat of each vehicle: wagons of many yards and years, and the same train always looks the same. */
export function coatsOf(service: number, n: number, pack: (c: string) => readonly [number, number, number]): Uint8Array {
  const rnd = chance(4000 + service);
  const out = new Uint8Array(n * 4);
  for (let i = 0; i < n; i += 1) { const [r, g, b] = pack(rnd.of(COATS)); out.set([r, g, b, rnd.next() * 255], i * 4); }
  return out;
}
