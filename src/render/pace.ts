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
  /** Whether surfaces are drawn with less: one look into the shadow map, no grain, half the puffs of dust. */
  spare: boolean;
  /** Metres of distance over which the survey sheet comes in. While it does, land and sheet are both drawn. */
  laid: readonly [number, number];
  /** How far things keep their full form, as a share of the distance they are made for. */
  reach: number;
}
export const GRADES: Readonly<Record<RenderQuality, Grade>> = {
  low: { ratio: 0.85, samples: 2, shadow: 1024, corners: false, spare: true, laid: [8300, 8700], reach: 0.6 },
  medium: { ratio: 1.25, samples: 4, shadow: 2048, corners: true, spare: false, laid: [7000, 11400], reach: 0.85 },
  high: { ratio: 1.5, samples: 4, shadow: 2048, corners: true, spare: false, laid: [7000, 11400], reach: 1 },
};

/** Steps of the side of the picture. One step is a tenth, too little to be seen as a jump. */
export const SHARES = [1, 0.9, 0.8, 0.7, 0.6] as const;
const WINDOW = 48;
/** Slow frames are judged sooner: after so many milliseconds, if there were a dozen of them. */
const SOON = 1200;
/** Twice the time there is: one step would not be enough. */
const HEAVY = 33;
/** A frame that took this long is a tab that slept or a level that loaded, unless more like it follow. */
const GAP = 90;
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
  /** The step it went down from. */
  private from = 0;
  private gaps = 0;
  /** Windows in a row that ran far over with nothing left to give. */
  private spent = 0;
  /** Fewer pixels are not enough, or do not help: the grade itself is too much. */
  get beaten(): boolean { return this.spent >= 2; }
  /** Begins anew, as after a change of grade. */
  reset(): void { this.step = this.seen = this.late = this.sum = this.clean = this.before = this.rest = this.gaps = this.spent = 0; this.sinceUp = Infinity; this.patience = 6000; }

  get share(): number { return SHARES[this.step] as number; }

  /** Takes the time of one frame in milliseconds; true when the step has changed. */
  feed(ms: number): boolean {
    if (this.locked || ms <= 0) return false;
    // One long frame says nothing about the picture. Many in a row are the picture.
    this.gaps = ms >= GAP ? this.gaps + 1 : 0;
    if (ms >= GAP && this.gaps < 4) return false;
    this.sinceUp += ms;
    this.rest -= ms;
    this.seen += 1;
    this.sum += ms;
    if (ms > LATE) this.late += 1;
    if (this.seen < WINDOW && !(this.seen >= 12 && this.sum > SOON)) return false;
    const mean = this.sum / this.seen;
    const over = this.late > this.seen * 0.2;
    const spent = this.sum;
    this.seen = 0;
    this.late = 0;
    this.sum = 0;
    if (this.before > 0) {
      const helped = mean < this.before * 0.95;
      this.before = 0;
      if (!helped && this.step > 0) {
        // The time goes somewhere else, so the pixels are given back.
        this.step = this.from;
        this.rest = 20000;
        if (mean > HEAVY) this.spent += 1;
        this.clean = 0;
        return true;
      }
    }
    if (over) {
      this.clean = 0;
      if (this.sinceUp < 4000) this.patience = Math.min(120000, this.patience * 3);
      const least = this.step >= SHARES.length - 1;
      if (this.rest > 0 || least) { this.spent = mean > HEAVY ? this.spent + 1 : 0; return false; }
      this.before = mean;
      this.from = this.step;
      this.step = Math.min(SHARES.length - 1, this.step + (mean > HEAVY ? 2 : 1));
      return true;
    }
    this.spent = 0;
    this.clean += spent;
    if (this.step === 0 || this.clean < this.patience) return false;
    this.clean = 0;
    this.sinceUp = 0;
    this.step -= 1;
    return true;
  }
}
