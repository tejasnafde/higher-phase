import { describe, expect, test } from 'vitest';
import { Bank } from '../../src/audio/bank';
import { Mixer, type PlayOptions } from '../../src/audio/mixer';
import { needsOf, Player } from '../../src/audio/player';
import { sceneOf, type Moment } from '../../src/audio/score';
import type { Mood } from '../../src/audio/score/scene';
import type { Arrangement } from '../../src/audio/world';
import { FakeContext } from './fake';

const GROUND = ['bass', 'lead', 'pulse'];
const wanted = (moment: Moment, parts: string[], mood: Mood = 'plain', seat = 'harbour'): Arrangement => {
  const scene = sceneOf(moment, seat);
  // The page lists the sounds of a scene before it can play.
  needsOf(scene);
  return { moment, seat, scene, parts, mood, intensity: 0 };
};

/** A player whose sounds are all there, unless `has` says otherwise. */
function stage(has: (key: string) => boolean = () => true) {
  const ctx = new FakeContext();
  const as = ctx as unknown as BaseAudioContext;
  const heard: PlayOptions[] = [];
  const bank = new Bank(as, null, () => new Promise(() => {}));
  const buffer = as.createBuffer(2, 441, 44100);
  Object.assign(bank, { has, sound: (key: string) => (has(key) ? { buffer, gain: 1 } : null) });
  const mixer = new Mixer(as, buffer);
  mixer.play = (_b, o) => { heard.push(o); return true; };
  const player = new Player(as, mixer, bank);
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.05) {
      ctx.advance(0.05);
      player.schedule(ctx.currentTime + 0.2);
    }
  };
  return { ctx, player, heard, run };
}

test('a part that joins waits for the next section and is announced; one that leaves goes at the next bar', () => {
  const { player, run } = stage();
  player.set(wanted('round', GROUND));
  run(3);
  player.set(wanted('round', [...GROUND, 'kit1']));
  run(2.5);
  expect(player.playing!.parts).toEqual(GROUND);
  run(6);
  expect(player.playing!.parts).toContain('kit1');
  player.set(wanted('round', GROUND));
  run(2.6);
  expect(player.playing!.parts).toEqual(GROUND);
});

test('planning gives way within a beat or so, and a round goes on later where it was left', () => {
  const { player, run } = stage();
  player.set(wanted('round', GROUND));
  run(25);
  player.set(wanted('planning', ['ask', 'floor']));
  run(3);
  expect(player.playing!.scene).toBe('harbour:plan');
  player.set(wanted('round', GROUND));
  run(1.3);
  expect(player.playing!.scene).toBe('harbour:round');
});

test('trouble breaks off the section at the next bar, and a win is told once', () => {
  const { player, run } = stage();
  player.set(wanted('round', GROUND));
  run(3);
  player.set(wanted('round', ['bass', 'lead'], 'hard'));
  run(2.7);
  expect(player.playing).toMatchObject({ mood: 'hard', parts: ['bass', 'lead'] });
  player.arrive();
  run(3);
  expect(player.playing!.mood).toBe('hard');
  player.set(wanted('round', GROUND, 'open'));
  run(2.7);
  expect(player.playing!.mood).toBe('win');
  run(20);
  expect(player.playing!.mood).toBe('open');
  player.arrive();
  run(3);
  expect(player.playing!.mood).toBe('win');
  player.set(wanted('round', ['bass', 'lead'], 'hard'));
  run(2.7);
  expect(player.playing!.mood).toBe('hard');
});

describe('sounds that are late', () => {
  test('the scene before goes on until something of the next one is ready', () => {
    let ready = false;
    const { player, run } = stage((key) => ready || !key.startsWith('hnf'));
    player.set(wanted('planning', ['ask', 'floor']));
    run(3);
    player.set(wanted('congress', ['speaker']));
    run(4);
    expect(player.playing!.scene).toBe('harbour:plan');
    ready = true;
    run(1.5);
    expect(player.playing!.scene).toBe('congress');
  });

  test('a part without its sounds stays out, and the rest plays', () => {
    const { player, run, heard } = stage((key) => !key.startsWith('pno'));
    player.set(wanted('round', [...GROUND, 'kit1', 'order1']));
    run(12);
    expect(player.playing!.parts).toEqual([...GROUND, 'order1']);
    expect(heard.length).toBeGreaterThan(20);
  });

  test('a scene that waits too long begins with what there is', () => {
    const { player, run } = stage((key) => !key.startsWith('fd'));
    player.set(wanted('round', GROUND));
    run(1);
    expect(player.playing).toBeNull();
    run(1);
    expect(player.playing!.parts).toEqual(['bass', 'lead']);
  });
});

test('nothing is started in the past, also after the page has stood still', () => {
  const { ctx, player, run, heard } = stage();
  player.set(wanted('round', GROUND));
  run(5);
  ctx.advance(9);
  const from = heard.length;
  run(3);
  expect(heard.length).toBeGreaterThan(from);
  for (const h of heard.slice(from)) expect(h.at).toBeGreaterThan(14);
});
