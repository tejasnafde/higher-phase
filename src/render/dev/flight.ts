// The measuring flight: the same way each time, from the mandi over the
// villages and up to the globe, down into the lanes of the port and past the
// other two districts. ?measure flies it for sixty seconds and writes down
// what it cost.
//
// Two times are taken. `median` and `p95` are from one frame to the next, as a
// player has them; with the frame limit off they can run ahead of the GPU.
// `work` is the frame made to finish by reading one pixel back: script and GPU
// one after the other, a little more than a real frame costs.
import type { MapRenderer } from '..';

/** Seconds, metres in the scene, distance, heading. */
const WAY: readonly (readonly [at: number, x: number, z: number, distance: number, heading: number])[] = [
  [0, -3672, -8710, 135, -35], [4, -3672, -8710, 135, -35], [8, -3680, -8800, 40, -20], [12, -4300, -8500, 220, 20], [16, -4620, -8440, 230, 24],
  [22, -3450, -8710, 1400, -50], [27, -3500, -9000, 3000, -20], [33, -1000, 0, 26000, 0], [36, -1000, 0, 60000, 0], [41, -5000, 11900, 1500, 30],
  [45, -5300, 11900, 200, 40], [49, 0, -150, 900, -30], [54, 4800, -2400, 700, 25], [60, -3672, -8710, 135, -35],
];

export interface Measured {
  seconds: number; frames: number; median: number; p95: number; p99: number; worst: number; workMedian: number; workP95: number; script: number;
  calls: number; triangles: number; /** Seconds into the flight, of sixty, where most was drawn and where the slowest frames were. */ mostAt: number; slowAt: string; heapMb: number | null; share: number; quality: string;
}

function place(t: number): [number, number, number, number] {
  let i = 0;
  while (i < WAY.length - 2 && t > (WAY[i + 1] as (typeof WAY)[number])[0]) i += 1;
  const a = WAY[i] as (typeof WAY)[number];
  const b = WAY[i + 1] as (typeof WAY)[number];
  const k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const e = k * k * (3 - 2 * k);
  const mix = (p: number, q: number): number => p + (q - p) * e;
  return [mix(a[1], b[1]), mix(a[2], b[2]), Math.exp(mix(Math.log(a[3]), Math.log(b[3]))), mix(a[4], b[4])];
}

/** Flies once, or hangs at one second of the way: what is slow then is the machine and not the flight. Call `step` for each frame before the map is drawn and `drawn` after it. */
export function createFlight(map: MapRenderer, seconds: number, done: (m: Measured) => void, hold: number | null = null): { step(now: number): void; drawn(): void } {
  const times: number[] = [];
  const works: number[] = [];
  const scripts: number[] = [];
  const pixel = new Uint8Array(4);
  const gl = map.stage.renderer.getContext();
  let began = 0;
  let start = 0;
  let last = 0;
  let calls = 0;
  let triangles = 0;
  let share = 1;
  let over = false;
  let warm = 0;
  let now60 = 0;
  let mostAt = 0;
  const slow: { ms: number; at: number; why: string }[] = [];
  /** What the last frame did besides: its script, the whole of its work, the shadow maps drawn, and whether something was put up. */
  let why = '';
  const heap = (): number | null => (performance as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? null;
  let heap0: number | null = null;
  return {
    step(now) {
      // The first frames compile shaders; ?measure is about the ones after.
      if (over || !map.whole || (warm += 1) < 20) return;
      if (start === 0) { start = now; last = now; heap0 = heap(); }
      if (now > last) times.push(now - last);
      if (now - last > 20) slow.push({ ms: Math.round(now - last), at: Math.round(now60 * 10) / 10, why });
      last = now;
      const t = (now - start) / 1000;
      now60 = (Math.min(t, seconds) / seconds) * 60;
      const [x, z, distance, heading] = place(hold ?? now60);
      map.look({ x, z }, distance, heading);
      began = performance.now();
      if (t < seconds) return;
      over = true;
      for (const list of [times, works, scripts]) list.sort((a, b) => a - b);
      const of = (q: number, list = times): number => list[Math.min(list.length - 1, Math.floor(list.length * q))] ?? 0;
      const heap1 = heap();
      done({
        seconds, frames: times.length, median: of(0.5), p95: of(0.95), p99: of(0.99), worst: of(1), workMedian: of(0.5, works), workP95: of(0.95, works), script: of(0.5, scripts), calls, triangles, mostAt, slowAt: slow.sort((a, b) => b.ms - a.ms).slice(0, 24).map((k) => `${k.ms}@${k.at}[${k.why}]`).join(' '),
        heapMb: heap0 === null || heap1 === null ? null : (heap1 - heap0) / 1048576, share, quality: map.quality ?? '',
      });
    },
    drawn() {
      if (over) return;
      // Before the start the GPU is only made to finish, so that the first frame does not pay for the ones that waited.
      if (began === 0) { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return; }
      const script = performance.now();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      scripts.push(script - began);
      const all = performance.now() - began;
      works.push(all);
      why = `js${(script - began).toFixed(0)}/${all.toFixed(0)}${map.stage.redrawn > 0 ? `s${map.stage.redrawn}` : ''}${map.whole ? '' : 'w'}`;
      calls = Math.max(calls, map.cost.calls);
      if (map.cost.triangles > triangles) { triangles = map.cost.triangles; mostAt = Math.round(now60); }
      share = Math.min(share, map.stage.pace.share);
    },
  };
}
