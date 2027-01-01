// The audio as src/main.ts and the ui drive it. Effects are generated in code; the score also uses CC0 recordings (THIRD-PARTY.md).
import type { Frame } from './net';
import type { ViewState } from './view';

/** Sounds the ui asks for. The rest follows from the sim's events. */
export type UiSound = 'move' | 'confirm' | 'back' | 'refuse' | 'stamp' | 'paper' | 'ready' | 'ballot';

/** What src/audio offers. */
export interface GameAudio {
  /** Browsers start sound only after a gesture. Call it on the first one; it is safe to call again. */
  resume(): void;
  /** Follows the game. A null frame plays the title music. */
  update(frame: Frame | null, view: ViewState, dtSec: number): void;
  /** Plays a sound of the interface. */
  play(sound: UiSound): void;
  /** Volume from 0 to 1 for everything, or for one part. */
  setVolume(part: 'master' | 'score' | 'effects', volume: number): void;
  /** Holds the score at an intensity from 0 to 1, or lets it follow the game again with null. */
  setIntensity(intensity: number | null): void;
  /** Stops and frees everything. */
  dispose(): void;
}

/** Starts the audio. It must not throw before resume() or without an AudioContext. */
export type CreateAudio = () => GameAudio;
