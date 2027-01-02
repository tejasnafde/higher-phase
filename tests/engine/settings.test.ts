// What is chosen when a game is set up (docs/GAME-SETTINGS.md): in the state, the hash and the save, and read from one place.
import { describe, expect, it } from 'vitest';
import { createCampaign, type Settings, STANDARD } from '../../src/engine/index';
import { judge, overLimit } from '../../src/engine/goals';
import { newGame, evidenceOf } from '../../src/engine/round';
import { SETTING_KEYS } from '../../src/engine/settings';
import { buildWorld } from '../../src/engine/world';
import { alone, play, realWindow } from './plans';

const OTHER: Settings = { mark: 45, day: 300, gap: 120, missed: 1, cap: 60, stores: 1500, damage: 1300, trust: 600, blows: 2000, climate: 1500, reaction: 1500 };
const mean = (sim: ReturnType<typeof createCampaign>, f: (p: ReturnType<typeof sim.state.place>) => number) => ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'].reduce((n, name) => n + f(sim.state.place(name)), 0);

describe('the settings of a game', () => {
  it('are the standard where nothing was chosen', () => expect(createCampaign(realWindow(), 1).state.settings).toEqual(STANDARD));
  it('equal settings agree, and each one that is changed changes the hash from the first turn', () => {
    const plain = createCampaign(realWindow(), 1).hash();
    for (const key of SETTING_KEYS) {
      const a = createCampaign(realWindow({ [key]: OTHER[key] }), 1), b = createCampaign(realWindow({ [key]: OTHER[key] }), 1);
      expect(a.hash(), key).toBe(b.hash());
      expect(a.hash(), key).not.toBe(plain);
    }
    const [a, b] = [1, 2].map(() => play(alone, 3, 2, { settings: OTHER }));
    expect(a!.hashes).toEqual(b!.hashes);
  }, 60_000);
  it('a save keeps them, also where the one who loads it chose others', () => {
    const a = createCampaign(realWindow(OTHER), 2), b = createCampaign(realWindow(), 2);
    a.step([]);
    b.restore(a.snapshot());
    expect(b.state.settings).toEqual(OTHER);
    for (const sim of [a, b]) { while (sim.state.next === 'play' && sim.state.tick < 200) sim.step([]); }
    expect(b.hash()).toBe(a.hash());
  }, 60_000);
  it('refuses a setting or a number that no game can have', () => {
    expect(() => buildWorld(realWindow({ mark: 30.5 }))).toThrow('the setting mark');
    expect(() => buildWorld(realWindow({ missed: 2 }))).toThrow('the setting missed');
    expect(() => buildWorld(realWindow({ freeNeeds: 0 } as Partial<Settings>))).toThrow('there is no setting freeNeeds');
  });
  it('a goal passes or fails by the mark that was chosen', () => {
    const e = evidenceOf(newGame(buildWorld(realWindow(OTHER)), 1).block, 4, 3);
    expect(e.marks).toEqual({ day: 300, gap: 120, missed: 1 });
    const day = (minutes: number, marks: typeof e.marks) => {
      const world = evidenceOf(newGame(buildWorld(realWindow()), 1).block, 4, 3);
      world.marks = marks;
      world.groups.forEach((g) => Object.assign(g, { adults: 1000, people: 1500, adultDays: 90_000, minutes: minutes * 90_000, overLongest: overLimit(minutes * 90_000, 90_000, 0, 90_000, marks.day) }));
      return judge(world, { passed: [7, 7, 7, 7, 7, 7, 7], hungry: 0, restored: 0, apart: 0 }).breaches.some((b) => b.goal === 0);
    };
    expect([day(240, { day: 240, gap: 60, missed: 0 }), day(241, { day: 240, gap: 60, missed: 0 }), day(300, e.marks), day(301, e.marks)]).toEqual([false, true, false, true]);
  });
  it('one in a thousand may be missed where that was chosen, and a compelled person never', () => {
    const world = (missed: number, change: (e: ReturnType<typeof evidenceOf>) => void) => {
      const e = evidenceOf(newGame(buildWorld(realWindow()), 1).block, 4, 3);
      e.marks.missed = missed; e.world.free = 63;
      e.groups.forEach((g) => { g.people = 5000; }); e.places.forEach((p) => { p.living = 5000; });
      change(e);
      return judge(e, { passed: [7, 7, 7, 7, 7, 7, 7], hungry: 0, restored: 0, apart: 0 }).breaches.map((b) => b.goal);
    };
    expect(world(0, (e) => { e.groups[0]!.unserved[6] = 1; })).toContain(1);
    expect(world(1, (e) => { e.groups[0]!.unserved[6] = 5; })).not.toContain(1);
    expect(world(1, (e) => { e.groups[0]!.unserved[6] = 6; })).toContain(1);
    expect(world(1, (e) => { e.places[0]!.forced = 1; })).toContain(3);
    // Nobody can win while people who want work can reach none, and no setting excuses one of them.
    expect(world(1, (e) => { e.places[0]!.noWork = 1; })).toContain(3);
  });
  it('the way to work is counted and cut off by what was chosen', () => {
    const [plain, far, near] = [{}, { mark: 45 }, { cap: 60 }].map((settings) => play(alone, 1, 1, { settings }).sim);
    expect(mean(far!, (p) => p.overMark)).toBeLessThan(mean(plain!, (p) => p.overMark));
    expect(near!.state.place('Mumbai').meanMinutes).toBeLessThanOrEqual(plain!.state.place('Mumbai').meanMinutes);
    expect(far!.state.place('Mumbai').mark).toBe(45);
  }, 60_000);
});
