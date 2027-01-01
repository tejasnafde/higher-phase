// Loudness as people hear it, after ITU-R BS.1770: two filters, then the mean power.
// The sounds of the score are set against each other by it, and its scenes are measured with it.

/** The two filters of the standard for any sample rate, run over one channel. */
function weighted(x: Float32Array, rate: number): Float32Array {
  const shelf = { f: 1681.974450955533, g: 3.999843853973347, q: 0.7071752369554196 };
  const pass = { f: 38.13547087602444, q: 0.5003270373238773 };
  const k = Math.tan((Math.PI * shelf.f) / rate);
  const vh = 10 ** (shelf.g / 20);
  const vb = vh ** 0.4996667741545416;
  const a0 = 1 + k / shelf.q + k * k;
  const p = Math.tan((Math.PI * pass.f) / rate);
  const d = 1 + p / pass.q + p * p;
  const stages: [number, number, number, number, number][] = [
    [(vh + (vb * k) / shelf.q + k * k) / a0, (2 * (k * k - vh)) / a0, (vh - (vb * k) / shelf.q + k * k) / a0, (2 * (k * k - 1)) / a0, (1 - k / shelf.q + k * k) / a0],
    [1, -2, 1, (2 * (p * p - 1)) / d, (1 - p / pass.q + p * p) / d],
  ];
  const y = new Float32Array(x);
  for (const [b0, b1, b2, a1, a2] of stages) {
    let [x1, x2, y1, y2] = [0, 0, 0, 0];
    for (let i = 0; i < y.length; i++) {
      const v = y[i]!;
      const o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, v, y1, o];
      y[i] = o;
    }
  }
  return y;
}

/** Power of each window, both channels added. */
function windows(left: Float32Array, right: Float32Array, rate: number, seconds: number, step: number): number[] {
  const [a, b] = [weighted(left, rate), weighted(right, rate)];
  const size = Math.min(a.length, Math.round(seconds * rate));
  const hop = Math.max(1, Math.round(step * rate));
  const out: number[] = [];
  for (let from = 0; from + size <= a.length; from += hop) {
    let sum = 0;
    for (let i = from; i < from + size; i++) sum += a[i]! ** 2 + b[i]! ** 2;
    out.push(sum / size);
  }
  return out;
}

const lufs = (power: number): number => -0.691 + 10 * Math.log10(Math.max(1e-12, power));
const mean = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** Loudness of the loudest window. Instruments are levelled by it, so that a level in the score means what it says. */
export const loudest = (left: Float32Array, right: Float32Array, rate: number, seconds: number): number =>
  lufs(windows(left, right, rate, seconds, seconds / 8).reduce((a, b) => Math.max(a, b), 0));

/** Loudness of a whole piece in LUFS, with the standard's two gates against silence. */
export function integrated(left: Float32Array, right: Float32Array, rate: number): number {
  const loud = windows(left, right, rate, 0.4, 0.1).filter((p) => lufs(p) > -70);
  const gate = lufs(mean(loud)) - 10;
  return lufs(mean(loud.filter((p) => lufs(p) > gate)));
}
