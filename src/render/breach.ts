// A bank washed out. Water came down a drain faster than the culvert under the
// line would take it, stood up against the bank, and went through: the earth
// is torn, the rails hang over the gap and lie twisted below it, and a fan of
// silt runs out over the fields. In the frame used here x goes along the line,
// into the gap when seen from one end, and the water flows towards +z.
import { BufferAttribute, BufferGeometry, ShaderMaterial, type IUniform } from 'three';
import { hash2 } from './chance';
import { LIGHT_GLSL, type Light } from './light';
import type { Flat } from './place';
import type { P3, Solid } from './solid';

/** Half the metres of line that are gone. */
export const BREACH = 22;
/** Metres round the gap in which no crop is left. */
export const RUINED = 74;
/** Where water comes at a stretch, as a share of its length: between its loops, in open country. */
export const lowPlace = (loops: number): number => (loops % 2 === 0 ? 0.5 : 0.5 - 1 / (2 * (loops + 1)));

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Even noise along a line, 0 to 1. */
const rough = (v: number, seed: number): number => { const i = Math.floor(v); const t = v - i; const k = t * t * (3 - 2 * t); return hash2(i, seed, 71) * (1 - k) + hash2(i + 1, seed, 71) * k; };
/** The bank across: its height so far from the middle. */
const bank = (z: number, top: number): number => { const a = Math.abs(z); return a < 2.1 ? top : a < 4.4 ? top + ((0.42 - top) * (a - 2.1)) / 2.3 : a < 9 ? 0.42 * (1 - (a - 4.4) / 4.6) : 0; };

/** One end of the bank, from the last whole point of the line into the gap: a ragged scarp with clods below it. `out` metres it reaches. */
export function tornEnd(g: Solid, top: number, seed: number, out = 6): void {
  const edge = (z: number, k: number): number => out + (rough(z * 0.42 + 40, seed + k) - 0.5) * 6.4 + (rough(z * 1.3 + 90, seed + k) - 0.5) * 2;
  const long = out + 7;
  const wide = 9.4;
  const lay = (k: number, lift: number, w: number, back: number): void => {
    g.sheet(26, 24, (u, v) => {
      const x = u * long - 0.4;
      const z = w * (1 - 2 * v);
      const e = edge(z, k) - back;
      const clod = (hash2(Math.round(x * 3), Math.round(z * 3), seed) - 0.5) * 0.1 * smooth(e - 2, e, x);
      return [x, (bank(z, top) + lift) * (1 - smooth(e - 0.35, e + 1.5, x)) + clod - (x > e + 1.5 ? 0.12 : 0), z];
    }, long, w * 2);
  };
  g.paint('#64462d', 'soil');
  lay(1, 0, wide, 0);
  g.paint('#857a70', 'ballast');
  lay(2, 0.03, 4.4, 3.4);
  g.paint('#573c27', 'soil');
  for (let i = 0; i < 16; i += 1) {
    const [a, b, c] = [hash2(i, seed, 1), hash2(i, seed, 2), hash2(i, seed, 3)];
    g.within(out - 0.5 + a * 6, -0.05, (b - 0.5) * 15, c * 90, (s) => s.block(0, 0, 0, 0.5 + c * 1.1, 0.25 + a * 0.35, 0.4 + b * 0.8), c * 24 - 12, a * 24 - 12);
  }
}

type V = [number, number, number];
const add = (p: V, d: V, k: number): V => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Half the way between the rails, on the broad gauge. */
const HALF_GAUGE = 0.875;
/** Track that nothing carries any more, along a way of its own: `at` gives the place of its sleepers' tops, `roll` how far it has turned over, in degrees. */
export function looseTrack(g: Solid, length: number, at: (s: number) => V, roll: (s: number) => number, seed: number): void {
  const n = Math.ceil(length / 0.8);
  const frames = Array.from({ length: n + 1 }, (_, i) => {
    const s = (i / n) * length;
    const p = at(s);
    const t = unit(add(at(s + 0.05), at(s - 0.05), -1));
    const flat = unit(cross(t, [0, 1, 0]));
    const up = cross(flat, t);
    const r = (roll(s) * Math.PI) / 180;
    const side: V = [flat[0] * Math.cos(r) + up[0] * Math.sin(r), flat[1] * Math.cos(r) + up[1] * Math.sin(r), flat[2] * Math.cos(r) + up[2] * Math.sin(r)];
    return { p, t, side, up: cross(side, t) };
  });
  const corner = (f: (typeof frames)[number], a: number, b: number, c = 0): P3 => add(add(add(f.p, f.side, a), f.up, b), f.t, c);
  for (const rail of [-HALF_GAUGE, HALF_GAUGE]) {
    g.paint('#7a4a30', 'plain');
    for (let i = 1; i < frames.length; i += 1) {
      const [a, b] = [frames[i - 1] as (typeof frames)[number], frames[i] as (typeof frames)[number]];
      const [l, r] = [rail - 0.05, rail + 0.05];
      g.quad(corner(a, r, 0.17), corner(b, r, 0.17), corner(b, l, 0.17), corner(a, l, 0.17));
      g.quad(corner(a, r, 0), corner(b, r, 0), corner(b, r, 0.17), corner(a, r, 0.17));
      g.quad(corner(b, l, 0), corner(a, l, 0), corner(a, l, 0.17), corner(b, l, 0.17));
    }
  }
  g.paint('#8f877b', 'concrete');
  frames.forEach((f, i) => {
    // Some sleepers have come off.
    if (hash2(i, seed, 9) < 0.16) return;
    const k = 1.35;
    const [q, w] = [0.13, -0.2];
    const c = (a: number, b: number, d: number): P3 => corner(f, a, b, d);
    g.quad(c(k, 0, -q), c(k, 0, q), c(-k, 0, q), c(-k, 0, -q));
    g.quad(c(k, w, -q), c(-k, w, -q), c(-k, 0, -q), c(k, 0, -q));
    g.quad(c(-k, w, q), c(k, w, q), c(k, 0, q), c(-k, 0, q));
    g.quad(c(k, w, q), c(k, w, -q), c(k, 0, -q), c(k, 0, q));
    g.quad(c(-k, w, -q), c(-k, w, q), c(-k, 0, q), c(-k, 0, -q));
    g.quad(c(-k, w, -q), c(k, w, -q), c(k, w, q), c(-k, w, q));
  });
}

/** What is left of the line at a gap: from each last whole point, given with the way into the gap in degrees and the metres to its middle. The first end is the one the line comes from. `offs` are its tracks. */
export function layBreach(g: Solid, ends: readonly { at: Flat; turn: number; reach: number }[], top: number, offs: readonly (readonly number[])[]): void {
  const sleepers = top + 0.1;
  ends.forEach(({ at, turn, reach }, e) => {
    // Seen from the other end the water flows the other way.
    const flow = e === 0 ? 1 : -1;
    g.within(at.x, 0, at.z, turn, (s) => {
      tornEnd(s, top, 7 + e * 5);
      for (const off of offs[e] ?? []) {
        if (e === 0) {
          const long = reach * 0.98;
          looseTrack(s, long, (d) => [d - 2.2 * smooth(9, long, d), sleepers - 0.6 * smooth(7, long * 0.72, d) + 0.07 * Math.sin(d * 0.7) * smooth(8, 12, d), off + flow * 9.5 * smooth(8, long * 1.25, d)], (d) => -44 * smooth(9, long, d), 3);
        } else {
          const long = reach * 0.72;
          looseTrack(s, long, (d) => [d - 1.6 * smooth(6, long, d), sleepers - 0.5 * smooth(5, 10, d) + 1.9 * smooth(long * 0.6, long * 1.05, d), off + flow * 4.6 * smooth(7, long, d)], (d) => 74 * smooth(8, long, d), 4);
        }
      }
      if (e > 0) return;
      // A piece the water took along, and what is left of the culvert.
      looseTrack(s, 13, (d) => [reach + 2 + d * 0.62, 0.2 + 0.12 * Math.sin(d * 0.5), 31 + d * 0.78 + Math.sin(d * 0.3) * 1.2], (d) => 14 - d * 2.4, 5);
      s.paint('#a0978a', 'concrete');
      s.within(reach - 3, 0.1, 5, 24, (k) => k.block(0, -0.3, 0, 5.4, 0.45, 2.6, ''), 9, -13);
      s.within(reach + 4, 0.1, 12, 71, (k) => k.block(0, -0.3, 0, 4.2, 0.45, 2.4, ''), -8, 11);
      s.paint('#8b8276', 'concrete');
      for (const z of [-7.5, 7.5]) s.within(reach + 7, 0, z, z * 2, (k) => k.block(0, -0.2, 0, 2.6, 1.05, 0.5), 0, z > 0 ? 9 : -4);
    });
  });
}

/** Metres the sheet of water and silt reaches along the line and across it, up the drain and down the fan. */
const SHEET = { x: 170, up: 230, down: 190 } as const;
export function washSheet(): BufferGeometry {
  const { x, up, down } = SHEET;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-x, 0, -up, -x, 0, down, x, 0, down, x, 0, -up]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}
/** Water, silt and mud: where each of them lies is worked out for each pixel, so that no edge is a drawn one. */
export function washMaterial(light: Light, mended: IUniform<number>): ShaderMaterial {
  return new ShaderMaterial({
    name: 'washout', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2,
    uniforms: { ...light.uniforms, uMended: mended },
    vertexShader: /* glsl */ `
      varying vec3 vAt; varying vec2 vOwn;
      void main() { vOwn = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform float uMended;
      varying vec3 vAt; varying vec2 vOwn;
      float n1(vec2 p) { return texture2D(uClouds, p).g; }
      void main() {
        vec2 p = vOwn;
        float a = n1(p / 190.0 + 0.13) - 0.5, b = n1(p / 61.0 + 0.41) - 0.5, d = texture2D(uClouds, p / 17.0).b - 0.5;
        float ragged = a * 1.5 + b * 0.8 + d * 0.2;
        // Up the slope the water stands against the bank, deepest at the gap; a drain brings it.
        float bend_ = sin(p.y / 37.0) * 5.0 + sin(p.y / 91.0 + 1.0) * 9.0;
        float ditch = abs(p.x - bend_ * smoothstep(-10.0, -60.0, p.y));
        float shut = uMended * 0.6;
        float pond = (1.0 - length(vec2(p.x / (104.0 - 30.0 * shut), (p.y + 7.0) / (58.0 - 16.0 * shut))) + ragged * 0.85) * step(p.y, -5.5);
        float drain = (5.6 + b * 2.4 - ditch) * step(p.y, -7.0);
        float gap = 18.0 * (1.0 - shut) + ragged * 9.0 - abs(p.x) + max(p.y, 0.0) * 0.25 - max(abs(p.y) - 11.0, 0.0) * 1.3;
        // Down the slope it spreads, drops what it carries, and runs on in threads that part and meet.
        float r = length(vec2(p.x * 0.82, p.y));
        float half_ = 15.0 + max(p.y, 0.0) * 0.56;
        float lobes = n1(vec2(p.x / max(half_, 1.0) * 0.19 + 0.3, 0.17)) - 0.5;
        float fan = min((half_ * (1.0 + ragged * 0.55) - abs(p.x)) / 26.0, (128.0 + lobes * 150.0 + ragged * 34.0 - r) / 30.0);
        fan = min(fan, (p.y - 7.0 + ragged * 12.0) / 14.0);
        float ray = p.x / half_;
        float wander = n1(vec2(ray * 0.21, p.y / 330.0)) - 0.5;
        float thread = abs(texture2D(uClouds, vec2(ray * 0.36 + wander * 0.34, p.y / 520.0 + 0.7)).g - 0.5);
        float broad = mix(0.085, 0.012, smoothstep(8.0, 118.0, r)) * (1.0 - shut);
        float runs = (broad - thread) / 0.02 * smoothstep(0.0, 0.5, fan);
        float mouth = (half_ * 0.62 * (1.0 - shut) + ragged * 14.0 - abs(p.x)) - max(p.y + ragged * 20.0 - 16.0, 0.0) * 1.2 - max(4.0 - p.y, 0.0) * 6.0;

        float water = clamp(max(max(smoothstep(0.0, 0.09, pond), smoothstep(0.0, 1.0, drain)), max(smoothstep(0.0, 2.5, gap), max(smoothstep(0.0, 1.0, runs), smoothstep(0.0, 3.0, mouth)))), 0.0, 1.0);
        float silt = smoothstep(0.0, 0.32, fan);
        // Wet mud goes a little way beyond the water, and the drain has its spoil on both sides.
        float mud = max(smoothstep(-0.3, 0.0, pond), max(smoothstep(-9.0, -1.0, drain) * 0.9, smoothstep(-7.0, 0.0, gap)));
        mud = max(mud, smoothstep(-0.35, 0.0, fan) * 0.7);
        // The field round it has stood under water: soaked, with puddles left in the low places.
        float soaked = smoothstep(150.0, 60.0, length(p * vec2(0.8, 1.0))) * step(9.0, abs(p.y));
        float left_ = smoothstep(0.1, 0.17, b * 0.75 + d * 0.22 + a * 0.35) * soaked * (1.0 - silt);
        water = max(water, left_ * 0.9);
        float there = max(max(water, silt), max(mud * (0.75 + 0.5 * d), soaked * (0.42 + 0.8 * a + 0.5 * b)));
        // Nothing reaches the end of the sheet.
        vec2 rim = vec2(${SHEET.x.toFixed(1)} - abs(p.x), min(p.y + ${SHEET.up.toFixed(1)}, ${SHEET.down.toFixed(1)} - p.y));
        there *= smoothstep(0.0, 24.0, min(rim.x, rim.y));
        if (there < 0.01) discard;

        vec3 v = vAt - uEye; float far = length(v); v /= far;
        // Streaks where the silt was laid down along the flow, dark where it is wet.
        float streak = texture2D(uClouds, vec2(ray * 1.9 + wander * 0.8, p.y / 260.0)).b;
        float grain = texture2D(uClouds, p / 6.3).b;
        vec3 earth = mix(vec3(0.17, 0.115, 0.07), mix(vec3(0.3, 0.225, 0.145), vec3(0.47, 0.375, 0.255), smoothstep(0.3, 0.75, streak)), silt * (0.6 + 0.4 * smoothstep(0.0, 0.7, fan)));
        earth *= 0.82 + 0.36 * grain;
        earth *= 1.0 - 0.45 * smoothstep(-3.5, 0.0, runs) * silt;
        float shade = sunOn(vAt, vec3(0.0, 1.0, 0.0)) * cloudOver(vAt);
        vec3 light = uSunColour * uSun.y * shade + ambientOn(vec3(0.0, 1.0, 0.0));
        vec3 c = earth * light;

        if (water > 0.0) {
          // Swift in the gap, slow above it.
          float swift = smoothstep(34.0, 6.0, abs(p.y)) * smoothstep(34.0, 10.0, abs(p.x)) * (1.0 - shut) + 0.35 * smoothstep(0.0, 40.0, p.y);
          vec2 run = vec2(0.0, uTime * (0.5 + 2.6 * swift));
          vec2 q = p - run;
          vec4 r1 = texture2D(uClouds, q / vec2(11.0, 26.0)), r2 = texture2D(uClouds, q / vec2(29.0, 70.0) + 0.3);
          float calm = 1.0 / (1.0 + far * 0.004);
          vec2 lean = ((r1.ba - 0.5) * (0.035 + 0.2 * swift) + (r2.ba - 0.5) * (0.03 + 0.08 * swift)) * calm;
          vec3 n = normalize(vec3(lean.x, 1.0, lean.y));
          vec3 back = reflect(v, n); back.y = abs(back.y);
          float edge = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
          vec3 deep = mix(vec3(0.235, 0.17, 0.1), vec3(0.16, 0.112, 0.066), smoothstep(0.1, 0.8, max(pond, gap / 14.0)));
          vec3 w = mix(deep * light, skyAlong(back) * vec3(0.86, 0.95, 1.0) * mix(0.55, 0.78, shade), clamp(edge * 1.1, 0.0, 0.72));
          float foam = smoothstep(0.5, 0.95, texture2D(uClouds, q / vec2(4.0, 47.0)).b * 0.6 + texture2D(uClouds, q / vec2(9.0, 90.0) + 0.2).g * 0.5) * min(swift, 1.0) * swift;
          w = mix(w, vec3(0.62, 0.53, 0.41) * light * 0.8, foam * 0.55);
          c = mix(c, w, water);
        }
        gl_FragColor = vec4(throughAir(quiet(c), vAt), there);
      }`,
  });
}
