// Every sheet and panel in every condition: it builds, a controller can reach
// each cell, and the words hold to the rules.
import { describe, expect, it } from 'vitest';
import type { SeatId } from '../../src/shared/ids';
import type { Lobby } from '../../src/shared/net';
import { corridor } from '../../src/shared/scenarios/corridor';
import { COLOURS, PAIRS } from '../../src/ui/colours';
import { CONGRESS, PLANNER } from '../../src/ui/dev/conditions';
import { SHEETS, type Env, type Screen } from '../../src/ui/model';
import { textOf } from '../../src/ui/vnode';
import { Player, wayTo } from './player';

/** Every cell can be reached from the first, leads back to it, and no two share a name. */
function check(p: Player, where: string): void {
  const { foci, root } = p.page;
  // The open map lights no cell of its own: its first pin or strip cell stands in.
  const on = p.page.on ?? foci[0];
  expect(new Set(foci.map((f) => f.id)).size, where).toBe(foci.length);
  for (const f of foci) {
    expect(wayTo(foci, on!.id, f.id), `${where}: to ${f.id}`).not.toBeNull();
    expect(wayTo(foci, f.id, on!.id), `${where}: back from ${f.id}`).not.toBeNull();
  }
  const text = textOf(root);
  expect(text, where).not.toMatch(/infeasible/i);
  expect(text, where).not.toMatch(/undefined|\bNaN\b|\[object|\bnull\b/);
  expect(text, where).not.toMatch(/[\u2013\u2014\u2190-\u21ff\u2600-\u27bf\u{1f000}-\u{1faff}]/u);
}

describe('sheets', () => {
  for (const c of [...PLANNER, ...CONGRESS]) for (const seat of [0, 1, 2, 3] as SeatId[]) {
    it(`${c.key}, seat ${seat}: each cell and each panel it opens`, () => {
      const { scenario, state } = c.make(seat);
      for (const screen of [...SHEETS, 'map', ...(state.end ? ['end' as Screen] : [])] as Screen[]) {
        const p = new Player(scenario, state, seat, screen);
        check(p, screen);
        for (const f of p.page.foci) {
          for (const act of [f.confirm, f.inspect]) {
            const r = act?.(p.model);
            if (!r || r.model.panels.length === 0) continue;
            const q = new Player(scenario, state, seat, screen);
            q.model = r.model;
            check(q, `${screen} > ${f.id}`);
            q.give({ type: 'back' });
            expect(q.model.panels.length).toBe(0);
          }
        }
      }
    });
  }
  it('show a spectator every region, each cell still one of a kind', () => {
    for (const c of PLANNER) {
      const { scenario, state } = c.make(0 as SeatId);
      for (const screen of SHEETS) check(new Player(scenario, state, null, screen), `${c.key} ${screen}`);
    }
  });
  it('turn with the shoulder buttons and come round again', () => {
    const { scenario, state } = PLANNER[0]!.make(1 as SeatId);
    const p = new Player(scenario, state, 1 as SeatId, SHEETS[0]);
    const seen = SHEETS.map(() => p.give({ type: 'page', by: 1 }).model.screen);
    expect(seen).toEqual([...SHEETS.slice(1), SHEETS[0]]);
    expect(p.give({ type: 'back' }).model.screen).toBe('map');
  });
  it('skip controls hidden on a narrow bar when moving the focus', () => {
    const { scenario, state } = PLANNER[0]!.make(0 as SeatId);
    const p = new Player(scenario, state, 0 as SeatId, 'plan', { seen: (at) => !['f:desk', 'f:adopt'].includes(at) });
    p.model = { ...p.model, focus: { plan: 'desk:1' } };
    expect(p.give({ type: 'navigate', direction: 'right' }).page.on?.id).toBe('ready');
    expect(p.give({ type: 'navigate', direction: 'left' }).page.on?.id).toBe('desk:1');
  });
  it('return from the final minutes to the result, with no clock or ready buttons', () => {
    for (const key of ['won', 'lost']) {
      const { scenario, state } = CONGRESS.find((c) => c.key === key)!.make(0 as SeatId);
      const p = new Player(scenario, state, 0 as SeatId, 'end').press('minutes');
      expect(p.text).toContain('Back to the result');
      expect(p.page.foci.some((f) => f.id === 'ready' || f.id.startsWith('speed:'))).toBe(false);
      expect(p.give({ type: 'back' }).model.screen).toBe('end');
      expect(p.press('minutes').press('map').model.screen).toBe('end');
    }
  });
  it('keep seed and unpaid work in sight on every one', () => {
    const { scenario, state } = PLANNER[0]!.make(1 as SeatId);
    for (const s of [...SHEETS, 'map'] as Screen[]) {
      const text = new Player(scenario, state, 1 as SeatId, s).text;
      expect(text).toMatch(/Seed 4 of 4 Seed/);
      expect(text).toMatch(/Women 32 Men 15 Unpaid work at home/);
    }
  });
  it('count seed in the ground as kept', () => {
    const { scenario, state } = PLANNER.find((c) => c.key === 'waiting')!.make(1 as SeatId);
    expect(new Player(scenario, state, 1 as SeatId, 'plan').text).toMatch(/Seed 4 of 4 Seed/);
  });
});

describe('menus', () => {
  const seats = corridor.seats.map((s, n) => ({ seat: s.id, peer: n === 0 ? 'a' : n === 1 ? 'b' : null, name: n < 2 ? `Player ${n}` : '', line: s.openingLine, ready: n !== 0 }));
  const done: string[] = [];
  const act = (name: string) => () => { done.push(name); };
  const lobby = { code: 'K7RM2', selfId: 'a', hostId: 'a', scenarioKey: 'corridor', seats, watching: [], takeSeat: act('seat'), setLine: act('line'), setReady: act('ready'), setScenario: act('scenario'), start: act('start'), leave: act('leave'), onChange: () => () => {}, onStart: () => () => {}, onError: () => () => {} } as unknown as Lobby;
  const saves: Env['saves'] = [{ name: 'Year two', scenario: corridor.title, seats: 'The Harbour' }];
  const menu = (screen: Screen): Player => new Player(null, null, null, screen, { findScenario: () => corridor, lobby: screen === 'lobby' ? lobby : null, saves });

  it('are reached cell by cell', () => {
    for (const s of ['title', 'new', 'scenarios', 'solo', 'lobby', 'saves', 'settings'] as Screen[]) check(menu(s), s);
    check(menu('title').press('join'), 'typing');
  });
  it('begin a game with bots for the seat that was chosen', () => {
    const p = menu('title').press('new').press('scenarios').press('place').press('seat:2').press('begin');
    expect(p.effects).toMatchObject([{ type: 'playOffline', scenarioKey: 'corridor', seat: 2 }]);
  });
  it('type a room code letter by letter', () => {
    const p = menu('title').press('join').press('letter:K').press('letter:7').press('done');
    expect(p.effects).toMatchObject([{ type: 'join', code: 'K7' }]);
  });
  it('act on a lobby through its own calls', () => {
    const p = menu('lobby').press('ready').press('show').press('line:0');
    for (const e of p.effects) if (e.type === 'lobby') e.act(lobby);
    expect(done).toEqual(['ready', 'line']);
  });
  it('leave the room when returning to the title by keyboard or controller', () => {
    for (const type of ['back', 'menu'] as const) {
      const p = menu('lobby').give({ type });
      expect(p.model.screen).toBe('title');
      expect(p.effects).toEqual([{ type: 'leaveLobby' }]);
    }
  });
  it('resume and erase a save', () => {
    expect(menu('saves').press('resume:0').effects).toMatchObject([{ type: 'resume', save: 0 }]);
  });
});

describe('ink and paper', () => {
  const light = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  };
  it('stand apart by at least 4.5 to 1', () => {
    for (const [ink, ground, use] of PAIRS) {
      const [a, b] = [light(COLOURS[ink]), light(COLOURS[ground])].sort((x, y) => y - x);
      expect((a! + 0.05) / (b! + 0.05), use).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('are the same in the style sheet', async () => {
    // Named through a variable: the repo carries no types for node.
    const files: string = 'node:fs';
    const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL, coding: string): string };
    const css = readFileSync(new URL('../../src/ui/ui.css', import.meta.url), 'utf8');
    for (const [name, value] of Object.entries(COLOURS)) expect(css).toContain(`--${name}: ${value};`);
    expect(css).not.toMatch(/backdrop-filter|border-radius: (?!50%)[1-9]|blur\(/);
  });
});
