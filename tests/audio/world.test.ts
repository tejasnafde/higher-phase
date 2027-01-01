import { describe, expect, test } from 'vitest';
import { sceneOf, scenesAt } from '../../src/audio/score';
import { SEAT_KEYS } from '../../src/audio/score/scene';
import { arrange, readWorld, thin, won } from '../../src/audio/world';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import { corridor, GOOD, ORDER, SEAT } from '../../src/shared/scenarios/corridor';
import type { CongressStage, KitState, WorldState } from '../../src/shared/state';

const opening = (): WorldState => {
  const s = openingState(corridor, 1, [SEAT.plain]);
  s.clock.phase = 'dispatch';
  s.clock.speed = 1;
  return s;
};
const heard = (state: WorldState, localSeat: SeatId | null = SEAT.plain, held: number | null = null) => arrange({ scenario: corridor, state, localSeat }, held);
const parts = (state: WorldState): string[] => heard(state).parts;
const kits = (n: number, status: KitState['status'] = 'inUse'): KitState[] => Array.from({ length: n }, () => ({ status }) as KitState);
const GROUND = ['bass', 'lead', 'pulse'];

describe('the world read as music', () => {
  test('the opening is sparse', () => {
    expect(readWorld(corridor, opening())).toEqual({ kits: 0, freed: 0, shifts: 0, without: 0 });
    expect(parts(opening())).toEqual(GROUND);
  });

  test('each kit in use brings one part, and a kit on its way none', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = opening();
      s.kits = kits(n);
      expect(parts(s)).toHaveLength(3 + n);
    }
    const s = opening();
    s.kits = kits(1, 'moving');
    expect(parts(s)).toHaveLength(3);
  });

  test('an order that was forced and is now given freely brings a part, and the missing note', () => {
    const s = opening();
    expect(s.orders[ORDER.grain]!.basis).toBe('compulsory');
    expect(heard(s).mood).toBe('plain');
    s.orders[ORDER.grain]!.basis = 'voluntary';
    expect(heard(s)).toMatchObject({ parts: [...GROUND, 'order1'], mood: 'open' });
    s.orders[ORDER.grain]!.basis = 'emergency';
    expect(heard(s)).toMatchObject({ parts: GROUND, mood: 'plain' });
  });

  test('each shift given back brings a part, and one pushed on to others does not count', () => {
    const s = opening();
    s.groups[0]!.freeTime.women = fx(2);
    expect(parts(s)).toEqual([...GROUND, 'shift1', 'shift2']);
    s.groups[1]!.freeTime.men = fx(-1);
    expect(parts(s)).toHaveLength(4);
  });

  test('it thins when people go without, more the more they are, and never to nothing', () => {
    const s = opening();
    s.kits = kits(4);
    const full = parts(s).length;
    s.groups[0]!.missed = [{ good: GOOD.meals, amount: fx(0.5) }];
    const some = parts(s).length;
    expect(heard(s).mood).toBe('hard');
    for (const g of s.groups) g.missed = [{ good: GOOD.meals, amount: fx(0.5) }];
    expect(some).toBeLessThan(full);
    expect(parts(s)).toEqual(['bass']);
    expect(thin(['a'], 1)).toEqual(['a']);
    expect(thin(['a', 'b'], 0.001)).toEqual(['a']);
  });

  test('a missed amount of zero is not hunger', () => {
    const s = opening();
    s.groups[0]!.missed = [{ good: GOOD.meals, amount: fx(0) }];
    expect(readWorld(corridor, s).without).toBe(0);
  });

  test('a win is an order freed or a shift given back, and not a kit', () => {
    const r = { kits: 0, freed: 0, shifts: 0, without: 0 };
    expect(won(r, { ...r, freed: 1 }) && won(r, { ...r, shifts: 1 })).toBe(true);
    expect(won(r, { ...r, kits: 1 }) || won({ ...r, shifts: 2 }, { ...r, shifts: 1 }) || won(r, r)).toBe(false);
  });

  test('reading changes nothing', () => {
    const s = opening();
    const before = JSON.stringify(s);
    parts(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('who plays', () => {
  const at = (stage: CongressStage, change?: (s: WorldState) => void) => {
    const s = opening();
    s.clock.phase = 'congress';
    s.congress = { session: 1, stage } as WorldState['congress'];
    change?.(s);
    return heard(s);
  };

  test('each delegation has its own band for the round and for planning', () => {
    for (const key of SEAT_KEYS) {
      const s = opening();
      expect(heard(s, SEAT[key]).scene.id).toBe(`${key}:round`);
      s.clock.phase = 'revision';
      expect(heard(s, SEAT[key]).scene.id).toBe(`${key}:plan`);
    }
  });

  test('in a game only the own band and the Congress are kept ready, and in the Congress the endings', () => {
    const ids = (m: Parameters<typeof scenesAt>[0]): string[] => scenesAt(m, 'works').map((s) => s.id);
    expect(ids('round')).toEqual(['works:round', 'works:plan', 'congress']);
    expect(ids('congress')).toEqual(['congress', 'won', 'lost', 'works:plan']);
    expect(ids('title')).toEqual(['title']);
  });

  test('a spectator and an unknown seat hear the plain', () => {
    expect(heard(opening(), null).scene.id).toBe('plain:round');
    expect(sceneOf('round', 'toString').id).toBe('plain:round');
  });

  test('a clock that is stopped in the middle of a round is planning', () => {
    const s = opening();
    s.clock.speed = 0;
    expect(heard(s)).toMatchObject({ moment: 'planning', parts: ['ask', 'floor'] });
  });

  test('title, Congress and endings are the same for everyone', () => {
    expect(arrange(null, null)).toMatchObject({ moment: 'title', scene: { id: 'title' } });
    for (const outcome of ['won', 'lost'] as const) {
      const s = opening();
      s.end = { round: 15, outcome, defeat: null, honour: null };
      for (const key of SEAT_KEYS) expect(heard(s, SEAT[key])).toMatchObject({ moment: outcome, scene: { id: outcome }, intensity: 1 });
    }
    expect(at('readback').scene.id).toBe('congress');
  });

  test('the stages of the Congress decide who speaks', () => {
    expect(at('readback').parts).toEqual(['floor', 'speaker']);
    expect(at('drafts').parts).toEqual(['floor', 'speaker', 'reply', 'clock']);
    expect(at('amendments', (s) => { s.kits = kits(1); }).parts).toContain('marks');
    expect(at('finalVote', (s) => { s.kits = kits(1); }).parts).toEqual(['floor', 'hall']);
  });

  test('a held intensity overrides the world, for any number given', () => {
    const count = (h: number): number => heard(opening(), SEAT.plain, h).parts.length;
    expect([0, 0.25, 0.5, 0.75, 1].map(count)).toEqual([1, 3, 6, 9, 12]);
    expect(count(9)).toBe(12);
    expect(count(NaN)).toBe(3);
  });
});
