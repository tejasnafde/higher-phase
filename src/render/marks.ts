// What is printed on the land for the player: what is lit and why, the ghost of
// what is being placed, the way that is being drawn. From the ViewState and the
// state to ribbons and hatching; whether something may stand where it is comes
// from the ui in `reasons`, and is never worked out here.
import { plotAt, terrainAt, trackCells, buildingCells } from '../shared/ground';
import type { GroundId, PathId, StretchId } from '../shared/ids';
import type { Frame } from '../shared/net';
import type { HighlightReason, MapAlert, MapMode, Target, ViewState } from '../shared/view';
import type { Cell, GroundDef, PlacementReason, PlotDef, TouchRule, TrackSpot } from '../shared/works';
import { blocks, colour, Ink, outline, type Colour, type Pattern } from './ink';
import { GAP, shifted, type Network } from './network';
import { cellsRect, groundRect, plotRect, type Flat, type Rect } from './place';
import { cellsOf, placeOf, type Rails } from './places';

const CREAM = colour('#f3ead2');
const RED = colour('#c01620');
const GREEN = colour('#2f9a68');
const OCHRE = colour('#e59a24');
const TEAL = colour('#2b8c94');
const INK = colour('#1d2226');
const PAPER = colour('#fbf6e6');

/** One look for one meaning: never two reasons with the same pattern and the same colour. `fill` hatches the area as well. */
export interface Look { colour: Colour; pattern: Pattern; width: number; least: number; fill?: Pattern; strength?: number }
export const LOOKS: Readonly<Record<HighlightReason, Look>> = {
  selected: { colour: PAPER, pattern: 'solid', width: 2.6, least: 4.5 },
  cursor: { colour: CREAM, pattern: 'dashed', width: 1.6, least: 3 },
  fits: { colour: GREEN, pattern: 'dashed', width: 2.6, least: 4, fill: 'dots', strength: 0.55 },
  displaced: { colour: OCHRE, pattern: 'dashDot', width: 2.4, least: 4, fill: 'hatch', strength: 0.6 },
  route: { colour: TEAL, pattern: 'solid', width: 8, least: 7 },
  shortageChain: { colour: INK, pattern: 'ticks', width: 5, least: 7 },
  bindingLimit: { colour: RED, pattern: 'double', width: 6, least: 8 },
  disputed: { colour: RED, pattern: 'twoColour', width: 3, least: 5 },
  draftChange: { colour: TEAL, pattern: 'dashed', width: 2.6, least: 4, fill: 'hatch', strength: 0.35 },
  pinned: { colour: PAPER, pattern: 'dotted', width: 3, least: 6 },
  mismatch: { colour: RED, pattern: 'dotted', width: 3, least: 6 },
};

/** A train that is lit: its mark goes with it. */
export interface Live { service: number; from: number; to: number; look: Look }
/** A building that is shown before it stands. */
export interface GhostModel { type: number; spot: Extract<MapMode, { kind: 'build' }>['spot']; sound: boolean }
export interface Marks { ink: Ink; live: Live[]; ghost: GhostModel | null }

const LONG_TRAIN = 1e4;

export function marksOf(frame: Frame, view: Pick<ViewState, 'selection' | 'highlights' | 'mode' | 'alerts'>, net: Network, rails: Rails): Marks {
  const { scenario, state } = frame;
  const { map } = scenario;
  const { works } = state;
  const out: Marks = { ink: new Ink(), live: [], ghost: null };
  if (!map || !works) return out;
  const { ink } = out;
  const groundOf = (id: GroundId): GroundDef | undefined => map.grounds[id];

  const cellsLit = (ground: GroundDef, cells: readonly Cell[], look: Look): void => {
    if (look.fill) for (const b of blocks(cells)) ink.fill(cellsRect(ground, b.x, b.y, b.w, b.d), look.colour, look.fill, look.strength ?? 0.5);
    for (const [x0, y0, x1, y1] of outline(cells)) {
      const [a, b] = [cellsRect(ground, x0, y0), cellsRect(ground, x1, y1)];
      ink.line([{ x: a.x0, z: a.z0 }, { x: b.x0, z: b.z0 }], look.width, look.least, look.colour, look.pattern);
    }
  };
  const rectLit = (r: Rect, look: Look): void => { if (look.fill) ink.fill(r, look.colour, look.fill, look.strength ?? 0.5); ink.edge(r, look.width, look.least, look.colour, look.pattern); };
  const lineLit = (stretch: StretchId, look: Look): void => { const line = net.lines[stretch]; if (line) ink.line(line, look.width * 3, look.least + 1, look.colour, look.pattern, 0.95, 1.4); };
  const pathLit = (path: PathId, look: Look): void => { for (const s of map.stretches) if (s.path === path) lineLit(s.id, look); };
  const pointLit = (target: Target, look: Look): void => { const p = placeOf(target, frame, rails); if (p) ink.ring(p, 46, look.width * 1.5, look.least, look.colour, look.pattern); };

  /** Lights a thing by its own shape. */
  const light = (target: Target, look: Look): void => {
    switch (target.kind) {
      case 'plot': { const p = map.plots[target.plot]; const g = p && groundOf(p.ground); if (p && g) rectLit(plotRect(g, p), look); return; }
      case 'region': { const g = map.grounds.find((k) => k.region === target.region); if (g) rectLit(groundRect(g), { ...look, width: look.width * 4 }); else pointLit(target, look); return; }
      case 'site': case 'group': {
        const own = map.plots.filter((p) => (target.kind === 'site' ? p.site === target.site : p.holder.group === target.group || p.serves.includes(target.group)));
        for (const p of own) { const g = groundOf(p.ground); if (g) rectLit(plotRect(g, p), look); }
        if (own.length === 0) pointLit(target, look);
        return;
      }
      case 'building': { const b = works.buildings.find((k) => k.id === target.building); const own = b && cellsOf({ kind: 'demolish', building: b.id }, frame); const g = own && groundOf(own.ground); if (own && g) cellsLit(g, own.cells, look); return; }
      case 'track': { const t = works.tracks.find((k) => k.id === target.track); const g = t && groundOf(t.spot.ground); if (t && g) cellsLit(g, trackCells(t.spot), look); return; }
      case 'project': {
        const p = works.projects.find((k) => k.id === target.project);
        if (!p) return;
        if (p.what.kind === 'line' && p.what.place.kind === 'stretch') { lineLit(p.what.place.stretch, look); return; }
        const own = cellsOf(p.what, frame);
        const g = own && groundOf(own.ground);
        if (own && g) cellsLit(g, own.cells, look);
        return;
      }
      case 'stretch': lineLit(target.stretch, look); return;
      case 'path': pathLit(target.path, look); return;
      case 'service': if (works.trains.some((t) => t.service === target.service)) out.live.push({ service: target.service, from: -14, to: LONG_TRAIN, look }); else pointLit(target, look); return;
      case 'wagon': {
        const r = state.receipts.find((k) => k.id === target.receipt);
        if (r && works.trains.some((t) => t.service === r.service)) out.live.push({ service: r.service, from: 33 + target.index * 15, to: 48 + target.index * 15, look }); else pointLit(target, look);
        return;
      }
      default: pointLit(target, look);
    }
  };

  const same = (a: Target, b: Target): boolean => JSON.stringify(a) === JSON.stringify(b);
  for (const a of view.alerts ?? []) alertLit(a);
  function alertLit(a: MapAlert): void {
    const p = placeOf(a.at, frame, rails);
    if (!p) return;
    const [c, pattern]: [Colour, Pattern] = a.urgency === 'now' ? [RED, 'solid'] : a.urgency === 'soon' ? [OCHRE, 'dashed'] : [CREAM, 'dotted'];
    ink.ring(p, 62, 3, a.urgency === 'now' ? 3.5 : 2.5, c, pattern, 0.9);
  }
  for (const h of view.highlights) light(h.target, LOOKS[h.reason]);
  const { selection, mode } = view;
  if (selection && !view.highlights.some((h) => h.reason === 'selected' && same(h.target, selection))) light(selection, LOOKS.selected);
  if (!mode || mode.kind === 'inspect') return out;

  // ---------------------------------------------------------------- what is being placed
  const faults = (reasons: readonly PlacementReason[]): Cell[] => reasons.flatMap((r) => ('cells' in r ? r.cells : []));
  /** The cells something would cover: sound ones plain, those at fault crossed out, land that somebody works hatched. */
  const footprint = (ground: GroundDef, cells: readonly Cell[], reasons: readonly PlacementReason[]): void => {
    const sound = reasons.length === 0;
    const bad = faults(reasons);
    const isBad = (c: Cell): boolean => bad.some((b) => b.x === c.x && b.y === c.y);
    const worked = cells.filter((c) => { const t = terrainAt(ground, c.x, c.y); return !isBad(c) && (t === 'field' || t === 'common' || t === 'built'); });
    for (const b of blocks(cells.filter((c) => !isBad(c)))) ink.fill(cellsRect(ground, b.x, b.y, b.w, b.d), sound ? PAPER : RED, 'flat', sound ? 0.3 : 0.24);
    for (const b of blocks(worked)) ink.fill(cellsRect(ground, b.x, b.y, b.w, b.d), OCHRE, 'hatch', 0.75, 0.4);
    for (const c of cells.filter(isBad)) { const r = cellsRect(ground, c.x, c.y); ink.fill(r, RED, 'crossHatch', 0.7); ink.line([{ x: r.x0 + 12, z: r.z0 + 12 }, { x: r.x1 - 12, z: r.z1 - 12 }], 5, 4, RED, 'solid', 1, 0.7).line([{ x: r.x1 - 12, z: r.z0 + 12 }, { x: r.x0 + 12, z: r.z1 - 12 }], 5, 4, RED, 'solid', 1, 0.7); }
    for (const [x0, y0, x1, y1] of outline(cells)) { const [a, b] = [cellsRect(ground, x0, y0), cellsRect(ground, x1, y1)]; ink.line([{ x: a.x0, z: a.z0 }, { x: b.x0, z: b.z0 }], 3, 4.5, sound ? GREEN : RED, sound ? 'solid' : 'ticks', 1, 0.7); }
    // The edge of the land it lies on.
    const plots = new Set<PlotDef>();
    for (const c of cells) { const p = plotAt(scenario, ground.id, c.x, c.y); if (p) plots.add(p); }
    for (const p of plots) ink.edge(plotRect(ground, p), 1.8, 2.5, CREAM, 'dashDot', 0.95, 0.6);
  };
  /** What a rule asks for near by: lit where it is, and all over the ground while it is missing. */
  const wanted = (ground: GroundDef, cells: readonly Cell[], rule: TouchRule, missing: boolean): void => {
    const look: Look = missing ? { ...LOOKS.fits, width: 4, least: 5 } : LOOKS.fits;
    if (rule.what === 'track') { for (const t of works.tracks) if (t.spot.ground === ground.id && t.spot.length >= rule.length) cellsLit(ground, trackCells(t.spot), look); return; }
    if (rule.what === 'building') { const type = rule.type === null ? undefined : map.buildingTypes[rule.type]; for (const b of works.buildings) if (type && b.type === rule.type && b.spot.ground === ground.id) cellsLit(ground, buildingCells(type, b.spot), look); return; }
    const reach = missing ? 6 : rule.within + 1;
    const near: Cell[] = [];
    ground.rows.forEach((row, y) => { for (let x = 0; x < row.length; x += 1) if (terrainAt(ground, x, y) === rule.what && cells.some((c) => Math.abs(c.x - x) + Math.abs(c.y - y) <= reach)) near.push({ x, y }); });
    cellsLit(ground, near, look);
  };

  if (mode.kind === 'build') {
    const { spot } = mode;
    const type = map.buildingTypes[mode.building];
    const ground = spot && groundOf(spot.ground);
    if (!spot || !type || !ground) return out;
    const cells = buildingCells(type, spot);
    for (const rule of type.touches) wanted(ground, cells, rule, mode.reasons.some((r) => r.kind === 'notTouching' && r.rule.what === rule.what));
    footprint(ground, cells, mode.reasons);
    // The front, where people go in: south before it is turned.
    const [w, d] = spot.turn % 2 === 0 ? [type.size.w, type.size.d] : [type.size.d, type.size.w];
    const r = cellsRect(ground, spot.x, spot.y, w, d);
    const m = { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
    const [fx, fz] = [[0, 1], [-1, 0], [0, -1], [1, 0]][spot.turn] as [number, number];
    const e: Flat = { x: m.x + (fx * (r.x1 - r.x0)) / 2, z: m.z + (fz * (r.z1 - r.z0)) / 2 };
    ink.line([{ x: e.x - fz * 16 + fx * 5, z: e.z + fx * 16 + fz * 5 }, { x: e.x + fx * 21, z: e.z + fz * 21 }, { x: e.x + fz * 16 + fx * 5, z: e.z - fx * 16 + fz * 5 }], 3, 4, PAPER, 'solid', 1, 0.7);
    out.ghost = { type: mode.building, spot, sound: mode.reasons.length === 0 };
  } else if (mode.kind === 'line') {
    const { place } = mode;
    const work = map.lineWorks[mode.work];
    const c = mode.reasons.length === 0 ? GREEN : RED;
    if (!place || !work) return out;
    if (place.kind === 'ground') {
      const ground = groundOf(place.spot.ground);
      if (!ground) return out;
      const cells = trackCells(place.spot);
      if (mode.reasons.some((r) => r.kind === 'notJoined')) wanted(ground, cells, { what: 'line', within: 1 } as TouchRule, true);
      footprint(ground, cells, mode.reasons);
      const axis = sidingLine(net, ground, place.spot);
      ink.line(axis, 3, 7, INK, 'ticks', 1, 1);
    } else {
      const line = net.lines[place.stretch];
      if (!line) return out;
      const now = works.stretches.find((s) => s.id === place.stretch);
      const middle = Math.round((line.length * ((now?.loops ?? 0) + 1)) / ((now?.loops ?? 0) + 2));
      const part = work.kind === 'loop' ? line.slice(Math.max(0, middle - 36), middle + 36) : line;
      ink.line(line, 14, 5, CREAM, 'dashDot', 0.8, 1.2).line(shifted(part, () => GAP), 12, 8, c, mode.reasons.length === 0 ? 'solid' : 'ticks', 1, 1.6);
    }
  } else if (mode.kind === 'route') {
    const def = scenario.services[mode.service];
    for (const p of mode.route) pathLit(p, { ...LOOKS.route, pattern: mode.joins ? 'solid' : 'dashed' });
    if (def) for (const r of [def.from, def.to]) { const p = placeOf({ kind: 'region', region: r }, frame, rails); if (p) ink.ring(p, 260, 16, 6, mode.joins ? TEAL : CREAM, r === def.to ? 'double' : 'solid'); }
  } else if (mode.onto) {
    if (mode.kind === 'kit') light(mode.onto, mode.allowed ? { colour: GREEN, pattern: 'solid', width: 3.4, least: 5, fill: 'dots', strength: 0.6 } : { colour: RED, pattern: 'ticks', width: 3.4, least: 5, fill: 'crosses', strength: 0.7 });
    else light(mode.onto, mode.allowed ? { colour: OCHRE, pattern: 'twoColour', width: 4, least: 5, fill: 'crossHatch', strength: 0.6 } : { colour: RED, pattern: 'ticks', width: 3.4, least: 5, fill: 'crosses', strength: 0.7 });
  }
  return out;
}

/** The middle of a siding with the leads that would join it to the line, or its cells alone where it lies across. */
function sidingLine(net: Network, ground: GroundDef, spot: TrackSpot): Flat[] {
  const gate = spot.length > 2 ? net.gates(ground).find((g) => net.siding(ground, g, spot) !== null) : undefined;
  if (gate) return net.berthLine(ground, gate, 0, spot, 0);
  const cells = trackCells(spot);
  const points = cells.map((c) => { const r = cellsRect(ground, c.x, c.y); return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 }; });
  const [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][spot.turn] as [number, number];
  const h = ground.cell / 2;
  const [first, last] = [points[0] as Flat, points[points.length - 1] as Flat];
  return [{ x: first.x - dx * h, z: first.z - dz * h }, ...points, { x: last.x + dx * h, z: last.z + dz * h }];
}
