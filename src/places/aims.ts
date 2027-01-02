// The one thing worth doing first. In each place a few moves are tried in a copy of the game, and the one after which the fewest people go without is
// offered, with what it gave. So every figure on the card comes from the engine, and none of it is written here. It is advice: nothing is done by it.
import { BUS, CLINICS, MACHINES, RAIL, SCHOOLS } from '../engine/data';
import { FASTEST } from '../engine/acts';
import type { Act, Campaign, CampaignState, Part } from '../engine/index';

const PARTS = 12, TONNE = 1000;
/** Who is meant: who is crushed in a train or finds no room in one; who finds no way to work; who is kept from it by a child without a creche; who has no clinic; children without a place. */
export type Lack = 'trains' | 'way' | 'creche' | 'care' | 'school';
/** Something to do, and about what. All of it is plain data, as it comes out of the worker. */
export interface Aim {
  kind: 'rail' | 'bus' | 'machines' | 'clinics' | 'schools';
  parts: Part[];
  lack: Lack;
  /** The place whose people it helps, and the quarters it is about: where the pin stands, and the other end of a way. */
  at: string;
  quarter: number;
  other?: number;
  /** A station between the two, where two stretches of an aim meet. */
  via?: number;
  /** People who go without if nothing is done, and how many fewer when it is done, a number of rounds from now. */
  without: number;
  helps: number;
  /** Of a railway: who rides on the fullest stretch, and how many it has places for. */
  riders?: number;
  room?: number;
  rounds: number;
}
/** Fewer people than this are no reason to call for anything. */
const LEAST = 1000;
type Try = Omit<Aim, 'without' | 'helps'>;

/** Persons of a place who go without. */
export function lacking(s: CampaignState, at: string, lack: Lack): number {
  const p = s.place(at);
  if (lack === 'care' || lack === 'school') return p.without[lack];
  // `looking` stands as the last closing left it, and a way that has just opened shows in the journeys of today.
  return lack === 'creche' ? p.looking.blocked.childCare : s.travel(at).residents.reduce((n, r) => n + r.idle + (lack === 'trains' ? r.crushed : 0), 0);
}
/** What can be tried. `next` is the state one round on if nothing is done: at the opening nobody has travelled yet, and only then can it be seen who lacks what. */
export function candidates(now: CampaignState, next: CampaignState, at: string): Try[] {
  const quarters = next.quarters(at), name = (x: { q: number }): number => x.q, out: Try[] = [], most = <T>(all: readonly T[], of: (x: T) => number): T[] => [...all].sort((a, b) => of(b) - of(a)).filter((x) => of(x) > 0);
  const serving = (kind: number, serves: number, lack: Lack, word: Aim['kind'], lines: number, many: number): void => {
    for (const q of most(quarters, (x) => x.people - (x.works.find((w) => w.kind === kind)?.lines ?? 0) * serves).slice(0, many)) out.push({ kind: word, lack, at, quarter: q.q, rounds: 2, parts: [{ type: 'build', at, kind, lines, quarter: q.q }] });
  };
  if (at === 'Mumbai') {
    const lines = most(next.lines(at).filter((x) => x.kind === RAIL), (x) => x.crushed), track = (l: { from: number; to: number }, many = 4): Part => ({ type: 'way', at, way: 'rail', from: l.from, to: l.to, many }), full = lines[0] && { riders: lines[0].riders, room: lines[0].room };
    // A second track helps little when the next stretch is as full, so the two are also tried together.
    for (const l of lines.slice(0, 2)) for (const end of [l.from, l.to]) {
      const on = lines.find((x) => x !== l && (x.from === end || x.to === end)), start = end === l.from ? l.to : l.from;
      if (on) out.push({ ...full, via: end, kind: 'rail', lack: 'trains', at, quarter: start, other: on.from === end ? on.to : on.from, rounds: 4, parts: [track(l), track(on)] });
    }
    if (lines[0]) out.push({ ...full, kind: 'rail', lack: 'trains', at, quarter: lines[0].from, other: lines[0].to, rounds: 4, parts: [track(lines[0], 8)] });
  }
  if (at === 'Rewari') {
    const has = next.lines(at).filter((x) => x.kind === BUS), ends = most(quarters, (x) => x.beyond).slice(0, 2);
    for (const q of most(quarters, (x) => x.idle).slice(0, 3)) {
      const to = ends.reduce<(typeof quarters)[number] | null>((a, b) => (a && Math.hypot(a.east - q.east, a.north - q.north) <= Math.hypot(b.east - q.east, b.north - q.north) ? a : b), null);
      if (to && !has.some((l) => [l.from, l.to].includes(name(q)) && [l.from, l.to].includes(name(to)))) out.push({ kind: 'bus', lack: 'way', at, quarter: q.q, other: to.q, rounds: 4, parts: [{ type: 'way', at, way: 'bus', from: q.q, to: to.q, many: 1 }] });
    }
  }
  if (at === 'Faridabad') {
    const kg = Math.floor(now.stock(at, PARTS) * 0.45 / (50 * TONNE)) * 50 * TONNE, yard = most(quarters, (x) => x.works.find((w) => w.kind === MACHINES)?.lines ?? 0)[0];
    if (kg > 0 && yard) for (const to of ['Malwa', 'Rewari', 'Mumbai']) out.push({ kind: 'machines', lack: 'care', at: to, quarter: yard.q, rounds: 2, parts: [{ type: 'send', good: PARTS, from: at, to, kg }] });
  }
  if (at === 'Malwa') serving(SCHOOLS, 10_000, 'creche', 'schools', 4, 2);
  // In the first round each place has a matter of its own; afterwards also what all of them lack.
  if (now.round > 0) { serving(CLINICS, 50_000, 'care', 'clinics', 2, 1); if (at !== 'Malwa') serving(SCHOOLS, 10_000, 'creche', 'schools', 2, 1); }
  return out;
}

/** Plays a number of rounds further, fast. The player's seat does only what is given. */
function ahead(sim: Campaign, seat: number, rounds: number, parts: Part[] | null): void {
  const end = sim.state.round + rounds;
  let acts: Act[] = [{ seat, n: 2_000_000_000, parts: [{ type: 'speed', speed: FASTEST }] }, ...(parts ? [{ seat, n: 2_000_000_001, parts }] : [])];
  while (sim.state.round < end || sim.state.next !== 'play') { const open = sim.state.next !== 'close'; sim.step(open ? acts : []); if (open) acts = []; }
}
/** Tries what can be tried. `trial` is another game of the same world, and is left wherever the last try ended. */
export function advise(now: Campaign, trial: Campaign, seat: number, last: number): Aim | null {
  const from = now.snapshot(), at = now.state.seats[seat]!.name, left = last - now.state.round;
  const play = (rounds: number, parts: Part[] | null): CampaignState => { trial.restore(from); ahead(trial, seat, Math.min(rounds, left), parts); return trial.state; };
  if (left < 2) return null;
  const all = candidates(now.state, play(1, null), at), none = new Map<string, number>();
  for (const rounds of new Set(all.map((a) => a.rounds))) { const s = play(rounds, null); for (const a of all) if (a.rounds === rounds) none.set(`${a.at} ${a.lack} ${rounds}`, lacking(s, a.at, a.lack)); }
  let best: Aim | null = null;
  for (const a of all) {
    const without = none.get(`${a.at} ${a.lack} ${a.rounds}`)!, helps = without - lacking(play(a.rounds, a.parts), a.at, a.lack);
    if (helps >= Math.max(LEAST, (best?.helps ?? 0) + 1)) best = { ...a, rounds: Math.min(a.rounds, left), without, helps };
  }
  return best;
}
