// The names of the quarters, and nothing else in words. One picture of all of them, and one draw. Where two would lie over
// each other, the one with more people stays.
import { CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial } from 'three';

export interface Name { text: string; x: number; y: number; z: number; people: number; /** The name of a whole place, for far off. */ whole?: boolean }
const LINE = 64, WIDE = 2048;
const VERTEX = /* glsl */ `
precision highp float;
uniform vec2 uSize;
attribute vec4 iAt;    // points of the picture, its height, and how much it shows
attribute vec4 iFrom;  // where it lies in the sheet of names
attribute float iWide;
varying vec2 vUv; varying float vShow;
void main() {
  vec2 c = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2));
  vec2 p = iAt.xy + vec2((c.x - 0.5) * iWide, (c.y - 0.5)) * iAt.z;
  vUv = mix(iFrom.xy, iFrom.zw, c); vShow = iAt.w;
  gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uNames;
varying vec2 vUv; varying float vShow;
void main() { vec4 t = texture2D(uNames, vUv); float a = t.a * vShow; if (a < 0.01) discard; gl_FragColor = vec4(t.rgb / max(t.a, 0.01), a); }`;

export class Names {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private names: readonly Name[] = [];
  private wide: number[] = [];
  private show = new Float32Array(0);
  private readonly order: number[] = [];
  private at = new InstancedBufferAttribute(new Float32Array(4), 4);
  constructor() {
    const g = new InstancedBufferGeometry();
    g.setIndex([0, 2, 1, 1, 2, 3]);
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'names', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { uSize: { value: [1, 1] }, uNames: { value: null } } }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 100;
    this.mesh.matrixAutoUpdate = false;
  }
  write(names: readonly Name[]): void {
    const c = document.createElement('canvas');
    c.width = WIDE; c.height = LINE * Math.max(1, names.length);
    // Several to a line would save room; sixty names are four megabytes as it is.
    const k = c.getContext('2d')!, from = new Float32Array(names.length * 4), wide = new Float32Array(names.length);
    k.textBaseline = 'middle'; k.textAlign = 'center'; k.lineJoin = 'round';
    names.forEach((n, i) => {
      k.font = `700 ${n.whole ? 44 : 40}px "PT Sans Narrow", sans-serif`;
      const w = Math.min(WIDE / 2, k.measureText(n.text).width + 22), y = (i + 0.5) * LINE;
      k.strokeStyle = 'rgba(236,228,208,.94)'; k.lineWidth = 10; k.strokeText(n.text, WIDE / 2, y);
      k.fillStyle = n.whole ? '#8f1118' : '#1c1a18'; k.fillText(n.text, WIDE / 2, y);
      from.set([0.5 - w / 2 / WIDE, 1 - i / names.length, 0.5 + w / 2 / WIDE, 1 - (i + 1) / names.length], i * 4);
      wide[i] = w / LINE;
    });
    const t = new CanvasTexture(c), u = this.mesh.material.uniforms;
    t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.premultiplyAlpha = true;
    (u.uNames!.value as CanvasTexture | null)?.dispose();
    u.uNames!.value = t;
    this.names = names; this.wide = [...wide]; this.show = new Float32Array(names.length);
    this.order.splice(0, this.order.length, ...names.map((_, i) => i).sort((a, b) => names[b]!.people - names[a]!.people));
    const g = this.mesh.geometry;
    this.at = new InstancedBufferAttribute(new Float32Array(names.length * 4), 4);
    g.setAttribute('iAt', this.at); g.setAttribute('iFrom', new InstancedBufferAttribute(from, 4)); g.setAttribute('iWide', new InstancedBufferAttribute(wide, 1));
    g.instanceCount = names.length;
  }
  private readonly boxes = new Float32Array(400);
  /** Puts every name where it belongs. `on` gives the point of the picture for a point of the map, into `out`, or false when it lies behind. */
  place(on: (n: Name, out: [number, number]) => boolean, size: number, width: number, height: number, distance: number, dt: number): void {
    const u = this.mesh.material.uniforms, out: [number, number] = [0, 0], a = this.at.array as Float32Array, { boxes } = this;
    (u.uSize!.value as number[])[0] = width; (u.uSize!.value as number[])[1] = height;
    let n = 0;
    for (const i of this.order) {
      const name = this.names[i]!, far = name.whole ? distance > 420_000 : distance < 420_000;
      let shows = far && on(name, out) && out[0] > -80 && out[0] < width + 80 && out[1] > 0 && out[1] < height;
      const h = size * (name.whole ? 1.15 : 1), w = this.wide[i]! * h * 0.98;
      const free = (y: number): boolean => { for (let k = 0; k < n; k += 4) if (Math.abs(boxes[k]! - out[0]) < (boxes[k + 2]! + w) / 2 && Math.abs(boxes[k + 1]! - y) < (boxes[k + 3]! + h) * 0.42) return false; return true; };
      // The name of a place steps aside before it goes.
      if (shows && !free(out[1])) { if (name.whole && free(out[1] + h * 1.1)) out[1] += h * 1.1; else shows = false; }
      if (shows && n < boxes.length) { boxes[n] = out[0]; boxes[n + 1] = out[1]; boxes[n + 2] = w; boxes[n + 3] = h; n += 4; }
      this.show[i] = Math.max(0, Math.min(1, this.show[i]! + (shows ? dt : -dt) * 7));
      if (far) { a[i * 4] = Math.round(out[0]); a[i * 4 + 1] = Math.round(out[1]); }
      a[i * 4 + 2] = h; a[i * 4 + 3] = far ? this.show[i]! : 0;
    }
    this.at.needsUpdate = true;
  }
  dispose(): void { (this.mesh.material.uniforms.uNames!.value as CanvasTexture | null)?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
