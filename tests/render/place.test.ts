// The map of the four places, without a GPU: where things lie, what the hand says, and that it says the same as the engine.
import { describe, expect, it } from 'vitest';
import { classOf, figuresFor, legsOf, longest, OUT, shared, SIGN_OF, stretches, walkOf } from '../../src/render/place/travel';
import { levelled, outsideOf } from '../../src/render/place/yards';
import { catalogue, createCampaign, grainForMumbai, type Act, type Campaign, type Part } from '../../src/engine/index';
import { KINDS } from '../../src/engine/data';
import { metresBetween } from '../../src/engine/journey';
import { isDry, metresOnFoot, NO_WAY } from '../../src/engine/walk';
import { CELL_METRES, isInside, PLACES } from '../../src/ground/real';
import coast from '../../src/ground/real/mumbai-coast.json';
import { Eye, FURTHEST, NEAREST, slantAt } from '../../src/render/place/eye';
import { cellUnder, cornerOf, degreesOf, flatOf, metresOf, middleOf, siteOf } from '../../src/render/place/frame';
import { FARM, FREE, ghostAt, Hand, NOT } from '../../src/render/place/placing';
import { routeOf, through, Track, TRUNKS } from '../../src/render/place/route';
import { knotsOf, MANNERS, streets } from '../../src/render/place/one';
import { parted, riversIn } from '../../src/render/place/rivers';
import { sheetOf } from '../../src/render/place/sheet';
import { isIdle, Layout, type Land } from '../../src/render/place/stands';
import { mainStreets } from '../../src/render/place/streets';
import { cellsOf, HOME_KIND, shapeOf } from '../../src/render/place/stock';
import { SHEETS } from '../engine/sheets';

const NAMES = { faridabad: 'Faridabad', malwa: 'Malwa', mumbai: 'Mumbai', rewari: 'Rewari' } as const;
function opened(): Campaign { const sim = createCampaign(grainForMumbai(undefined, 'player', SHEETS), 7); while (sim.state.next !== 'play') sim.step([]); return sim; }
const act = (sim: Campaign, seat: number, n: number, part: Part): string[] => sim.step([{ seat, n, parts: [part] } satisfies Act]).flatMap((e) => (e.type === 'refused' ? [e.reason] : []));
const flat: Land = { wide: 30_000, deep: 30_000, rows: 120, share: () => 0, shore: () => -9000, inside: () => true, steep: () => false };

describe('where the places lie', () => {
  it('turns degrees into metres and back', () => {
    for (const at of [{ lat: 19.07, lon: 72.88 }, { lat: 30.2, lon: 74.9 }]) { const back = degreesOf(flatOf(at)); expect(back.lat).toBeCloseTo(at.lat, 9); expect(back.lon).toBeCloseTo(at.lon, 9); }
  });
  it('keeps the true distance from Mumbai to Faridabad to one in a hundred', () => {
    // By the great circle on a ball of 6,371 km.
    const a = { lat: 19.07, lon: 72.88 }, b = { lat: 28.41, lon: 77.31 }, rad = Math.PI / 180, p = flatOf(a), q = flatOf(b);
    const true_ = 6371_000 * Math.acos(Math.sin(a.lat * rad) * Math.sin(b.lat * rad) + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((a.lon - b.lon) * rad));
    expect(Math.abs(Math.hypot(p.x - q.x, p.z - q.z) / true_ - 1)).toBeLessThan(0.01);
  });
  it('lays no place over another', () => {
    const sites = PLACES.map((id) => siteOf(SHEETS[id]));
    sites.forEach((a, i) => sites.slice(i + 1).forEach((b) => expect(a.origin.x + a.wide < b.origin.x || b.origin.x + b.wide < a.origin.x || a.origin.z + a.deep < b.origin.z || b.origin.z + b.deep < a.origin.z).toBe(true)));
  });
  it('finds the cells of the engine under a point, for odd and even sizes', () => {
    for (const [w, d] of [[1, 1], [2, 1], [3, 2], [4, 4]] as const) { const c = cornerOf(160, 37, 52, d); expect(cellUnder(160, { x: c.x + (w * CELL_METRES) / 2, z: c.z + (d * CELL_METRES) / 2 }, w, d)).toEqual([37, 52]); }
  });
  it('puts every quarter of the engine where the ground has it', () => {
    const sim = opened();
    for (const id of PLACES) { const g = SHEETS[id]; sim.state.quarters(NAMES[id]).forEach((q, i) => { const m = middleOf(g.rows, q.east, q.north); expect(Math.hypot(m.x - metresOf(g.quarters[i]!.x), m.z - metresOf(g.quarters[i]!.y))).toBeLessThan(CELL_METRES); }); }
  });
});

describe('the eye', () => {
  it('leans without a step from a street to half a continent', () => {
    let was = slantAt(NEAREST);
    for (let d = NEAREST; d < FURTHEST; d *= 1.01) { const s = slantAt(d); expect(Math.abs(s - was)).toBeLessThan(0.3); was = s; }
  });
  it('keeps the land under the pointer while it comes nearer', () => {
    const eye = new Eye();
    eye.look({ x: 0, z: 0 }, 40_000, 20, 0, true);
    const under = (): { x: number; z: number } => { const r = eye.rayAt(1400, 700), t = -r.y / r.dy; return { x: eye.at.x + r.x + r.dx * t, z: eye.at.z + r.z + r.dz * t }; }, before = under();
    eye.zoom(0.4, 1400, 700);
    eye.settle();
    const after = under();
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(5);
  });
  it('moves by less than an eighth of the way in one picture', () => {
    const eye = new Eye();
    eye.look({ x: 0, z: 0 }, 1_000_000, 0, 0, true);
    eye.zoom(0.001);
    let was = eye.distance;
    for (let i = 0; i < 200; i += 1) { eye.step(1 / 120); expect(was / eye.distance).toBeLessThan(1.7); was = eye.distance; }
    expect(eye.distance).toBeLessThan(1100);
  });
});

describe('the sheets of the ground', () => {
  const g = SHEETS.mumbai, sheet = sheetOf(g, 4, coast), at = (x: number, z: number): number => (Math.floor((z + sheet.north) / sheet.step) * sheet.cols + Math.floor((x + sheet.west) / sheet.step)) * 4;
  it('keeps the quarters of Mumbai on dry land and the open sea wet', () => {
    for (const q of g.quarters) expect(sheet.facts[at(metresOf(q.x), metresOf(q.y))]!).toBeLessThan(0);
    expect(sheet.facts[at(1000, 50_000)]!).toBeGreaterThan(500);
  });
  it('has no corner of a cell in its border: it passes from in to out by degrees', () => {
    let soft = 0;
    for (let i = 1; i < sheet.facts.length; i += 4) if (sheet.facts[i]! > 0.05 && sheet.facts[i]! < 0.95) soft += 1;
    expect(soft).toBeGreaterThan(1000);
  });
});

describe('rivers', () => {
  it('lead the Yamuna past Faridabad in one piece, through the water the cells know', () => {
    const g = SHEETS.faridabad, site = siteOf(g), rivers = riversIn(g, site), longest = rivers.reduce((a, b) => (b.length > a.length ? b : a)), sheet = sheetOf(g, 4, undefined, rivers);
    const wet = (x: number, z: number): boolean => sheet.facts[(Math.floor((z + sheet.north) / sheet.step) * sheet.cols + Math.floor((x + sheet.west) / sheet.step)) * 4]! > -20;
    let last = longest[0]!, far = 0;
    for (const p of longest) { far += Math.hypot(p.x - last.x, p.z - last.z); last = p; expect(wet(Math.min(p.x, site.wide - 1), Math.min(p.z, site.deep - 1))).toBe(true); }
    expect(far).toBeGreaterThan(35_000);
  });
  it('are cut at the edge of a place and not before', () => {
    const { inside, outside } = parted([{ x: -10, z: 5 }, { x: 5, z: 5 }, { x: 20, z: 5 }], { origin: { x: 0, z: 0 }, wide: 10, deep: 10 });
    expect(inside[0]!.map((p) => Math.round(p.x * 100) / 100 + 0)).toEqual([0, 5, 10]);
    expect(outside.map((l) => l.map((p) => Math.round(p.x * 100) / 100 + 0))).toEqual([[-10, 0], [10, 20]]);
  });
});

describe('yards', () => {
  const yard = { x0: 500, z0: 500, x1: 1000, z1: 1000 };
  it('lie on level ground, and land away from them stays as it is', () => {
    const slope = Float32Array.from({ length: 100 }, (_, i) => (i % 10) * 10), out = levelled(slope, 10, 10, [yard]), under = [1, 2, 3, 4].flatMap((j) => [1, 2, 3, 4].map((i) => out[j * 10 + i]!));
    expect(new Set(under)).toEqual(new Set([25]));
    expect([out[0], out[6], out[99]]).toEqual([0, 60, 90]);
    expect(slope[11]).toBe(10);
  });
  it('end a street at their edge and let it go on behind them', () => {
    const out = outsideOf([{ x: 0, z: 700 }, { x: 2000, z: 700 }], [yard]);
    expect(out.length).toBe(2);
    expect(out[0]!.at(-1)!.x).toBeGreaterThan(480); expect(out[0]!.at(-1)!.x).toBeLessThanOrEqual(500);
    expect(out[1]![0]!.x).toBeGreaterThanOrEqual(1000);
    const far = [{ x: 0, z: 100 }, { x: 2000, z: 100 }];
    expect(outsideOf(far, [yard])).toEqual([far]);
  });
});

describe('what stands where', () => {
  it('leads main streets from crossing to crossing, on dry land, and none across another', () => {
    const lines = mainStreets({ wide: 12_000, deep: 12_000, town: () => 1, dry: (x) => x < 9000 }, [{ x: 5000, z: 5000 }], 3);
    expect(lines.length).toBeGreaterThan(20);
    for (const l of lines) for (const p of l) expect(p.x).toBeLessThan(9300);
    expect(mainStreets({ wide: 12_000, deep: 12_000, town: () => 1, dry: (x) => x < 9000 }, [{ x: 5000, z: 5000 }], 3)).toEqual(lines);
  });
  it('has a shape for everything in the catalogue that stands on cells, no two alike', () => {
    const seen = new Set<string>();
    for (const o of catalogue().filter((x) => x.kind <= HOME_KIND)) {
      const s = shapeOf(o.kind), p = s.geometry.getAttribute('position');
      expect(s.geometry.index!.count, o.name).toBeGreaterThan(30);
      seen.add(`${p.count} ${s.wide.toFixed(1)} ${s.deep.toFixed(1)} ${s.high.toFixed(1)}`);
    }
    expect(seen.size).toBe(KINDS.length + 1);
  });
  it('has a form for far off that is much lighter and as large', () => {
    const kinds = catalogue().filter((x) => x.kind <= HOME_KIND).map((o) => shapeOf(o.kind)), sum = (of: (s: (typeof kinds)[number]) => number): number => kinds.reduce((n, s) => n + of(s), 0);
    expect(sum((s) => s.far.index!.count)).toBeLessThan(sum((s) => s.geometry.index!.count) / 3);
    for (const s of kinds) { s.far.computeBoundingBox(); const a = s.far.boundingBox!, b = s.geometry.boundingBox!; expect(a.max.y).toBeGreaterThan(b.max.y * 0.8); expect(a.max.x - a.min.x).toBeCloseTo(b.max.x - b.min.x, 0); }
  });
  it('keeps each shape on its own cells', () => {
    for (let k = 0; k <= HOME_KIND; k += 1) { if (k >= KINDS.length && k !== HOME_KIND) continue; const s = shapeOf(k), [w, d] = cellsOf(k); expect(s.wide, `${k}`).toBeLessThanOrEqual(w * CELL_METRES + 2); expect(s.deep, `${k}`).toBeLessThanOrEqual(d * CELL_METRES + 2); }
  });
  it('gives the same layout twice, moves nothing when something is built, and lays no two on each other', () => {
    const sim = opened(), q = sim.state.quarters('Faridabad'), w = sim.state.works('Faridabad'), a = new Layout(flat, 5).items(q, w, [], []), one = new Layout(flat, 5), b = one.items(q, w, [], []);
    expect(a).toEqual(b);
    const c = one.items(q, w, [{ kind: 15, name: 'steel', quarter: 0, east: 2, north: 2, wide: 8, deep: 4, standing: false }], []);
    for (const i of b) expect(c.find((x) => x.key === i.key)).toMatchObject({ x: i.x, z: i.z });
    b.forEach((i, k) => b.slice(k + 1).forEach((j) => expect(Math.hypot(i.x - j.x, i.z - j.z)).toBeGreaterThan(Math.min(i.long, j.long) / 2)));
  });
  it('makes room where something is built over what stood there, and moves nothing else', () => {
    const sim = opened(), q = sim.state.quarters('Faridabad'), w = sim.state.works('Faridabad'), one = new Layout(flat, 5), before = one.items(q, w, [], []), hit = before.find((i) => i.kind === 3)!;
    const east = Math.floor(hit.x / CELL_METRES), north = flat.rows - 1 - Math.floor(hit.z / CELL_METRES);
    const after = one.items(q, w, [{ kind: 1, name: 'grain stores', quarter: 99, east, north, wide: 1, deep: 1, standing: true }], []), on = after.find((i) => i.key.startsWith('plot'))!;
    expect(Math.hypot(on.x - hit.x, on.z - hit.z)).toBeLessThan(CELL_METRES);
    const now = after.find((i) => i.key === hit.key)!;
    expect(Math.hypot(now.x - on.x, now.z - on.z)).toBeGreaterThan(CELL_METRES * 0.9);
    const moved = before.filter((i) => { const k = after.find((x) => x.key === i.key)!; return k.x !== i.x || k.z !== i.z; });
    for (const m of moved) expect(Math.max(Math.abs(m.x - on.x), Math.abs(m.z - on.z))).toBeLessThan((m.long + CELL_METRES) / 2);
    const old = after.filter((i) => i.key.startsWith('old'));
    for (const m of moved) for (const o of old) if (o.key !== m.key) { const k = after.find((x) => x.key === m.key)!; expect(Math.hypot(k.x - o.x, k.z - o.z)).toBeGreaterThan((k.long + o.long) / 2); }
  });
  it('calls a works idle when it is stopped or hardly ran, and not when it waits for nothing', () => {
    const w = { kind: 15, name: 'steel', lines: 2, shut: 0, ran: 90, wanted: 100, waited: 0, run: 0, ordered: false, hours: 8, posts: 4000, hands: 4000, missing: null };
    expect([isIdle(w), isIdle({ ...w, run: 1 }), isIdle({ ...w, ran: 3 }), isIdle({ ...w, lines: 0 }), isIdle(undefined)]).toEqual([false, true, true, true, false]);
  });
});

describe('placing', () => {
  it('says of every spot round Faridabad what the engine says', () => {
    const sim = opened();
    let n = 1, yes = 0, no = 0;
    for (const [east, north] of [[100, 60], [20, 140], [90, 85], [60, 100], [0, 0], [110, 90], [40, 60], [52, 118]] as const) {
      const g = ghostAt(sim.state, 'Faridabad', 1, 1, east, north), before = sim.state.sites('Faridabad').length, said = act(sim, 0, n++, { type: 'build', at: 'Faridabad', kind: 1, lines: 1, cell: [east, north] });
      if (g.why === null) { yes += 1; expect(said).toEqual([]); const sites = sim.state.sites('Faridabad'); expect(sites.length).toBe(before + 1); if (g.quarter !== null) expect(sites.at(-1)!.quarter).toBe(g.quarter); } else { no += 1; expect(said).toEqual([g.why]); }
    }
    expect(yes).toBeGreaterThan(1);
    expect(no).toBeGreaterThan(1);
  });
  it('marks each cell as free, farmland or refused, and counts the hectares of field', () => {
    const sim = opened(), ground = sim.state.ground('Faridabad'), g = ghostAt(sim.state, 'Faridabad', 15, 1, 100, 60);
    expect(g.cells.length).toBe(g.wide * g.deep);
    expect(g.hectares).toBeCloseTo([...g.cells].filter((c) => c === FARM).length * 6.25);
    expect([...g.cells].every((c) => c === FREE || c === FARM || c === NOT)).toBe(true);
    expect(ground.wide).toBe(SHEETS.faridabad.cols);
  });
  it('ties it to the nearest quarter, or to none when all are far', () => {
    const { state } = opened(), q = state.quarters('Faridabad'), { land, wide, deep } = state.ground('Faridabad'), far = (x: number, y: number): number => Math.min(...q.map((k) => Math.max(Math.abs(k.east - x), Math.abs(k.north - y))));
    let own = 0, none = 0;
    for (let y = 0; y + 1 < deep && (own < 20 || none < 20); y += 3) for (let x = 0; x + 1 < wide; x += 7) {
      if (land[y * wide + x] !== 2) continue;
      const g = ghostAt(state, 'Faridabad', 21, 1, x, y); if (g.why !== null) continue;
      if (far(x, y) > 12) { none += 1; expect(g.quarter).toBeNull(); } else if (g.quarter !== null) { own += 1; const k = q.find((a) => a.q === g.quarter)!; expect(Math.max(Math.abs(k.east - x), Math.abs(k.north - y))).toBe(far(x, y)); }
    }
    expect(own).toBeGreaterThan(9); expect(none).toBeGreaterThan(9);
  });
  it('draws a line from quarter to quarter and hands it to the engine', () => {
    const sim = opened(), hand = new Hand(() => sim.state, 'Faridabad', SHEETS.faridabad.rows), q = sim.state.quarters('Faridabad'), a = q[9]!, b = q[13]!;
    hand.hold({ way: 'bus', many: 1 });
    hand.point(middleOf(160, a.east, a.north));
    expect(hand.put()).toBeNull();
    hand.point(middleOf(160, b.east, b.north));
    const part = hand.put();
    expect(part).toEqual({ type: 'way', at: 'Faridabad', way: 'bus', from: 9, to: 13, many: 1 });
    expect(act(sim, 0, 1, part!)).toEqual([]);
    expect(sim.state.sites('Faridabad').some((s) => s.kind === 42 && s.quarter === 9 && s.other === 13)).toBe(true);
  });
  it('moves by cells under keys and lays nothing down when the engine would refuse', () => {
    const sim = opened(), hand = new Hand(() => sim.state, 'Faridabad', 160);
    hand.hold({ kind: 1, lines: 1 });
    hand.point({ x: 100.5 * CELL_METRES, z: 99.5 * CELL_METRES });
    expect([hand.ghost!.east, hand.ghost!.north]).toEqual([100, 60]);
    hand.nudge(-2, 3);
    expect([hand.ghost!.east, hand.ghost!.north]).toEqual([98, 63]);
    hand.nudge(-98, -63);
    expect(hand.ghost!.why).not.toBeNull();
    expect(hand.put()).toBeNull();
  });
  it('walks round the water and never through it, and quickly enough for a moving hand', () => {
    const ground = opened().state.ground('Mumbai'), at = (e: number, n: number): { x: number; z: number } => ({ x: (e + 0.5) * CELL_METRES, z: (ground.deep - n - 0.5) * CELL_METRES });
    let round = 0, slowest = 0;
    for (const [e, n] of [[40, 90], [55, 60], [70, 100], [90, 80]] as const) for (const [de, dn] of [[14, 0], [0, 14], [-12, 9], [18, -11]] as const) {
      if (!isDry(ground, e, n) || !isDry(ground, e + de, n + dn)) continue;
      const far = metresOnFoot(ground, e, n, e + de, n + dn); if (far >= NO_WAY || far <= metresBetween(e, n, e + de, n + dn)) continue;
      const t = performance.now(), way = walkOf(ground, at(e, n), at(e + de, n + dn)); slowest = Math.max(slowest, performance.now() - t); round += 1;
      expect(way[0]).toEqual(at(e, n)); expect(way.at(-1)).toEqual(at(e + de, n + dn));
      const wet = way.filter((p) => !isDry(ground, Math.floor(p.x / CELL_METRES), ground.deep - 1 - Math.floor(p.z / CELL_METRES))); expect(wet.length / way.length).toBeLessThan(0.2);
    }
    expect(round).toBeGreaterThan(0); expect(slowest).toBeLessThan(60);
  });
  it('leads every way to the spot, and fills ten figures or leaves them empty', () => {
    const { state } = opened(), people = new Map(state.quarters('Faridabad').map((x) => [x.q, x.people])), town = legsOf(state.ways('Faridabad', 75, 107)), drawn = shared(town);
    expect(town.length).toBe(people.size);
    for (const l of town) {
      expect(l.stretches[0]!.from).toBe(l.quarter); expect(l.stretches.at(-1)!.to).toBe(null);
      l.stretches.slice(1).forEach((w, i) => expect(w.from).toBe(l.stretches[i]!.to));
      if (!l.refused) for (const w of l.stretches) expect(drawn.filter((d) => d.from === w.from && d.to === w.to && d.by === w.by)).toHaveLength(1);
    }
    expect(classOf(200, true)).toBe(OUT);
    const near = figuresFor(1200, town, people), none = figuresFor(1200, town.map((l) => ({ ...l, minutes: 200, refused: true })), people);
    expect(near.reduce((a, b) => a + b, 0)).toBe(10); expect(near[3]).toBe(0); expect(near[0]).toBeGreaterThan(5);
    expect(none).toEqual([0, 0, 0, 10]);
  });
});

describe('where those live who travel long', () => {
  it('draws the largest journey over the mark from each home, and no others', () => {
    const { flows } = opened().state.travel('Mumbai'), out = longest(flows);
    expect(out.length).toBeGreaterThan(2); expect(out.length).toBeLessThanOrEqual(6);
    expect(new Set(out.map((f) => f.home)).size).toBe(out.length);
    for (const f of out) { expect(f.overMark && f.home !== f.work).toBe(true); expect(Math.max(...flows.filter((x) => x.home === f.home && x.overMark && x.work !== x.home).map((x) => x.people))).toBe(f.people); }
    expect([...out].sort((a, b) => b.people - a.people)).toEqual(out);
  });
  it('draws each journey by the lines the engine names, without a gap, by the means it names', () => {
    const { state } = opened();
    for (const at of ['Mumbai', 'Faridabad']) {
      const lines = state.lines(at), quarters = state.quarters(at);
      for (const f of state.travel(at).flows.filter((x) => x.home !== x.work)) {
        const way = stretches(f, lines, quarters);
        expect(way[0]!.from).toBe(f.home); expect(way.at(-1)!.to).toBe(f.work);
        way.slice(1).forEach((w, i) => expect(w.from).toBe(way[i]!.to));
        expect(way.filter((w) => w.by !== 'foot').length).toBe(f.lines.length);
        expect(way.some((w) => w.by === SIGN_OF[f.mode])).toBe(true);
      }
    }
  });
});

describe('the railway between the places', () => {
  const lines = Object.entries(TRUNKS).map(([key, t]) => ({ key, line: through(t.by.map(([lon, lat]) => flatOf({ lon, lat })), t.by.length > 20 ? 4 : 14) }));
  const off = (key: string, lon: number, lat: number): number => { const at = flatOf({ lon, lat }); return Math.min(...lines.find((l) => l.key === key)!.line.map((p) => Math.hypot(p.x - at.x, p.z - at.z))); };
  it('passes the stations it is known by, within a mile', () => {
    for (const [key, lon, lat] of [['Delhi line', 77.308, 28.411], ['Delhi line', 77.315, 28.341], ['Delhi line', 77.335, 28.15], ['Western line', 72.847, 19.12], ['Western line', 72.856, 19.23], ['Central line', 72.973, 19.187], ['Central line', 73.13, 19.235]] as const) expect(off(key, lon, lat), `${key} ${lon} ${lat}`).toBeLessThan(1600);
  });
  it('never turns back on itself', () => {
    for (const { key, line } of lines) for (let i = 2; i < line.length; i += 1) {
      const [a, b, c] = [line[i - 2]!, line[i - 1]!, line[i]!], l = Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - b.x, c.z - b.z);
      if (l > 1) expect(((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / l, `${key} ${degreesOf(b).lon} ${degreesOf(b).lat}`).toBeGreaterThan(0);
    }
  });
});
describe('streets', () => {
  it('leads back to where it came from, in old towns and colonies too', () => {
    const ground = SHEETS.faridabad, manner = MANNERS.faridabad, knots = knotsOf(ground, manner), grid = streets(manner.turn, knots);
    expect(knots).toHaveLength(7);
    for (const q of ground.quarters) for (const [a, b] of [[0, 0], [310, -170], [-540, 420]]) {
      const x = metresOf(q.x) + a!, z = metresOf(q.y) + b!, [u, v] = grid.to(x, z), [x1, z1] = grid.from(u, v);
      expect(Math.hypot(x1 - x, z1 - z), `${q.name} ${a} ${b}`).toBeLessThan(6);
    }
  });
});
describe('ways over the land', () => {
  it('go round what cannot be crossed, from one end to the other', () => {
    const line = routeOf({ wide: 20_000, deep: 20_000, step: 250, cost: (x, z) => (Math.abs(x - 10_000) < 600 && z > 3000 ? 60 : 1) }, { x: 2000, z: 10_000 }, { x: 18_000, z: 10_000 });
    expect(line[0]).toEqual({ x: 2000, z: 10_000 });
    expect(line.at(-1)).toEqual({ x: 18_000, z: 10_000 });
    expect(Math.min(...line.map((p) => p.z))).toBeLessThan(3600);
    const out: [number, number, number, number] = [0, 0, 0, 0], t = new Track(line);
    t.at(t.length / 2, out);
    expect(Math.hypot(out[2], out[3])).toBeCloseTo(1, 6);
  });
});
it('knows every cell inside the border of a place from those outside', () => { const g = SHEETS.faridabad; expect(isInside(g, 0, 0)).toBe(false); });
