// The Earth at night, as the camera leaves the region behind. Coasts and rivers
// are those of Natural Earth; the sheet is printed in two inks, and what shines
// on it is the line and its districts. Out of this scenario nothing is lit: no
// other place is known here, and none is made up.
import { BufferAttribute, BufferGeometry, CanvasTexture, FrontSide, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, Vector2 } from 'three';
import { foldedOf, HOMES, sheetOf, type Fold } from './fold';
import coast from './globe/coast.json';
import { LIGHT_GLSL } from './light';
import { REACH, REGION_GLSL } from './region';
import type { Stage } from './stage';

const RAD = Math.PI / 180;
/** Degrees from the middle to the edge of the sheet: past what is seen of a globe from any height. */
const EDGE = 104;
const RINGS = 110;
const SPOKES = 200;
/** Metres from the middle, on the flat sheet: within the first the Earth lies folded with the line, past the second it never was. */
const WITH = 44000;
const APART = 120000;

/** Undoes the short form of a line: steps of a fiftieth of a degree, east and north. */
export function lineOf(steps: readonly number[]): [lon: number, lat: number][] {
  const out: [number, number][] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i + 1 < steps.length; i += 2) { x += steps[i] as number; y += steps[i + 1] as number; out.push([x / 50, y / 50]); }
  return out;
}

/** Land in one channel and its rivers in another, seen as on the flat sheet; `half` is the angle from the middle to the side. */
function chart(fold: Fold, size: number, half: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d') as CanvasRenderingContext2D;
  c.fillStyle = '#000';
  c.fillRect(0, 0, size, size);
  const scale = size / 2 / (half * RAD);
  // Lines are cut into short pieces, since a straight one on the map of the world is bent on this sheet.
  const trace = (steps: readonly number[], close: boolean): boolean => {
    const points = lineOf(steps);
    if (close && points[0]) points.push(points[0]);
    let in_ = false;
    let first = true;
    points.forEach(([lon, lat], i) => {
      const before = points[i - 1];
      const n = before ? Math.max(1, Math.ceil(Math.hypot(lon - before[0], lat - before[1]) / 4)) : 1;
      for (let k = 1; k <= n; k += 1) {
        const [x, y] = before ? [before[0] + ((lon - before[0]) * k) / n, before[1] + ((lat - before[1]) * k) / n] : [lon, lat];
        const p = sheetOf(y * RAD, x * RAD, fold.lat, fold.lon);
        const far = Math.hypot(p.x, p.z) / RAD;
        // Past the edge the sheet would be torn; the point is held at the rim instead.
        const hold = far > 150 ? 150 / far : 1;
        if (far < half * 1.5) in_ = true;
        const [sx, sy] = [size / 2 + p.x * hold * scale, size / 2 + p.z * hold * scale];
        if (first) c.moveTo(sx, sy); else c.lineTo(sx, sy);
        first = false;
      }
    });
    return in_;
  };
  c.fillStyle = '#f00';
  for (const ring of coast.land) { c.beginPath(); if (trace(ring, true)) c.fill('evenodd'); }
  c.globalCompositeOperation = 'lighter';
  c.strokeStyle = '#0f0';
  c.lineJoin = 'round';
  c.lineWidth = half < 40 ? 1.7 : 1;
  for (const line of coast.rivers) { c.beginPath(); if (trace(line, false)) c.stroke(); }
  // The coast itself is a line of its own: the fill alone would blur when one comes near.
  c.strokeStyle = '#00f';
  c.lineWidth = half < 40 ? 2 : 1.1;
  for (const ring of coast.land) { c.beginPath(); if (trace(ring, true)) c.stroke(); }
  const t = new CanvasTexture(canvas);
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.anisotropy = 4;
  t.flipY = false;
  return t;
}

/** Half the side of the finer chart round the line, in degrees. */
const NEAR = 30;
const FAR = 100;

export class Earth {
  private mesh: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private textures: CanvasTexture[] = [];
  constructor(private readonly stage: Stage, private readonly fold: Fold) {}
  /** Draws the charts and lays the sheet, a part at each step. */
  *raise(): Generator<void> {
    const { fold } = this;
    const near = chart(fold, 2048, NEAR);
    yield;
    const far = chart(fold, 2048, FAR);
    yield;
    this.textures = [near, far];
    const n = RINGS * (SPOKES + 1) + 1;
    const pos = new Float32Array(n * 3);
    const folded = new Float32Array(n * 2);
    const index: number[] = [];
    const from = Array.from({ length: SPOKES + 1 }, () => ({ x: 0, z: 0 }));
    const at = { x: 0, z: 0 };
    for (let j = 1; j <= RINGS; j += 1) {
      // Rings lie closer where the camera is near.
      const r = (j / RINGS) ** 1.7 * EDGE * RAD * fold.radius;
      for (let i = 0; i <= SPOKES; i += 1) {
        const a = (i / SPOKES) * Math.PI * 2;
        const k = 1 + (j - 1) * (SPOKES + 1) + i;
        const [x, z] = [Math.sin(a) * r, Math.cos(a) * r];
        pos.set([x, 0, z], k * 3);
        // Sought from the ring before; far out the land lies as it is.
        const own = from[i] as { x: number; z: number };
        const before = ((j - 1) / RINGS) ** 1.7 * EDGE * RAD * fold.radius;
        at.x = own.x + Math.sin(a) * (r - before);
        at.z = own.z + Math.cos(a) * (r - before);
        const share = Math.min(1, Math.max(0, (APART - r) / (APART - WITH)));
        if (share > 0 && foldedOf(fold, x, z, at)) { own.x = at.x; own.z = at.z; } else { own.x += x - Math.sin(a) * before; own.z += z - Math.cos(a) * before; }
        const s = share * share * (3 - 2 * share);
        folded.set([x + (own.x - x) * s, z + (own.z - z) * s], k * 2);
        if (i === SPOKES) { if (j % 10 === 0) yield; continue; }
        if (j === 1) index.push(0, k, k + 1);
        else index.push(k - SPOKES - 1, k, k + 1, k - SPOKES - 1, k + 1, k - SPOKES);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aFolded', new BufferAttribute(folded, 2));
    g.setIndex(index);
    const material = new ShaderMaterial({
      name: 'earth', transparent: true, depthTest: false, depthWrite: false, side: FrontSide, // What lies past the horizon would else be drawn over the face.
      uniforms: { ...this.stage.light.uniforms, uNear: { value: near }, uFar: { value: far }, uHalf: { value: new Vector2(NEAR * RAD * fold.radius, FAR * RAD * fold.radius) }, uTouch: { value: new Vector2(fold.lat, fold.lon) } },
      vertexShader: /* glsl */ `
        ${LIGHT_GLSL}
        attribute vec2 aFolded;
        varying vec2 vFlat; varying vec2 vFolded; varying vec3 vAt;
        void main() { vFlat = position.xz; vFolded = aFolded; vec3 at = bent(vec3(mix(aFolded, position.xz, uFold.y), 0.0).xzy); vAt = at; gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0); }`,
      fragmentShader: /* glsl */ `
        ${LIGHT_GLSL}
        uniform sampler2D uNear; uniform sampler2D uFar; uniform vec2 uHalf; uniform vec2 uTouch; uniform vec2 uHomes[${HOMES}];
        ${REGION_GLSL}
        varying vec2 vFlat; varying vec2 vFolded; varying vec3 vAt;
        float rule(float x, float wide) { float f = abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-6); return 1.0 - smoothstep(wide * 0.5, wide * 0.5 + 1.0, f); }
        void main() {
          vec2 q = vFlat / uHalf.x * 0.5 + 0.5;
          vec2 w = vFlat / uHalf.y * 0.5 + 0.5;
          vec4 fine = texture2D(uNear, q), broad = texture2D(uFar, w);
          vec2 e = abs(q - 0.5);
          vec3 map = mix(fine.rgb, broad.rgb, smoothstep(0.44, 0.495, max(e.x, e.y)));
          // Latitude and longitude of the point, for the net of lines.
          float r = length(vFlat), c = r / uFold.x;
          vec2 d = r > 0.0 ? vFlat / r : vec2(0.0);
          float lat = asin(clamp(cos(c) * sin(uTouch.x) - d.y * sin(c) * cos(uTouch.x), -1.0, 1.0));
          float lon = uTouch.y + atan(d.x * sin(c), cos(uTouch.x) * cos(c) + d.y * sin(uTouch.x) * sin(c));
          float net = max(rule(degrees(lat) / 10.0, 0.7), rule(degrees(lon) / 10.0, 0.7) * smoothstep(1.45, 1.3, abs(lat)));
          vec3 up = normalize(vAt + vec3(0.0, uFold.x, 0.0));
          vec3 toEye = normalize(uEye - vAt);
          float face = mix(1.0, max(dot(up, toEye), 0.0), uFold.z);
          float land = smoothstep(0.35, 0.65, map.r);
          // Round the line the coast is that of the survey, so that the one goes over into the other.
          vec2 on = onSheet(vFolded);
          vec2 off_ = abs(on - 0.5);
          float shore = (texture2D(uRegion, on).r - 0.5) * ${(REACH * 2).toFixed(1)};
          float dot_ = max(0.5 * (length(dFdx(vFolded)) + length(dFdy(vFolded))), 0.01);
          float own = (1.0 - smoothstep(0.4, 0.47, max(off_.x, off_.y))) * (1.0 - smoothstep(75.0, 150.0, dot_));
          land = mix(land, smoothstep(-0.7, 0.7, shore / dot_), own);
          map.b = mix(map.b, 1.0 - smoothstep(0.4, 1.3, abs(shore) / dot_), own);
          vec3 sea = vec3(0.0052, 0.0125, 0.021);
          vec3 soil = vec3(0.031, 0.036, 0.034);
          // Land is ruled as on an engraved map; from afar the rules run together into a tone.
          float rows = fract(degrees(lat) / 0.42);
          float ruled = smoothstep(0.32, 0.5, abs(rows - 0.5));
          float open = 1.0 - smoothstep(0.12, 0.4, fwidth(degrees(lat) / 0.42)) * 0.8;
          open *= 0.35 + 0.65 * smoothstep(0.02, 0.1, fwidth(degrees(lat) / 0.42));
          vec3 col = mix(sea, soil * mix(1.0, 0.72 + ruled * 0.72, open), land);
          col = mix(col, vec3(0.05, 0.075, 0.085), net * (0.35 - land * 0.12));
          col = mix(col, sea * 1.9 + vec3(0.0, 0.006, 0.012), smoothstep(0.25, 0.9, map.g) * land * 0.9);
          col = mix(col, vec3(0.3, 0.255, 0.165), smoothstep(0.3, 0.85, map.b) * 0.75);
          // The districts light the land round them, like towns under low cloud.
          float glow = 0.0;
          for (int i = 0; i < ${HOMES}; i++) glow += step(-1e8, -abs(uHomes[i].x)) * exp(-length(vFlat - uHomes[i]) / 900.0);
          col += vec3(1.0, 0.5, 0.17) * glow * 0.42;
          // Dusk still stands on the one rim.
          float rim = pow(1.0 - face, 3.2);
          float dusk = smoothstep(-0.35, 0.95, dot(normalize(vec3(up.x, 0.0, up.z) + 1e-5), normalize(vec3(-0.86, 0.0, -0.42))));
          col = mix(col, vec3(0.62, 0.2, 0.075) * dusk + vec3(0.03, 0.06, 0.09), rim * 0.8 * uFold.z);
          gl_FragColor = vec4(col, uFold.w);
        }`,
    });
    this.mesh = new Mesh(g, material);
    this.mesh.name = 'earth';
    this.mesh.renderOrder = 16;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.stage.scene.add(this.mesh);
    yield;
  }
  see(): void { if (this.mesh) this.mesh.visible = this.fold.night > 0; }
  dispose(): void { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.material.dispose(); for (const t of this.textures) t.dispose(); }
}
