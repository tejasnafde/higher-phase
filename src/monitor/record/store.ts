// Where recordings lie on this machine: IndexedDB, in the browser and on the desktop, in small pieces as they are made. All
// text is plain ASCII, so a character is a byte. The desktop shell writes the same pieces into files (desktop/recordings.mjs).
import { type Inbox, type Outbox, PIECE_CHARS, type Received } from './post';

/** Games kept. The oldest goes first, with all that players sent of it. */
export const GAMES_KEPT = 20;
/** What the shell is given of one recording at a time. */
const MAX_FILED = 2 ** 20;

interface Own { id: string; game: string; made: number; chars: number; filed: number; /** The host it is for, and how much that one has. */ host: string | null; sent: number; refused: boolean }
type Got = Received & { made: number; filed: number };
interface Part { of: string; at: number; text: string }
export interface Filing { of: string; game: string; /** 0 for one's own. */ number: number; id: string; at: number; text: string }

const done = (t: IDBTransaction): Promise<void> => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); });
const got = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const nameOf = (r: Received): string => `${r.game}.${r.number}`;

export class Store implements Outbox, Inbox {
  private constructor(private readonly db: IDBDatabase) {}

  static async open(name = 'higher-phase-recordings'): Promise<Store> {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      r.result.createObjectStore('own', { keyPath: 'id' });
      r.result.createObjectStore('got', { keyPath: ['game', 'number'] });
      r.result.createObjectStore('parts', { keyPath: ['of', 'at'] });
    };
    return new Store(await got(r));
  }

  private async table<T>(name: 'own' | 'got'): Promise<T[]> { return got(this.db.transaction(name).objectStore(name).getAll() as IDBRequest<T[]>); }
  private async change(id: string, by: (o: Own) => void): Promise<void> {
    const t = this.db.transaction('own', 'readwrite');
    const o = await got(t.objectStore('own').get(id) as IDBRequest<Own | undefined>);
    if (o) { by(o); t.objectStore('own').put(o); }
    await done(t);
  }

  /** The last recording of this game on this machine, for one that goes on from it. */
  async before(game: string): Promise<string | null> {
    return (await this.table<Own>('own')).filter((o) => o.game === game).sort((a, b) => b.made - a.made)[0]?.id ?? null;
  }
  /** Opens a recording, and drops what is too old. */
  async begin(id: string, game: string): Promise<void> {
    const own = (await this.table<Own>('own')).sort((a, b) => b.made - a.made);
    const games = [...new Set([game, ...own.map((o) => o.game)])].slice(0, GAMES_KEPT);
    const t = this.db.transaction(['own', 'got', 'parts'], 'readwrite');
    const drop = (of: string): void => { t.objectStore('parts').delete(IDBKeyRange.bound([of, 0], [of, Infinity])); };
    for (const o of own) if (!games.includes(o.game)) { t.objectStore('own').delete(o.id); drop(o.id); }
    const all = await got(t.objectStore('got').getAll() as IDBRequest<Got[]>);
    for (const g of all) if (!games.includes(g.game)) { t.objectStore('got').delete([g.game, g.number]); drop(nameOf(g)); }
    t.objectStore('own').put({ id, game, made: Date.now(), chars: 0, filed: 0, host: null, sent: 0, refused: false } satisfies Own);
    await done(t);
  }
  /** Adds to one's own recording. Done means it outlives the page. */
  async add(id: string, text: string): Promise<void> {
    const t = this.db.transaction(['own', 'parts'], 'readwrite');
    const o = await got(t.objectStore('own').get(id) as IDBRequest<Own | undefined>);
    if (o) {
      t.objectStore('parts').put({ of: id, at: o.chars, text } satisfies Part);
      t.objectStore('own').put({ ...o, chars: o.chars + text.length });
    }
    await done(t);
  }
  /** At most `most` characters of a recording from `at` on, out of as many parts as it takes: one is made every two seconds, and readers come less often. */
  private async read(of: string, at: number, most: number): Promise<string> {
    const s = this.db.transaction('parts').objectStore('parts');
    const first = ((await got(s.openCursor(IDBKeyRange.bound([of, 0], [of, at]), 'prev')))?.value as Part | undefined)?.at;
    if (first === undefined) return '';
    const all = await got(s.getAll(IDBKeyRange.bound([of, first], [of, at + most], false, true)) as IDBRequest<Part[]>);
    return all.map((p) => p.text).join('').slice(at - first, at - first + most);
  }
  /** A whole recording as one text. */
  async whole(of: string): Promise<string> {
    const all = await got(this.db.transaction('parts').objectStore('parts').getAll(IDBKeyRange.bound([of, 0], [of, Infinity])) as IDBRequest<Part[]>);
    return all.map((p) => p.text).join('');
  }

  // For the post: one's own, on the way to the host.
  private own = '';
  /** The recording that is being made now. */
  set current(id: string) { this.own = id; }
  belongs(host: string): void { void this.change(this.own, (o) => { if (o.host !== host) Object.assign(o, { host, sent: 0, refused: false }); }); }
  async next(host: string): Promise<{ game: string; id: string; at: number; text: string } | null> {
    const o = (await this.table<Own>('own')).filter((x) => x.host === host && !x.refused && x.sent < x.chars).sort((a, b) => a.made - b.made)[0];
    if (!o) return null;
    const text = await this.read(o.id, o.sent, PIECE_CHARS);
    return text === '' ? null : { game: o.game, id: o.id, at: o.sent, text };
  }
  taken(id: string, at: number | null): Promise<void> {
    return this.change(id, (o) => { if (at === null) o.refused = true; else if (at <= o.chars) o.sent = at; });
  }

  // For the post: what players sent.
  async held(game: string): Promise<boolean> { return (await this.table<Own>('own')).some((o) => o.game === game); }
  all(): Promise<Got[]> { return this.table<Got>('got'); }
  async keep(r: Received, text: string): Promise<void> {
    const t = this.db.transaction(['got', 'parts'], 'readwrite');
    const was = await got(t.objectStore('got').get([r.game, r.number]) as IDBRequest<Got | undefined>);
    t.objectStore('got').put({ made: Date.now(), filed: 0, ...was, ...r } satisfies Got);
    if (text !== '') t.objectStore('parts').put({ of: nameOf(r), at: r.chars - text.length, text } satisfies Part);
    await done(t);
  }

  /** What the shell has not written into files yet, a little of each. */
  async unfiled(): Promise<Filing[]> {
    const own = (await this.table<Own>('own')).map((o) => ({ of: o.id, game: o.game, number: 0, id: o.id, at: o.filed, chars: o.chars }));
    const all = (await this.all()).map((g) => ({ of: nameOf(g), game: g.game, number: g.number, id: g.id, at: g.filed, chars: g.chars }));
    const out: Filing[] = [];
    for (const { chars, ...x } of [...own, ...all]) if (x.at < chars && out.length < 20) out.push({ ...x, text: await this.read(x.of, x.at, MAX_FILED) });
    return out;
  }
  async filed(what: { number: number; game: string; id: string; at: number }[]): Promise<void> {
    for (const { number, game, id, at } of what) {
      if (number === 0) { await this.change(id, (o) => { o.filed = at; }); continue; }
      const t = this.db.transaction('got', 'readwrite');
      const g = await got(t.objectStore('got').get([game, number]) as IDBRequest<Got | undefined>);
      if (g) t.objectStore('got').put({ ...g, filed: at });
      await done(t);
    }
  }
  /** Every recording of one game: one's own and those of the others. */
  async ofGame(game: string): Promise<string[]> {
    const own = (await this.table<Own>('own')).filter((o) => o.game === game).sort((a, b) => a.made - b.made).map((o) => o.id);
    return [...own, ...(await this.all()).filter((g) => g.game === game).map(nameOf)];
  }
}
