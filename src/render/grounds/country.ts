// What lies between the districts. The distances are folded, so a morning's
// journey is a few kilometres here; but the stations are the real ones, by
// name, each with its platform, its spare track and its town. The rails come
// from the state: a second track or a loop is laid when the council has built it.
import { chance } from '../chance';
import type { MapDef, StretchState } from '../../shared/works';
import { kitFor, PLATFORM_Y, TRACK_Y, type Kit, type Layout } from '../lay';
import { STATIONS, type StationName } from '../models/signs';
import { EASE, GAP, keeping, shifted, STATION, Way, type Network } from '../network';
import type { Flat } from '../place';
import { track, turnAlong, wideBed, wire } from '../rails';
import { Solid } from '../solid';
import { BREACH, lowPlace } from '../weather';

const NOWHERE = { at: { x: 0, y: 0 }, cell: 100, rows: [''] };
/** Metres a passing loop is long, its straight part. */
const LOOP = 700;

/** Where the loops of a stretch lie, as shares of its length. */
export const loopsAt = (loops: number): number[] => Array.from({ length: loops }, (_, i) => (i + 1) / (loops + 1));

/** Stations in open country: name, place, and the way the line runs there. */
export function stationsOf(map: MapDef, net: Network): { name: StationName; at: Flat; heading: Flat }[] {
  const out: { name: StationName; at: Flat; heading: Flat }[] = [];
  for (const s of map.stretches) {
    const line = net.lines[s.id] as Flat[];
    const names = s.name.split(' and ');
    for (const end of [0, 1] as const) {
      const name = names[end] as StationName | undefined;
      if (!name || !(name in STATIONS)) continue;
      const i = end === 0 ? 0 : line.length - 1;
      const at = line[i] as Flat;
      const country = net.opens(s.id)[end] === STATION;
      // Ludhiana and Bathinda lie where the line leaves the Plain; their platforms are out along the line.
      if (!country && name !== 'Ludhiana' && name !== 'Bathinda') continue;
      const q = line[country ? i + (end === 0 ? 1 : -1) : 46] as Flat;
      const p = country ? at : (line[44] as Flat);
      if (out.some((k) => k.name === name)) continue;
      const l = Math.hypot(q.x - p.x, q.z - p.z);
      out.push({ name, at: p, heading: { x: (q.x - p.x) / l, z: (q.z - p.z) / l } });
    }
  }
  return out;
}

/** Stations and their towns: what stands there whatever is built. */
export function layCountry(map: MapDef, net: Network): Layout {
  const kit = kitFor(NOWHERE, 1917, false);
  const { put } = kit;
  const bodies = [new Solid()];
  const rnd = chance(1918);
  for (const s of stationsOf(map, net)) {
    const h = s.heading;
    const turn = turnAlong({ x: 0, z: 0 }, h);
    /** A point so far along the line and so far to its right. */
    const at = (a: number, b: number): { x: number; z: number } => ({ x: s.at.x + h.x * a - h.z * b, z: s.at.z + h.z * a + h.x * b });
    const single = s.name !== 'Madar' && s.name !== 'Palanpur';
    const edge = GAP / 2 + 1.75;
    for (const a of [-150, -50, 50, 150]) put('rail.platform', { ...at(a, edge), turn: turn + 180 });
    for (const a of [-60, -20, 20, 60]) put('rail.canopy', { ...at(a, edge), turn: turn + 180 });
    put('mark.station', { ...at(0, edge + 13), y: 0, turn: turn + 180 });
    for (const a of [-120, 120]) { put(`mark.board${s.name}`, { ...at(a, edge + 7), y: PLATFORM_Y, turn: turn + 180 }); put('mark.boardPosts', { ...at(a, edge + 7), y: PLATFORM_Y, turn: turn + 180 }); }
    put('rail.footbridge', { ...at(-30, 0), turn, size: [1, 1, 1.1] });
    put('rail.cabin', { ...at(260, -18), turn });
    for (let i = 0; i < 26; i += 1) kit.person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks']), at(rnd.span(-190, 190), edge + 1.5 + rnd.span(0, 5)).x, at(0, 0).z, 0, { ...at(rnd.span(-190, 190), edge + 1.5 + rnd.span(0, 5)), y: PLATFORM_Y, turn: rnd.span(0, 360) });
    // The town lies on the side of the platform, denser near the station.
    for (let i = 0; i < 230; i += 1) {
      const a = (rnd.next() + rnd.next() - 1) * 560;
      const b = 44 + rnd.next() * rnd.next() * 460;
      const p = at(Math.round(a / 15) * 15 + 2, Math.round(b / 17) * 17 + 40);
      if (kit.free(p.x - 5, p.z - 5, p.x + 5, p.z + 5)) { kit.taken.push({ x0: p.x - 5, z0: p.z - 5, x1: p.x + 5, z1: p.z + 5 }); put(rnd.of(['house.townA', 'house.townB', 'house.townC', 'house.farmC']), { ...p, turn: turn + rnd.of([0, 180]) + rnd.span(-4, 4), colour: rnd.of(['#d9cdb4', '#c9b48c', '#cfa58a', '#9fb3a6', '#d8c9a4', '#c58f78', '#a3b8bf']), own: rnd.next() }); }
      if (i % 3 === 0) { const q = at(a * 1.2, b * 1.2 + 36); kit.tree(rnd.of(['neem', 'shisham', 'pipal', 'kikar']), q.x, q.z, 0.9); }
    }
    put('mark.waterTank', at(210, 130));
    if (!single) put('rail.goodsShed', { ...at(-260, 24), turn });
  }
  return { stands: kit.stands, bodies, water: [], ponds: [], parcels: { near: [], far: [] }, spans: kit.spans, puffs: kit.puffs, map: kit.map };
}

/** The bed, the tracks and the wire of every stretch, as many as the state says. */
export function layLines(net: Network, states: readonly StretchState[]): Layout {
  const work = layingLines(net, states);
  for (;;) { const step = work.next(); if (step.done) return step.value; }
}
/** The same, a stretch at a step, for when the picture must not wait. */
export function* layingLines(net: Network, states: readonly StretchState[]): Generator<void, Layout> {
  const kit: Kit = kitFor(NOWHERE, 1921, false);
  const bodies: Solid[] = [];
  for (const def of net.map.stretches) {
    yield;
    const state = states.find((s) => s.id === def.id);
    const tracks = state?.tracks ?? def.tracks;
    const loops = tracks === 1 ? loopsAt(state?.loops ?? def.loops) : [];
    const line = net.lines[def.id] as Flat[];
    const length = new Way(line).length;
    const opens = net.opens(def.id);
    const g = new Solid();
    bodies.push(g);
    const at = line.map((_, i) => (i / (line.length - 1)) * length);
    const keep = (i: number): number => keeping(at[i] as number, length, tracks, opens);
    const loop = (i: number): number => Math.max(0, ...loops.map((l) => { const t = Math.min(1, Math.max(0, (LOOP / 2 + EASE - Math.abs((at[i] as number) - l * length)) / EASE)); return GAP * t * t * (3 - 2 * t); }));
    // Where a bank is washed out the bed is gone, and the rails end a little past its edge.
    const gone = state?.damage ? length * lowPlace(state.loops) : -1e6;
    const lost = (i: number, by: number): boolean => Math.abs((at[i] as number) - gone) < by;
    let begin = 0;
    for (let i = 0; i <= line.length; i += 1) {
      if (i < line.length && !lost(i, BREACH)) continue;
      const from = begin;
      begin = i + 1;
      if (i - from < 2) continue;
      wideBed(g, line.slice(from, i), (k) => -keep(k + from), (k) => Math.max(keep(k + from), loop(k + from)));
      // The torn end slides into the water.
      for (const [end, on] of [[from, -1], [i - 1, 1]] as const) {
        if (!lost(end, BREACH + 26)) continue;
        const p = line[end] as Flat;
        const q = line[end - on] as Flat;
        const l = Math.hypot(p.x - q.x, p.z - q.z) || 1;
        const [hx, hz] = [(p.x - q.x) / l, (p.z - q.z) / l];
        const spot = (along: number, side: number, y: number): [number, number, number] => [p.x + hx * along - hz * side, y, p.z + hz * along + hx * side];
        g.paint('#6f5338', 'soil');
        for (const [a, b] of [[-7, -2.4], [-2.4, 1.2], [1.2, 6.5]] as const) {
          const [ya, yb] = [Math.abs(a) > 5 ? 0.2 : TRACK_Y, Math.abs(b) > 5 ? 0.2 : TRACK_Y];
          const [ra, rb] = [6 + 3 * Math.abs(Math.sin(end + a)), 6 + 3 * Math.abs(Math.sin(end + b))];
          const four = [spot(0, a, ya), spot(0, b, yb), spot(rb, b, -0.05), spot(ra, a, -0.05)] as const;
          g.quad(four[0], four[1], four[2], four[3]);
        }
      }
    }
    // Where the two tracks have run together one is drawn, not two on one spot.
    const part = (off: (i: number) => number, shown: (i: number) => boolean): void => {
      const all = shifted(line, (_, i) => off(i));
      let run: Flat[] = [];
      for (let i = 0; i <= all.length; i += 1) { if (i < all.length && shown(i) && !lost(i, BREACH - 14)) run.push(all[i] as Flat); else { if (run.length > 1) track(kit, run); run = []; } }
    };
    part((i) => -keep(i), () => true);
    part(keep, (i) => keep(i) > 0.02);
    if (loops.length > 0) part(loop, (i) => loop(i) > 0.02);
    const low = gone > 0 ? new Way(line).at(gone, { x: 0, z: 0 }) : null;
    const adrift = (p: Flat): boolean => low !== null && Math.hypot(p.x - low.x, p.z - low.z) < BREACH;
    // Masts on the left; on both sides where there are two tracks all the way.
    wire(kit, shifted(line, (_, i) => -keep(i)), -3.1, 0, adrift);
    if (tracks === 2) wire(kit, shifted(line, (_, i) => keep(i)), 3.1, 0, adrift);
    // Marks at the ends of a loop: it is a loop for whoever looks from the air as well.
    for (const l of loops) for (const s of [-1, 1]) { const i = Math.round(Math.min(line.length - 2, Math.max(1, ((l * length + s * (LOOP / 2 + EASE)) / length) * (line.length - 1)))); const p = line[i] as Flat; kit.put('rail.cabin', { x: p.x + 14, z: p.z + 14, turn: turnAlong(p, line[i + 1] as Flat) }); }
  }
  return { stands: kit.stands, bodies, water: [], ponds: [], parcels: { near: [], far: [] }, spans: kit.spans, puffs: [], map: kit.map };
}
export { TRACK_Y };
