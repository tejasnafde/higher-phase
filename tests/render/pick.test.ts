import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Frame } from '../../src/shared/net';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { BUILDING, GROUND, SEAT } from '../../src/shared/scenarios/grain-line-ids';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import type { Target, ViewState } from '../../src/shared/view';
import { checkBuilding } from '../../src/shared/ground';
import { eyeOf, LENS, scaleAt, slantAt } from '../../src/render/camera';
import { STATES } from '../../src/render/dev/states';
import { blocks, CORNER, Ink, outline } from '../../src/render/ink';
import { LOOKS, marksOf } from '../../src/render/marks';
import { Network } from '../../src/render/network';
import { nextToward, pickable, pickAt, pickNext, placeOnScreen, type Scene } from '../../src/render/pick';
import { placeOf, type Rails } from '../../src/render/places';
import { screenOf } from '../../src/render/sight';

const net = new Network(grainLineMap);
const rails: Rails = { lines: net.lines, train: () => null };
const frameOf = (state: string): Frame => ({ scenario: grainLine, state: (STATES[state] as () => Frame['state'])(), events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 });
/** A window of 1440 by 900 over a point of the Plain, in metres from its corner. */
function sceneAt(state: string, x: number, z: number, distance: number, heading = 0, slant = slantAt(distance), trains: Rails = rails): Scene {
  const pose = { at: { x: x - 5100, z: z - 10000 }, distance, heading, slant };
  const camera = new PerspectiveCamera(LENS, 1.6, Math.max(0.6, distance * 0.06), 24000 + distance * 3);
  const e = eyeOf(pose);
  camera.position.set(e.x, e.y, e.z);
  if (slant > 80) camera.up.set(0, 0, -1);
  camera.lookAt(pose.at.x, 0, pose.at.z);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  return { frame: frameOf(state), sight: { camera, width: 1440, height: 900 }, rails: trains, scale: scaleAt(distance) };
}
const middle = { x: 720, y: 450 };

describe('a pick', () => {
  it('finds each building and site where the cursor is sent to it, from above', () => {
    for (const state of ['full', 'built']) {
      const { works } = frameOf(state).state;
      const all: Target[] = [...(works?.buildings ?? []).map((b): Target => ({ kind: 'building', building: b.id })), ...(works?.projects ?? []).filter((p) => p.what.kind === 'building').map((p): Target => ({ kind: 'project', project: p.id }))];
      expect(all.length).toBeGreaterThan(5);
      for (const t of all) {
        const p = placeOf(t, frameOf(state), rails);
        if (!p) throw new Error(JSON.stringify(t));
        const s = sceneAt(state, p.x + 5100, p.z + 10000, 1400, 0, 60);
        const at = placeOnScreen(s, t);
        expect(at && pickAt(s, at).target, JSON.stringify(t)).toEqual(t);
      }
    }
  });
  it('takes a silo by its top, though the land behind it lies under the pointer', () => {
    const s = sceneAt('railhead', 1300, 1150, 700, 0, 14);
    const head = screenOf(s.sight, -5100 + 1400 - 17, 48, -10000 + 1200 - 58);
    if (!head) throw new Error('out of sight');
    expect(pickAt(s, head).target?.kind).toBe('building');
    expect(pickAt(s, head, 'ground').target).not.toEqual(pickAt(s, head).target);
  });
  it('gives the ground its due when a building is being placed', () => {
    const s = sceneAt('railhead', 1400, 1200, 900, 0, 60);
    const hit = pickAt(s, middle, 'ground');
    expect(hit.target?.kind).toBe('plot');
    expect(hit.cell).toMatchObject({ ground: GROUND.plain, y: 11 });
  });
  it('lets a train win over the line it runs on, and the line win for the railway', () => {
    const line = net.lines[0] as { x: number; z: number }[];
    const p = line[Math.floor(line.length / 2)] as { x: number; z: number };
    const on: Rails = { lines: net.lines, train: (_, behind = 0) => ({ x: p.x + behind * 0.1, z: p.z }) };
    const s = sceneAt('busy', p.x + 5100, p.z + 10000, 1200, 0, 50, on);
    expect(pickAt(s, middle).target?.kind).toBe('service');
    expect(pickAt(s, middle, 'railway').target).toEqual({ kind: 'stretch', stretch: 0 });
  });
  it('picks districts from far up, and nothing above the horizon', () => {
    expect(pickAt(sceneAt('opening', 1600, 1000, 20000, 0, 80), middle).target).toEqual({ kind: 'region', region: grainLineMap.grounds[0]?.region });
    expect(pickAt(sceneAt('opening', 1600, 1000, 300, 0, 4), { x: 720, y: 2 })).toMatchObject({ target: null, cell: null });
  });
});

describe('the snapping cursor', () => {
  const at = (x: number, y: number, item: string): { at: { x: number; y: number }; item: string } => ({ at: { x, y }, item });
  it('goes to what lies that way, and rather to the near than to the exact', () => {
    const all = [at(100, 0, 'east'), at(0, -80, 'north'), at(400, 0, 'far east'), at(-50, 5, 'west'), at(1, 0, 'here')];
    expect(nextToward({ x: 0, y: 0 }, 90, all)?.item).toBe('east');
    expect(nextToward({ x: 0, y: 0 }, 0, all)?.item).toBe('north');
    expect(nextToward({ x: 0, y: 0 }, 270, all)?.item).toBe('west');
    expect(nextToward({ x: 0, y: 0 }, 180, all)).toBeNull();
  });
  it('comes back, and reaches everything on the window by some way', () => {
    const s = sceneAt('built', 1300, 1200, 2200, 0, 60);
    const seen = new Set<string>();
    const todo = [middle];
    const first = JSON.stringify(pickAt(s, middle).target);
    for (let from = todo.pop(); from; from = todo.pop()) {
      for (let d = 0; d < 360; d += 45) {
        const hit = pickNext(s, from, d);
        const key = JSON.stringify(hit.target);
        if (hit.target && !seen.has(key)) { seen.add(key); todo.push(hit.snap); }
      }
    }
    seen.add(first);
    const there = pickable(s, 'things').filter((t) => placeOnScreen(s, t));
    expect(there.length).toBeGreaterThan(8);
    for (const t of there) expect(seen.has(JSON.stringify(t)), JSON.stringify(t)).toBe(true);
  });
  it('keeps to the railway when a way is drawn', () => {
    const s = sceneAt('opening', 4500, 9000, 26000, 0, 80);
    expect(pickNext(s, middle, 0, 'railway').target?.kind).toBe('stretch');
  });
});

describe('a place', () => {
  it('is known for every sort of target the scenario has', () => {
    const f = frameOf('full');
    const { scenario: s, state } = f;
    const all: Target[] = [
      ...s.regions.map((r): Target => ({ kind: 'region', region: r.id })), ...s.sites.map((r): Target => ({ kind: 'site', site: r.id })), ...s.paths.map((r): Target => ({ kind: 'path', path: r.id })),
      ...s.services.map((r): Target => ({ kind: 'service', service: r.id })), ...s.groups.map((r): Target => ({ kind: 'group', group: r.id })), ...state.kits.map((r): Target => ({ kind: 'kit', kit: r.id })),
      ...state.bands.map((r): Target => ({ kind: 'band', band: r.id })), ...state.columns.map((r): Target => ({ kind: 'column', column: r.id })), ...state.receipts.map((r): Target => ({ kind: 'wagon', receipt: r.id, index: 0 })),
      ...grainLineMap.plots.map((r): Target => ({ kind: 'plot', plot: r.id })), ...grainLineMap.stretches.map((r): Target => ({ kind: 'stretch', stretch: r.id })),
      ...(state.works?.projects ?? []).map((r): Target => ({ kind: 'project', project: r.id })), ...(state.works?.buildings ?? []).map((r): Target => ({ kind: 'building', building: r.id })), ...(state.works?.tracks ?? []).map((r): Target => ({ kind: 'track', track: r.id })),
    ];
    for (const t of all) { const p = placeOf(t, f, rails); expect(p && Number.isFinite(p.x) && Number.isFinite(p.z), JSON.stringify(t)).toBe(true); }
  });
});

describe('ink', () => {
  it('gathers cells into few blocks and keeps only their outer edge', () => {
    const cells = [0, 1, 2].flatMap((x) => [0, 1].map((y) => ({ x, y })));
    expect(blocks(cells)).toEqual([{ x: 0, y: 0, w: 3, d: 2 }]);
    expect(outline(cells)).toHaveLength(4);
    expect(outline([{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }]).length).toBe(6);
  });
  it('has a look of its own for every reason', () => {
    const looks = Object.values(LOOKS).map((l) => `${l.colour.join()} ${l.pattern}`);
    expect(new Set(looks).size).toBe(looks.length);
  });
  it('draws nothing it was not asked for, and something for each thing it was', () => {
    const f = frameOf('full');
    const none: Pick<ViewState, 'selection' | 'highlights'> = { selection: null, highlights: [] };
    expect(marksOf(f, none, net, rails).ink.index).toHaveLength(0);
    for (const target of [{ kind: 'project', project: 0 }, { kind: 'site', site: 0 }, { kind: 'group', group: 0 }, { kind: 'path', path: 0 }, { kind: 'region', region: 0 }] as Target[]) {
      const { ink } = marksOf(f, { ...none, highlights: [{ target, reason: 'pinned' }] }, net, rails);
      expect(ink.index.length, target.kind).toBeGreaterThan(0);
      expect(ink.data).toHaveLength(ink.corners * CORNER);
      expect(ink.data.every(Number.isFinite)).toBe(true);
      expect(Math.max(...ink.index)).toBeLessThan(ink.corners);
    }
    expect(marksOf(f, { ...none, selection: { kind: 'service', service: 0 } } as never, net, rails).live).toHaveLength(1);
  });
  it('takes the ghost as sound or not from the reasons alone', () => {
    const f = frameOf('opening');
    const spot = { ground: GROUND.plain, x: 12, y: 11, turn: 0 as const };
    const ask = (reasons: ReturnType<typeof checkBuilding>) => marksOf(f, { selection: null, highlights: [], mode: { kind: 'build', building: BUILDING.railhead, turn: 0, spot, reasons } }, net, rails);
    expect(ask([]).ghost?.sound).toBe(true);
    expect(ask(checkBuilding(grainLine, f.state, SEAT.plain, BUILDING.railhead, spot)).ghost?.sound).toBe(false);
    expect(marksOf(f, { selection: null, highlights: [], mode: { kind: 'build', building: BUILDING.railhead, turn: 0, spot: null, reasons: [] } }, net, rails).ghost).toBeNull();
    expect(new Ink().corners).toBe(0);
  });
});
