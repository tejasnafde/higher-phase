// The game saves itself: when, how many stay, and what happens when the machine
// has no room.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNet } from '../../src/net';
import type { Session } from '../../src/shared/net';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import type { SeatId } from '../../src/shared/ids';
import { simApi } from '../../src/sim';
import { createAutosaver, type Saved, type SaveEvery } from '../../src/ui/autosave';
import { addAuto, addNamed, erase, readKept, readSettings, rowOf, whenWords } from '../../src/ui/saves';

/** A storage with room for so many characters. */
class Disk {
  all = new Map<string, string>();
  room = Infinity;
  get length(): number { return this.all.size; }
  key(i: number): string | null { return [...this.all.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.all.get(k) ?? null; }
  removeItem(k: string): void { this.all.delete(k); }
  setItem(k: string, v: string): void {
    const used = [...this.all].reduce((n, [a, b]) => n + (a === k ? 0 : b.length), 0);
    if (used + v.length > this.room) throw new Error('QuotaExceededError');
    this.all.set(k, v);
  }
}
let disk: Disk;
beforeEach(() => { disk = new Disk(); vi.stubGlobal('localStorage', disk); });
afterEach(() => { vi.unstubAllGlobals(); });

const net = createNet(simApi.createSim, () => grainLine);
const game = (): Session => net.playOffline({ scenario: grainLine, seat: 0 as SeatId, seed: 3, line: null });
const about = (at: number) => ({ at, round: 1, seat: 0 as SeatId });
const names = (): string[] => readKept().map((k) => k.save.name);

/** Plays on, frame by frame, and hands over every save with the round and how far it had run. */
function watch(session: Session, every: SaveEvery, frames: number, keeps = (): boolean => true) {
  const made: { round: number; progress: number; phase: string }[] = [];
  const said: Saved[] = [];
  let f = session.update(0);
  const saver = createAutosaver(() => { if (!keeps()) return false; const { round, progress, phase } = f.state.clock; made.push({ round, progress, phase }); return true; });
  saver.begin();
  let turn = -1;
  const run = (n: number): void => {
    for (let i = 0; i < n; i++) {
      f = session.update(0.05);
      said.push(saver.frame(f, session, every, f.state.clock.turn === turn && f.events.length === 0));
      turn = f.state.clock.turn;
      // The player says ready whenever the game waits for it.
      if (f.state.seats[0]!.readyStage !== f.state.clock.stage) session.send({ seat: 0 as SeatId, round: f.state.clock.round, type: 'ready', stage: f.state.clock.stage });
    }
  };
  run(frames);
  return { made, said: () => said.filter((x) => x !== null), saver, run, now: () => f };
}

describe('the moment', () => {
  it('is the opening of every round, before anything of it has run', () => {
    const { made } = watch(game(), 'round', 400);
    expect(made.length).toBeGreaterThan(6);
    expect(made.map((m) => m.round)).toEqual(made.map((_, i) => i + 1));
    // A turn or two of the 600 may pass before a quiet frame comes.
    for (const m of made) expect(m.progress).toBeLessThanOrEqual(4);
  });
  it('is the opening of every year, or never', () => {
    expect(watch(game(), 'year', 400).made.map((m) => m.round)).toEqual(expect.arrayContaining([4, 8]));
    expect(watch(game(), 'year', 400).made.every((m) => m.round % 4 === 0)).toBe(true);
    expect(watch(game(), 'off', 400).made).toEqual([]);
  });
  it('comes on leaving only when something was done since the last save', () => {
    const s = game();
    const w = watch(s, 'round', 0);
    const idle = (n: number): void => { for (let i = 0; i < n; i++) { s.update(0.1); w.saver.frame(s.update(0), s, 'round', true); } };
    idle(10);
    expect(w.saver.leave(s.update(0), s, 'round')).toBeNull();
    s.send({ seat: 0 as SeatId, round: 0, type: 'setSpare', to: 'cities', amount: 1000 as never });
    idle(5);
    expect(w.saver.leave(s.update(0), s, 'off')).toBeNull();
    expect(w.saver.leave(s.update(0), s, 'round')).toBe('saved');
    expect(w.saver.leave(s.update(0), s, 'round')).toBeNull();
  });
  it('says what leaving would lose: nothing while it saves by itself', () => {
    const s = game();
    const w = watch(s, 'off', 0);
    const idle = (n: number): void => { for (let i = 0; i < n; i++) { s.update(0.1); w.saver.frame(s.update(0), s, 'off', true); } };
    idle(10);
    expect(w.saver.loses(s.update(0), s, 'off')).toBe(false);
    s.send({ seat: 0 as SeatId, round: 0, type: 'setSpare', to: 'cities', amount: 1000 as never });
    idle(5);
    expect(w.saver.loses(s.update(0), s, 'off')).toBe(true);
    expect(w.saver.loses(s.update(0), s, 'round')).toBe(false);
    w.saver.byHand(s.update(0), s);
    expect(w.saver.loses(s.update(0), s, 'off')).toBe(false);
  });
  it('never comes on the machine of a guest, and comes on the host\'s', () => {
    const as = (role: Session['role']): number => watch(new Proxy(game(), { get: (t, k) => { if (k === 'role') return role; const v = Reflect.get(t, k) as unknown; return typeof v === 'function' ? v.bind(t) : v; } }), 'round', 120).made.length;
    expect(as('client')).toBe(0);
    expect(as('host')).toBeGreaterThan(0);
  });
  it('says once that there is no room, and again only after a save has succeeded', () => {
    let room = false;
    let tries = 0;
    const w = watch(game(), 'round', 0, () => { tries += 1; return room; });
    // Plays on until a round has been tried so many times in all.
    const until = (n: number): void => { for (let i = 0; i < 400 && tries < n; i++) w.run(1); expect(tries).toBe(n); };
    until(2);
    expect(w.said()).toEqual(['full']);
    room = true; until(3);
    expect(w.said()).toEqual(['full', 'saved']);
    room = false; until(5);
    expect(w.said()).toEqual(['full', 'saved', 'full']);
  });
});

describe('the list', () => {
  const save = (name: string) => { const s = game(); s.update(0.1); const x = s.save(name); s.dispose(); return x; };
  it('keeps the last few autosaves, and every save made by hand', () => {
    expect(addNamed(save('mine'), about(1))).toBe(true);
    for (let i = 2; i < 9; i++) expect(addAuto(save(`auto ${i}`), about(i), 3)).toBe(true);
    expect(names()).toEqual(['auto 8', 'auto 7', 'auto 6', 'mine']);
    expect(addAuto(save('auto 9'), about(9), 5)).toBe(true);
    expect(names().length).toBe(5);
  });
  it('keeps one save of leaving a round, beside the one of its opening', () => {
    const one = save('round');
    addAuto(one, about(1), 3);
    for (let i = 2; i < 6; i++) addAuto({ ...one, name: `left ${i}` }, { ...about(i), left: true }, 3);
    expect(names()).toEqual(['left 5', 'round']);
    addAuto({ ...one, name: 'left the next' }, { ...about(6), round: 2, left: true }, 3);
    expect(names()).toEqual(['left the next', 'left 5', 'round']);
  });
  it('is newest first over both kinds, and a save from before the dates is last', () => {
    disk.setItem('higher-phase:saves', JSON.stringify([save('old')]));
    addAuto(save('auto'), about(5), 3);
    addNamed(save('mine'), about(6));
    expect(names()).toEqual(['mine', 'auto', 'old']);
    expect(readKept().map((k) => k.auto)).toEqual([false, true, false]);
  });
  it('loses nothing when a write fails', () => {
    addNamed(save('mine'), about(1));
    for (let i = 2; i < 5; i++) addAuto(save(`auto ${i}`), about(i), 3);
    const before = names();
    disk.room = [...disk.all.values()].reduce((n, v) => n + v.length, 0) + 100;
    expect(addAuto(save('auto 5'), about(5), 3)).toBe(false);
    expect(addNamed(save('mine too'), about(6))).toBe(false);
    expect(names()).toEqual(before);
    vi.stubGlobal('localStorage', undefined);
    expect(readKept()).toEqual([]);
    expect(addAuto(save('x'), about(7), 3)).toBe(false);
  });
  it('drops the one that is erased and no other', () => {
    addNamed(save('a'), about(1)); addNamed(save('b'), about(2)); addAuto(save('c'), about(3), 3);
    erase(readKept().find((k) => k.save.name === 'a')!);
    expect(names()).toEqual(['c', 'b']);
    erase(readKept()[0]!);
    expect(names()).toEqual(['b']);
  });
  it('gives back a game that goes on, and says where it stood', () => {
    addAuto(save('Punjab, year 1, round II'), about(Date.now()), 3);
    const k = readKept()[0]!;
    const s = net.resumeOffline(k.save, k.about!.seat!);
    expect(s.update(0.1).state.clock.round).toBe(0);
    s.dispose();
    expect(rowOf(k.save, () => grainLine, k.about, k.auto)).toMatchObject({ seats: 'Punjab', round: 'Year 1, round II', auto: true, old: false });
  });
});

it('names the day', () => {
  const now = new Date(2027, 0, 3, 10, 0).getTime();
  expect(whenWords(new Date(2027, 0, 3, 9, 5).getTime(), now)).toBe('Today, 09:05');
  expect(whenWords(new Date(2027, 0, 2, 23, 59).getTime(), now)).toBe('Yesterday, 23:59');
  expect(whenWords(new Date(2026, 11, 30, 7, 0).getTime(), now)).toBe('30 December 2026, 07:00');
});

it('reads how often and how many, each by itself', () => {
  const read = (v: unknown) => { disk.setItem('higher-phase:settings', JSON.stringify(v)); return readSettings().settings; };
  expect(read({ autosave: 'year', keepSaves: 10 })).toEqual({ autosave: 'year', keepSaves: 10 });
  expect(read({ autosave: 'hourly', keepSaves: 5 })).toEqual({ keepSaves: 5 });
  expect(read({ autosave: 'off', keepSaves: 4 })).toEqual({ autosave: 'off' });
});
