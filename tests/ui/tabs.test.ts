// The tabs under the strip: in sight everywhere, one key each, and the same key puts a table away.
import { describe, expect, it } from 'vitest';
import type { SeatId } from '../../src/shared/ids';
import { SHEETS, type Game } from '../../src/ui/model';
import { buildPage } from '../../src/ui/page';
import { waiting } from '../../src/ui/views/tabs';
import { GROUNDS } from '../../src/ui/dev/grounds';
import { MapPlayer } from './map-player';

const player = (): MapPlayer => new MapPlayer(GROUNDS[0]!.key, 2 as SeatId);
const ids = (p: MapPlayer): string[] => buildPage(p.env, p.model).foci.map((f) => f.id).filter((id) => id.startsWith('tab:'));

describe('the tabs', () => {
  it('stand on the map and on every table, in the same order', () => {
    const p = player();
    for (const screen of ['map', ...SHEETS] as const) {
      p.model = { ...p.model, screen };
      expect(ids(p), screen).toEqual(SHEETS.map((s) => `tab:${s}`));
    }
  });
  it('open with a key, turn with another, and close with the same key or with Escape', () => {
    const p = player();
    expect(p.give({ type: 'sheet', number: 1 }).model.screen).toBe('plan');
    expect(p.give({ type: 'sheet', number: 3 }).model.screen).toBe('weeks');
    expect(p.give({ type: 'sheet', number: 3 }).model.screen).toBe('map');
    expect(p.give({ type: 'sheet', number: 6 }).model.screen).toBe('minutes');
    expect(p.give({ type: 'back' }).model.screen).toBe('map');
  });
  it('do the same when they are pressed', () => {
    const p = player();
    const click = (): void => { p.under = { cell: 'tab:kits', step: 0 }; p.give({ type: 'pointerDown', at: { x: 400, y: 90 }, button: 'primary' }); p.under = null; };
    click();
    expect(p.model.screen).toBe('kits');
    click();
    expect(p.model.screen).toBe('map');
  });
  it('are reached from the map with a controller through the radial menu', () => {
    const p = player();
    p.ring('Tables');
    expect(p.model.screen).toBe('plan');
    expect(p.give({ type: 'page', by: 1 }).model.screen).toBe('timetable');
  });
  it('count what waits, and say it in words', () => {
    const p = player();
    for (const s of SHEETS) {
      const w = waiting(p.env as Game, p.model, s);
      if (w) { expect(w.count, s).toBeGreaterThan(0); expect(w.words, s).toMatch(/\.$/); }
    }
    expect(waiting(p.env as Game, p.model, 'minutes')).toBeNull();
  });
});
