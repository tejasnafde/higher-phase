import type { CreateAudio, GameAudio, UiSound } from '../shared/audio';
import type { Frame } from '../shared/net';
import type { WorldState } from '../shared/state';
import type { ViewState } from '../shared/view';
import { Bank } from './bank';
import { cuesOf, EFFECT_LEVEL, type Cue } from './cues';
import { EFFECT_IDS, type EffectId } from './effects';
import { Mixer } from './mixer';
import { listed, listing, Player } from './player';
import { scenesAt } from './score';
import type { Mood, Scene } from './score/scene';
import SoundWorker from './worker?worker&inline';
import { arrange, readWorld, won, type Arrangement, type Reading } from './world';

/** How far ahead notes are handed over, in seconds. Long enough for a page in the background, whose timers run once a second. */
const AHEAD = 1.3;
const TICK_MS = 40;
/** Work on new sounds in one tick. */
const WORK_MS = 5;
const UI_SOUNDS: ReadonlySet<UiSound> = new Set(['move', 'confirm', 'back', 'refuse', 'stamp', 'paper', 'ready', 'ballot']);

/** What the owner's page can do beyond the game. */
export interface AudioDesk extends GameAudio {
  /** Plays any effect. */
  effect(id: EffectId): void;
  /** The arrangement asked for, what is playing, how many sounds there are at once, and the bytes held for the score. */
  look(): { wanted: Arrangement; playing: { scene: string; mood: Mood; parts: readonly string[] } | null; sounds: number; running: boolean; bytes: number };
}

interface Live {
  ctx: AudioContext;
  mixer: Mixer;
  bank: Bank;
  player: Player;
  timer: ReturnType<typeof setInterval>;
}

export function createDesk(): AudioDesk {
  let live: Live | null = null;
  let over = false;
  let held: number | null = null;
  /** Before the page first says where the game stands it is loading, and that is the title's music too. */
  let wanted: Arrangement = arrange(null, null);
  /** What the score last heard of which world. */
  let heardOf: { state: WorldState; reading: Reading } | null = null;
  /** The scenes whose sounds are kept, and the work of listing the sounds of those not listed yet. */
  let scenes: Scene[] = [];
  let work: ReturnType<typeof listing> | null = null;
  let turn = 0;
  const volumes = { master: 0.9, score: 0.85, effects: 0.9 }; // tuning
  /** When each effect last started, so that twins in one moment are heard once. */
  const last = new Map<EffectId, number>();

  function open(): void {
    if (live || over || typeof AudioContext !== 'function') return;
    try {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      const bank = new Bank(ctx, typeof Worker === 'function' ? new SoundWorker() : null);
      const mixer = new Mixer(ctx, bank.room());
      const player = new Player(ctx, mixer, bank);
      mixer.setVolumes(volumes);
      player.set(wanted);
      // What the hands need first, then the world.
      for (const id of EFFECT_IDS) bank.wantEffect(id);
      const timer = setInterval(() => {
        list();
        bank.work(WORK_MS);
        if (ctx.state === 'running') player.schedule(ctx.currentTime + AHEAD);
      }, TICK_MS);
      live = { ctx, mixer, bank, player, timer };
      gather();
    } catch (error) {
      // A machine without a sound device plays the game in silence.
      over = true;
      console.warn('Audio is off:', error);
    }
  }

  /** Asks for the sounds of what will be needed and of what still plays. All others are let go. */
  function gather(): void {
    if (!live) return;
    const next = [...scenesAt(wanted.moment, wanted.seat)];
    const { scene } = live.player;
    if (scene && !next.includes(scene)) next.push(scene);
    if (next.length === scenes.length && next.every((s, i) => s === scenes[i])) return;
    scenes = next;
    work = null;
    ask();
  }
  const ask = (): void => live?.bank.want(scenes.flatMap((s) => [...(listed(s)?.values() ?? [])].flat()));
  /** Goes on listing for a moment. Every scene that is listed is asked for. */
  function list(): void {
    const until = performance.now() + WORK_MS;
    while (performance.now() < until) {
      const next = scenes.find((s) => !listed(s));
      if (!next) return;
      work ??= listing(next);
      if (!work.next().done) continue;
      work = null;
      ask();
    }
  }

  function sound(cue: Cue): void {
    if (!live || live.ctx.state !== 'running') return;
    const { ctx, mixer, bank } = live;
    const buffer = bank.effect(cue.sound, turn++);
    if (!buffer) return;
    const at = ctx.currentTime + cue.after;
    if (Math.abs(at - (last.get(cue.sound) ?? -1)) < 0.05) return;
    last.set(cue.sound, at);
    mixer.play(buffer, { at, gain: cue.gain * EFFECT_LEVEL, pan: cue.pan, to: cue.near ? mixer.near : mixer.far, weight: 3 + cue.gain });
  }
  const hand = (id: EffectId): void => sound({ sound: id, gain: 0.8, pan: 0, after: 0, near: true });

  return {
    resume() {
      open();
      if (live && live.ctx.state !== 'running') live.ctx.resume().catch(() => {});
    },
    update(frame: Frame | null, view: ViewState) {
      if (over) return;
      const reading = frame && readWorld(frame.scenario, frame.state);
      wanted = arrange(frame, held, reading);
      // The same object from turn to turn: another one is another world, and its past is not this one's.
      const before = frame && heardOf?.state === frame.state ? heardOf.reading : null;
      const another = frame !== null && heardOf?.state !== frame.state;
      heardOf = frame && reading && { state: frame.state, reading };
      if (!live) return;
      if (another) live.player.forget();
      live.player.set(wanted);
      gather();
      if (frame?.events.some((e) => e.type === 'goodFreed' && e.free) || (before && reading && won(before, reading))) live.player.arrive();
      if (!frame || frame.events.length === 0) return;
      const heard = cuesOf(frame, view);
      for (const cue of heard.cues) sound(cue);
      if (heard.hush) live.mixer.hush(0.85, 7);
    },
    play(id) {
      if (UI_SOUNDS.has(id)) hand(id);
    },
    effect: hand,
    setVolume(part, volume) {
      if (!Number.isFinite(volume)) return;
      volumes[part] = Math.min(1, Math.max(0, volume));
      live?.mixer.setVolumes(volumes);
    },
    setIntensity(intensity) {
      held = intensity;
    },
    look: () => ({
      wanted, playing: live?.player.playing ?? null, sounds: live?.mixer.active() ?? 0, running: live?.ctx.state === 'running', bytes: live?.bank.bytes ?? 0,
    }),
    dispose() {
      over = true;
      if (!live) return;
      clearInterval(live.timer);
      live.bank.close();
      live.ctx.close().catch(() => {});
      live = null;
    },
  };
}

export const createAudio: CreateAudio = createDesk;
