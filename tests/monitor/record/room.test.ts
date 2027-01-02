// A room over the in-memory network: what a guest recorded comes to the host beside the game, and the game goes on as it was.
import { expect, test } from 'vitest';
import type { NetWatch } from '../../../src/net/game';
import { FORMAT, MARK, readRecording } from '../../../src/monitor/record/format';
import { type Inbox, type Outbox, PIECE_CHARS, Post, type Received } from '../../../src/monitor/record/post';
import { Table } from '../../net/table';

const GAME = 'a'.repeat(16);
const settle = async (): Promise<void> => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

/** One machine: what it recorded, what came in, and its post. */
class Machine implements Inbox, Outbox {
  text = '';
  sent = 0;
  host: string | null = null;
  rows: Received[] = [];
  came = '';
  post: Post | null = null;
  constructor(readonly name: string, readonly n: string) {}
  held = async () => true;
  all = async () => this.rows;
  keep = async (r: Received, text: string) => { this.rows = [r]; this.came += text; };
  next = async () => (this.sent >= this.text.length ? null : { game: GAME, id: this.n.repeat(16), at: this.sent, text: this.text.slice(this.sent, this.sent + PIECE_CHARS) });
  taken = async (_: string, at: number | null) => { if (at !== null) this.sent = at; };
  belongs = (key: string) => { this.host = key; };
  watch(now: () => number): NetWatch {
    return {
      sent() {}, answered() {}, behind() {}, differ() {}, hide() {},
      begun: (o) => { this.text = `${JSON.stringify({ kind: MARK, format: FORMAT, game: GAME, id: this.n.repeat(16), made: '', seat: 1, version: '0', commit: '', rules: o.protocol, scenario: o.scenario, settings: {}, seed: o.seed, seats: o.seats.map((s) => ({ seat: s.seat, line: s.line, by: s.bot ? 'bot' : 'person' })) })}\n`; },
      played: (turn, commands, bots, hash) => {
        if (commands.length + bots.length > 0) this.text += `${JSON.stringify(['turn', turn, commands, bots])}\n`;
        if (hash !== null) this.text += `${JSON.stringify(['hash', turn + 1, hash])}\n`;
      },
      room: (line) => { this.post = new Post(line, this.n.repeat(16), this, this); return { hear: (from, fromHost, bytes) => this.post!.hear(from, fromHost, bytes, now()), stop() {} }; },
    };
  }
}

test('the host has what a guest recorded, it reads, and no name of a player is in it', async () => {
  const table = new Table();
  const machines = new Map([['Rosa', new Machine('Rosa', 'b')], ['Amilcar', new Machine('Amilcar', 'c')]]);
  table.watch = (name) => machines.get(name)!.watch(() => table.net.now);
  await table.open(['Rosa', 'Amilcar']);
  table.start();
  const [host, guest] = [...machines.values()] as [Machine, Machine];
  for (let i = 0; i < 80; i++) { table.run(500); for (const m of machines.values()) await m.post!.tick(table.net.now); await settle(); }
  const split = table.players.flatMap((p) => p.events).filter((e) => e.type === 'desync');
  expect(split).toEqual([]);
  table.settle();
  expect(guest.host).toBe('b'.repeat(16));
  expect(host.came.length).toBeGreaterThan(1000);
  expect(guest.text.startsWith(host.came)).toBe(true);
  // The sim of this table signs its bots' commands with the name of the machine, so only the rest is looked at.
  expect(host.came.split('\n').filter((l) => !l.startsWith('["turn"')).join()).not.toMatch(/Rosa|Amilcar/);
  expect(host.came).not.toContain(table.code);
  expect(host.sent).toBe(0);
  const { head, entries } = readRecording(host.came);
  expect(entries.some((e) => e[0] === 'hash')).toBe(true);
  expect(head.seats.length).toBeGreaterThan(1);
});
