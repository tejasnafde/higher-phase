// What the ui could ask the map to show, by name, for ?view=.
import { checkBuilding, checkLineWork } from '../../shared/ground';
import type { Frame } from '../../shared/net';
import { BUILDING, GROUND, LINE_WORK, PATH, SEAT, SERVICE, STRETCH } from '../../shared/scenarios/grain-line-ids';
import type { HighlightReason, MapOverlay, Target, ViewState } from '../../shared/view';
import type { BuildingSpot, LinePlace, Turn } from '../../shared/works';

type Shown = (frame: Frame) => Partial<ViewState>;

const build = (building: number, x: number, y: number, turn: Turn = 0, ground = GROUND.plain): Shown => (f) => {
  const spot: BuildingSpot = { ground, x, y, turn };
  return { mode: { kind: 'build', building: building as never, turn, spot, reasons: checkBuilding(f.scenario, f.state, SEAT.plain, building as never, spot) } };
};
const line = (work: number, place: LinePlace): Shown => (f) => ({ mode: { kind: 'line', work: work as never, place, reasons: checkLineWork(f.scenario, f.state, SEAT.plain, work as never, place) } });
const first = (f: Frame, kind: 'building' | 'project'): Target | null => {
  const works = f.state.works;
  if (kind === 'project') { const p = works?.projects[0]; return p ? { kind, project: p.id } : null; }
  const b = works?.buildings.find((k) => k.type === BUILDING.railhead) ?? works?.buildings[0];
  return b ? { kind, building: b.id } : null;
};
const REASONS: readonly HighlightReason[] = ['shortageChain', 'bindingLimit', 'disputed', 'draftChange', 'cursor', 'pinned', 'mismatch', 'selected', 'fits', 'displaced', 'route'];

const over = (overlay: MapOverlay): Shown => () => ({ overlay });
export const OVERLAYS: readonly MapOverlay[] = ['freight', 'weeks', 'needs', 'meals', 'water', 'land', 'works', 'ecology', 'authority', 'causes', 'technique'];

export const VIEWS: Readonly<Record<string, Shown>> = {
  ...Object.fromEntries(OVERLAYS.map((k) => [k, over(k)])),
  ghostSound: build(BUILDING.commonKitchen, 10, 14),
  ghostHousing: build(BUILDING.housing, 2, 10),
  ghostNoTrack: build(BUILDING.railhead, 12, 11),
  ghostTaken: build(BUILDING.railhead, 11, 8),
  ghostTurned: build(BUILDING.railhead, 17, 10, 1),
  siding: line(LINE_WORK.siding, { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 8 } }),
  sidingBad: line(LINE_WORK.siding, { kind: 'ground', spot: { ground: GROUND.plain, x: 6, y: 12, turn: 0, length: 6 } }),
  loop: line(LINE_WORK.loop, { kind: 'stretch', stretch: STRETCH.bathindaHisar }),
  second: line(LINE_WORK.secondTrack, { kind: 'stretch', stretch: STRETCH.ludhianaAmbala }),
  routeOpen: () => ({ mode: { kind: 'route', service: SERVICE.grainTrain, route: [PATH.oldLine], joins: false } }),
  routeJoins: () => ({ mode: { kind: 'route', service: SERVICE.grainTrain, route: [PATH.oldLine, PATH.trunkSouth], joins: true } }),
  kit: (f) => ({ mode: { kind: 'kit', order: 0 as never, onto: first(f, 'project'), allowed: true } }),
  kitBad: (f) => ({ mode: { kind: 'kit', order: 0 as never, onto: first(f, 'project'), allowed: false } }),
  demolish: (f) => ({ mode: { kind: 'demolish', onto: first(f, 'building'), allowed: true } }),
  selectTrain: () => ({ selection: { kind: 'service', service: SERVICE.grainTrain } }),
  selectProject: (f) => ({ selection: first(f, 'project') }),
  /** Every reason, each on a plot of its own. */
  reasons: (f) => ({ highlights: REASONS.map((reason, i) => ({ reason, target: { kind: 'plot', plot: (f.scenario.map?.plots.filter((p) => p.ground === GROUND.plain)[i % 9]?.id ?? 0) } as Target })) }),
  lines: (f) => ({ highlights: (f.scenario.map?.stretches ?? []).map((s, i) => ({ reason: REASONS[i % REASONS.length] as HighlightReason, target: { kind: 'stretch', stretch: s.id } as Target })) }),
  trains: (f) => ({ highlights: (f.state.works?.trains ?? []).map((t, i) => ({ reason: REASONS[i % REASONS.length] as HighlightReason, target: { kind: 'service', service: t.service } as Target })) }),
  alerts: (f) => ({ alerts: (f.state.works?.trains ?? []).slice(0, 3).map((t, i) => ({ key: String(i), kind: 'trainHeld', at: { kind: 'service', service: t.service }, urgency: (['now', 'soon', 'note'] as const)[i] ?? 'note' })) }),
};
