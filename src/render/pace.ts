// How much the picture may cost. Three grades that a player picks, and within a
// grade the number of pixels drawn, which gives way when frames run over.
import type { RenderQuality } from '../shared/render';

/** What a grade allows. */
export interface Grade {
  /** Pixels drawn for one CSS pixel, at the most. */
  ratio: number;
  /** Samples to a pixel at the edges of things. */
  samples: number;
  /** Side of a shadow map. */
  shadow: number;
  /** Whether corners are darkened. */
  corners: boolean;
  /** How far things keep their full form, as a share of the distance they are made for. */
  reach: number;
}
export const GRADES: Readonly<Record<RenderQuality, Grade>> = {
  low: { ratio: 1, samples: 2, shadow: 1024, corners: false, reach: 0.6 },
  medium: { ratio: 1.25, samples: 4, shadow: 2048, corners: true, reach: 0.85 },
  high: { ratio: 1.5, samples: 4, shadow: 2048, corners: true, reach: 1 },
};

/** Steps of the side of the picture. One step is a tenth, too little to be seen as a jump. */
export const SHARES = [1, 0.9, 0.8, 0.7, 0.6] as const;
const WINDOW = 48;
/** A frame that missed its turn at sixty a second. */
const LATE = 19.5;

/** Watches frame times and says which step of SHARES to draw at. */
export class Pace {
  step = 0;
  /** The bench holds it still to compare like with like. */
  locked = false;
  private seen = 0;
  private late = 0;
  private sum = 0;
  private clean = 0;
  /** Milliseconds without trouble before it dares a step up; three times as long each time that was too early. */
  private patience = 6000;
  private sinceUp = Infinity;
  /** Mean before the last step down, to see whether fewer pixels helped at all. */
  private before = 0;
  private rest = 0;

  get share(): number { return SHARES[this.step] as number; }

  /** Takes the time of one frame in milliseconds; true when the step has changed. */
  feed(ms: number): boolean {
    // A tab that slept or a level that loaded says nothing about the picture.
    if (this.locked || ms <= 0 || ms >= 90) return false;
    this.sinceUp += ms;
    this.rest -= ms;
    this.seen += 1;
    this.sum += ms;
    if (ms > LATE) this.late += 1;
    if (this.seen < WINDOW) return false;
    const mean = this.sum / this.seen;
    const over = this.late > WINDOW * 0.2;
    const spent = this.sum;
    this.seen = 0;
    this.late = 0;
    this.sum = 0;
    if (this.before > 0) {
      const helped = mean < this.before * 0.95;
      this.before = 0;
      if (!helped && this.step > 0) {
        // The time goes somewhere else, so the pixels are given back.
        this.step -= 1;
        this.rest = 20000;
        this.clean = 0;
        return true;
      }
    }
    if (over) {
      this.clean = 0;
      if (this.sinceUp < 4000) this.patience = Math.min(120000, this.patience * 3);
      if (this.rest > 0 || this.step >= SHARES.length - 1) return false;
      this.before = mean;
      this.step += 1;
      return true;
    }
    this.clean += spent;
    if (this.step === 0 || this.clean < this.patience) return false;
    this.clean = 0;
    this.sinceUp = 0;
    this.step -= 1;
    return true;
  }
}
