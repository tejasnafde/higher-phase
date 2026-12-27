import { describe, expect, test } from 'vitest';
import { paletteFor } from '../../src/audio/palettes';
import { arrange, readWorld, thin } from '../../src/audio/world';
import { fx } from '../../src/shared/fixed';
import { openingState } from '../../src/shared/opening';
import { corridor, GOOD, ORDER, SEAT } from '../../src/shared/scenarios/corridor';
import type { CongressStage, KitState, WorldState } from '../../src/shared/state';

const palette = paletteFor('corridor');
const opening = (): WorldState => {
  const s = openingState(corridor, 1, [SEAT.plain]);
  s.clock.phase = 'dispatch';
  return s;
};
const voices = (state: WorldState): string[] => arrange({ scenario: corridor, state }, null, palette).voices;
const kits = (n: number, status: KitState['status'] = 'inUse'): KitState[] => Array.from({ length: n }, () => ({ status }) as KitState);

describe('the world read as music', () => {
  test('the opening is sparse', () => {
    expect(readWorld(corridor, opening())).toEqual({ kits: 0, freed: 0, shifts: 0, without: 0 });
    expect(voices(opening())).toEqual(['ground', 'pulse', 'line']);
  });

  test('each kit in use brings one voice, and a kit on its way none', () => {
    for (const n of [1, 2, 3, 4]) {
      const s = opening();
      s.kits = kits(n);
      expect(voices(s)).toHaveLength(3 + n);
    }
    const s = opening();
    s.kits = kits(1, 'moving');
    expect(voices(s)).toHaveLength(3);
  });

  test('an order that was forced and is now given freely brings a voice', () => {
    const s = opening();
    expect(s.orders[ORDER.grain]!.basis).toBe('compulsory');
    s.orders[ORDER.grain]!.basis = 'voluntary';
    expect(voices(s)).toEqual(['ground', 'pulse', 'line', 'low']);
    s.orders[ORDER.grain]!.basis = 'emergency';
    expect(voices(s)).toHaveLength(3);
  });

  test('each shift given back brings a voice, and one pushed on to others does not count', () => {
    const s = opening();
    s.groups[0]!.freeTime.women = fx(2);
    expect(voices(s)).toEqual(['ground', 'pulse', 'line', 'answer', 'run']);
    s.groups[1]!.freeTime.men = fx(-1);
    expect(voices(s)).toHaveLength(4);
  });

  test('it thins when people go without, more the more they are, and never to nothing', () => {
    const s = opening();
    s.kits = kits(4);
    const full = voices(s).length;
    s.groups[0]!.missed = [{ good: GOOD.meals, amount: fx(0.5) }];
    const some = voices(s).length;
    for (const g of s.groups) g.missed = [{ good: GOOD.meals, amount: fx(0.5) }];
    expect(some).toBeLessThan(full);
    expect(voices(s)).toEqual(['ground']);
    expect(thin(['a'], 1)).toEqual(['a']);
    expect(thin(['a', 'b'], 0.001)).toEqual(['a']);
  });

  test('a missed amount of zero is not hunger', () => {
    const s = opening();
    s.groups[0]!.missed = [{ good: GOOD.meals, amount: fx(0) }];
    expect(readWorld(corridor, s).without).toBe(0);
  });

  test('reading changes nothing', () => {
    const s = opening();
    const before = JSON.stringify(s);
    voices(s);
    expect(JSON.stringify(s)).toBe(before);
  });
});

describe('pieces', () => {
  const at = (stage: CongressStage, change?: (s: WorldState) => void) => {
    const s = opening();
    s.clock.phase = 'congress';
    s.congress = { session: 1, stage } as WorldState['congress'];
    change?.(s);
    return arrange({ scenario: corridor, state: s }, null, palette);
  };

  test('no frame is the title, an end is its own', () => {
    expect(arrange(null, null, palette).piece).toBe('title');
    const s = opening();
    s.end = { round: 15, outcome: 'won', defeat: null, honour: null };
    expect(arrange({ scenario: corridor, state: s }, null, palette)).toMatchObject({ piece: 'won', intensity: 1 });
    s.end.outcome = 'lost';
    expect(arrange({ scenario: corridor, state: s }, null, palette)).toMatchObject({ piece: 'lost', voices: ['ground'] });
  });

  test('the Congress has its own music, stage by stage', () => {
    expect(at('readback')).toMatchObject({ piece: 'congress', voices: ['floor', 'speaker'] });
    expect(at('drafts').voices).toEqual(['floor', 'speaker', 'reply', 'clock']);
    expect(at('amendments', (s) => { s.kits = kits(1); }).voices).toContain('marks');
    expect(at('finalVote', (s) => { s.kits = kits(1); }).voices).toEqual(['floor', 'hall']);
  });

  test('the drum rests while the clock stands for revision', () => {
    const s = opening();
    s.clock.phase = 'revision';
    expect(voices(s)).toEqual(['ground', 'line']);
  });

  test('a held intensity overrides the world, for any number given', () => {
    const f = { scenario: corridor, state: opening() };
    let last = 0;
    for (const h of [0, 0.25, 0.5, 0.75, 1]) {
      const n = arrange(f, h, palette).voices.length;
      expect(n).toBeGreaterThan(last);
      last = n;
    }
    expect(last).toBe(palette.work.voices.length);
    expect(arrange(f, 9, palette).intensity).toBe(1);
    expect(arrange(f, NaN, palette).voices).toHaveLength(3);
  });
});
