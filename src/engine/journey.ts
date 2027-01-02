// The way to work (ENGINE.md section 8). People live in quarters and work in quarters. Between them they walk, or ride on roads, buses and rails of the
// place. Nobody takes work more than 90 minutes away. All times are in whole seconds.
import { at, type Block } from './block';
import { BUS, RAIL, ROAD, WAYS } from './data';
import { settingOf } from './settings';
import { COUNTRY, L, LINE, LIVING, Q, QUARTER } from './tables';

/** The whole number whose square is the largest not above n. */
export function rootOf(n: number): number {
  if (n < 2) return n;
  let x = n, y = Math.floor((x + 1) / 2);
  while (y < x) { x = y; y = Math.floor((x + Math.floor(n / x)) / 2); }
  return x;
}
/** Metres of way between two points given in cells. */
export function metresBetween(east: number, north: number, toEast: number, toNorth: number, detour: number = WAYS.detour): number {
  const square = ((east - toEast) ** 2 + (north - toNorth) ** 2) * WAYS.cell * WAYS.cell;
  return Math.floor(rootOf(square) * detour / 1000);
}
/** The same for a line that is laid there: a railway runs straighter than streets. */
export const metresOfLine = (kind: number, east: number, north: number, toEast: number, toNorth: number): number => metresBetween(east, north, toEast, toNorth, kind === RAIL ? WAYS.track : WAYS.detour);
/** Metres on foot between two cells, each given by east and north. */
export type Walk = (east: number, north: number, toEast: number, toNorth: number) => number;
const rideOf = (kind: number): readonly number[] => (kind === ROAD ? WAYS.road : kind === BUS ? WAYS.bus : WAYS.rail);
export const secondsFor = (metres: number, [perKm, wait]: readonly number[]): number => Math.floor(metres * perKm! / 1000) + wait! * 60;
/** People a local line has places for, each way, before a shift begins. Nought for a road: it has room for all. */
export const roomOnLine = (kind: number, places: number): number => (kind === ROAD ? 0 : places * WAYS.peak);
/** People who get on all the same when the places are taken, with them, and not one more. */
export const mostOnLine = (kind: number, places: number): number => Math.floor(roomOnLine(kind, places) * (kind === BUS ? WAYS.crush[0]! : WAYS.crush[1]!) / 1000);
/** Places an hour on a line of the size that is placed as one programme. */
export const placesOn = (kind: number): number => (kind === BUS ? WAYS.buses * WAYS.busPlaces : kind === RAIL ? WAYS.trains * WAYS.railPlaces : 0);

/** Where a region's people live and how they get about, out of its tables. */
export interface Town {
  /** `near` are those of its people who moved there for their work, and take what is nearest. */
  quarters: { q: number; kind: number; east: number; north: number; people: number; near?: number }[];
  lines: { row: number; kind: number; a: number; b: number; metres: number; room: number; most?: number; railways?: number }[];
  /** Minutes one way: the mark to win by, and what nobody goes beyond. */
  mark: number;
  cap: number;
  /** Metres on foot between two cells. Without it nothing lies in the way. */
  walk?: Walk;
}
const mostOf = ({ room, most = room }: Town['lines'][number]): number => most;
const walkIn = ({ walk = metresBetween }: Town): Walk => walk;
export function townOf(block: Block, r: number, walk?: Walk): Town {
  const quarters: Town['quarters'] = [], lines: Town['lines'] = [], place = new Int32Array(Q).fill(-1);
  for (let q = 0; q < Q; q++) {
    const row = r * Q + q, kind = at(block, QUARTER.kind, row);
    if (kind === 0) continue;
    place[q] = quarters.length;
    quarters.push({ q, kind, east: at(block, QUARTER.east, row), north: at(block, QUARTER.north, row), people: at(block, LIVING, row) });
  }
  for (let l = 0; l < L; l++) {
    const row = r * L + l, kind = at(block, LINE.kind, row);
    if (kind !== 0) lines.push({ row, kind, a: place[at(block, LINE.a, row)]!, b: place[at(block, LINE.b, row)]!, metres: at(block, LINE.metres, row), room: roomOnLine(kind, at(block, LINE.places, row)), most: mostOnLine(kind, at(block, LINE.places, row)), railways: at(block, LINE.railways, row) });
  }
  return { quarters, lines, mark: settingOf(block, 'mark'), cap: settingOf(block, 'cap'), ...(walk ? { walk } : {}) };
}

/** Of a thousand people of a quarter, those who moved there for their work. */
const nearOf = ({ near = 0, people }: Town['quarters'][number]): number => Math.floor(near * 1000 / Math.max(1, people));

/** And less by one for each railway after the first. */
const THROUGH = -2;
/** The quickest ways between all quarters, over the lines that still have room. */
class Ways {
  readonly n: number;
  readonly seconds: Float64Array;
  /** The first step of the way, and the line it rides, or -1 on foot, or THROUGH for a ride over several rails of one railway without getting off. */
  private readonly next: Int32Array;
  private readonly rides: Int32Array;
  /** By each railway alone, without the wait: seconds, the next quarter and the line there. */
  private readonly railways: { seconds: Float64Array; next: Int32Array; ride: Int32Array; runsOn: (bits: number) => boolean }[];
  readonly left: Float64Array;
  /** Who rode: from where, and on which lines and ways. */
  readonly rode: { from: number; rides: number[]; people: number }[] = [];
  constructor(private readonly town: Town) {
    this.n = town.quarters.length;
    this.seconds = new Float64Array(this.n * this.n);
    this.next = new Int32Array(this.n * this.n);
    this.rides = new Int32Array(this.n * this.n);
    const rails = town.lines.filter((line) => line.kind === RAIL).map(({ railways = 0 }) => railways), bits = rails.reduce((all, x) => all | x, 0);
    this.railways = [...(rails.includes(0) ? [0] : []), ...Array.from({ length: 31 }, (_, i) => 1 << i).filter((bit) => (bits & bit) > 0)]
      .map((bit) => ({ seconds: new Float64Array(this.n * this.n), next: new Int32Array(this.n * this.n), ride: new Int32Array(this.n * this.n), runsOn: (on) => (bit === 0 ? on === 0 : (on & bit) > 0) }));
    this.left = Float64Array.from({ length: 2 * town.lines.length }, (_, i) => mostOf(town.lines[i >> 1]!));
    this.find();
  }
  private find(): void {
    const { n, seconds, next, rides, town, railways } = this, walk = walkIn(town);
    town.quarters.forEach((a, i) => town.quarters.forEach((b, j) => {
      const k = i * n + j;
      seconds[k] = i === j ? (a.kind === COUNTRY ? WAYS.village : WAYS.within) * 60 : secondsFor(walk(a.east, a.north, b.east, b.north), WAYS.foot);
      next[k] = j;
      rides[k] = -1;
    }));
    for (const own of railways) own.seconds.fill(Infinity);
    town.lines.forEach((line, l) => {
      const time = secondsFor(line.metres, rideOf(line.kind));
      for (const way of [0, 1]) {
        const k = way === 0 ? line.a * n + line.b : line.b * n + line.a;
        if (line.room > 0 && this.left[2 * l + way]! <= 0) continue;
        if (time < seconds[k]!) { seconds[k] = time; rides[k] = 2 * l + way; }
        const aboard = time - WAYS.rail[1]! * 60;
        if (line.kind === RAIL) for (const own of railways) if (own.runsOn(line.railways ?? 0) && aboard < own.seconds[k]!) { own.seconds[k] = aboard; own.next[k] = way === 0 ? line.b : line.a; own.ride[k] = 2 * l + way; }
      }
    });
    // Who is on a train stays on it: the walk and the wait are paid once, however many quarters it passes. Who changes to another railway pays them again.
    railways.forEach((own, which) => {
      const rail = own.seconds;
      for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) {
        const a = rail[i * n + m]!;
        if (i === m || a === Infinity) continue;
        for (let j = 0; j < n; j++) if (j !== m && j !== i && a + rail[m * n + j]! < rail[i * n + j]!) { rail[i * n + j] = a + rail[m * n + j]!; own.next[i * n + j] = own.next[i * n + m]!; }
      }
      for (let k = 0; k < n * n; k++) { const time = rail[k]! + WAYS.rail[1]! * 60; if (time < seconds[k]!) { seconds[k] = time; rides[k] = THROUGH - which; } }
    });
    for (let m = 0; m < n; m++) for (let i = 0; i < n; i++) {
      if (i === m) continue;
      const a = seconds[i * n + m]!;
      for (let j = 0; j < n; j++) {
        if (j === m || j === i) continue;
        const through = a + seconds[m * n + j]!;
        if (through < seconds[i * n + j]!) { seconds[i * n + j] = through; next[i * n + j] = next[i * n + m]!; }
      }
    }
  }
  /** The steps of the quickest way as it stands: where to, and the line and the way it is ridden, or -1 on foot. */
  private legs(from: number, to: number): { to: number; ride: number }[] {
    const { n, next, rides, railways } = this, out: { to: number; ride: number }[] = [];
    for (let at = from; at !== to;) {
      const step = next[at * n + to]!, ride = rides[at * n + step]!;
      if (ride > THROUGH) { out.push({ to: step, ride }); at = step; continue; }
      const own = railways[THROUGH - ride]!;
      while (at !== step) { const to = own.next[at * n + step]!; out.push({ to, ride: own.ride[at * n + to]! }); at = to; }
    }
    return out;
  }
  /** The same with the line by its place in the town's list, for who draws it. */
  route(from: number, to: number): { to: number; line: number }[] {
    return this.legs(from, to).map((leg) => ({ to: leg.to, line: leg.ride < 0 ? -1 : leg.ride >> 1 }));
  }
  /** Sends so many by the quickest way, as many as it has room for. Gives how many went, and fills the lines they ride. */
  send(from: number, to: number, people: number): number {
    const taken = this.legs(from, to).map((leg) => leg.ride).filter((ride) => ride >= 0 && this.town.lines[ride >> 1]!.room > 0);
    let go = people;
    for (const ride of taken) go = Math.min(go, this.left[ride]!);
    for (const ride of taken) this.left[ride]! -= go;
    if (go > 0 && taken.length > 0) this.rode.push({ from, rides: taken, people: go });
    if (taken.some((ride) => this.left[ride] === 0)) this.find();
    return go;
  }
}

export interface Journeys {
  /** By quarter of the region: posts filled, posts that stay empty because nobody who could fill them gets there, and of those filled the persons over the mark and the minutes one way added up. */
  filled: Float64Array;
  beyond: Float64Array;
  over: Float64Array;
  minutes: Float64Array;
  /** Workers by the quarter they live in, and those of them with no work in reach. */
  workers: Float64Array;
  idle: Float64Array;
  /** By line of the region: riders each way. */
  riders: Float64Array;
  /** By line, riders beyond its places on the fuller way, and by the quarter they live in, persons who ride crushed. */
  pressed: Float64Array;
  crushed: Float64Array;
}

/** Some people who go the same way: from and to as places in the town's list of quarters. */
export interface Going { from: number; to: number; people: number; seconds: number; steps: { to: number; line: number }[] }

/**
 * Who goes where. A part of those who work have looked over the whole district, and weighed posts against the way; the rest take what is nearest.
 * `workers` and `posts` by quarter of the region; posts are those for which the region has a trained hand, so one that stays empty is out of reach. `heard` is told of everybody who sets out, for whoever draws them; it changes nothing.
 */
export function journeys(town: Town, workers: Float64Array, posts: Float64Array, heard?: (going: Going) => void): Journeys {
  const out: Journeys = { filled: new Float64Array(Q), beyond: new Float64Array(Q), over: new Float64Array(Q), minutes: new Float64Array(Q), workers, idle: new Float64Array(Q), riders: new Float64Array(L), pressed: new Float64Array(L), crushed: new Float64Array(Q) };
  const { quarters } = town, n = quarters.length, ways = new Ways(town), cap = town.cap * 60;
  const people = quarters.map(({ q }) => workers[q]!), open = quarters.map(({ q }) => posts[q]!), all = open.reduce((a, b) => a + b, 0);
  const go = (i: number, j: number, many: number): void => {
    for (let left = Math.min(many, people[i]!, open[j]!); left > 0;) {
      const seconds = ways.seconds[i * n + j]!;
      if (seconds > cap) return;
      // The way is read before they go: a line that fills changes it.
      const steps = heard ? ways.route(i, j) : [], went = ways.send(i, j, left), q = quarters[j]!.q;
      if (went > 0) heard?.({ from: i, to: j, people: went, seconds, steps });
      left -= went; people[i]! -= went; open[j]! -= went;
      out.filled[q]! += went;
      out.minutes[q]! += went * Math.floor((seconds + 59) / 60);
      if (seconds > town.mark * 60) out.over[q]! += went;
    }
  };
  const pairs = Array.from({ length: n * n }, (_, k) => k);
  // Ties go by the number of the pair, which belongs to the place and not to its row in the world.
  const nearest = (): number[] => { const seconds = ways.seconds.slice(); return pairs.sort((a, b) => seconds[a]! - seconds[b]! || a - b); };
  if (all > 0) {
    // Who looks further than the nearest post weighs how many posts a quarter has against the way there: at `half` minutes a post counts half.
    const half = WAYS.half * 60, pull = Float64Array.from(pairs, (_, k) => { const s = ways.seconds[k]!; return s > cap ? 0 : open[k % n]! * Math.floor(1000 * half * half / (half * half + s * s)); });
    const wide = people.map((x, i) => [Math.floor(x * WAYS.mixed * (1000 - nearOf(quarters[i]!)) / 1_000_000), pull.subarray(i * n, i * n + n).reduce((a, b) => a + b, 0)] as const);
    for (const k of nearest()) { const i = Math.floor(k / n), [many, sum] = wide[i]!; if (sum > 0) go(i, k % n, Math.floor(many * pull[k]! / sum)); }
    for (const k of nearest()) go(Math.floor(k / n), k % n, Infinity);
    // Lines may have filled, and then another way was shorter for those who are left.
    for (const k of nearest()) go(Math.floor(k / n), k % n, Infinity);
  }
  quarters.forEach(({ q }, j) => {
    out.idle[q] = people[j]!;
    out.beyond[q] = open[j]!;
  });
  // All who ride a full train share its crush: of a million, as many as there are more than places. Who changes trains counts with the worst of them.
  const share = Float64Array.from(ways.left, (left, ride) => { const line = town.lines[ride >> 1]!, riders = mostOf(line) - left; return riders > line.room ? Math.floor((riders - line.room) * 1_000_000 / riders) : 0; });
  for (const { from, rides, people: many } of ways.rode) out.crushed[quarters[from]!.q]! += Math.floor(many * rides.reduce((worst, ride) => Math.max(worst, share[ride]!), 0) / 1_000_000);
  town.lines.forEach((line, l) => {
    if (line.room === 0) return;
    const riders = mostOf(line) - Math.min(ways.left[2 * l]!, ways.left[2 * l + 1]!);
    out.riders[line.row % L] = riders;
    out.pressed[line.row % L] = Math.max(0, riders - line.room);
  });
  return out;
}

/** Minutes one way from every quarter to a point that is not built yet, on foot from the quarter nearest to it. For the rings a screen paints round what is being placed. */
export function minutesTo(town: Town, east: number, north: number): { quarter: number; minutes: number }[] {
  const ways = new Ways(town), { n } = ways, walk = walkIn(town);
  const last = town.quarters.map((x) => secondsFor(walk(x.east, x.north, east, north), WAYS.foot));
  return town.quarters.map(({ q }, i) => {
    let best = last[i]!;
    for (let j = 0; j < n; j++) if (j !== i) best = Math.min(best, ways.seconds[i * n + j]! + last[j]!);
    return { quarter: q, minutes: Math.floor((best + 59) / 60) };
  });
}
