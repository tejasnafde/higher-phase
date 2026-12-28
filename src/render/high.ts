// The country seen from high up, as strokes: the line with its one track or
// two, the stations on it, the edge of each district. It comes in as the
// buildings grow too small to be read, and goes along when the fold opens. A
// scenario without ground is drawn with the same hand on a bare sheet: its
// districts, its places by what they are, and the ways between them.
import { BufferGeometry, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { Scenario, SiteKind } from '../shared/scenario';
import type { StretchState } from '../shared/works';
import { colour, Ink } from './ink';
import { LIGHT_GLSL } from './light';
import { Way, type Network } from './network';
import { flatOf, groundRect, type Flat } from './place';
import { inkMaterial, sheet } from './print';
import type { Stage } from './stage';
import { lowPlace } from './weather';

const CREAM = colour('#f3e8cb');
const DARK = colour('#1c1e21');
const RED = colour('#b3261c');
const OCHRE = colour('#c98d2e');
const BLUE = colour('#2f5d7c');

/** The line and its districts. */
export function linesOf(net: Network, scenario: Scenario, stretches: readonly StretchState[], stations: readonly Flat[]): Ink {
  const ink = new Ink();
  const { map } = scenario;
  if (!map) return ink;
  for (const s of map.stretches) {
    const now = stretches.find((k) => k.id === s.id) ?? s;
    const line = net.lines[s.id] ?? s.at.map(flatOf);
    // A dark bed under the pale line: it is read on wheat, on sand and at night.
    ink.line(line, 5, now.tracks === 2 ? 9 : 6.6, DARK, 'thin', 0.8, 0.9);
    ink.line(line, 3, now.tracks === 2 ? 7 : 4.5, CREAM, now.tracks === 2 ? 'double' : 'solid', 1, 1);
    // A bank washed out: the line is broken there until the gangs have been.
    if ('damage' in now && now.damage) { const way = new Way(line); const p = way.at(way.length * lowPlace(now.loops), { x: 0, z: 0 }); ink.disc(p, 210, RED, 'crosses', 1, 1.3); ink.ring(p, 210, 16, 3.4, RED, 'solid', 1, 1.5); }
    // A loop is a bead on the string: where trains can pass.
    for (let i = 1; i <= now.loops; i += 1) { const p = line[Math.floor((line.length * i) / (now.loops + 1))]; if (p) ink.ring(p, 160, 8, 3, CREAM, 'solid', 1, 1.2); }
  }
  for (const p of stations) { ink.disc(p, 150, CREAM, 'flat', 1, 1.2); ink.ring(p, 150, 8, 3, DARK, 'solid', 1, 1.4); }
  for (const g of map.grounds) { ink.edge(groundRect(g), 14, 5, DARK, 'thin', 0.8, 0.9); ink.edge(groundRect(g), 6, 2.9, CREAM, 'thin', 1, 1); }
  return ink;
}

type Glyph = 'square' | 'disc' | 'diamond' | 'house' | 'bar';
const GLYPH: Readonly<Record<SiteKind, Glyph>> = {
  farm: 'bar', store: 'square', homes: 'house', kitchen: 'house', school: 'house', clinic: 'house', creche: 'house', port: 'square', yard: 'bar', works: 'diamond',
  mine: 'diamond', power: 'diamond', waterworks: 'disc', restoration: 'disc', institute: 'disc', office: 'disc', repairShop: 'diamond',
};
/** A scenario that has only points: districts as fields of one tone, places as plain shapes, paths as strokes by their kind. */
export function plainOf(scenario: Scenario): Ink {
  const ink = new Ink();
  for (const p of scenario.paths) {
    const [a, b] = p.ends.map((r) => scenario.regions[r]).map((r) => (r ? flatOf(r.at) : null));
    if (!a || !b) continue;
    ink.line([a, b], 46, 9, DARK, p.kind === 'rail' ? 'solid' : p.kind === 'road' ? 'dashed' : p.kind === 'air' ? 'dotted' : 'dashDot', 1, 0.5);
    if (p.kind === 'rail') ink.line([a, b], 22, 4, CREAM, 'dashed', 1, 0.7);
  }
  for (const r of scenario.regions) {
    const own = scenario.sites.filter((s) => s.region === r.id).map((s) => flatOf(s.at));
    const c = flatOf(r.at);
    const reach = Math.max(420, ...own.map((p) => Math.hypot(p.x - c.x, p.z - c.z) + 260));
    ink.disc(c, reach, r.inheritance === 'formerCore' ? BLUE : r.inheritance === 'drained' ? OCHRE : RED, r.inheritance === 'formerCore' ? 'flat' : r.inheritance === 'drained' ? 'hatch' : 'dots', 0.42, 0.8);
    ink.ring(c, reach, 14, 3, DARK, 'solid', 1, 0.9);
  }
  for (const s of scenario.sites) {
    const { x, z } = flatOf(s.at);
    const k = 74;
    const shape = (points: readonly (readonly [number, number])[]): void => { const p = points.map(([a, b]) => ({ x: x + a * k, z: z + b * k })); ink.polygon(p, CREAM, 'flat', 1, 1.2); ink.line([...p, p[0] as Flat, p[1] as Flat], 10, 2.6, DARK, 'solid', 1, 1.4); };
    switch (GLYPH[s.kind]) {
      case 'square': shape([[-1, -1], [1, -1], [1, 1], [-1, 1]]); break;
      case 'diamond': shape([[0, -1.3], [1.3, 0], [0, 1.3], [-1.3, 0]]); break;
      case 'house': shape([[0, -1.25], [1.1, -0.2], [1.1, 1], [-1.1, 1], [-1.1, -0.2]]); break;
      case 'bar': shape([[-1.6, -0.6], [1.6, -0.6], [1.6, 0.6], [-1.6, 0.6]]); break;
      case 'disc': ink.disc({ x, z }, k, CREAM, 'flat', 1, 1.2); ink.ring({ x, z }, k, 10, 2.6, DARK, 'solid', 1, 1.4); break;
    }
  }
  return ink;
}

/** Metres of distance over which the strokes come in. */
const COMES = [3600, 8200] as const;

export class High {
  private readonly strokes: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly paper: Mesh<PlaneGeometry, ShaderMaterial>;
  private is = '';
  constructor(private readonly stage: Stage, private readonly network: Network, private readonly stations: readonly Flat[]) {
    this.strokes = new Mesh(new BufferGeometry(), inkMaterial(stage.light, stage.pixel, 1, false));
    this.strokes.renderOrder = 18;
    const plane = new PlaneGeometry(400000, 400000, 1, 1).rotateX(-Math.PI / 2);
    this.paper = new Mesh(plane, new ShaderMaterial({
      name: 'paper', side: DoubleSide, uniforms: stage.light.uniforms,
      vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        ${LIGHT_GLSL}
        varying vec3 vAt;
        void main() {
          float grain = texture2D(uClouds, vAt.xz / 2600.0).g * 0.6 + texture2D(uClouds, vAt.xz / 330.0).b * 0.4;
          vec3 c = vec3(0.7, 0.605, 0.43) * (0.9 + grain * 0.2);
          vec2 f = abs(fract(vAt.xz / 1000.0 - 0.5) - 0.5) / fwidth(vAt.xz / 1000.0);
          c *= 1.0 - 0.16 * (1.0 - smoothstep(0.3, 1.3, min(f.x, f.y)));
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    this.paper.renderOrder = 1;
    this.paper.position.y = -0.2;
    for (const m of [this.strokes, this.paper]) { m.name = 'high'; m.frustumCulled = false; m.visible = false; stage.scene.add(m); m.layers.enable(BARE); }
  }
  /** Call for each frame. */
  see(scenario: Scenario, stretches: readonly StretchState[]): void {
    const bare = !scenario.map;
    const is = bare ? scenario.key : JSON.stringify(stretches);
    if (is !== this.is) {
      this.is = is;
      const ink = bare ? plainOf(scenario) : linesOf(this.network, scenario, stretches, this.stations);
      this.strokes.geometry.dispose();
      this.strokes.geometry = ink.index.length > 0 ? sheet(new Float32Array(ink.data), new Uint32Array(ink.index)) : new BufferGeometry();
    }
    const t = bare ? 1 : Math.min(1, Math.max(0, (this.stage.distance - COMES[0]) / (COMES[1] - COMES[0])));
    (this.strokes.material.uniforms.uFaint as { value: number }).value = t;
    this.strokes.visible = t > 0;
    this.paper.visible = bare;
  }
  dispose(): void { for (const m of [this.strokes, this.paper]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
/** The layer of what is seen when a scenario has no ground. */
export const BARE = 1;
