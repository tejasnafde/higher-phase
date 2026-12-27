// Plays the score: writes each cycle just before it starts, from the voices the world
// has at that moment, and hands the notes to the desk a little ahead of time.
import type { Bank } from './bank';
import { sampled } from './bank';
import { composeCycle, soundsOf, type Note } from './compose';
import { INSTRUMENTS } from './instruments';
import type { Mixer } from './mixer';
import type { Movement, Palette } from './palette';
import { movementOf, type Arrangement, type Piece } from './world';

interface Playing {
  piece: Piece;
  palette: Palette;
  movement: Movement;
  /** The piece's own fader, so that it can leave while the next one starts. */
  fader: GainNode;
  /** Voices of the cycle being played. */
  voices: string[];
  cycle: number;
  /** Context time at which the next cycle starts. */
  next: number;
  notes: { note: Note; time: number; unit: number }[];
}

/** Seconds a piece takes to leave, and the breath before the next. */
const LEAVE = 1.6;
const BREATH = 0.9;

export class Player {
  private now: Playing | null = null;
  private wanted: { arrangement: Arrangement; palette: Palette } | null = null;

  constructor(private readonly ctx: BaseAudioContext, private readonly mixer: Mixer, private readonly bank: Bank) {}

  /** Says what should be played. It is taken up at the next cycle, or at once when the piece changes. */
  set(arrangement: Arrangement, palette: Palette): void {
    this.wanted = { arrangement, palette };
  }

  /** The voices sounding in this cycle, for the owner's page. */
  get voices(): readonly string[] {
    return this.now?.voices ?? [];
  }

  /** Hands over every note that starts before `until`. */
  schedule(until: number): void {
    const want = this.wanted;
    if (!want) return;
    const { arrangement, palette } = want;
    if (!this.now || this.now.piece !== arrangement.piece || this.now.palette !== palette) this.change(arrangement, palette);
    const p = this.now;
    if (!p) return;
    while (p.next < until) {
      if (!this.write(p, arrangement)) break;
    }
    while (p.notes.length > 0 && p.notes[0]!.time < until) this.start(p, p.notes.shift()!);
  }

  private change(arrangement: Arrangement, palette: Palette): void {
    const t = this.ctx.currentTime;
    const old = this.now;
    if (old) {
      old.fader.gain.setTargetAtTime(0, t, LEAVE / 4);
      const { fader } = old;
      // Offline contexts end by themselves; live, the fader is let go when it has closed.
      if (typeof AudioContext === 'function' && this.ctx instanceof AudioContext) setTimeout(() => fader.disconnect(), (LEAVE * 2 + 1) * 1000);
    }
    const movement = movementOf(palette, arrangement.piece);
    const fader = this.ctx.createGain();
    fader.gain.value = 1;
    fader.connect(this.mixer.score);
    this.now = { piece: arrangement.piece, palette, movement, fader, voices: arrangement.voices, cycle: 0, next: t + (old ? BREATH : 0.12), notes: [] };
    // First the voices that sound now, then the rest, so that a new one is ready when it is earned.
    for (const s of soundsOf(movement, palette.home, arrangement.voices).reverse()) this.bank.wantNote(s.instrument, s.midi, true);
    for (const s of soundsOf(movement, palette.home)) this.bank.wantNote(s.instrument, s.midi);
  }

  /** Writes the next cycle. False while the sounds for a first cycle are still being made. */
  private write(p: Playing, a: Arrangement): boolean {
    const joining = a.voices.some((v) => !p.voices.includes(v));
    // Who leaves is gone at once. Who joins is announced for one cycle first.
    const staying = p.voices.filter((v) => a.voices.includes(v));
    const waits = joining && p.cycle > 0 && staying.length > 0;
    const voices = waits ? staying : a.voices;
    const intensity = voices.length / p.movement.voices.length;
    const notes = composeCycle({ movement: p.movement, home: p.palette.home, cycle: p.cycle, voices, intensity, announce: waits });
    if (p.cycle === 0 && notes.some((n) => !this.bank.note(n.instrument, n.midi))) {
      p.next = this.ctx.currentTime + 0.12;
      return false;
    }
    // A stalled page does not play what it missed.
    if (p.next < this.ctx.currentTime) p.next = this.ctx.currentTime + 0.05;
    const [slow, fast] = p.movement.beat;
    const unit = (slow + (fast - slow) * intensity) / 2;
    p.notes.push(...notes.map((note) => ({ note, time: p.next + note.at * unit, unit })));
    p.notes.sort((x, y) => x.time - y.time);
    // The next cycle takes in everyone who was announced.
    p.voices = waits ? [...a.voices] : voices;
    p.cycle += 1;
    p.next += p.movement.units * unit;
    return true;
  }

  private start(p: Playing, { note, time, unit }: Playing['notes'][number]): void {
    const buffer = this.bank.note(note.instrument, note.midi);
    if (!buffer) return;
    const { held, attack, release } = INSTRUMENTS[note.instrument];
    const base = sampled(note.instrument, note.midi);
    const speed = (midi: number): number => 2 ** ((midi - base) / 12);
    this.mixer.play(buffer, {
      at: time, gain: note.gain * SCORE_LEVEL, pan: note.pan, to: p.fader, weight: held ? 2 : note.gain, rate: speed(note.midi),
      ...(note.from !== null && held ? { slideFrom: speed(note.from) } : {}),
      ...(held ? { held: { seconds: note.len * unit, attack, release, offset: (time * 0.37) % 1 } } : {}),
    });
  }
}

/** Sets the whole score against the effects. */ // tuning
const SCORE_LEVEL = 0.95;
