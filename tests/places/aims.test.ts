// What a stranger reads first in each of the four places: one matter that is so in the engine, one thing to press that helps, and few words.
import { describe, expect, it } from 'vitest';
import { createCampaign, type EngineEvent } from '../../src/engine/index';
import { PLACES, type PlaceId } from '../../src/ground/real';
import { advise } from '../../src/places/aims';
import { thinker } from '../../src/places/bots';
import { worldOf } from '../../src/places/core';
import * as say from '../../src/places/lines';
import { wordsOf } from '../../src/places/page';
import { pageOf, type View, wordsFor } from '../../src/places/screen';

const files: string = 'node:fs';
const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL): Uint8Array };
const grounds = Object.fromEntries(PLACES.map((id) => [id, readFileSync(new URL(`../../src/ground/real/${id}.ground`, import.meta.url))])) as unknown as Record<PlaceId, Uint8Array>;
const SEATS = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'];
const nothing = (): void => {}, does = { menu: nothing, run: nothing, pace: nothing, go: nothing, save: nothing, leave: nothing, aim: nothing, show: nothing, later: nothing };

describe('the first ten seconds', () => {
  it.each(SEATS.map((at, seat) => [at, seat] as const))('in %s show one thing to press that helps', (at, seat) => {
    const world = worldOf({ seed: 7, seats: SEATS.map((_, i) => (i === seat ? 'player' : 'bot')), grounds }), game = createCampaign(world, 7, thinker(world));
    while (game.state.next !== 'play') game.step([]);
    const before = game.hash(), aim = advise(game, createCampaign(world, 7, thinker(world)), seat, 16)!;
    expect(game.hash()).toBe(before);
    expect(aim.helps).toBeGreaterThan(0);
    expect(aim.helps).toBeLessThan(aim.without);
    const view: View = { on: 'goal', menu: false, running: false, pace: 0, over: at, word: null, aim: { is: aim, stage: 'open', seen: true }, size: 1, still: false };
    const open = pageOf(game.state, at, view, does);
    expect(wordsOf(open.root) + say.AIMS[aim.kind].pin(wordsFor(game.state, at, aim)).split(' ').length).toBeLessThanOrEqual(50);
    expect(open.sheet.cells.map((c) => c.id)).toContain('goal');
    const refused = (game.step([{ seat, n: 1, parts: aim.parts }]) as EngineEvent[]).filter((e) => e.type === 'refused');
    expect(refused).toEqual([]);
  });
  it('say a number of people with two figures', () => {
    expect([7951, 30_352, 103_391, 803_814, 999_000, 1_695_471, 18_270_000].map(say.about)).toEqual(['8,000', '30,000', '100,000', '800,000', '1 million', '1.7 million', '18 million']);
  });
});
