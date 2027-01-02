// Answers from one saved report: what machine this was, what was slow, which part, and what happened just before it
// broke. Nothing is sent anywhere. src/main.ts hands it to whoever it watches; docs/ARCHITECTURE.md says how to read a report.
import { clean } from '../../desktop/clean.mjs';
import { Card } from './card';
import { type Line, Ring, round, type Summary, Timers } from './figures';
import { createPanel } from './panel';
import { type PeerLine, Peers, type Split } from './peers';
import { type Broken, brokenBy, type Watched } from './worker';

const ROW_EVERY_MS = 10_000;
/** An hour of rows. */
const ROWS = 360;
const NOTES = 80;
const MAX_FAULTS = 8;
/** A frame this long is noted, if it also took three times as long as is usual here. */
const SLOW_MS = 100;
const LAST_RUN = 'higher-phase:last-run';
/** What a row of the history holds, in this order. Nought where there was no figure. */
export const COLUMNS = ['atSec', 'round', 'turn', 'frameMean', 'frameP95', 'frameWorst', 'scriptP95', 'cardMean', 'turnMean', 'heapMB'] as const;
/** `picture` is the time between two pictures of the map: it leaves frames out while the card is behind, and `frame` does not show that. */
const KNOWN = ['frame', 'picture', 'script'] as const;
/** The parts of the loop in src/main.ts that do not overlap. */
const PARTS = ['input', 'session', 'screens', 'map', 'sound'] as const;
type Part = (typeof PARTS)[number] | 'script';

export interface GameFacts { scenario: string; scenarioVersion: number; seed: number; role: string }
export interface Fault extends Omit<Broken, 'inside'> {
  where: 'page' | 'worker';
  atSec: number;
  /** The same error again is only counted. */
  times: number;
  inside: string[];
  round: number | null;
  turn: number | null;
  /** The last things that happened before it, and the figures as they stood. */
  before: string[];
  figures: Figures;
}
export interface Figures {
  frames: Line[];
  card: Summary | null;
  drawCalls: Summary | null;
  triangles: Summary | null;
  longTasks: Summary | null;
  /** From the page: a message goes to the worker and its answer comes back. */
  roundTrips: Line[];
  worker: Line[];
  peers: PeerLine[];
}
export interface Report {
  made: string;
  version: string;
  protocol: number;
  atSec: number;
  /** When the map was ready. Null if it never was. */
  loadedAtSec: number | null;
  machine: Record<string, unknown>;
  game: (GameFacts & { round: number; turn: number }) | null;
  figures: Figures;
  history: { columns: readonly string[]; rows: number[][] };
  happened: string[];
  faults: Fault[];
  faultsLeftOut: number;
  splits: Split[];
  /** The run before this one, as it last stood. `closed` is false when it ended without the page being left. */
  lastRun: unknown;
}

interface Port {
  postMessage(m: never): void;
  onmessage: ((e: never) => void) | null;
  onerror: ((e: never) => void) | null;
  terminate(): void;
}

export interface Options {
  version: string;
  protocol: number;
  /** False leaves everything out. */
  on?: boolean;
  /** What the game alone can say of this machine now, for example the quality it draws at. */
  facts?: () => Record<string, unknown>;
  /** Names that are kept on this machine and may not be in a report. */
  hidden?: () => (string | null)[];
}

const heap = (): number | null => {
  const m = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  return m ? round(m.usedJSHeapSize / 2 ** 20) : null;
};
const whenIdle = (fn: () => void): void => { if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 2000 }); else setTimeout(fn); };

export function createMonitor({ version, protocol, on: wanted = true, facts = () => ({}), hidden = () => [] }: Options) {
  let on = wanted;
  const parts = new Timers(1024);
  // Known from the start, so that they always stand in this order.
  for (const name of [...KNOWN, ...PARTS]) parts.begin(name);
  parts.drop();
  const trips = new Timers(256);
  const cardTime = new Ring(128);
  const card = new Card(cardTime);
  const calls = new Ring(1024);
  const triangles = new Ring(1024);
  const long = new Ring(128);
  const peers = new Peers();
  const rows = new Float32Array(ROWS * COLUMNS.length);
  let rowCount = 0;
  const notes: string[] = [];
  /** The recorder of a test version. */
  let listener: (kind: 'note' | 'fault', what: unknown) => void = () => {};
  const faults: Fault[] = [];
  let faultsLeftOut = 0;
  const secret = new Set<string>();
  let threadLines: Line[] = [];
  let game: GameFacts | null = null;
  let now = { round: -1, turn: -1 };
  let last = -1;
  /** What a frame usually takes here. */
  let usual = 16;
  let drawn = -1;
  /** The frame in which the map was last drawn. */
  let drawnAt = -1;
  let loadedAt: number | null = null;
  let lastRun: unknown = null;
  const seconds = (): number => round(performance.now() / 1000);

  function note(text: string): void {
    if (!on) return;
    notes.push(`${seconds().toFixed(1)} s: ${text}`);
    if (notes.length > NOTES) notes.shift();
    listener('note', text);
  }
  const hiding = (): string[] => [...secret, ...hidden().filter((w) => w !== null)];
  const figures = (): Figures => ({
    frames: parts.lines(), card: cardTime.summary(), drawCalls: calls.summary(), triangles: triangles.summary(), longTasks: long.summary(),
    roundTrips: trips.lines(), worker: threadLines, peers: peers.lines(),
  });

  function broke(where: Fault['where'], b: Broken): void {
    // The simulation's error comes from the worker first and is thrown again on the page: one fault, counted twice.
    // A worker's own error event has no stack and has "Uncaught" before the words.
    const same = faults.find((f) => f.message === b.message && f.stack === b.stack)
      ?? (b.stack === '' ? faults.find((f) => f.where === where && b.message.includes(f.message)) : undefined);
    if (same) { same.times += 1; return; }
    if (faults.length === MAX_FAULTS) { faultsLeftOut += 1; return; }
    const before = notes.slice(-25);
    note(`${b.kind} in the ${where}`);
    faults.push({ ...b, where, atSec: seconds(), times: 1, round: game && now.round, turn: game && now.turn, before, figures: figures() });
    const { figures: _, before: __, ...f } = faults.at(-1)!;
    listener('fault', { ...f, message: clean(f.message, hiding()), stack: clean(f.stack, hiding()) });
    keep(false);
  }

  function history(from: number): number[][] {
    const out: number[][] = [];
    for (let i = Math.max(0, rowCount - ROWS, from); i < rowCount; i++) {
      const at = (i % ROWS) * COLUMNS.length;
      out.push(Array.from(rows.subarray(at, at + COLUMNS.length), round));
    }
    return out;
  }
  function addRow(): void {
    const frame = parts.summary('frame');
    rows.set([
      seconds(), now.round, now.turn, frame?.mean ?? 0, frame?.p95 ?? 0, frame?.worst ?? 0, parts.summary('script')?.p95 ?? 0,
      cardTime.summary()?.mean ?? 0, trips.summary('turn')?.mean ?? 0, heap() ?? 0,
    ], (rowCount % ROWS) * COLUMNS.length);
    rowCount += 1;
  }

  /** An error can come before the game has all its parts. */
  const known = (): Record<string, unknown> => { try { return facts(); } catch { return {}; } };
  /** Every text in it that came from an error is cleaned. All others are words of ours and numbers. */
  function report(): Report {
    const hide = hiding();
    return {
      made: new Date().toISOString(), version, protocol, atSec: seconds(), loadedAtSec: loadedAt,
      machine: {
        browser: navigator.userAgent, cores: navigator.hardwareConcurrency, memoryGB: (navigator as { deviceMemory?: number }).deviceMemory ?? null,
        window: [innerWidth, innerHeight], screen: [screen.width, screen.height], pixelRatio: devicePixelRatio,
        card: card.name, cardTimed: __HP_TEST_BUILD__ && card.timed, heapMB: heap(), ...known(),
      },
      game: game && { ...game, ...now },
      figures: figures(), history: { columns: COLUMNS, rows: history(0) }, happened: [...notes],
      faults: faults.map((f) => ({ ...f, message: clean(f.message, hide), stack: clean(f.stack, hide) })),
      faultsLeftOut, splits: [...peers.splits], lastRun,
    };
  }
  /** Leaves the end of this run for the next one to find, in case the page dies. */
  function keep(closed: boolean): void {
    try {
      const { machine: _, lastRun: __, ...r } = report();
      localStorage.setItem(LAST_RUN, JSON.stringify({ ...r, history: { columns: COLUMNS, rows: history(rowCount - 30) }, faults: r.faults.slice(0, 3), closed }));
    } catch { /* No room or no storage: then only this run can be reported. */ }
  }
  function save(): void {
    const url = URL.createObjectURL(new Blob([JSON.stringify(report(), null, 1)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `higher-phase-report-${new Date().toISOString().slice(0, 19).replace(/[-:]/g, '').replace('T', '-')}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  if (on) {
    try { lastRun = JSON.parse(localStorage.getItem(LAST_RUN) ?? 'null'); } catch { /* Then there is none. */ }
    window.addEventListener('error', (e) => {
      if (!e.error && !e.message) return;
      const b = brokenBy(e.error ?? e.message, 'error', parts.open());
      // From a worker that nobody watches, such as that of the sound, only the place is known. One we watch has told already.
      const told = e.error ? undefined : faults.find((f) => f.where === 'worker' && b.message.includes(f.message));
      broke('page', told ?? { ...b, stack: b.stack || `${e.filename}:${e.lineno}:${e.colno}` });
      parts.drop();
    });
    window.addEventListener('unhandledrejection', (e) => broke('page', brokenBy(e.reason, 'rejection', [])));
    window.addEventListener('pagehide', () => keep(true));
    document.addEventListener('visibilitychange', () => { last = drawnAt = -1; note(document.hidden ? 'window hidden' : 'window shown'); });
    try {
      new PerformanceObserver((list) => { for (const e of list.getEntries()) long.add(e.duration); }).observe({ type: 'longtask' });
    } catch { /* Only Chromium tells. */ }
    setInterval(() => whenIdle(() => { if (__HP_TEST_BUILD__) addRow(); keep(false); }), ROW_EVERY_MS);
    const panel = __HP_TEST_BUILD__ ? createPanel(() => ({ figures: figures(), faults, splits: peers.splits, heapMB: heap(), card: card.timed })) : null;
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.shiftKey || (e.code !== 'F8' && !(e.code === 'F9' && panel))) return;
      e.preventDefault();
      if (e.code === 'F9') panel?.toggle(); else save();
    });
    // The desktop shell asks here when F8 is pressed: it gets the key before the page does. `hide` and `names` go no
    // further than the shell: what to take out of its log, and whether the window may show a name.
    // For tests/monitor/browser.mjs, which turns it off and on again in one game to measure its cost.
    Object.assign(window, { monitorOn: (yes: boolean) => { on = yes; last = drawnAt = -1; parts.drop(); }, monitorReport: () => ({
      report: report(), hide: hiding(), names: secret.size > 0 || document.querySelector('input:not([type=range])') !== null,
    }) });
  }

  return {
    report,
    /** What the player orders, in test versions only. */
    order(type: string): void { if (__HP_TEST_BUILD__) note(`order ${type}`); },
    /** Each thing that happens, for the recorder. */
    listen(to: typeof listener): void { listener = to; },
    hiding,
    /** At the head of each frame. `at` is what requestAnimationFrame gave. */
    frame(at: number): void {
      if (!on) return;
      if (last >= 0) {
        const took = at - last;
        parts.add('frame', took);
        if (took > SLOW_MS && took > 3 * usual) {
          const most = parts.largest(PARTS);
          note(`a frame of ${Math.round(took)} ms, ${most.ms > took / 2 ? `${most.name} ${Math.round(most.ms)}` : 'most of it outside the parts we time'}`);
        }
        usual += (Math.min(took, 200) - usual) / 64;
      }
      last = at;
      parts.begin('script');
    },
    begin(part: Part): void { if (on) parts.begin(part); },
    end(part: Part): void { if (on) parts.end(part); },
    graphics(canvas: HTMLCanvasElement): void {
      if (!on) return;
      card.open(canvas);
      canvas.addEventListener('webglcontextlost', () => { card.lost(); note('graphics context lost'); });
      canvas.addEventListener('webglcontextrestored', () => { card.open(canvas); note('graphics context back'); });
    },
    beforeMap(): void { if (on) { parts.begin('map'); if (__HP_TEST_BUILD__) card.begin(); } },
    /** `pictures` is how many the map has drawn: it leaves a frame out while the card is behind. */
    afterMap(cost: { calls: number; triangles: number }, pictures: number): void {
      if (!on) return;
      if (__HP_TEST_BUILD__) card.end(pictures !== drawn);
      parts.end('map');
      if (pictures === drawn) return;
      drawn = pictures;
      if (drawnAt >= 0 && last >= drawnAt) parts.add('picture', last - drawnAt);
      drawnAt = last;
      calls.add(cost.calls);
      triangles.add(cost.triangles);
    },
    loaded(): void { loadedAt = seconds(); note('map ready'); },
    /** A game begins, or there is none any more. The figures begin again with each game. */
    play(next: GameFacts | null): void {
      if (!on) return;
      if (next) { for (const x of [parts, trips, cardTime, calls, triangles, long, peers]) x.clear(); threadLines = []; last = drawnAt = -1; }
      game = next;
      now = { round: -1, turn: -1 };
      note(next ? `game begins: ${next.scenario}, ${next.role}` : 'game left');
    },
    /** Once a frame in a game. Events are told by their kind and seat, never by who. */
    see(roundNow: number, turn: number, events: readonly { type: string; seat?: number | null; problem?: string }[]): void {
      if (!on) return;
      if (roundNow !== now.round) note(`round ${roundNow}, turn ${turn}`);
      now.round = roundNow;
      now.turn = turn;
      for (const e of events) note([e.type, e.seat == null ? '' : `seat ${e.seat}`, e.problem ?? ''].filter(Boolean).join(' '));
    },
    /** Puts itself between the page and its worker: times each answer, and keeps the worker's own figures. */
    thread<T extends Port>(real: T): T {
      if (!on) return real;
      const NAMES: Record<string, string> = { play: 'turn', played: 'turn', ask: 'question', answer: 'question' };
      const own: Port = {
        postMessage(m: { t: string }) { const name = NAMES[m.t]; if (name) trips.begin(name); real.postMessage(m as never); },
        onmessage: null, onerror: null, terminate: () => real.terminate(),
      };
      real.onmessage = (e: MessageEvent<Watched | { t: 'other' }>) => {
        const m = e.data;
        if (m.t === 'watched') {
          threadLines = m.lines;
          if (m.broken) broke('worker', m.broken);
          return;
        }
        const name = NAMES[m.t];
        if (name) trips.end(name);
        own.onmessage?.(e as never);
      };
      real.onerror = (e: ErrorEvent) => { broke('worker', { kind: 'error', message: e.message || 'the worker did not start', stack: '', inside: [] }); own.onerror?.(e as never); };
      return own as T;
    },
    /** For src/net (NetWatch there). */
    net: on ? {
      sent: (turn: number) => peers.sent(turn),
      answered: (seat: number | null, turn: number) => peers.answered(seat, turn),
      behind: (seat: number | null, turns: number) => peers.behind(seat, turns),
      differ: (split: Omit<Split, 'tables'> & { tables?: Split['tables'] }) => peers.differ({ tables: null, ...split }),
      hide: (words: readonly string[]) => { for (const w of words) if (w.trim() !== '') secret.add(w.trim()); },
    } : undefined,
  };
}
export type Monitor = ReturnType<typeof createMonitor>;
