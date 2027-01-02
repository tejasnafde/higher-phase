// A game of the four places without a browser: bots play, it is saved and loaded, and its recording plays again on the bare engine.
import { describe, expect, it } from 'vitest';
import { createCampaign } from '../../src/engine/index';
import { PLACES, type PlaceId } from '../../src/ground/real';
import { MARK, playAgain, type Entry, type Head } from '../../src/monitor/record/format';
import type { Act } from '../../src/engine/index';
import { createCore, type FromCore, type Opening, worldOf } from '../../src/places/core';
import { Table, type Thread, type Watch } from '../../src/places/table';

const files: string = 'node:fs';
const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL): Uint8Array };
const grounds = Object.fromEntries(PLACES.map((id) => [id, readFileSync(new URL(`../../src/ground/real/${id}.ground`, import.meta.url))])) as unknown as Record<PlaceId, Uint8Array>;
const opening: Opening = { seed: 7, seats: ['player', 'bot', 'bot', 'bot'], grounds };

/** A thread that answers at once, with copies, as a worker would give them. */
function atOnce(): Thread {
  const t: Thread = { postMessage: (m) => work(structuredClone(m)), onmessage: null, onerror: null, terminate() {} };
  const waiting: FromCore[] = [], work = createCore((m) => { if (t.onmessage) t.onmessage({ data: structuredClone(m) }); else waiting.push(m); });
  return t;
}
function rounds(table: Table, many: number): void {
  const end = table.state.round + many;
  for (let guard = 0; guard < 5000; guard += 1) {
    table.update(1);
    if (table.state.round >= end && table.state.next === 'play' && table.settled) return;
    if (!table.running && table.state.next === 'play') table.run(true, 2);
  }
  throw new Error('the rounds did not end');
}

describe('a game of the four places', () => {
  const entries: Entry[] = [], watch: Watch = { begun() {}, played(turn, acts, bots, hash) { if (acts.length > 0 || bots.length > 0) entries.push(['turn', turn, [...acts], [...bots]]); if (hash !== null) entries.push(['hash', turn + 1, hash]); } };
  const a = new Table(opening, 0, atOnce, watch, null);
  it('stops at each round, and bots build in the empty seats', () => {
    rounds(a, 2);
    expect(a.running).toBe(false);
    expect(a.state.seats.map((s) => s.control)).toEqual(['player', 'bot', 'bot', 'bot']);
    for (const at of ['Malwa', 'Mumbai', 'Rewari']) expect(a.state.sites(at).length + a.state.plots(at).length, at).toBeGreaterThan(0);
    expect(a.state.sites('Faridabad').every((x) => x.seat !== 0)).toBe(true);
  });
  it('goes on from a save to the same end', () => {
    const save = JSON.parse(JSON.stringify(a.save('x'))) as ReturnType<Table['save']>, b = new Table(opening, 0, atOnce, null, save);
    b.update(0);
    expect(b.state.place('Mumbai')).toEqual(a.state.place('Mumbai'));
    a.act({ type: 'build', at: 'Faridabad', kind: 40, lines: 1, quarter: 1 });
    b.act({ type: 'build', at: 'Faridabad', kind: 40, lines: 1, quarter: 1 });
    rounds(a, 2); rounds(b, 2);
    expect(b.save('').hash).toBe(a.save('').hash);
    expect(JSON.stringify(save).length).toBeLessThan(200_000);
  });
  it('can be played again from its recording', () => {
    const head = { kind: MARK, seed: 7 } as Head, played = playAgain<unknown, Act, unknown, Act>({ head, entries }, ({ seed }) => createCampaign(worldOf(opening), seed));
    expect(played.differs).toBeNull();
    expect(played.checked).toBeGreaterThan(3);
  });
});
