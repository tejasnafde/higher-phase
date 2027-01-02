// Rings of fixed size and the timers that fill them. Nothing here allocates once a name is known, so it can run in
// every frame and in every turn. No DOM: the worker uses it too.
import type { Probe } from '../shared/probe';

/** mean, p95 and worst are of the last values kept; ever is the worst since the ring was cleared, count how many there were. */
export interface Summary { mean: number; p95: number; worst: number; ever: number; count: number }
export interface Line extends Summary { name: string }

export const round = (n: number): number => Math.round(n * 100) / 100;

export class Ring {
  private readonly kept: Float32Array;
  private count = 0;
  private ever = 0;
  constructor(size: number) { this.kept = new Float32Array(size); }
  add(value: number): void {
    this.kept[this.count % this.kept.length] = value;
    this.count += 1;
    if (value > this.ever) this.ever = value;
  }
  /** The last value, or 0. */
  get last(): number { return this.count === 0 ? 0 : this.kept[(this.count - 1) % this.kept.length]!; }
  clear(): void { this.count = 0; this.ever = 0; }
  summary(): Summary | null {
    const n = Math.min(this.count, this.kept.length);
    if (n === 0) return null;
    const sorted = this.kept.slice(0, n).sort();
    let sum = 0;
    for (const v of sorted) sum += v;
    return { mean: round(sum / n), p95: round(sorted[Math.min(n - 1, Math.floor(n * 0.95))]!), worst: round(sorted[n - 1]!), ever: round(this.ever), count: this.count };
  }
}

/** The clock behind a Probe. One name may run inside another, but not inside itself. */
export class Timers implements Probe {
  private readonly rings = new Map<string, { ring: Ring; from: number }>();
  constructor(private readonly size: number, private readonly now: () => number = () => performance.now()) {}
  private of(name: string): { ring: Ring; from: number } {
    let t = this.rings.get(name);
    if (!t) this.rings.set(name, (t = { ring: new Ring(this.size), from: -1 }));
    return t;
  }
  begin(name: string): void { this.of(name).from = this.now(); }
  end(name: string): void {
    const t = this.rings.get(name);
    if (!t || t.from < 0) return;
    t.ring.add(this.now() - t.from);
    t.from = -1;
  }
  /** For what is not a stretch between two calls. */
  add(name: string, value: number): void { this.of(name).ring.add(value); }
  /** What has begun and not ended. After an error that is where it happened. */
  open(): string[] { return [...this.rings].filter(([, t]) => t.from >= 0).map(([name]) => name); }
  /** Forgets what has begun: an error has ended it. */
  drop(): void { for (const t of this.rings.values()) t.from = -1; }
  clear(): void { for (const t of this.rings.values()) t.ring.clear(); }
  /** The name whose last value is the largest, with that value. */
  largest(names: readonly string[]): { name: string; ms: number } {
    let best = { name: '', ms: 0 };
    for (const name of names) { const ms = this.rings.get(name)?.ring.last ?? 0; if (ms > best.ms) best = { name, ms }; }
    return best;
  }
  summary(name: string): Summary | null { return this.rings.get(name)?.ring.summary() ?? null; }
  lines(): Line[] {
    return [...this.rings].flatMap(([name, { ring }]) => { const s = ring.summary(); return s ? [{ name, ...s }] : []; });
  }
}
