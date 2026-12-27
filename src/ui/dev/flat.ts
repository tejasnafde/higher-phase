// A flat drawing of the ground, so that the interface can be played, tested and
// photographed without src/render. The letters of the rows are coloured cells
// and nothing has height. It answers every question a renderer answers, the
// optional ones too. The geometry needs no document; only drawing does.
import { buildingCells, cellCentre, occupantsOf, plotAt, terrainAt, trackCells } from '../../shared/ground';
import type { GroundId, PathId } from '../../shared/ids';
import type { Frame } from '../../shared/net';
import type { CameraReport, GameRenderer } from '../../shared/render';
import type { MapPoint } from '../../shared/scenario';
import type { CameraScale, HighlightReason, PickFor, PickResult, ScreenPoint, Target, ViewState } from '../../shared/view';
import type { Cell, GroundDef, Terrain, WorkWhat } from '../../shared/works';
import { toward } from '../ground';

/** Metres to a pixel at each scale. */
const NEAR: Record<CameraScale, number> = { globe: 60, region: 33, district: 2.7 };
const scaleAt = (mpp: number): CameraScale => (mpp < 9 ? 'district' : mpp < 45 ? 'region' : 'globe');

const GROUND_INK: Record<Terrain, string> = {
  open: '#a9a287', field: '#8f9663', common: '#9b9a74', yard: '#b9b3a2', road: '#7d776b', line: '#4a4a4a', water: '#4d6b78', canal: '#5f8593', built: '#6f665c',
};
const LIT: Partial<Record<HighlightReason, string>> = { selected: '#a3121a', cursor: '#e6e5dc', fits: '#2f6b46', displaced: '#f2b544', route: '#e6e5dc', shortageChain: '#11161c', bindingLimit: '#a3121a', pinned: '#e6e5dc' };

export interface Flat extends GameRenderer { readonly camera: CameraReport }


export function createFlat(canvas: HTMLCanvasElement | null, size = { width: 1280, height: 800 }): Flat {
  let { width, height } = size;
  let ratio = 1;
  let frame: Frame | null = null;
  let mpp = NEAR.district;
  let mid: MapPoint = { x: 0, y: 0 };
  let clear = { left: 0, top: 0, right: width, bottom: height };
  let asked: { focus: Target | null; scale: CameraScale | null } = { focus: null, scale: null };
  let goal: { mid: MapPoint; mpp: number } | null = null;

  const map = () => frame?.scenario.map ?? null;
  const works = () => frame?.state.works ?? null;
  const centre = (): ScreenPoint => ({ x: (clear.left + clear.right) / 2, y: (clear.top + clear.bottom) / 2 });
  const toScreen = (p: MapPoint): ScreenPoint => { const c = centre(); return { x: c.x + (p.x - mid.x) / mpp, y: c.y - (p.y - mid.y) / mpp }; };
  const toMap = (p: ScreenPoint): MapPoint => { const c = centre(); return { x: mid.x + (p.x - c.x) * mpp, y: mid.y - (p.y - c.y) * mpp }; };
  const near = (): boolean => scaleAt(mpp) === 'district';
  const inside = (p: ScreenPoint): boolean => p.x >= 0 && p.y >= 0 && p.x <= width && p.y <= height;

  const groundMiddle = (g: GroundDef): MapPoint => ({ x: g.at.x + (g.rows[0]!.length * g.cell) / 2, y: g.at.y - (g.rows.length * g.cell) / 2 });
  function cellAt(p: ScreenPoint): ({ ground: GroundId } & Cell) | null {
    const at = toMap(p);
    for (const g of map()?.grounds ?? []) {
      const [x, y] = [Math.floor((at.x - g.at.x) / g.cell), Math.floor((g.at.y - at.y) / g.cell)];
      if (terrainAt(g, x, y) !== null) return { ground: g.id, x, y };
    }
    return null;
  }
  const between = (a: MapPoint, b: MapPoint, t = 0.5): MapPoint => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const middleOf = (ground: GroundId, cells: readonly Cell[]): MapPoint => {
    const all = cells.map((c) => cellCentre(map()!.grounds[ground]!, c.x, c.y));
    return { x: all.reduce((a, p) => a + p.x, 0) / all.length, y: all.reduce((a, p) => a + p.y, 0) / all.length };
  };
  const pathMiddle = (path: PathId): MapPoint | null => { const all = map()!.stretches.filter((s) => s.path === path); const s = all[Math.floor(all.length / 2)]; return s ? between(...s.at) : null; };
  const cellsOf = (what: WorkWhat): { ground: GroundId; cells: Cell[] } | null => {
    const w = works();
    if (what.kind === 'building') return { ground: what.spot.ground, cells: buildingCells(map()!.buildingTypes[what.type]!, what.spot) };
    if (what.kind === 'line') return what.place.kind === 'ground' ? { ground: what.place.spot.ground, cells: trackCells(what.place.spot) } : null;
    if (what.kind === 'demolish') { const b = w?.buildings.find((x) => x.id === what.building); return b ? { ground: b.spot.ground, cells: buildingCells(map()!.buildingTypes[b.type]!, b.spot) } : null; }
    const t = w?.tracks.find((x) => x.id === what.track);
    return t ? { ground: t.spot.ground, cells: trackCells(t.spot) } : null;
  };

  /** Where a thing lies in the frame of the map, or null when this drawing has no place for it. */
  function placeOf(t: Target): MapPoint | null {
    const m = map(); const w = works();
    if (!frame || !m || !w) return null;
    const { scenario, state } = frame;
    switch (t.kind) {
      case 'region': { const g = m.grounds.find((x) => x.region === t.region); return g ? groundMiddle(g) : scenario.regions[t.region]!.at; }
      case 'site': { const p = m.plots.find((x) => x.site === t.site); return p ? middleOf(p.ground, [{ x: p.x, y: p.y }, { x: p.x + p.w - 1, y: p.y + p.d - 1 }]) : scenario.sites[t.site]!.at; }
      case 'plot': { const p = m.plots[t.plot]!; return middleOf(p.ground, [{ x: p.x, y: p.y }, { x: p.x + p.w - 1, y: p.y + p.d - 1 }]); }
      case 'group': { const p = m.plots.find((x) => x.holder.group === t.group) ?? m.plots.find((x) => x.serves.includes(t.group)); return p ? placeOf({ kind: 'plot', plot: p.id }) : placeOf({ kind: 'region', region: scenario.groups[t.group]!.region }); }
      case 'path': return pathMiddle(t.path);
      case 'stretch': return between(...m.stretches[t.stretch]!.at);
      case 'service': {
        const train = w.trains.find((x) => x.service === t.service);
        if (train && train.stretch !== null) return between(...m.stretches[train.stretch]!.at, train.along / 1000);
        return pathMiddle((state.services[t.service]?.route ?? scenario.services[t.service]!.route)[0]!);
      }
      case 'wagon': { const r = state.receipts.find((x) => x.id === t.receipt); return r?.service === undefined || r.service === null ? null : placeOf({ kind: 'service', service: r.service }); }
      case 'order': { const o = state.orders.find((x) => x.id === t.order); return o ? placeOf({ kind: 'site', site: scenario.seats[o.giver]!.firstSite }) : null; }
      case 'kit': { const k = state.kits.find((x) => x.id === t.kit); return k ? placeOf({ kind: 'site', site: k.site }) : null; }
      case 'building': { const b = w.buildings.find((x) => x.id === t.building); return b ? middleOf(b.spot.ground, buildingCells(m.buildingTypes[b.type]!, b.spot)) : null; }
      case 'track': { const x = w.tracks.find((y) => y.id === t.track); return x ? middleOf(x.spot.ground, trackCells(x.spot)) : null; }
      case 'project': {
        const p = w.projects.find((x) => x.id === t.project);
        if (!p) return null;
        if (p.what.kind === 'line' && p.what.place.kind === 'stretch') return between(...m.stretches[p.what.place.stretch]!.at);
        const c = cellsOf(p.what);
        return c ? middleOf(c.ground, c.cells) : null;
      }
      case 'band': case 'column': return null;
    }
  }
  const project = (t: Target): ScreenPoint | null => { const p = placeOf(t); if (!p) return null; const s = toScreen(p); return inside(s) ? s : null; };

  /** Things that can be under a point, those that lie on top first. */
  function things(wanted: PickFor): Target[] {
    const m = map(); const w = works();
    if (!m || !w) return [];
    const rail: Target[] = [...w.trains.filter((t) => t.stretch !== null).map((t): Target => ({ kind: 'service', service: t.service })), ...m.stretches.map((s): Target => ({ kind: 'stretch', stretch: s.id }))];
    if (wanted === 'railway') return rail;
    if (!near()) return [...rail, ...m.grounds.map((g): Target => ({ kind: 'region', region: g.region }))];
    return [
      ...w.projects.map((p): Target => ({ kind: 'project', project: p.id })), ...w.buildings.map((b): Target => ({ kind: 'building', building: b.id })),
      ...w.tracks.map((t): Target => ({ kind: 'track', track: t.id })), ...m.plots.map((p): Target => ({ kind: 'plot', plot: p.id })),
    ];
  }
  function pick(at: ScreenPoint, wanted: PickFor = 'things'): PickResult {
    const m = map();
    const cell = cellAt(at);
    if (!frame || !m) return { target: null, snap: at, cell };
    const { scenario } = frame;
    const plot = cell ? plotAt(scenario, cell.ground, cell.x, cell.y) : null;
    if (wanted === 'ground') return { target: plot ? { kind: 'plot', plot: plot.id } : null, snap: at, cell };
    if (near() && wanted === 'things') {
      const occupant = cell ? occupantsOf(scenario, frame.state.works!, cell.ground)[cell.y * m.grounds[cell.ground]!.rows[0]!.length + cell.x] ?? null : null;
      const on: Target | null = occupant === null ? null : occupant.kind === 'project' ? { kind: 'project', project: occupant.project } : occupant.kind === 'building' ? { kind: 'building', building: occupant.building } : { kind: 'track', track: occupant.track };
      return { target: on ?? (plot ? { kind: 'plot', plot: plot.id } : null), snap: at, cell };
    }
    const train = frame.state.works!.trains.find((t) => { const p = t.stretch === null ? null : project({ kind: 'service', service: t.service }); return p !== null && Math.hypot(p.x - at.x, p.y - at.y) < 14; });
    if (train) return { target: { kind: 'service', service: train.service }, snap: at, cell };
    const line = m.stretches.map((s) => ({ s, away: awayFrom(at, toScreen(s.at[0]), toScreen(s.at[1])) })).sort((a, b) => a.away - b.away)[0];
    if (line && line.away < 9) return { target: { kind: 'stretch', stretch: line.s.id }, snap: at, cell };
    return { target: cell && wanted === 'things' ? { kind: 'region', region: m.grounds[cell.ground]!.region } : null, snap: at, cell };
  }
  function awayFrom(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
  }
  function pickToward(at: ScreenPoint, degrees: number, wanted: PickFor = 'things'): PickResult {
    const to = toward(at, degrees, things(wanted).flatMap((item) => { const p = project(item); return p ? [{ at: p, item }] : []; }));
    return to ? { target: to.item, snap: to.at, cell: cellAt(to.at) } : { target: pick(at, wanted).target, snap: at, cell: cellAt(at) };
  }

  function move(view: ViewState, dt: number): void {
    const c = view.covered;
    clear = c ? { left: c.left, top: c.top, right: width - c.right, bottom: height - c.bottom } : { left: 0, top: 0, right: width, bottom: height };
    const wantScale = view.scale !== scaleAt(mpp) && view.scale !== asked.scale;
    const wantFocus = view.focus !== asked.focus;
    if (wantScale || wantFocus) {
      const to = wantFocus && view.focus ? placeOf(view.focus) : null;
      // In a district the whole ground is shown, and not one corner of it, when what is asked for lies on it.
      const g = to && view.scale === 'district' ? map()?.grounds.find((x) => to.x >= x.at.x && to.x < x.at.x + x.rows[0]!.length * x.cell && to.y <= x.at.y && to.y > x.at.y - x.rows.length * x.cell) : undefined;
      goal = { mid: g ? groundMiddle(g) : to ?? goal?.mid ?? mid, mpp: view.scale === scaleAt(mpp) ? mpp : NEAR[view.scale] };
      if (view.scale === 'region' && wantScale && !wantFocus) goal.mid = { x: -1600, y: -500 };
    }
    asked = { focus: view.focus, scale: view.scale };
    const { x, y, zoom } = view.nudge;
    if (x !== 0 || y !== 0 || zoom !== 0) {
      goal = null;
      mid = { x: mid.x + x * dt * 700 * mpp, y: mid.y + y * dt * 700 * mpp };
      mpp = Math.max(1.4, Math.min(70, mpp * Math.exp(-zoom * dt * 2.5)));
    }
    if (goal) {
      const t = view.still || dt === 0 ? 1 : Math.min(1, dt * 7);
      mid = between(mid, goal.mid, t);
      mpp *= (goal.mpp / mpp) ** t;
      if (Math.abs(mpp / goal.mpp - 1) < 0.002 && Math.hypot(mid.x - goal.mid.x, mid.y - goal.mid.y) < mpp) { ({ mid, mpp } = goal); goal = null; }
    }
  }

  function draw(view: ViewState): void {
    const g = canvas?.getContext('2d');
    if (!g || !canvas) return;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.fillStyle = '#39454b'; g.fillRect(0, 0, width, height);
    const m = map();
    if (!frame || !m || !frame.state.works) return;
    const { scenario, state } = frame;
    const w = frame.state.works;
    const box = (ground: GroundId, c: Cell, inset = 0): [number, number, number, number] => {
      const d = m.grounds[ground]!; const p = toScreen({ x: d.at.x + c.x * d.cell, y: d.at.y - c.y * d.cell }); const s = d.cell / mpp;
      return [p.x + inset, p.y + inset, s - inset * 2, s - inset * 2];
    };
    const label = (text: string, p: ScreenPoint, ink = '#11161c', align: CanvasTextAlign = 'center'): void => { g.fillStyle = ink; g.font = '700 13px "PT Sans Narrow", sans-serif'; g.textAlign = align; g.fillText(text, p.x, p.y); };
    for (const d of m.grounds) {
      for (let y = 0; y < d.rows.length; y++) for (let x = 0; x < d.rows[0]!.length; x++) {
        const t = terrainAt(d, x, y)!;
        g.fillStyle = view.overlay === 'water' && (t === 'canal' || t === 'water') ? '#86c0d4' : GROUND_INK[t];
        const [a, b, c, e] = box(d.id, { x, y });
        g.fillRect(a, b, c + 0.5, e + 0.5);
        if (near()) { g.strokeStyle = '#11161c18'; g.lineWidth = 1; g.strokeRect(a, b, c, e); }
      }
      if (!near()) { const p = toScreen({ x: groundMiddle(d).x, y: d.at.y }); label(d.name, { x: p.x, y: p.y - 6 }, '#e6e5dc'); }
    }
    if (near()) for (const p of m.plots) {
      const [x, y] = box(p.ground, { x: p.x, y: p.y }); const s = m.grounds[p.ground]!.cell / mpp;
      if (view.overlay === 'land') { g.fillStyle = { public: '#5b6b7488', commons: '#6e7a3088', cooperative: '#b07a2a88', households: '#7a4a3a88' }[p.holder.kind]; g.fillRect(x, y, p.w * s, p.d * s); }
      g.strokeStyle = '#11161c88'; g.setLineDash([5, 4]); g.lineWidth = 1.2; g.strokeRect(x, y, p.w * s, p.d * s); g.setLineDash([]);
    }
    for (const s of m.stretches) {
      const [a, b] = [toScreen(s.at[0]), toScreen(s.at[1])];
      if (near()) continue;
      const tracks = w.stretches[s.id]!.tracks;
      g.strokeStyle = '#11161c'; g.lineWidth = tracks === 2 ? 7 : 4; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      if (tracks === 2) { g.strokeStyle = '#a9a287'; g.lineWidth = 2; g.stroke(); }
      for (const e of [a, b]) { g.fillStyle = '#e6e5dc'; g.fillRect(e.x - 3, e.y - 3, 6, 6); }
    }
    for (const t of w.tracks) for (const c of trackCells(t.spot)) { const [x, y, a, b] = box(t.spot.ground, c, 3); g.fillStyle = '#3a3a3a'; g.fillRect(x, y, a, b); }
    for (const b of w.buildings) {
      for (const c of buildingCells(m.buildingTypes[b.type]!, b.spot)) { g.fillStyle = b.idle === 'comingDown' ? '#8a7f70' : '#514237'; g.fillRect(...box(b.spot.ground, c, 1)); }
      if (near()) label(m.buildingTypes[b.type]!.name, toScreen(placeOf({ kind: 'building', building: b.id })!), '#e6e5dc');
    }
    for (const p of w.projects) {
      const at = cellsOf(p.what);
      for (const c of at?.cells ?? []) { g.strokeStyle = p.status === 'stalled' ? '#a3121a' : '#e6e5dc'; g.lineWidth = 3; g.setLineDash(p.status === 'building' ? [] : [6, 4]); g.strokeRect(...box(at!.ground, c, 4)); g.setLineDash([]); }
    }
    for (const t of w.trains) if (t.stretch !== null) { const p = toScreen(placeOf({ kind: 'service', service: t.service })!); g.fillStyle = t.status === 'held' ? '#a3121a' : '#e6e5dc'; g.fillRect(p.x - 7, p.y - 5, 14, 10); g.strokeStyle = '#11161c'; g.lineWidth = 2; g.strokeRect(p.x - 7, p.y - 5, 14, 10); }
    for (const h of view.highlights) {
      const ink = LIT[h.reason]; if (!ink) continue;
      g.strokeStyle = ink; g.lineWidth = h.reason === 'selected' ? 4 : 2.5;
      const t = h.target;
      // An order or a group has no cells of its own here, and its pin says enough.
      if ((t.kind === 'order' || t.kind === 'group') && h.reason !== 'selected') continue;
      if (t.kind === 'plot' && near()) { const p = m.plots[t.plot]!; const [x, y] = box(p.ground, { x: p.x, y: p.y }); const s = m.grounds[p.ground]!.cell / mpp; g.strokeRect(x, y, p.w * s, p.d * s); continue; }
      if (t.kind === 'stretch' || t.kind === 'path') { for (const s of m.stretches) if (!near() && (t.kind === 'stretch' ? s.id === t.stretch : s.path === t.path)) { const [a, b] = [toScreen(s.at[0]), toScreen(s.at[1])]; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); } continue; }
      const p = near() || t.kind === 'service' || t.kind === 'region' ? project(t) : null;
      if (p) g.strokeRect(p.x - 26, p.y - 18, 52, 36);
    }
    const mode = view.mode;
    if (mode?.kind === 'build' && mode.spot) ghost(mode.spot.ground, buildingCells(m.buildingTypes[mode.building]!, mode.spot), mode.reasons.length === 0);
    if (mode?.kind === 'line' && mode.place?.kind === 'ground') ghost(mode.place.spot.ground, trackCells(mode.place.spot), mode.reasons.length === 0);
    function ghost(ground: GroundId, cells: readonly Cell[], fits: boolean): void {
      g!.fillStyle = fits ? '#2f8f5bcc' : '#c4202acc'; g!.strokeStyle = '#e6e5dc'; g!.lineWidth = 1.5;
      for (const c of cells) { const b = box(ground, c, 1); g!.fillRect(...b); g!.strokeRect(...b); }
    }
    // Names of plots lie above whatever stands on them.
    if (near()) for (const p of m.plots) { const [x, y] = box(p.ground, { x: p.x, y: p.y }); label(p.name, { x: x + 2, y: y - 5 }, scenario.regions[m.grounds[p.ground]!.region]!.seat === state.seats[frame.localSeat ?? 0]?.id ? '#11161c' : '#43484c', 'left'); }
  }

  return {
    update(f, view, dt) { frame = f; move(view, dt); draw(view); },
    pick, pickToward, project,
    projectCell(ground, x, y) { const g = map()?.grounds[ground]; if (!g) return null; const p = toScreen(cellCentre(g, x, y)); return inside(p) ? p : null; },
    bearing(t) {
      const p = placeOf(t);
      if (!p) return null;
      const s = toScreen(p);
      if (inside(s)) return null;
      const c = centre();
      return ((Math.atan2(s.x - c.x, c.y - s.y) * 180) / Math.PI + 360) % 360;
    },
    get camera() {
      const g = near() ? map()?.grounds.map((x) => ({ x, away: Math.hypot(groundMiddle(x).x - mid.x, groundMiddle(x).y - mid.y) })).sort((a, b) => a.away - b.away)[0]?.x.id ?? null : null;
      return { scale: scaleAt(mpp), nearness: Math.max(0, Math.min(1, 1 - Math.log(mpp / 1.4) / Math.log(50))), ground: g, metresPerPixel: mpp, moving: goal !== null };
    },
    resize(w, h, r) { width = w; height = h; ratio = r; if (canvas) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; } },
    dispose() { frame = null; },
  };
}
