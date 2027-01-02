// Messages and postings. A message has one class, made and used in fixed phases; a posting has one identity and moves goods from one account to
// another. Whatever is left over, used twice or sent to somebody who has already been worked stops the run.
import { add, at, type Block, type Col, col, cols, put } from './block';
import { type Class, SENDS, SIZE, STEPS, stepsOf, type Sys } from './layout';
import { SITE_GOODS, COAL } from './world';
import { checked, Stop } from './whole';

export type Phase = 'Ask' | 'Grant' | 'Run' | 'Post' | 'Live' | 'Judge' | 'Prove' | 'Blows' | 'Books' | 'Choose' | 'Settle' | 'Book' | 'Play';

/** In which phases a class may be made, and in which used. At the end of the last of these none may be left. */
const WHEN: Record<Class, readonly [made: readonly Phase[], used: readonly Phase[]]> = {
  ask: [['Ask', 'Grant'], ['Grant']], // work by hand is asked for inside the grant, when rank 1 has been heard
  post: [['Run'], ['Post', 'Live', 'Judge']],
  word: [['Post', 'Live', 'Judge'], ['Live', 'Judge', 'Prove']],
  blow: [['Blows'], ['Blows']],
  plan: [['Choose', 'Settle'], ['Settle', 'Book']],
  act: [['Play'], ['Play']],
  tick: [['Play'], ['Play']],
};

export interface Message { kind: number; row: number; amount: number; used: boolean }

/** Whether a message may still be used in a phase. What was granted goes to whoever is worked there, and is late when its receiver comes no more. */
const usedIn = (k: number, phase: Phase): boolean => {
  const [, to, cls] = SENDS[k]!;
  return WHEN[cls][1].includes(phase) && (cls !== 'post' || STEPS.some(([p, who]) => p === phase && who.split(' ').includes(to)));
};

/** Nobody can use it in this phase or a later one of its class. */
const isLate = (k: number, phase: Phase): boolean => { const used = WHEN[SENDS[k]![2]][1], i = used.indexOf(phase); return i < 0 || !used.slice(i).some((p) => usedIn(k, p)); };

/** The number of a message in layout.ts. One that is not listed there has no class, and stops the run when its file loads. */
export function kind(from: Sys, to: Sys, cls: Class, what: string): number {
  const i = SENDS.findIndex((s) => s[0] === from && s[1] === to && s[2] === cls && s[3] === what);
  if (i < 0) throw new Stop(`no message ${from} to ${to}, ${cls}: ${what}`);
  return i;
}
const nameOf = (k: number): string => { const [from, to, cls, what] = SENDS[k]!; return `${from} to ${to}, ${cls}: ${what}`; };

export class Mail {
  private phase: Phase = 'Play';
  private messages: Message[] = [];
  /** The step of the closing that is being worked. Words go only to somebody who comes later. */
  private step = -1;

  /** Begins a phase. What the last one should have used must be gone. */
  enter(phase: Phase): void {
    const late = this.messages.find((m) => !m.used && isLate(m.kind, phase));
    if (late) throw new Stop(`left over at ${phase}: ${nameOf(late.kind)}, row ${late.row}`);
    this.phase = phase;
    this.messages = this.messages.filter((m) => !m.used);
  }
  /** Says who is being worked, in a closing. `phase` is 0 for Post, 1 for Live, 2 for Judge, 3 for Prove, as in STEPS. */
  work(who: Sys, phase: number): void {
    const step = stepsOf(who).find((s) => Math.floor(s / 100) === phase);
    if (step === undefined || step <= this.step) throw new Stop(`${who} is not worked here`);
    this.step = step;
  }
  /** The closing is over. */
  rest(): void {
    this.step = -1;
  }

  send(k: number, row: number, amount: number): void {
    const [, to, cls] = SENDS[k]!;
    if (!WHEN[cls][0].includes(this.phase)) throw new Stop(`made in ${this.phase}: ${nameOf(k)}`);
    if (cls === 'word' && stepsOf(to).at(-1)! <= this.step) throw new Stop(`${to} has already been worked: ${nameOf(k)}`);
    this.messages.push({ kind: k, row, amount, used: false });
  }

  /** Every message of one kind that waits, in the order they were sent. */
  waiting(k: number): Message[] {
    return this.messages.filter((m) => m.kind === k && !m.used);
  }

  /** Uses a message, or hears and refuses it. Once. */
  use(m: Message): Message {
    if (!usedIn(m.kind, this.phase)) throw new Stop(`used in ${this.phase}: ${nameOf(m.kind)}`);
    if (m.used) throw new Stop(`used twice: ${nameOf(m.kind)}, row ${m.row}`);
    m.used = true;
    return m;
  }
}

// ---- The ledger of goods

const { R, G } = SIZE;
const YARD = col('stock', 'in the yard'), RESTART = col('power', 'restart fuel, kg'), SITES = cols('project', 'goods brought');
const FLOWS = cols('ledger', 'opened, made, used, eaten, spoiled, lost, salvaged, on the way');
const OPENED = FLOWS[0]!, WAY = FLOWS[7]!, OVER = cols('ledger', 'come in, gone out over the edge');
const LOAD = { good: col('load', 'good'), kg: col('load', 'kg'), state: col('load', 'state') };

/** Where goods stand, or what became of them. Made and salvaged are where goods come from; used, eaten, spoiled and lost are where they go. */
export type Account = { at: 'yard' | 'restart' | 'site'; row: number } | { at: 'way' | 'made' | 'salvaged' | 'used' | 'eaten' | 'spoiled' | 'lost' | 'come' | 'gone' };
const FLOW = { made: 1, used: 2, eaten: 3, spoiled: 4, lost: 5, salvaged: 6, way: 7 } as const;
const SOURCES = ['made', 'salvaged', 'come'], ENDS = ['used', 'eaten', 'spoiled', 'lost', 'gone'];

function change(block: Block, good: number, a: Account, kg: number): void {
  let c: Col, row = good;
  if (a.at === 'yard') { c = YARD; row = a.row * G + good; }
  else if (a.at === 'restart') { c = RESTART; row = a.row; if (good !== COAL) throw new Stop('restart fuel is coal'); }
  else if (a.at === 'site') { const i = SITE_GOODS.indexOf(good as never); if (i < 0) throw new Stop(`good ${good} does not stand at a site`); c = SITES[i]!; row = a.row; }
  else if (a.at === 'come' || a.at === 'gone') c = OVER[a.at === 'come' ? 0 : 1]!;
  else c = FLOWS[FLOW[a.at]]!;
  add(block, c, row, kg);
}

/** Postings of one turn. Each has a name of its own and is booked once: one account down, one up. */
export class Postings {
  private booked = new Set<string>();

  get size(): number { return this.booked.size; }
  /** Forgets what was booked after a mark, when an act was undone. */
  cut(size: number): void { if (size < this.booked.size) this.booked = new Set([...this.booked].slice(0, size)); }

  book(block: Block, id: string, good: number, from: Account, to: Account, kg: number): void {
    if (this.booked.has(id)) throw new Stop(`booked twice: ${id}`);
    this.booked.add(id);
    if (ENDS.includes(from.at) || SOURCES.includes(to.at)) throw new Stop(`${id}: goods do not come back from ${from.at} or go to ${to.at}`);
    if (kg < 0) throw new Stop(`${id}: ${kg} kg`);
    // A source counts up what came from it; a place loses it.
    change(block, good, from, SOURCES.includes(from.at) ? kg : -kg);
    change(block, good, to, kg);
  }
}

/** Kilograms of a good in every place: yards, restart stores, sites, and on the way. */
function standing(block: Block, good: number): number {
  let n = at(block, WAY, good);
  const more = (kg: number) => { n = checked(n + kg, 0, Number.MAX_SAFE_INTEGER, `good ${good}, all that stands`); };
  for (let r = 0; r < R; r++) more(at(block, YARD, r * G + good));
  if (good === COAL) for (let r = 0; r < R; r++) more(at(block, RESTART, r));
  const site = SITE_GOODS.indexOf(good as never);
  if (site >= 0) for (let row = 0; row < SITES[site]!.rows; row++) more(at(block, SITES[site]!, row));
  return n;
}

/** Opens the ledger of a round with what stands now. */
export function openLedger(block: Block): void {
  for (let good = 0; good < G; good++) {
    for (let f = 1; f < 7; f++) put(block, FLOWS[f]!, good, 0);
    for (const c of OVER) put(block, c, good, 0);
    put(block, OPENED, good, standing(block, good));
  }
}

/** Opening + made + salvaged + come in = what stands now + used + eaten + spoiled + lost + gone out, to the unit. Stops with the good, the round and the phase. */
export function balance(block: Block, round: number, phase: Phase): void {
  const way = new Float64Array(G);
  for (let row = 0; row < LOAD.state.rows; row++) if (at(block, LOAD.state, row) > 1) {
    const good = at(block, LOAD.good, row);
    way[good] = checked(way[good]! + at(block, LOAD.kg, row), 0, Number.MAX_SAFE_INTEGER, `good ${good}, all that is on the way`);
  }
  for (let good = 0; good < G; good++) {
    const f = (i: number) => BigInt(at(block, FLOWS[i]!, good));
    // Each field is exact, and their sums can pass 2^53.
    const over = (i: number) => BigInt(at(block, OVER[i]!, good)), came = f(0) + f(1) + f(6) + over(0), went = BigInt(standing(block, good)) + f(2) + f(3) + f(4) + f(5) + over(1);
    if (came !== went) throw new Stop(`good ${good}, round ${round}, ${phase}: ${came} kg came and ${went} kg are accounted for`);
    if (BigInt(way[good]!) !== f(7)) throw new Stop(`good ${good}, round ${round}, ${phase}: the loads on the way hold ${way[good]} kg and the ledger ${f(7)}`);
  }
}
