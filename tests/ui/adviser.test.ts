// The adviser of the first game: few steps, each when it is useful, done by
// doing the thing, and gone for good when she is told to stop.
import { describe, expect, it } from 'vitest';
import { SEAT } from '../../src/shared/scenarios/grain-line-ids';
import { ORDER, secretary, stepNow } from '../../src/ui/adviser';
import type { Intent } from '../../src/shared/input';
import { STEPS } from '../../src/ui/terms';
import { textOf } from '../../src/ui/vnode';
import { MapPlayer } from './map-player';

// In the second round: in the first the card "what to do now" speaks, and she waits.
const start = (): MapPlayer => { const p = new MapPlayer('opening', SEAT.plain); return p.changed({ ...p.state!, clock: { ...p.state!.clock, round: 1 } }) as MapPlayer; };
const key = (p: MapPlayer): string | null => stepNow(p.env, p.model)?.key ?? null;
const next: Intent[] = [{ type: 'advise' }, { type: 'confirm' }];
const skip: Intent[] = [{ type: 'advise' }, { type: 'navigate', direction: 'right' }, { type: 'confirm' }];

describe('the adviser', () => {
  it('has seven steps at most, each of one or two sentences', () => {
    expect(ORDER.length).toBeLessThanOrEqual(7);
    for (const s of ORDER) for (const pointer of [true, false]) expect(STEPS[s.key](() => 'H', pointer).split(/[.?!](?:\s|$)/).filter(Boolean).length).toBeLessThanOrEqual(2);
  });
  it('begins with the figures, and a step is done by doing it', () => {
    const p = start();
    expect(key(p)).toBe('figures');
    p.give({ type: 'explain' });
    expect(p.model.tips).toHaveLength(1);
    expect(p.model.settings.adviser.heard).toEqual(['figures']);
    // She waits until it is closed.
    expect(secretary(p.env, p.model, false)).toBeNull();
    p.give({ type: 'back' });
    expect(key(p)).not.toBe('figures');
  });
  it('waits while the map says what to do now', () => {
    expect(key(new MapPlayer('opening', SEAT.plain))).toBeNull();
  });
  it('goes on with Next, and shows no two steps at once', () => {
    const p = start();
    const seen: (string | null)[] = [];
    for (let n = 0; n < 8 && key(p) !== null; n++) { seen.push(key(p)); p.give(...next); }
    expect(new Set(seen).size).toBe(seen.length);
    expect(seen).toContain('build');
    // The trains and the Congress are for later.
    expect(seen).not.toContain('clock');
    expect(seen).not.toContain('congress');
    expect(p.model.settings.adviser.done).toBe(false);
    expect(p.sent).toEqual([]);
  });
  it('always shows Skip all, which is kept in the settings', () => {
    const p = start();
    expect(textOf(secretary(p.env, p.model, true)!.root)).toMatch(/Skip all/);
    p.give(...skip);
    expect(p.model.settings.adviser.done).toBe(true);
    expect(key(p)).toBeNull();
    expect(p.model.secretary).toBeNull();
    expect(p.sent).toEqual([]);
  });
  it('does not stand in the way: every other key goes to the game', () => {
    const p = start();
    p.give({ type: 'menu' });
    expect(p.model.panels.length + (p.model.screen === 'map' ? 0 : 1)).toBeGreaterThan(0);
    expect(p.sent).toEqual([]);
  });
  it('can be started again from the settings', () => {
    const p = start().give(...skip) as MapPlayer;
    p.model = { ...p.model, screen: 'settings', focus: {} };
    p.press('adviser');
    expect(p.model.settings.adviser).toEqual({ done: false, heard: [] });
  });
  it('says nothing to one who only watches', () => {
    const p = start();
    expect(stepNow({ ...p.env, seat: null }, p.model)).toBeNull();
  });
});
