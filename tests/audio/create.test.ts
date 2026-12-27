import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { createAudio } from '../../src/audio';
import { MAX_VOICES, Mixer } from '../../src/audio/mixer';
import type { GameAudio } from '../../src/shared/audio';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import { id } from '../../src/shared/ids';
import type { Frame } from '../../src/shared/net';
import { openingState } from '../../src/shared/opening';
import type { ViewState } from '../../src/shared/view';
import { FakeContext } from './fake';
import { corridor, GOOD, REGION, SEAT, SERVICE } from './fixture';

const view: ViewState = {
  scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 },
};
const events: SimEvent[] = [
  { type: 'dispatched', receipt: id(0), good: GOOD.grain, amount: fx(3), service: SERVICE.grainTrain },
  { type: 'deaths', region: REGION.harbour, people: 1, cause: 'hunger' },
];
const frame = (): Frame => ({
  scenario: corridor, state: openingState(corridor, 1, [SEAT.plain]), events, sessionEvents: [], localSeat: SEAT.plain, alpha: 0,
});

function exercise(audio: GameAudio): void {
  const use = (): void => {
    audio.update(null, view, 0.016);
    audio.update(frame(), view, 0.016);
    audio.play('stamp');
    audio.setVolume('master', 0.5);
    audio.setVolume('score', NaN);
    audio.setIntensity(0.7);
    audio.setIntensity(null);
  };
  use();
  audio.resume();
  audio.resume();
  use();
  audio.dispose();
  audio.dispose();
  use();
  audio.resume();
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

test('nothing throws without an AudioContext', () => {
  expect(typeof globalThis.AudioContext).toBe('undefined');
  expect(() => exercise(createAudio())).not.toThrow();
});

test('nothing throws when the machine has no sound device', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('AudioContext', class { constructor() { throw new Error('no device'); } });
  expect(() => exercise(createAudio())).not.toThrow();
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});

describe('with a context', () => {
  let made: FakeContext[] = [];
  beforeEach(() => {
    made = [];
    vi.useFakeTimers();
    vi.stubGlobal('AudioContext', class extends FakeContext { constructor() { super(); made.push(this); } });
  });
  /** Lets the page run for some seconds, the clock of the context with it. */
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 0.04) {
      made[0]!.advance(0.04);
      vi.advanceTimersByTime(40);
    }
  };

  test('no context is made before resume(), and one after two', () => {
    const audio = createAudio();
    audio.update(frame(), view, 0.016);
    audio.play('move');
    expect(made).toHaveLength(0);
    audio.resume();
    audio.resume();
    expect(made).toHaveLength(1);
    audio.dispose();
    expect(made[0]!.state).toBe('closed');
  });

  test('the title plays, nothing is started in the past, and dispose ends it', { timeout: 60_000 }, () => {
    const audio = createAudio();
    audio.update(null, view, 0.016);
    audio.resume();
    run(20);
    const ctx = made[0]!;
    const started = ctx.started.length;
    expect(started).toBeGreaterThan(3);
    for (const s of ctx.started) expect(s.when).toBeGreaterThanOrEqual(s.now);
    audio.dispose();
    ctx.state = 'running';
    vi.advanceTimersByTime(5000);
    expect(ctx.started).toHaveLength(started);
  });
});

test('there is a limit to the sounds at once, and the important ones win', () => {
  const ctx = new FakeContext();
  const as = ctx as unknown as BaseAudioContext;
  const buffer = as.createBuffer(2, 44100 * 5, 44100);
  const mixer = new Mixer(as, buffer);
  const play = (weight: number): boolean => mixer.play(buffer, { at: 0, gain: 0.5, pan: 0, to: mixer.near, weight });
  for (let i = 0; i < MAX_VOICES; i++) expect(play(1)).toBe(true);
  expect(play(0.1)).toBe(false);
  expect(play(4)).toBe(true);
  expect(mixer.active(1)).toBe(MAX_VOICES);
});
