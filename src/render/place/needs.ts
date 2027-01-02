// What is missing where: five small signs over each quarter, a kitchen, water, a clinic, a school and a sound home. Each is
// filled from below by the share of the people it serves. A full one is quiet; an empty one is red and cannot be missed.
import { CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { vec } from './glsl';

export interface Need { x: number; y: number; z: number; people: number; served: readonly number[] }
const SIGNS = 5, SIDE = 96, ROOM = 64 * SIGNS;
const VERTEX = /* glsl */ `
precision highp float;
uniform vec2 uSize; uniform float uShow;
attribute vec4 iAt;   // points of the picture, its size, which sign
attribute float iFull;
varying vec2 vUv; varying vec2 vOn; varying float vFull; varying float vShow;
void main() { vec2 c = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2)), p = iAt.xy + (c - 0.5) * iAt.z; vOn = c; vUv = vec2((iAt.w + c.x) / ${SIGNS}.0, 1.0 - c.y); vFull = iFull; vShow = uShow * step(1.0, iAt.z); gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0); }`;
const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uSigns;
varying vec2 vUv; varying vec2 vOn; varying float vFull; varying float vShow;
void main() {
  float sign_ = texture2D(uSigns, vUv).r, has = step(1.0 - vFull, vOn.y), lack = 1.0 - step(0.95, vFull);
  vec2 e = min(vOn, 1.0 - vOn); float rim = 1.0 - step(0.06, min(e.x, e.y));
  vec3 paper = pow(mix(mix(${vec('#f3ead4')}, ${vec('#d9796a')}, lack), ${vec('#e9dfc6')}, has), vec3(1.0 / 2.2)), ink = pow(mix(${vec('#3b4a44')}, ${vec('#1c1a18')}, lack), vec3(1.0 / 2.2));
  vec3 c = mix(paper, ink, max(sign_, rim));
  gl_FragColor = vec4(c, vShow * mix(0.72, 1.0, lack));
}`;

function signs(): CanvasTexture {
  const c = document.createElement('canvas'), N = SIDE;
  c.width = N * SIGNS; c.height = N;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, N);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineCap = 'round';
  const at = (i: number, draw: () => void): void => { g.save(); g.translate(i * N, 0); g.beginPath(); draw(); g.restore(); };
  // A bowl with steam over it.
  at(0, () => { g.arc(48, 46, 30, 0, Math.PI); g.closePath(); g.fill(); g.fillRect(36, 76, 24, 7); g.lineWidth = 6; for (const x of [36, 48, 60]) { g.beginPath(); g.moveTo(x, 36); g.quadraticCurveTo(x - 7, 28, x, 22); g.stroke(); } });
  // A drop.
  at(1, () => { g.moveTo(48, 14); g.bezierCurveTo(54, 32, 74, 44, 74, 60); g.arc(48, 58, 26, 0.05, Math.PI - 0.05); g.bezierCurveTo(22, 44, 42, 32, 48, 14); g.fill(); });
  // The listening tube of a doctor.
  at(2, () => { g.moveTo(28, 18); g.lineTo(28, 36); g.arc(44, 36, 16, Math.PI, 0, true); g.lineTo(60, 18); g.stroke(); g.beginPath(); g.moveTo(44, 52); g.lineTo(44, 62); g.arc(56, 62, 12, Math.PI, 0, true); g.lineTo(68, 58); g.stroke(); g.beginPath(); g.arc(68, 50, 8, 0, 7); g.fill(); });
  // An open book.
  at(3, () => { g.moveTo(48, 30); g.quadraticCurveTo(32, 18, 14, 24); g.lineTo(14, 70); g.quadraticCurveTo(32, 64, 46, 76); g.lineTo(46, 30); g.fill(); g.beginPath(); g.moveTo(50, 30); g.quadraticCurveTo(66, 18, 82, 24); g.lineTo(82, 70); g.quadraticCurveTo(66, 64, 50, 76); g.fill(); });
  // A house.
  at(4, () => { g.moveTo(48, 14); g.lineTo(84, 46); g.lineTo(74, 46); g.lineTo(74, 80); g.lineTo(56, 80); g.lineTo(56, 58); g.lineTo(40, 58); g.lineTo(40, 80); g.lineTo(22, 80); g.lineTo(22, 46); g.lineTo(12, 46); g.fill(); });
  const t = new CanvasTexture(c);
  t.generateMipmaps = true;
  return t;
}

export class Needs {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private needs: readonly Need[] = [];
  private readonly at = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(35048);
  private readonly full = new InstancedBufferAttribute(new Float32Array(ROOM), 1);
  private readonly sheet = signs();
  constructor() {
    const g = new InstancedBufferGeometry();
    g.setIndex([0, 2, 1, 1, 2, 3]); g.setAttribute('iAt', this.at); g.setAttribute('iFull', this.full); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'needs', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { uSize: { value: [1, 1] }, uShow: { value: 0 }, uSigns: { value: this.sheet } } }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 90; this.mesh.visible = false;
  }
  write(needs: readonly Need[]): void {
    this.needs = [...needs].sort((a, b) => b.people - a.people).slice(0, ROOM / SIGNS);
    this.needs.forEach((n, i) => n.served.slice(0, SIGNS).forEach((s, k) => { (this.full.array as Float32Array)[i * SIGNS + k] = s; }));
    this.full.needsUpdate = true;
    this.mesh.geometry.instanceCount = this.needs.length * SIGNS;
  }
  place(on: (x: number, y: number, z: number, out: [number, number]) => boolean, show: number, size: number, width: number, height: number, distance: number): void {
    const u = this.mesh.material.uniforms, out: [number, number] = [0, 0], a = this.at.array as Float32Array, side = size * 0.95;
    this.mesh.visible = show > 0.01 && distance < 170_000;
    if (!this.mesh.visible) return;
    (u.uSize!.value as number[])[0] = width; (u.uSize!.value as number[])[1] = height; u.uShow!.value = show;
    const kept: [number, number][] = [];
    this.needs.forEach((n, i) => {
      const there = on(n.x, n.y, n.z, out), x = Math.round(out[0]), y = Math.round(out[1] + side * 1.2), clear = there && !kept.some(([a_, b_]) => Math.abs(a_ - x) < side * 5.3 && Math.abs(b_ - y) < side * 2.1);
      if (clear) kept.push([x, y]);
      for (let k = 0; k < SIGNS; k += 1) a.set([x + (k - 2) * side * 1.04, y, clear ? side : 0, k], (i * SIGNS + k) * 4);
    });
    this.at.needsUpdate = true;
  }
  dispose(): void { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.sheet.dispose(); }
}
