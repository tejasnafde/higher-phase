// What is in the hand, drawn: the building itself as if of paper, in red where it may not stand, with the ways of those
// who would come to it; or a line from quarter to quarter.
import { InstancedMesh, ShaderMaterial, Vector4, type IUniform, type Scene } from 'three';
import { CELL_METRES } from '../../ground/real';
import type { Flat } from './frame';
import { COMMON, PLACE, vec } from './glsl';
import type { Drawn, Ghost } from './placing';
import { shapeOf } from './stock';
import { type Way, Ways } from './ways';

const VERTEX = /* glsl */ `
${COMMON}
${PLACE}
uniform vec3 uShift;
uniform vec4 uAt;      // middle of it, how many lines stand in a row, and how many there are
uniform vec2 uCells;   // metres of one line, across and deep
attribute vec4 tone;
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vOn;
void main() {
  int k = gl_InstanceID, along = int(uAt.z);
  vec2 p = uAt.xy + vec2(float(k % along) + 0.5, float(k / along) + 0.5) * uCells;
  vec3 w = vec3(p.x, highAt(p) + 1.0, p.y) + position;
  vPaint = tone.rgb * tone.rgb; vNormal = normal; vOn = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
uniform float uMay;
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vOn;
void main() {
  // The yard is left out, so that the cells under it can be read.
  if (vOn.y < 1.2) discard;
  float l = dot(vPaint, vec3(0.3, 0.6, 0.1)), lit = smoothstep(0.0, 0.65, dot(normalize(vNormal), SUN));
  vec3 c = mix(${vec('#e9dfc6')}, ${vec('#f7f1e0')}, l) * mix(vec3(0.62, 0.62, 0.68), vec3(1.05), lit);
  float u = (vOn.x + vOn.y + vOn.z) / max(uFar * 0.006, 5.0), w = fwidth(u), rule = 1.0 - smoothstep(0.17, 0.17 + w, abs(fract(u) - 0.5));
  c = mix(mix(c * vec3(1.0, 0.62, 0.55), ${vec('#a3121a')}, rule), mix(c, vPaint * mix(0.6, 1.1, lit), 0.35), uMay);
  gl_FragColor = vec4(inked(c).rgb, 0.93);
}`;

export class Ghosts {
  private readonly mesh: InstancedMesh;
  private readonly thread: Ways;
  private readonly at = new Vector4();
  private readonly cells = [1, 1];
  private readonly may = { value: 1 };
  constructor(scene: Scene, uniforms: Record<string, IUniform>) {
    this.mesh = new InstancedMesh(shapeOf(40).geometry, new ShaderMaterial({ name: 'ghost', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, uniforms: { ...uniforms, uAt: { value: this.at }, uCells: { value: this.cells }, uMay: this.may } }), 40);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 30; this.mesh.visible = false;
    scene.add(this.mesh);
    this.thread = new Ways(scene, uniforms, true, 29);
  }
  /** The building, and the ways of those who would work there. */
  building(g: Ghost, corner: Flat, ways: readonly Way[]): void {
    const s = shapeOf(g.kind);
    this.at.set(corner.x, corner.z, (g.wide * CELL_METRES) / s.wide, g.lines);
    this.cells[0] = s.wide; this.cells[1] = s.deep;
    this.may.value = g.why === null ? 1 : 0;
    // One draw for all its lines: the shape is asked for so many times over.
    this.mesh.count = g.lines;
    this.mesh.geometry = s.geometry;
    this.mesh.visible = true;
    this.thread.show(ways);
  }
  line(d: Drawn, kind: number, line: readonly Flat[], from: Flat): void {
    this.mesh.visible = false;
    this.thread.show([{ key: 'line', kind, line: line.length > 1 ? line : [from, from], stage: 1, full: 0, free: true, bad: d.why !== null && d.stops.length > 0 && d.to !== null }]);
  }
  /** Ways alone, with no building. */
  ways(ways: readonly Way[]): void { this.mesh.visible = false; this.thread.show(ways); }
  none(): void { this.mesh.visible = false; this.thread.mesh.visible = false; }
  dispose(): void { this.thread.dispose(); (this.mesh.material as ShaderMaterial).dispose(); this.mesh.removeFromParent(); }
}
