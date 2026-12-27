import type { CreateAudio, GameAudio, UiSound } from '../shared/audio';
import type { Frame } from '../shared/net';
import type { ViewState } from '../shared/view';
import { Bank } from './bank';
import { cuesOf, EFFECT_LEVEL, type Cue } from './cues';
import { EFFECT_IDS, type EffectId } from './effects';
import { Mixer } from './mixer';
import type { Palette } from './palette';
import { paletteFor } from './palettes';
import { Player } from './player';
import SoundWorker from './worker?worker&inline';
import { arrange, type Arrangement } from './world';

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
  /** The arrangement asked for, the voices playing, and how many sounds there are at once. */
  look(): { wanted: Arrangement; playing: readonly string[]; sounds: number; running: boolean };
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
  let palette: Palette = paletteFor(null);
  let wanted = arrange(null, null, palette);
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
      player.set(wanted, palette);
      // What the hands need first, then the world.
      for (const id of EFFECT_IDS) bank.wantEffect(id);
      const timer = setInterval(() => {
        bank.work(WORK_MS);
        if (ctx.state === 'running') player.schedule(ctx.currentTime + AHEAD);
      }, TICK_MS);
      live = { ctx, mixer, bank, player, timer };
    } catch (error) {
      // A machine without a sound device plays the game in silence.
      over = true;
      console.warn('Audio is off:', error);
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
      palette = paletteFor(frame?.scenario.key ?? null);
      wanted = arrange(frame, held, palette);
      if (!live) return;
      live.player.set(wanted, palette);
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
      wanted, playing: live?.player.voices ?? [], sounds: live?.mixer.active() ?? 0, running: live?.ctx.state === 'running',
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
