// Records a whole game by itself, in a test version only (HP_TEST_BUILD, vite.config.ts). Without that switch nothing of this
// folder is in the bundle, and desktop/release.mjs refuses one that holds it. docs/RECORDING.md says what is kept and how to read it.
import { clean } from '../../../desktop/clean.mjs';
import type { Intent } from '../../shared/input';
import type { Replay, SaveFile } from '../../shared/net';
import type { Monitor } from '../index';
import { type Entry, FORMAT, type Head, MARK } from './format';
import { type Line, MAX_RECORDING, Post } from './post';
import { Screens } from './screens';
import { Store } from './store';
import './record.css';

const WRITE_MS = 2000;
const FIGURES_MS = 10_000;
/** Past this, only turns and hashes. */
const MAX_ALL = 12 * 2 ** 20;
const HOST_KEY = 'higher-phase:host-key';

type Opening = Omit<Replay, 'log' | 'turns'>;
export interface Facts { version: string; commit: string; root: HTMLElement; monitor: Monitor; hidden(): string[]; /** The player's settings of this machine. */ settings(): unknown }

const random = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
/** The same on every machine of a game, and when it is loaded again. */
function gameOf(o: Opening): string {
  const text = JSON.stringify([o.scenario.key, o.scenario.version, o.seed, o.seats.map((s) => [s.seat, s.line, s.bot])]);
  let [a, b] = [0x811c9dc5, 0x9e3779b1];
  for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 0x01000193); b = Math.imul(b ^ text.charCodeAt(i), 0x85ebca6b) ^ (b >>> 13); }
  return [a, b].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
/** One line, in ASCII alone. */
const lineOf = (v: unknown): string => `${JSON.stringify(v).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`)}\n`;
function hostKey(): string {
  try {
    const old = localStorage.getItem(HOST_KEY);
    if (old && /^[0-9a-f]{16}$/.test(old)) return old;
    const key = random();
    localStorage.setItem(HOST_KEY, key);
    return key;
  } catch { return random(); }
}

export function createRecorder({ version, commit, root, monitor, hidden, settings }: Facts) {
  const opened = Store.open().catch((e: unknown): null => { console.warn('recording is off:', e); return null; });
  const key = hostKey();
  let opening: { game: Opening; base: SaveFile | null } | null = null;
  let id = '';
  let game = '';
  let began = 0;
  let chars = 0;
  let waiting = '';
  let full: 'turns' | 'nothing' | null = null;
  let working: Promise<unknown> = Promise.resolve();
  let figuresAt = 0;
  const ms = (): number => Math.round(performance.now() - began);
  const cleaned = (text: string): string => clean(text, hidden());

  function write(e: Entry): void {
    if (id === '' || full === 'nothing') return;
    if (full === 'turns' && e[0] !== 'turn' && e[0] !== 'hash' && e[0] !== 'state') return;
    const line = lineOf(e);
    const over = chars + line.length > MAX_RECORDING - 100 ? 'nothing' : chars + line.length > MAX_ALL && full === null ? 'turns' : full;
    if (over !== full) { full = over; const end = lineOf(['full', ms(), over]); waiting += end; chars += end.length; if (over === 'nothing' || (e[0] !== 'turn' && e[0] !== 'hash' && e[0] !== 'state')) return; }
    waiting += line;
    chars += line.length;
  }
  function flush(): void {
    if (waiting === '' || id === '') return;
    const [to, text] = [id, waiting];
    waiting = '';
    working = working.then(async () => (await opened)?.add(to, text)).catch((e: unknown) => console.warn('recording could not be written:', e));
  }
  const screens = new Screens(root, write, cleaned);
  /** The state a game stands at, when it is not its beginning. Its players' names stay here. */
  function base(save: SaveFile): void { write(['state', save.replay.turns, save.hash, save.snapshot]); }

  monitor.listen((kind, what) => {
    if (kind === 'note') write(['note', ms(), what as string]);
    else write(['fault', ms(), what]);
  });
  setInterval(() => {
    if (id === '') return;
    if (performance.now() - figuresAt > FIGURES_MS) {
      figuresAt = performance.now();
      const { figures, machine } = monitor.report();
      write(['figures', ms(), { ...figures, heapMB: machine['heapMB'] }]);
    }
    flush();
  }, WRITE_MS);
  window.addEventListener('pagehide', () => { if (id !== '') screens.leave(ms()); flush(); });
  const says = document.createElement('p');
  says.className = 'records';
  says.textContent = 'Test version. It records how the game is played.';

  const api = {
    /** From src/net: a game begins or is loaded. It may still be the trial of a save. */
    begun(next: Opening, save: SaveFile | null): void {
      opening = { game: next, base: save };
    },
    /** From src/net: a turn has been played. */
    played(turn: number, commands: readonly unknown[], bots: readonly unknown[], hash: number | null): void {
      // A guest whose world was put right goes on from what the host sent.
      if (opening?.base && id !== '') {
        if (opening.base.replay.turns === turn && gameOf(opening.game) === game) { base(opening.base); opening = null; }
      }
      if (commands.length > 0 || bots.length > 0) write(['turn', turn, [...commands], [...bots]]);
      if (hash !== null) write(['hash', turn + 1, hash]);
    },
    /** A game is on the screen, or none any more. */
    play(seat: number | null, on: boolean): void {
      if (id !== '') { screens.leave(ms()); flush(); id = ''; }
      if (!on || !opening) return;
      const { game: o, base: save } = opening;
      opening = null;
      id = random();
      game = gameOf(o);
      began = figuresAt = performance.now();
      chars = 0;
      full = null;
      const [now, g] = [id, game];
      const before = working.then(async () => { const s = await opened; if (!s) return null; const old = await s.before(g); await s.begin(now, g); s.current = now; return old; });
      working = before.catch(() => null);
      const head: Head = {
        kind: MARK, format: FORMAT, game, id, made: new Date().toISOString(), seat, version, commit, rules: o.protocol, scenario: o.scenario, settings: {}, seed: o.seed,
        seats: o.seats.map((s) => ({ seat: s.seat, line: s.line, by: s.bot ? 'bot' : 'person' })),
      };
      const line = lineOf(head);
      waiting = line;
      chars = line.length;
      // Without an opening state the file begins at the first turn of the seed.
      if (save) base(save);
      if (save) void before.then((old) => { if (old && id === now) write(['from', ms(), old]); }).catch(() => {});
      write(['machine', ms(), { ...monitor.report().machine, settings: settings() }]);
      screens.begin(ms());
      flush();
    },
    intents(list: readonly Intent[]): void { if (id !== '') screens.intents(list, ms()); },
    refused(): void { if (id !== '') screens.no(); },
    /** Once a frame, after the interface. */
    frame(): void {
      if (id !== '') { screens.look(ms()); if (says.isConnected) says.remove(); return; }
      const title = root.querySelector('.title') !== null;
      if (title !== says.isConnected) { if (title) document.body.append(says); else says.remove(); }
    },
    /** From src/net: a room's line for the post. */
    room(line: Line): { hear(from: string, fromHost: boolean, bytes: Uint8Array): void; stop(): void } {
      let post: Post | null = null;
      void opened.then((s) => { if (s) post = new Post(line, key, s, s); });
      const timer = setInterval(() => void post?.tick(performance.now()).catch(() => {}), 500);
      return { hear: (from, fromHost, bytes) => post?.hear(from, fromHost, bytes, performance.now()), stop: () => clearInterval(timer) };
    },
  };
  Object.assign(window, { recordings: {
    /** For the desktop shell, which writes files. */
    unfiled: async () => { await working; return (await opened)?.unfiled() ?? []; },
    filed: async (what: Parameters<Store['filed']>[0]) => (await opened)?.filed(what),
    /** For Shift+F8, and for tests. Every recording of the last game, each as a text. */
    last: async (): Promise<string[]> => { flush(); await working; const s = await opened; return s && game !== '' ? Promise.all((await s.ofGame(game)).map((of) => s.whole(of))) : []; },
  } });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'F8' || !e.shiftKey || e.repeat) return;
    void (window as unknown as { recordings: { last(): Promise<string[]> } }).recordings.last().then((all) => all.forEach((text, n) => {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/x-ndjson' }));
      Object.assign(document.createElement('a'), { href: url, download: `higher-phase-game-${game}-${n}.ndjson` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }));
  });
  return api;
}
export type Recorder = ReturnType<typeof createRecorder>;
