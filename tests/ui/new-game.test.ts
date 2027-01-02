// The way from the title to a game, and back.
import { describe, expect, it } from 'vitest';
import type { Lobby } from '../../src/shared/net';
import { PROTOCOL_VERSION } from '../../src/shared/constants';
import type { Scenario } from '../../src/shared/scenario';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { findOffered, OFFERED } from '../../src/offered';
import type { Env, Screen } from '../../src/ui/model';
import { factsOf, leastMinutes, pictureOf } from '../../src/ui/scenario-facts';
import { rowOf } from '../../src/ui/saves';
import { Player, wayTo } from './player';

const own: Scenario = { ...corridor, key: 'own', title: 'A third title', premise: 'One thing. Another thing.', length: { roundsPerYear: 2, years: 3, planPeriodYears: 1 }, seats: corridor.seats.slice(0, 2) };
const ALL = [grainLine, corridor, own];
const find: Env['findScenario'] = (key) => ALL.find((s) => s.key === key) ?? null;
const SAVE = { name: 'Year two', scenario: grainLine.title, seats: 'One' };
const at = (screen: Screen, more: Partial<Env> = {}): Player => new Player(null, null, null, screen, { findScenario: find, scenarioKeys: ALL.map((s) => s.key), ...more });
const ids = (p: Player): string[] => p.page.foci.map((f) => f.id);

describe('the title', () => {
  it('names the game and no scenario', () => {
    const p = at('title', { saves: [SAVE] });
    for (const s of ALL) expect(p.text).not.toContain(s.title);
  });
  it('offers to continue and to load only when there is a save', () => {
    expect(ids(at('title'))).toEqual(['new', 'join', 'settings']);
    expect(ids(at('title', { saves: [SAVE] }))).toEqual(['continue', 'new', 'join', 'saves', 'settings']);
  });
  it('continues the newest save that this version can read', () => {
    const saves = [{ ...SAVE, old: true }, SAVE];
    expect(at('title', { saves }).press('continue').effects).toEqual([{ type: 'resume', save: 1 }]);
    expect(ids(at('title', { saves: [saves[0]!] }))).not.toContain('continue');
  });
  it('knows a save of another version', () => {
    const save = (protocol: number, version: number) => ({ name: 'A', snapshot: '', replay: { protocol, scenario: { key: 'grainLine', version }, seats: [] } }) as unknown as Parameters<typeof rowOf>[0];
    expect(rowOf(save(PROTOCOL_VERSION, grainLine.version), find).old).toBe(false);
    expect(rowOf(save(PROTOCOL_VERSION, grainLine.version + 1), find).old).toBe(true);
    expect(rowOf(save(PROTOCOL_VERSION - 1, grainLine.version), find).old).toBe(true);
  });
});

describe('a new game', () => {
  it('shows the campaign and says that it cannot be played yet', () => {
    const p = at('title').press('new');
    expect(p.page.on?.id).toBe('scenarios');
    expect(p.text).toContain('Still being built');
    p.press('campaign');
    expect(p.model.screen).toBe('new');
    expect(p.model.notice).toBe('The campaign is still being built.');
    expect(p.effects).toEqual([]);
  });
  it('goes back one step at a time and keeps what was chosen', () => {
    const p = at('title').press('new').press('scenarios').press('scenario:1').press('place').press('seat:2').press('company:1');
    const seen: Screen[] = [];
    while (p.model.screen !== 'title') { p.give({ type: 'back' }); seen.push(p.model.screen); }
    expect(seen).toEqual(['scenarios', 'new', 'title']);
    p.press('new').press('scenarios').press('place');
    expect(p.model.setup).toMatchObject({ scenario: 1, seat: 2, friends: true });
    expect(p.press('company:0').press('begin').effects).toMatchObject([{ type: 'playOffline', scenarioKey: 'corridor', seat: 2 }]);
  });
  it('has the same way out on the page as on the keys', () => {
    for (const s of ['new', 'scenarios', 'solo', 'saves', 'settings'] as Screen[]) {
      expect(at(s).press('back').model.screen, s).toBe(at(s).give({ type: 'back' }).model.screen);
    }
  });
});

describe('the choice of a scenario', () => {
  it('reads everything from the definition', () => {
    const p = at('scenarios').press('scenario:2');
    for (const word of [own.title, own.premise, '3 years', '2 delegations', '1 to 2 players', '10+ minutes']) expect(p.text).toContain(word);
  });
  it('counts the minutes the clock runs, and none where there is no end', () => {
    expect(leastMinutes(own)).toBe(10);
    expect(leastMinutes({ ...own, length: { ...own.length, years: null } })).toBeNull();
    expect(factsOf({ ...own, length: { ...own.length, years: null } }).map((f) => f.word)).toEqual(['delegations', 'players']);
  });
  it('starts on another scenario with its first place', () => {
    const p = at('scenarios').press('place').press('seat:2').give({ type: 'back' }).press('scenario:1');
    expect(p.model.setup).toMatchObject({ scenario: 1, seat: 0, line: null });
  });
  it('opens on the chosen one, and pressing it twice leads on', () => {
    const p = at('title').press('new').give({ type: 'confirm' });
    expect(p.page.on?.id).toBe('scenario:0');
    expect(p.give({ type: 'confirm' }).page.on?.id).toBe('place');
    expect(p.give({ type: 'navigate', direction: 'up' }).page.on?.id).toBe('scenario:2');
    expect(p.give({ type: 'navigate', direction: 'right' }).page.on?.id).toBe('place');
  });
  it('reaches twenty of them, and the way on from each', () => {
    const keys = Array.from({ length: 20 }, (_, n) => `s${n}`);
    const p = at('scenarios', { scenarioKeys: keys, findScenario: (key) => (keys.includes(key) ? { ...own, key, title: key } : null) });
    for (let n = 0; n < 20; n++) { expect(wayTo(p.page.foci, 'place', `scenario:${n}`)).not.toBeNull(); expect(wayTo(p.page.foci, `scenario:${n}`, 'place')).not.toBeNull(); }
    expect(p.press('scenario:19').text).toContain('s19');
  });
  it('has a picture for every scenario that is offered', () => {
    for (const s of OFFERED) expect(pictureOf(s.key), s.key).toBeTruthy();
    expect(pictureOf('own')).toBeNull();
  });
});

describe('the scenarios that are offered', () => {
  const offered = { findScenario: findOffered, scenarioKeys: OFFERED.map((s) => s.key) };
  it('do not hold the corridor, the small world of the tests', () => {
    expect(offered.scenarioKeys).toEqual(['fourPlaces', 'grainLine']);
    expect(findOffered('corridor')).toBeNull();
  });
  it('need no list when there is one', () => {
    const p = at('title', { ...offered, scenarioKeys: ['grainLine'] }).press('new').press('scenarios');
    expect(ids(p)).toEqual(['place', 'back']);
    expect(p.page.on?.id).toBe('place');
    expect(p.text).toContain(grainLine.premise);
  });
  it('offer no room, no bots and no opening for one that is played alone', () => {
    const p = at('title', offered).press('new').press('scenarios').press('scenario:0').press('place');
    expect(ids(p).some((id) => id.startsWith('company'))).toBe(false);
    expect(p.press('begin').effects).toMatchObject([{ type: 'playOffline', scenarioKey: 'fourPlaces' }]);
  });
  it('leave a save of another scenario to be deleted and nothing else', () => {
    const save = { name: 'Old', snapshot: '', replay: { protocol: PROTOCOL_VERSION, scenario: { key: 'corridor', version: corridor.version }, seats: [] } } as unknown as Parameters<typeof rowOf>[0];
    const saves = [rowOf(save, findOffered)];
    expect(ids(at('title', { ...offered, saves }))).toEqual(['new', 'join', 'saves', 'settings']);
    const p = at('saves', { ...offered, saves });
    expect(ids(p)).toEqual(['erase:0', 'back']);
    expect(p.text).toContain('No longer playable');
  });
});

describe('a room for friends', () => {
  const calls: unknown[] = [];
  const seats = grainLine.seats.map((s, n) => ({ seat: s.id, peer: n === 3 ? 'a' : null, name: n === 3 ? 'Asha' : '', line: s.openingLine, ready: n !== 3 }));
  const lobby = { code: 'K7RM2', selfId: 'a', hostId: 'a', scenarioKey: 'grainLine', seats, watching: [], setScenario: (k: string) => { calls.push(k); }, takeSeat: (n: number) => { calls.push(n); } } as unknown as Lobby;
  const room = (door: 'title' | 'solo' | 'saves'): Player => { const p = at('lobby', { lobby }); p.model = { ...p.model, setup: { ...p.model.setup, door } }; return p; };

  it('is opened from the same setup screen, with the place that was chosen', () => {
    const p = at('solo').press('seat:2').press('company:1').press('host');
    expect(p.effects).toMatchObject([{ type: 'host', scenarioKey: 'grainLine', save: null, seat: 2 }]);
  });
  it('leads back to where it was entered from, and leaves the room', () => {
    for (const door of ['title', 'solo', 'saves'] as const) for (const how of ['back', 'leave'] as const) {
      const p = how === 'back' ? room(door).give({ type: 'back' }) : room(door).press('leave');
      expect(p.model.screen).toBe(door);
      expect(p.effects).toEqual([{ type: 'leaveLobby' }]);
    }
    expect(room('solo').give({ type: 'back' }).model.setup.seat).toBe(3);
  });
  it('can change its scenario while it stays open', () => {
    const p = room('solo').press('scenario').press('scenario:1');
    expect(p.give({ type: 'back' }).model.screen).toBe('lobby');
    p.press('scenario').press('scenario:1').press('place');
    expect(p.model.screen).toBe('lobby');
    for (const e of p.effects) if (e.type === 'lobby') e.act(lobby);
    // The change empties every place, so the host sits down again.
    expect(calls).toEqual(['corridor', 0]);
    expect(p.effects.some((e) => e.type === 'leaveLobby')).toBe(false);
  });
  it('keeps the scenario of a saved game', () => {
    expect(ids(room('saves'))).not.toContain('scenario');
  });
});
