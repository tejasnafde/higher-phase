// Who plays the empty seats. It does what the tried plan of tests/engine/plans.ts does ("kitchens first"), for one place at a time and only from the
// picture that the engine hands it, so every machine that is told its acts ends in the same state. It knows no rule: what it may not do is refused.
import { BUILDERS, CLINICS, FARMING, HOMES, KITCHENS, MACHINES, WORKSHOPS } from '../engine/data';
import { type Act, catalogue, type Campaign, lookAt, type Part, type Think, type WorldData } from '../engine/index';

type State = Campaign['state'];
type Quarters = ReturnType<State['quarters']>;
const GRAIN = 0, SITE = [9, 7, 8, 12] as const, PARTS = 12, T = 1000;
/** Kg of grain kept at the junction, so that trains for Mumbai leave early in a round. */
const STORE = 500e6;
/** The last round in which anything is begun: what begins later opens after the end. */
const LAST = 13;
const OFFERS = new Map(catalogue().map((o) => [o.kind, o]));

/** What a place can still spend this round: the four goods of a building site, and minutes of its builders. */
function purse(s: State, at: string, parts: Part[]) {
  const left = SITE.map((g) => s.stock(at, g)), quarters = s.quarters(at);
  let minutes = quarters.reduce((n, q) => n + (q.works.find((w) => w.kind === BUILDERS)?.lines ?? 0), 0) * 1000 * 411 * 90 * 2.5;
  const cost = (kind: number, lines: number): number[] => OFFERS.get(kind)!.tonnes.map((t) => t * T * lines);
  const spend = (kg: readonly number[], share = 1): void => { kg.forEach((n, i) => { left[i]! -= n * share; }); minutes -= kg[0]! * 11 * share; };
  for (const x of s.sites(at)) if (!OFFERS.get(x.kind)!.perKilometre) spend(cost(x.kind, x.lines), (100 - x.stage) / 100);
  return (kind: number, lines: number, quarter: number): number => {
    let n = lines;
    while (n > 0 && !(cost(kind, n).every((kg, i) => kg <= left[i]!) && cost(kind, n)[0]! * 11 <= minutes)) n -= 1;
    if (n > 0) { spend(cost(kind, n)); parts.push({ type: 'build', at, kind, lines: n, quarter }); }
    return n;
  };
}

/** What the bot of a place does in a round, seen just after its opening. */
export function botParts(s: State, at: string, round: number): Part[] {
  const parts: Part[] = [], build = purse(s, at, parts), quarters = s.quarters(at), works = s.works(at), sites = s.sites(at), people = quarters.reduce((n, q) => n + q.people, 0);
  const big = at === 'Mumbai', maker = at === 'Faridabad';
  const lines = (kind: number): number => (works.find((w) => w.kind === kind)?.lines ?? 0) + sites.filter((x) => x.kind === kind).reduce((n, x) => n + x.lines, 0);
  const most = (kind: number): number => quarters.reduce((a, b) => ((b.works.find((w) => w.kind === kind)?.lines ?? 0) > (a.works.find((w) => w.kind === kind)?.lines ?? 0) ? b : a)).q;
  /** In small groups, which find room in a town where one large block does not. */
  const many = (kind: number, want: number, quarter: number, group: number): number => { let n = 0; while (n < want) { const k = build(kind, Math.min(group, want - n), quarter); if (k === 0) break; n += k; } return n; };
  const serve = (kind: number, serves: number, limit: number, group: number): void => {
    let lacking = Math.min(limit, Math.ceil(people / serves) - lines(kind));
    const coming = (q: number): number => sites.filter((x) => x.kind === kind && x.quarter === q).reduce((n, x) => n + x.lines, 0);
    const lack = (q: Quarters[number]): number => q.people / serves - (q.works.find((w) => w.kind === kind)?.lines ?? 0) - coming(q.q);
    for (const q of [...quarters].sort((a, b) => lack(b) - lack(a) || a.q - b.q)) { if (lacking <= 0 || lack(q) < 0.3) return; lacking -= many(kind, Math.min(lacking, Math.max(1, Math.round(lack(q))), 12), q.q, group); }
  };

  if (at === 'Malwa' && round < 15) { const there = s.stock('Rewari', GRAIN); if (there < STORE) for (let i = 0; i < 4; i += 1) parts.push({ type: 'send', good: GRAIN, from: at, to: 'Rewari', kg: Math.floor((STORE - there) / 4) }); }
  if (maker || big) {
    // Kitchens wait for machines more than for cement: better tools, and two hours longer once a meeting has agreed.
    if (round === 0) parts.push({ type: 'tools', at, kind: MACHINES, lines: big ? 1 : 4 });
    if (round === 2) parts.push({ type: 'meet', at, about: MACHINES, rounds: 6 });
    if (round > 2 && s.place(at).trust >= 400) parts.push({ type: 'run', at, kind: MACHINES, run: 'more' });
  }
  const spare = maker ? s.stock(at, PARTS) - 1.2e6 : 0;
  // Everybody's building waits for machines. Each place gets some, by its people, but the junction never so little that nothing opens there.
  if (round < 14 && spare > 3e5) for (const [to, share] of [['Mumbai', 0.55], ['Malwa', 0.3], ['Rewari', 0.15]] as const) parts.push({ type: 'send', good: PARTS, from: at, to, kg: Math.floor(spare * share) });
  if (round === 0 && at !== 'Rewari') build(BUILDERS, big ? 10 : 4, most(BUILDERS));
  if (round < LAST) {
    if (lines(WORKSHOPS) === 0) build(WORKSHOPS, people > 5e6 ? 3 : 1, most(BUILDERS));
    const seats = (works.find((w) => w.kind === WORKSHOPS)?.lines ?? 0) * 3000;
    if (seats > 0) parts.push({ type: 'train', at, kind: BUILDERS, many: seats });
  }
  if (round > LAST) return parts;
  serve(KITCHENS, 50_000, 60, 2);
  serve(CLINICS, 50_000, 4, 4);
  if (round === 6 && !big) parts.push({ type: 'tools', at, kind: FARMING, lines: { Faridabad: 4, Malwa: 30, Rewari: 8 }[at] ?? 4 });
  if (round > 1) for (const q of [...quarters].sort((a, b) => b.poor - a.poor || a.q - b.q).slice(0, 4)) many(HOMES, big ? 24 : 3, q.q, 4);
  return parts;
}

/** What `createCampaign` asks at each of its points. A bot answers once a round, from the picture of the opening. */
export function thinker(world: WorldData): Think {
  const mirror = lookAt(world), { state } = mirror;
  return (picture, seat): Act[] => {
    mirror.look(picture);
    if (state.tick !== 0) return [];
    // Each part is an act of its own, so that one refusal takes no other with it.
    return world.seats[seat]!.regions.flatMap((at) => botParts(state, at, state.round)).map((part, n) => ({ seat, n, parts: [part] }));
  };
}
