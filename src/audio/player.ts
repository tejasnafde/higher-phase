// Plays the score: takes each section from the scene the game asks for, and hands its notes
// to the desk a little ahead of time, a bar at a time, so that every change falls on a first
// beat. A part whose sounds are not ready yet stays out; nothing waits for it.
import type { Bank } from './bank';
import type { Mixer } from './mixer';
import type { Mood, Scene, Section } from './score/scene';
import { BEATS, type Hit } from './score/write';
import { choose, keyOf, type Choice, type Need } from './sources';
import type { Arrangement } from './world';

/** Seconds a scene takes to leave, a section that is broken off, and a part. */
const LEAVE = { scene: 2.4, section: 1, part: 1.2 } as const; // tuning
/** Seconds to wait for a whole ground before a scene begins with what there is of it. */
const PATIENCE = 1.5;
/** Seconds a win is worth telling. */
const NEWS = 25;

/** Which sound a hit uses. Strokes go round their takes, and differently in each section. */
const choiceOf = (scene: Scene, hit: Hit, turn: number): Choice => choose(scene.voices[hit.voice]!.source, hit.midi, turn);

/** Goes through the hits of a section with the turn of each. */
function* turnsOf(hits: readonly Hit[], n: number): Generator<[Hit, number]> {
  const turns = new Map<string, number>();
  for (const hit of hits) {
    const turn = turns.get(hit.voice) ?? 0;
    turns.set(hit.voice, turn + 1);
    yield [hit, n + turn];
  }
}

type Needs = ReadonlyMap<string, readonly Need[]>;
const NEEDS = new WeakMap<Scene, Needs>();

/** Lists every sound a scene can ask for, by part, in the order the parts enter. It yields after each section, so that no frame waits. */
export function* listing(scene: Scene): Generator<void, Needs> {
  const parts = new Map(scene.parts.map((p) => [p.id, new Map<string, Need>()]));
  for (const mood of ['plain', 'open', 'hard', 'win'] as const) {
    // Figures move against the form, and have met every chord after a few times round.
    for (let n = 0; n < (mood === 'win' ? 6 : scene.form * 3); n++) {
      for (const [hit, turn] of turnsOf(scene.write(n, mood).hits, n)) {
        const { need } = choiceOf(scene, hit, turn);
        parts.get(scene.voices[hit.voice]!.part)!.set(keyOf(need), need);
      }
      yield;
    }
  }
  const needs = new Map([...parts].map(([id, m]) => [id, [...m.values()]]));
  NEEDS.set(scene, needs);
  return needs;
}
/** The list, if it has been made. */
export const listed = (scene: Scene): Needs | null => NEEDS.get(scene) ?? null;
/** The list, at once. */
export function needsOf(scene: Scene): Needs {
  const work = listing(scene);
  for (;;) {
    const known = listed(scene);
    if (known) return known;
    work.next();
  }
}

/** The way of one take of music to the desk. It can be closed as a whole, or part by part. */
class Bus {
  private readonly dry: GainNode;
  private readonly wet: GainNode;
  private readonly gates = new Map<string, GainNode>();

  constructor(private readonly ctx: BaseAudioContext, mixer: Mixer, private readonly scene: Scene) {
    this.dry = ctx.createGain();
    this.dry.connect(mixer.score);
    this.wet = ctx.createGain();
    this.wet.gain.value = scene.wet;
    this.wet.connect(mixer.scoreHall);
  }

  to(voice: string): GainNode {
    let gate = this.gates.get(voice);
    if (!gate) {
      this.gates.set(voice, (gate = this.ctx.createGain()));
      const send = this.ctx.createGain();
      send.gain.value = this.scene.voices[voice]!.wet ?? 1;
      gate.connect(this.dry);
      gate.connect(send).connect(this.wet);
    }
    return gate;
  }

  /** Lets a part die away from a moment on. If it comes back it gets a new gate. */
  closePart(part: string, at: number): void {
    for (const [voice, gate] of this.gates) {
      if (this.scene.voices[voice]!.part !== part) continue;
      gate.gain.setTargetAtTime(0, at, LEAVE.part / 4);
      this.gates.delete(voice);
    }
  }

  close(at: number, seconds: number): void {
    this.dry.gain.setTargetAtTime(0, at, seconds / 4);
    this.wet.gain.setTargetAtTime(0, at, seconds / 4);
  }

  free(): void {
    this.dry.disconnect();
    this.wet.disconnect();
  }
}

interface Playing {
  scene: Scene;
  bus: Bus;
  /** Sections written since the scene began. */
  n: number;
  section: Section;
  mood: Mood;
  /** Context time at which the section began. */
  start: number;
  /** The next step of it to hand over: a bar, or a beat where nothing beats time. */
  step: number;
  parts: Set<string>;
  /** Whether a part is about to enter. */
  announced: boolean;
}

export class Player {
  private now: Playing | null = null;
  private want: Arrangement | null = null;
  private wantedSince = 0;
  /** Until when a win waits to be told, or 0. */
  private news = 0;
  private readonly leaving: { bus: Bus; until: number }[] = [];
  /** Where each scene was left, so that a pause does not begin the music again. */
  private readonly places = new Map<string, number>();

  constructor(private readonly ctx: BaseAudioContext, private readonly mixer: Mixer, private readonly bank: Bank) {}

  /** Says what should be played. It is taken up on the next first beat. */
  set(want: Arrangement): void {
    if (this.want?.scene !== want.scene) this.wantedSince = this.ctx.currentTime;
    this.want = want;
  }

  /** Something was won for working people: the fourth reach is played on the next first beat. */
  arrive(): void {
    this.news = this.ctx.currentTime + NEWS;
  }

  /** Forgets where each scene was: another game has begun. */
  forget(): void {
    this.places.clear();
    this.news = 0;
  }

  /** What sounds now, for the owner's page. */
  get playing(): { scene: string; mood: Mood; parts: readonly string[] } | null {
    return this.now && { scene: this.now.scene.id, mood: this.now.mood, parts: [...this.now.parts] };
  }
  /** The scene that sounds, whose sounds must be kept. */
  get scene(): Scene | null {
    return this.now?.scene ?? null;
  }

  /** Hands over every note that starts before `until`. */
  schedule(until: number): void {
    const t = this.ctx.currentTime;
    while (this.leaving[0] && this.leaving[0].until < t) this.leaving.shift()!.bus.free();
    for (;;) {
      const p = this.now;
      let at = p ? p.start + p.section.time(p.step * stepOf(p.scene)) : t + 0.12;
      if (p && at < t) {
        // A stalled page does not play what it missed.
        p.start += t + 0.05 - at;
        at = t + 0.05;
      }
      if (at >= until || !this.advance(at)) return;
    }
  }

  /** Goes on by one step at a moment. False when there is nothing to play yet. */
  private advance(at: number): boolean {
    const { want } = this;
    if (!want) return false;
    let p = this.now;
    if (p?.scene !== want.scene && this.startable(want)) {
      p = this.begin(want, at);
    } else if (!p) return false;

    // Until the next scene can start, the last one goes on as it was.
    const here = p.scene === want.scene;
    const over = p.step * stepOf(p.scene) >= p.section.bars * BEATS;
    const wins = here && this.news > at && want.mood !== 'hard' && p.mood !== 'win' && p.scene.parts.some((x) => x.cause === 'win');
    // Trouble breaks off even a win.
    const turns = here && (p.mood === 'hard') !== (want.mood === 'hard');
    if (wins) this.news = 0;
    if (over || wins || turns) {
      // Broken off in the middle, what still rings of it makes way.
      if (!over) this.leave(p, at, LEAVE.section);
      this.write(p, at, wins ? 'win' : here ? want.mood : p.mood === 'win' ? 'open' : p.mood, over ? p.bus : new Bus(this.ctx, this.mixer, p.scene));
      if (here) for (const id of want.parts) if (this.ready(p.scene, id)) p.parts.add(id);
      p.announced = false;
    }
    if (here) {
      for (const id of [...p.parts]) {
        if (want.parts.includes(id)) continue;
        p.parts.delete(id);
        p.bus.closePart(id, at);
      }
      const bar = (p.step * stepOf(p.scene)) / BEATS;
      if (bar === p.section.bars - 2 && p.scene.parts.some((x) => x.cause === 'fill')) {
        p.announced = p.parts.has('pulse') && p.mood !== 'win' && p.mood !== 'hard' && want.parts.some((id) => !p.parts.has(id) && this.ready(p.scene, id));
      }
    }
    this.hand(p);
    p.step += 1;
    return true;
  }

  private ready = (scene: Scene, part: string): boolean => listed(scene)?.get(part)?.every((n) => this.bank.has(keyOf(n))) ?? false;

  /** A scene begins once its ground is ready, or after a while with whatever there is of it. */
  private startable({ scene, parts }: Arrangement): boolean {
    const ground = scene.parts.filter((p) => p.cause === 'ground' && parts.includes(p.id));
    const here = ground.filter((p) => this.ready(scene, p.id)).length;
    return here === ground.length || (here > 0 && this.ctx.currentTime - this.wantedSince > PATIENCE);
  }

  private begin({ scene, parts, mood }: Arrangement, at: number): Playing {
    const old = this.now;
    if (old) {
      this.places.set(old.scene.id, old.n);
      this.leave(old, at, LEAVE.scene);
    }
    const place = this.places.get(scene.id);
    // Planning and rounds go on where they were; everything else is told from its beginning.
    const n = scene.parts.some((p) => p.cause === 'win') && place !== undefined ? place : -1;
    const p: Playing = { scene, bus: new Bus(this.ctx, this.mixer, scene), n, section: { bars: 0, hits: [], time: () => 0 }, mood, start: at, step: 0, parts: new Set(), announced: false };
    this.write(p, at, mood, p.bus);
    for (const id of parts) if (this.ready(scene, id)) p.parts.add(id);
    this.now = p;
    return p;
  }

  private write(p: Playing, at: number, mood: Mood, bus: Bus): void {
    // A win is played over the form, which then goes on from where it was.
    if (mood !== 'win') p.n += 1;
    p.section = p.scene.write(Math.max(0, p.n), mood);
    p.mood = mood;
    p.start = at;
    p.step = 0;
    p.bus = bus;
  }

  private leave(p: Playing, at: number, seconds: number): void {
    p.bus.close(at, seconds);
    this.leaving.push({ bus: p.bus, until: at + seconds * 2 + 1 });
  }

  /** Hands over the notes of this step. */
  private hand(p: Playing): void {
    const size = stepOf(p.scene);
    for (const [hit, turn] of turnsOf(p.section.hits, Math.max(0, p.n))) {
      if (hit.beat < p.step * size - 1e-6 || hit.beat >= (p.step + 1) * size - 1e-6) continue;
      const voice = p.scene.voices[hit.voice]!;
      if (!this.sounds(p, voice.part)) continue;
      const { need, base, held, seconds } = choiceOf(p.scene, hit, turn);
      const sound = this.bank.sound(keyOf(need));
      if (!sound) continue;
      const speed = (midi: number): number => (base === null ? 1 : 2 ** ((midi - base) / 12));
      const level = voice.level + hit.db;
      const at = p.start + hit.at;
      this.mixer.play(sound.buffer, {
        at, gain: sound.gain * 10 ** ((level + p.scene.gain) / 20), pan: voice.pan, to: p.bus.to(hit.voice), rate: speed(hit.midi), weight: 10 ** (level / 20) * (held ? 1.5 : 1),
        ...(voice.bright ? { bright: voice.bright * 2 ** (level / 9) } : {}),
        ...(held && hit.from !== null ? { slideFrom: speed(hit.from) } : {}),
        ...(held ? { held: { seconds: hit.len, attack: voice.attack ?? 0.06, release: voice.release ?? 0.25, loopFrom: seconds === null ? (at * 0.37) % 0.9 : null } } : {}),
      });
    }
  }

  /** Who is in it at this step. A win has everyone who carries it, whether or not the world has earned them. */
  private sounds(p: Playing, part: string): boolean {
    const cause = p.scene.parts.find((x) => x.id === part)!.cause;
    if (cause === 'fill') return p.announced;
    if (cause === 'win') return p.mood === 'win' && this.ready(p.scene, part);
    if (part === 'pulse' && p.announced) return false;
    return p.parts.has(part) || (p.mood === 'win' && cause === 'ground' && this.ready(p.scene, part));
  }
}

const stepOf = (scene: Scene): number => (scene.free ? 1 : BEATS);
