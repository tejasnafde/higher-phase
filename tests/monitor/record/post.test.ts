// The way of a recording to the host, with a host that forgets, a player who leaves, and a peer who lies.
import { expect, test } from 'vitest';
import { FORMAT, MARK } from '../../../src/monitor/record/format';
import { type Inbox, MAX_FROM_GAME, type Outbox, PIECE_CHARS, Post, type Received } from '../../../src/monitor/record/post';

const GAME = 'a'.repeat(16), ID = 'b'.repeat(16), HOST = 'c'.repeat(16);
const head = (over = {}) => JSON.stringify({ kind: MARK, format: FORMAT, game: GAME, id: ID, made: '', seat: 2, version: '0', commit: '', rules: 7, scenario: { key: 'x', version: 1 }, settings: {}, seed: 1, seats: [], ...over });
const settle = async (): Promise<void> => { for (let i = 0; i < 60; i++) await Promise.resolve(); };
const bytes = (m: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(m));

class Box implements Inbox {
  rows: Received[] = [];
  texts = new Map<number, string>();
  constructor(readonly games = [GAME]) {}
  held = async (g: string) => this.games.includes(g);
  all = async () => this.rows;
  keep = async (r: Received, text: string) => { this.rows = [...this.rows.filter((x) => x.number !== r.number), r]; this.texts.set(r.number, (this.texts.get(r.number) ?? '') + text); };
}
class Out implements Outbox {
  sent = 0;
  refused = false;
  host: string | null = null;
  constructor(readonly text: string) {}
  next = async (key: string) => (this.host !== key || this.refused || this.sent >= this.text.length ? null : { game: GAME, id: ID, at: this.sent, text: this.text.slice(this.sent, this.sent + PIECE_CHARS) });
  taken = async (_: string, at: number | null) => { if (at === null) this.refused = true; else this.sent = at; };
  belongs = (key: string) => { this.host ??= key; };
}
/** A host and a guest on one wire. */
function pair(out: Out, box: Box) {
  const line = (host: boolean, send: (b: Uint8Array) => void) => ({ isHost: () => host, free: () => true, direct: () => true, peers: () => (host ? ['p1'] : []), send: (_: string, b: Uint8Array) => send(b) });
  let now = 0;
  const lost = { next: false };
  const host: Post = new Post(line(true, (b) => guest.hear('p0', true, b, now)), HOST, out, box);
  const guest: Post = new Post(line(false, (b) => { if (lost.next) lost.next = false; else host.hear('p1', false, b, now); }), 'd'.repeat(16), out, box);
  return { lost, run: async (ms: number) => { for (const end = now + ms; now < end; now += 500) { await host.tick(now); await guest.tick(now); await settle(); } } };
}
const long = `${head()}\n${Array.from({ length: 4000 }, (_, i) => JSON.stringify(['press', i, `click row:${i}`])).join('\n')}\n`;

test('a recording arrives whole, piece by piece, also when one is lost and when the player comes back later', async () => {
  const [out, box] = [new Out(long), new Box()];
  const first = pair(out, box);
  first.lost.next = true;
  await first.run(25_000);
  expect(out.sent).toBeGreaterThan(0);
  expect(out.sent).toBeLessThan(long.length);
  await pair(out, box).run(60_000);
  expect(box.texts.get(1)).toBe(long);
  expect(box.rows).toMatchObject([{ number: 1, id: ID, chars: long.length, open: '' }]);
});

test('a host takes nothing of a game it did not play, and nothing that is no recording', async () => {
  for (const [out, box] of [[new Out(long), new Box([])], [new Out(long.replace('click row:900"', 'x"}')), new Box()], [new Out(`${head({ game: 'e'.repeat(16) })}\n`), new Box()]] as const) {
    await pair(out, box).run(60_000);
    expect(out.refused).toBe(true);
    expect(box.rows.every((r) => r.refused)).toBe(true);
  }
});

test('a host refuses what is out of form, out of order or too many', async () => {
  const box = new Box();
  const said: { at: number }[] = [];
  const host = new Post({ isHost: () => true, free: () => true, direct: () => true, peers: () => [], send: (_, b) => void said.push(JSON.parse(new TextDecoder().decode(b))) }, HOST, new Out(''), box);
  const give = async (m: object): Promise<void> => { host.hear('p1', false, bytes({ t: 'piece', game: GAME, id: ID, at: 0, text: `${head()}\n`, ...m }), 0); await settle(); };
  await give({ id: '../../etc/passwd' });
  await give({ text: 'x'.repeat(PIECE_CHARS + 1) });
  await give({ game: 'nothing' });
  host.hear('p1', false, new Uint8Array([255, 254]), 0);
  expect(said).toEqual([]);
  await give({ at: 900 });
  expect(said.at(-1)).toMatchObject({ at: 0 });
  expect(box.rows).toEqual([]);
  for (let i = 0; i < MAX_FROM_GAME + 1; i++) { const id = i.toString(16).padStart(16, '0'); await give({ id, text: `${head({ id })}\n` }); }
  expect(box.rows).toHaveLength(MAX_FROM_GAME);
  expect(said.at(-1)).toMatchObject({ at: -1 });
});
