// Where everything stands on the Plain's ground. The letters of the rows say
// what each hundred metres is; this file says what that looks like. It gives
// plain lists: what stands where, the long bodies, the wires, the dust. What
// lies on ground that can be built on carries its cell, so that it makes way.
import type { GroundDef } from '../../shared/works';
import { chance, hash2 } from '../chance';
import { LIVERY } from '../models/machines';
import { sweep, type Strip } from '../models/landmarks';
import { kitFor, PLATFORM_Y, roadway, TRACK_Y, type Layout } from '../lay';
import { WASHES } from '../models/village';
import { GAP, type Network } from '../network';
import { blocksOf, type Flat, type Rect } from '../place';
import { track, wideBed } from '../rails';
import { Solid } from '../solid';
import { worksOf } from '../season';
import { harvesting, parcelsOf, type Parcel } from './parcels';

/** How far the country is drawn out past the ground. */
const OUT = 4600;
const CROSSING = 950;

export function layPlain(ground: GroundDef, net: Network): Layout {
  const { rnd, ox, oz, W, D, stands, spans, puffs, towns, map, put, cellOf, area, tree, person, walker, drive, settle, taken } = kitFor(ground, 1905);
  // Everything below is measured in metres from the north-west corner of the ground.

  // ------------------------------------------------------------ fields

  const [canalZ, lineZ, roadZ] = [250, 950, 1372];
  const country: Rect[] = [];
  for (const [z0, z1] of [[-OUT, 200], [300, 912], [990, 1352], [1392, D + OUT]] as const) for (const [x0, x1] of [[-OUT, 0], [W, W + OUT]] as const) country.push(area(x0, z0, x1, z1));
  country.push(area(0, -OUT, W, 0), area(0, D, 1440, D + OUT), area(1460, D, W, D + OUT));
  // A road or a line needs a tenth of its hundred metres; the rest of them is under crops like the land beside it.
  const beside = [area(900, 304, 939, 906), area(961, 304, 998, 906), area(4, 1304, 900, 1354), area(1404, 1706, 1439, 1998), area(1461, 1706, 1498, 1998), area(0, 902, 900, 934), area(1000, 902, 2820, 934), area(2905, 1304, W, 1354)];
  const parcels = parcelsOf([...blocksOf(ground, 'field'), ...beside], country, 47);
  // Three combines are out. Each has cut part of a large parcel of ripe wheat.
  const wanted: [number, number, number][] = [[1520, 640, 0.42], [640, 700, 0.3], [2380, 520, 0.6]];
  for (const [x, z, share] of wanted) {
    const best = parcels.near.filter((p) => (p.x1 - p.x0) * (p.z1 - p.z0) > 4500).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - ox - x, (a.z0 + a.z1) / 2 - oz - z) - Math.hypot((b.x0 + b.x1) / 2 - ox - x, (b.z0 + b.z1) / 2 - oz - z))[0];
    if (!best) continue;
    // Theirs are among the last fields to be cut.
    best.own = 200 / 255;
    const time = [0, worksOf(best.own).cut + 0.03] as const;
    const [cut, stand] = harvesting(best, share);
    parcels.near.splice(parcels.near.indexOf(best), 1, cut, stand);
    const alongX = best.drilled === 'x';
    const sx = alongX ? stand.x0 + 6 : stand.x0 + 1.9;
    const sz = alongX ? stand.z0 + 1.9 : stand.z0 + 6;
    const way = (alongX ? stand.x1 - stand.x0 : stand.z1 - stand.z0) - 12;
    const turn = alongX ? -90 : 0;
    const own = rnd.next();
    put('machine.combine', { x: sx - ox, z: sz - oz, turn, colour: rnd.of(['#b3231d', '#2f6d4f']), walk: [way, 1.3, own, 0], when: time });
    puffs.push({ when: time, x: sx, y: 1.6, z: sz, way: [alongX ? Math.PI / 2 : 0, way, 1.3, own], life: 14, size: 15, rise: 0.35, thick: 0.34, ink: [0.62, 0.47, 0.29], many: 26 });
    const side = 9;
    put('machine.parkedTrolley', { x: (alongX ? stand.x0 + way * 0.7 : stand.x0 - side) - ox, z: (alongX ? stand.z0 - side : stand.z0 + way * 0.7) - oz, turn: turn + 180, y: 0.1, colour: rnd.of(LIVERY), when: time });
  }
  // The fields at the edge of the road are still cut by hand: a line of women with sickles.
  const byHand = parcels.near.filter((p) => p.crop === 'wheat' && p.z0 - oz > 1690).slice(0, 5);
  for (const p of byHand) {
    const time = [0, worksOf(p.own).cut + 0.03] as const;
    for (let i = 0; i < 7; i += 1) person(i % 3 === 0 ? 'manWorks' : 'womanBends', p.x0 - ox + 6 + i * 2.6, p.z1 - oz + 0.7, 180 + rnd.span(-20, 20), { y: 0.1, walk: [0, rnd.span(1.6, 2.4), rnd.next(), 0], when: time });
  }
  seasons(parcels.near.filter((p) => p.crop !== 'fodder' && p.crop !== 'cane' && !byHand.includes(p)));

  /** The work of the other seasons, on fields near the village and the mandi: planting out in the rains, reaping, sowing, hoeing the young wheat. */
  function seasons(all: readonly Parcel[]): void {
    const own = chance(1925);
    const near = all.filter((p) => (p.x1 - p.x0) * (p.z1 - p.z0) > 2400).map((p) => ({ p, d: Math.min(Math.hypot((p.x0 + p.x1) / 2 - ox - 1300, (p.z0 + p.z1) / 2 - oz - 1300), Math.hypot((p.x0 + p.x1) / 2 - ox - 1520, (p.z0 + p.z1) / 2 - oz - 640)) })).sort((a, b) => a.d - b.d).slice(0, 34).map(({ p }) => p);
    near.forEach((p, i) => {
      const w = worksOf(p.own);
      const [wide, long] = p.drilled === 'x' ? [p.z1 - p.z0, p.x1 - p.x0] : [p.x1 - p.x0, p.z1 - p.z0];
      /** A place so far across the drills and so far along them. */
      const at = (across: number, on: number): { x: number; z: number } => (p.drilled === 'x' ? { x: p.x0 - ox + on, z: p.z0 - oz + across } : { x: p.x0 - ox + across, z: p.z0 - oz + on });
      const along = p.drilled === 'x' ? -90 : 0;
      // A line of people going backwards over the field, seedlings or seed in hand; most of them have come from Bihar for it.
      const planting = [w.plant - 0.07, w.plant + 0.09] as const;
      for (let k = 0; k < 8; k += 1) person(k % 3 === 0 ? 'manWorks' : 'womanBends', at(wide * 0.5, long * 0.28 + k * 2.3).x + own.span(-0.5, 0.5), at(wide * 0.5, long * 0.28 + k * 2.3).z + own.span(-0.5, 0.5), along + 90 + own.span(-16, 16), { y: 0.02, walk: [0, own.span(1.4, 2.2), own.next(), 0], when: planting });
      const drives = (key: 'machine.combine' | 'machine.seedDrill', when: readonly [number, number], speed: number, colour: string, thick: number): void => {
        const spot = at(wide * 0.5, 7);
        const share = own.next();
        put(key, { ...spot, turn: along, colour, walk: [long - 14, speed, share, 0], when });
        puffs.push({ when, x: spot.x + ox, y: 1.2, z: spot.z + oz, way: [p.drilled === 'x' ? Math.PI / 2 : 0, long - 14, speed, share], life: 9, size: 9, rise: 0.3, thick, ink: [0.6, 0.46, 0.3], many: 14 });
      };
      if (i % 4 === 1) drives('machine.combine', [w.reap - 0.05, w.reap + 0.07], 1.4, '#2f6d4f', 0.26);
      if (i % 2 === 0) drives('machine.seedDrill', [w.sow - 0.03, w.sow + 0.12], 1.9, own.of(LIVERY), 0.24);
      if (i % 3 === 0) for (let k = 0; k < 5; k += 1) { const q = at(wide * own.span(0.35, 0.6), long * 0.4 + k * 4 + own.span(-1, 1)); person(k % 2 === 0 ? 'manWorks' : 'womanBends', q.x, q.z, own.span(0, 360), { y: 0.03, walk: [0, own.span(1.2, 1.9), own.next(), 0], when: [3.05, 3.85] }); }
    });
  }

  // Tube wells with their few trees, and rows of poplar and eucalyptus along the bunds.
  for (const p of [...parcels.near, ...parcels.far]) {
    const x0 = p.x0 - ox;
    const z0 = p.z0 - oz;
    const w = p.x1 - p.x0;
    const d = p.z1 - p.z0;
    const away = Math.max(0, -x0, x0 - W, -z0, z0 - D);
    const r = rnd.next();
    if (r < 0.06 && away < 1800) {
      put('yard.tubeWell', { x: x0 + 4, z: z0 + 3, turn: rnd.of([0, 90, 180, 270]) });
      map.disc(x0 + ox + 4, z0 + oz + 3, 5, 'trodden', 0.7);
      for (let i = 0; i < 3; i += 1) tree(rnd.of(['neem', 'shisham', 'kikar']), x0 + 4 + rnd.span(-9, 9), z0 + 3 + rnd.of([-7, 7]) + rnd.span(-2, 2));
    } else if (r < 0.15 && away < 2600) {
      const kind = rnd.of(['poplar', 'poplar', 'eucalyptus'] as const);
      const step = kind === 'poplar' ? 5.2 : 8;
      const rows = away === 0 && rnd.odds(0.3) ? 2 : 1;
      for (let q = 0; q < rows; q += 1) for (let t = 3; t < (w > d ? w : d) - 2; t += step) tree(kind, w > d ? x0 + t : x0 - 0.6 + q * 4, w > d ? z0 - 0.6 + q * 4 : z0 + t, 0.9);
    } else if (r < 0.3) {
      tree(rnd.of(['kikar', 'neem', 'shisham', 'kikar']), x0 + rnd.next() * w, z0 - 0.6);
    } else if (r < 0.4 && away === 0) {
      tree('bush', x0 - 0.5, z0 + rnd.next() * d);
    }
  }
  // Far groves and villages stand as dark bars in the haze.
  for (let i = 0; i < 26; i += 1) {
    const a = rnd.next() * Math.PI * 2;
    const r = rnd.span(2700, 5200);
    const [cx, cz] = [W / 2 + Math.cos(a) * r, D / 2 + Math.sin(a) * r * 0.85];
    if (Math.abs(cz - canalZ) < 160 || Math.abs(cz - lineZ) < 160 || Math.abs(cz - roadZ) < 160) continue;
    if (i % 2 === 0) towns.push({ x: cx + ox, z: cz + oz, r: 90 });
    for (let k = 0; k < 34; k += 1) tree(rnd.of(['neem', 'shisham', 'eucalyptus']), cx + rnd.span(-150, 150), cz + rnd.span(-70, 70), 1.1);
    if (i % 2 === 0) for (let k = 0; k < 26; k += 1) put(rnd.of(['house.farmA', 'house.farmB', 'house.farmD']), { x: cx + rnd.span(-130, 130), z: cz + rnd.span(-55, 55), turn: rnd.of([0, 180]), colour: rnd.of(WASHES) });
    if (i % 4 === 0) put('mark.waterTank', { x: cx, z: cz });
  }
  put('mark.kiln', { x: 2520, z: -520 });
  puffs.push({ x: ox + 2520, y: 35, z: oz - 520, life: 46, size: 62, rise: 1.25, thick: 0.3, ink: [0.33, 0.29, 0.26], many: 30 });
  put('mark.kiln', { x: -1150, z: 640 });
  puffs.push({ x: ox - 1150, y: 35, z: oz + 640, life: 46, size: 58, rise: 1.2, thick: 0.26, ink: [0.33, 0.29, 0.26], many: 26 });

  // ------------------------------------------------------------ long bodies

  const west = ox - OUT;
  const east = ox + W + OUT;
  const banks: readonly Strip[] = [
    { from: [47, 0], to: [38, 2.5], colour: '#8f7f42', surface: 'grass' }, { from: [38, 2.5], to: [30, 2.55], colour: '#c09a6a', surface: 'soil' },
    { from: [30, 2.55], to: [22.4, 0.6], colour: '#a87e66', surface: 'terrace', open: 0.85 }, { from: [22.4, 0.6], to: [21, 0.2], colour: '#5c4c3c', surface: 'terrace', open: 0.6 },
    { from: [-21, 0.2], to: [-22.4, 0.6], colour: '#5c4c3c', surface: 'terrace', open: 0.6 }, { from: [-22.4, 0.6], to: [-30, 2.55], colour: '#a87e66', surface: 'terrace', open: 0.85 },
    { from: [-30, 2.55], to: [-38, 2.5], colour: '#c09a6a', surface: 'soil' }, { from: [-38, 2.5], to: [-47, 0], colour: '#8f7f42', surface: 'grass' },
  ];
  const bodies = [new Solid(), new Solid(), new Solid(), new Solid()];
  const [canal, rail, road, yard] = bodies as [Solid, Solid, Solid, Solid];
  sweep(canal, 'x', west, east, oz + canalZ, banks, 40, 0);
  // The branch that waters this side: narrower, brick lined, down to the railway.
  const branchX = 2850;
  sweep(canal, 'z', oz + 290, oz + 896, ox + branchX, [
    { from: [19, 0], to: [13, 1.9], colour: '#8f7f42', surface: 'grass' }, { from: [13, 1.9], to: [9.5, 1.95], colour: '#c09a6a', surface: 'soil' }, { from: [9.5, 1.95], to: [6.2, 0.4], colour: '#a87e66', surface: 'terrace', open: 0.8 },
    { from: [-6.2, 0.4], to: [-9.5, 1.95], colour: '#a87e66', surface: 'terrace', open: 0.8 }, { from: [-9.5, 1.95], to: [-13, 1.9], colour: '#c09a6a', surface: 'soil' }, { from: [-13, 1.9], to: [-19, 0], colour: '#8f7f42', surface: 'grass' },
  ], 40);
  canal.paint('#a87e66', 'terrace').box(ox + branchX - 19, 0, oz + 894, ox + branchX + 19, 2.2, oz + 899);
  put('mark.regulator', { x: branchX, z: 292 });
  put('mark.bridge', { x: CROSSING, z: canalZ });
  const water: Layout['water'] = [
    { x0: west, x1: east, z0: oz + canalZ - 24, z1: oz + canalZ + 24, y: 1.15, way: 'x' },
    { x0: ox + branchX - 8, x1: ox + branchX + 8, z0: oz + 296, z1: oz + 895, y: 0.95, way: 'z' },
  ];
  for (const side of [-1, 1]) {
    for (let x = -1500; x < W + 1500; x += 9.5) {
      if (Math.abs(x - CROSSING) < 14 || (side > 0 && Math.abs(x - branchX) < 24)) continue;
      const inside = x > 0 && x < W;
      if (rnd.odds(0.86)) tree(hash2(Math.floor(x / 220), side, 3) < 0.62 ? 'eucalyptus' : 'shisham', x + rnd.span(-2, 2), canalZ + side * (41 + rnd.span(-1.5, 1.5)), 1.08);
      if (inside && rnd.odds(0.3)) tree('bush', x, canalZ + side * rnd.span(43, 48));
    }
  }
  for (let z = 330; z < 890; z += 13) for (const side of [-1, 1]) if (rnd.odds(0.55)) tree(rnd.of(['shisham', 'kikar', 'eucalyptus']), branchX + side * 15.5, z);
  for (let i = 0; i < 7; i += 1) walker(rnd.of(['manWalks', 'womanWalks', 'womanBundle']), 200 + i * 420, canalZ + 34, 480 + i * 420, canalZ + 34, 1.2, 2.55);

  // The railway: one track on its bank, the wire over it.
  sweep(rail, 'x', ox, ox + W, oz + lineZ, [
    { from: [9, 0], to: [4.4, 0.42], colour: '#8d7c4a', surface: 'grass' }, { from: [4.4, 0.42], to: [2.1, TRACK_Y], colour: '#8a7f76', surface: 'ballast' }, { from: [2.1, TRACK_Y], to: [-2.1, TRACK_Y], colour: '#857a70', surface: 'ballast' },
    { from: [-2.1, TRACK_Y], to: [-4.4, 0.42], colour: '#8a7f76', surface: 'ballast' }, { from: [-4.4, 0.42], to: [-9, 0], colour: '#8d7c4a', surface: 'grass' },
  ], 40);
  for (let x = 0; x < W; x += 12) put('mark.track', { x: x + 6, y: TRACK_Y, z: lineZ });
  // Three spare tracks on the side of the fields, where trains wait and are made up.
  const gate = net.gates(ground).find((g) => Math.abs(g.x - ox - W) < 1);
  if (gate) {
    const spare = [1, 2, 3].map((k) => net.berthLine(ground, gate, -GAP * k, null, 0));
    const outer = spare[2] as Flat[];
    wideBed(rail, outer, (i) => (outer[i] as Flat).z - oz - lineZ, () => 0);
    for (const t of spare) track({ put, ox, oz }, t);
  }
  const pitch = 54;
  let wasMast: number | null = null;
  for (let x = 27; x < W; x += pitch) {
    if (Math.abs(x - CROSSING) < 8) continue;
    // In the yard the masts stand between the tracks.
    put('mark.railMast', { x, y: 0.4, z: lineZ - (x > 990 && x < 2160 ? GAP / 2 : 3.1) });
    if (wasMast !== null) {
      spans.push({ from: [ox + wasMast, 7.3, oz + lineZ], to: [ox + x, 7.3, oz + lineZ], sag: 0.75, r: 0.011 });
      spans.push({ from: [ox + wasMast, 6.05, oz + lineZ], to: [ox + x, 6.05, oz + lineZ], sag: 0.04, r: 0.011 });
    }
    wasMast = x;
  }
  put('mark.signal', { x: 905, z: lineZ + 4.6, turn: 90 });
  put('mark.signal', { x: 2262, z: lineZ - 4.6, turn: -90 });

  // The platform, with the station at its west end; the rest is for goods.
  // In pieces of a hundred metres, since a siding that is laid later has to cross it.
  for (let x = 1000; x < 2000; x += 100) put('rail.platform', { x: x + 50, z: lineZ + 1.75, turn: 180, size: [1, 1, 1.8] });
  yard.paint('#b3aa9a', 'concrete').box(ox + 1000, 0, oz + 966, ox + 1150, PLATFORM_Y - 0.01, oz + 984);
  put('mark.station', { x: 1076, y: PLATFORM_Y - 1.1, z: 969 });
  for (const x of [1024, 1132, 1960]) { put('mark.stationBoard', { x, y: PLATFORM_Y, z: 962 }); put('mark.boardPosts', { x, y: PLATFORM_Y, z: 962 }); }
  for (let x = 1165; x < 1980; x += 7) {
    if (rnd.odds(0.62)) put('mandi.sackPile', { x, y: PLATFORM_Y, z: 961.5 + rnd.span(-0.6, 0.6), turn: rnd.span(-4, 4) });
    if (rnd.odds(0.35)) person(rnd.of(['manWorks', 'womanWorks']), x + 3.4, 957 + rnd.span(0, 7), rnd.span(0, 360), { y: PLATFORM_Y, walk: [0, rnd.span(0.8, 1.6), rnd.next(), 0] });
  }
  // Ramps from the yard up to the platform; loaders go up one after another.
  for (const x of [1240, 1420, 1600, 1780]) {
    put('mark.ramp', { x, z: 968 });
    for (let i = 0; i < 7; i += 1) walker('loader', x + rnd.span(-3, 3) + 2, 1024 + rnd.span(0, 30), x + rnd.span(-3, 3), 990, 1.05);
    for (let i = 0; i < 4; i += 1) walker('loader', x - 26 + i * 12, 958.5 + rnd.span(0, 2), x + 4 + i * 12, 957 + rnd.span(0, 3), 1.0, PLATFORM_Y);
  }
  for (let i = 0; i < 9; i += 1) person(rnd.of(['sits', 'manWalks', 'womanWalks']), 1040 + i * 9 + rnd.span(-2, 2), 958 + rnd.span(0, 3), rnd.of([180, 170, 200]), { y: PLATFORM_Y });

  // The road from the west to the town and on; and the ones that cross it.
  const tar = '#6d665e';
  sweep(road, 'x', west, east, oz + roadZ, roadway(4.6, 0.1), 11, 0.32);
  sweep(road, 'z', oz + 313, oz + lineZ - 6, ox + CROSSING, roadway(3.3, 0.1), 11, 0.28);
  sweep(road, 'z', oz + roadZ + 4, oz + D + OUT, ox + 1450, roadway(3.4, 0.11), 11, 0.28);
  sweep(road, 'z', oz - OUT, oz + 187, ox + CROSSING, roadway(3, 0.1), 11, 0.3);
  road.paint(tar, 'asphalt').box(ox + CROSSING - 4, 0, oz + lineZ - 9, ox + CROSSING + 4, TRACK_Y + 0.22, oz + lineZ + 9);
  for (const s of [-1, 1]) {
    road.quad([ox + CROSSING - 4, 0.1, oz + lineZ + 9 * s + (s > 0 ? 9 : 0)], [ox + CROSSING + 4, 0.1, oz + lineZ + 9 * s + (s > 0 ? 9 : 0)], [ox + CROSSING + 4, TRACK_Y + 0.22, oz + lineZ + (s > 0 ? 9 : -18)], [ox + CROSSING - 4, TRACK_Y + 0.22, oz + lineZ + (s > 0 ? 9 : -18)]);
    put('mark.barrier', { x: CROSSING + s * 5, z: lineZ + s * 11, turn: s > 0 ? 180 : 0 });
  }
  put('mark.keepersHut', { x: CROSSING - 12, z: lineZ + 16 });
  map.path([[ox + CROSSING, oz + 960], [ox + CROSSING - 4, oz + 1120], [ox + CROSSING + 6, oz + 1370]], 7, 'trodden', 1).path([[ox + CROSSING, oz + 960], [ox + CROSSING - 4, oz + 1120], [ox + CROSSING + 6, oz + 1370]], 8, 'green', 0);
  for (let x = -1700; x < W + 1700; x += 13) {
    for (const s of [-1, 1]) {
      if (x > 990 && x < 2920 && s < 0) continue;
      if ((x > 2440 && x < 2790 && s > 0) || Math.abs(x - 1450) < 14 || Math.abs(x - CROSSING) < 9) continue;
      if (rnd.odds(0.72)) tree(hash2(Math.floor(x / 160), s, 9) < 0.55 ? 'shisham' : rnd.of(['neem', 'eucalyptus', 'kikar']), x + rnd.span(-2.5, 2.5), roadZ + s * rnd.span(10, 12.5));
    }
  }
  for (let z = 330; z < 900; z += 15) for (const s of [-1, 1]) if (rnd.odds(0.6)) tree(rnd.of(['shisham', 'neem', 'kikar']), CROSSING + s * 8, z + rnd.span(-3, 3));
  for (let z = 1420; z < D + 900; z += 16) for (const s of [-1, 1]) if (rnd.odds(0.5)) tree(rnd.of(['shisham', 'neem', 'kikar', 'eucalyptus']), 1450 + s * 8, z + rnd.span(-3, 3));
  // What drives and walks on it.
  for (let i = 0; i < 11; i += 1) drive(rnd.odds(0.75) ? 'machine.grainTrolley' : 'machine.sackTrolley', -1500, roadZ + (i % 2 === 0 ? 2.1 : -2.1), 1436, roadZ + (i % 2 === 0 ? 2.1 : -2.1), 5.2, i / 11 + rnd.span(0, 0.04));
  for (let i = 0; i < 6; i += 1) drive('machine.grainTrolley', 1470, roadZ + (i % 2 === 0 ? 2.1 : -2.1), W + 1400, roadZ + (i % 2 === 0 ? 2.1 : -2.1), 5.2, i / 6);
  for (let i = 0; i < 3; i += 1) drive('machine.grainTrolley', CROSSING + 1.6, 340, CROSSING + 1.6, 900, 4.6, i / 3 + 0.1);
  for (let i = 0; i < 4; i += 1) drive('machine.grainTrolley', 1450, D + 1200, 1450, roadZ + 12, 4.8, i / 4 + 0.05);
  drive('machine.bullockCart', 300, roadZ + 3.2, 1300, roadZ + 3.2, 1.1, 0.33);
  drive('machine.bullockCart', 1452, 1960, 1452, 1420, 1.1, 0.7);
  for (let i = 0; i < 26; i += 1) { const x = rnd.span(100, 2900); walker(rnd.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), x, roadZ + rnd.of([-6.4, 6.4]), x + rnd.span(60, 260), roadZ + rnd.of([-6.4, 6.4])); }

  // Poles along the road, and the towers of the grid across the fields.
  let last: number | null = null;
  for (let x = -1200; x < W + 1200; x += 44) {
    put('mark.pole', { x, z: roadZ + 8.2, turn: 90 });
    if (last !== null) for (const o of [-0.8, 0, 0.8]) spans.push({ from: [ox + last, 8.08, oz + roadZ + 8.2 + o], to: [ox + x, 8.08, oz + roadZ + 8.2 + o], sag: 0.55, r: 0.008 });
    last = x;
  }
  const line = (i: number): readonly [number, number] => [-1700 + i * 290, 720 - i * 62];
  for (let i = 0; i < 26; i += 1) {
    const [x, z] = line(i);
    const turn = (Math.atan2(-62, 290) * 180) / Math.PI;
    put('mark.pylon', { x, z, turn: turn + 90 });
    if (i === 0) continue;
    const [px, pz] = line(i - 1);
    const a = Math.atan2(-62, 290);
    for (const y of [21.4, 25.4, 29.4]) for (const s of [-4.5, 4.5]) spans.push({ from: [ox + px - Math.sin(a) * s, y, oz + pz + Math.cos(a) * s], to: [ox + x - Math.sin(a) * s, y, oz + z + Math.cos(a) * s], sag: 6.5, r: 0.022 });
  }

  // ------------------------------------------------------------ the mandi

  yard.paint('#ab8770', 'paving');
  for (let x = 1000; x < 2200; x += 50) for (let z = 984; z < 1356; z += 31) yard.quad([x + ox, 0.05, z + 31 + oz], [x + 50 + ox, 0.05, z + 31 + oz], [x + 50 + ox, 0.05, z + oz], [x + ox, 0.05, z + oz], x, -z - 31);
  yard.paint('#b3aa9a', 'concrete').box(ox + 1000, 0, oz + 1355.4, ox + 1441, 0.22, oz + 1356).box(ox + 1459, 0, oz + 1355.4, ox + 2200, 0.22, oz + 1356);
  // Channels that carry off the rain, which give the yard its measure.
  yard.paint('#77705f', 'concrete', { open: 0.7 });
  for (const z of [1100, 1200, 1298]) yard.quad([ox + 1000, 0.062, oz + z + 0.2], [ox + 2200, 0.062, oz + z + 0.2], [ox + 2200, 0.062, oz + z - 0.2], [ox + 1000, 0.062, oz + z - 0.2]);
  for (let x = 1100; x < 2200; x += 100) if (x !== 1500) yard.quad([ox + x - 0.2, 0.062, oz + 1298], [ox + x + 0.2, 0.062, oz + 1298], [ox + x + 0.2, 0.062, oz + 985], [ox + x - 0.2, 0.062, oz + 985]);

  // The hall: twelve vaults west of the gate, with the mosaic on the end by the gate, where the morning finds it.
  for (let i = 0; i < 12; i += 1) put('mandi.vault', { x: 1290 + i * 9, y: 0.05, z: 1322 });
  put('mark.mosaicWall', { x: 1394.1, z: 1322, turn: -90 });
  put('mark.mosaic', { x: 1394.1, z: 1322, turn: -90 });
  for (let i = 0; i < 7; i += 1) put('mandi.vault', { x: 1530 + i * 9, y: 0.05, z: 1322 });
  put('mark.gate', { x: 1450, z: 1352 });
  put('mark.gateSign', { x: 1450, z: 1352 });
  for (let i = 0; i < 40; i += 1) {
    const x = 1012 + i * 5;
    if (x < 1262) put('mandi.office', { x, y: 0.05, z: 1345, colour: ['#a3121a', '#a3121a', '#3f6b66', '#a3121a', '#35506b'][i % 5] as string });
  }
  for (let i = 0; i < 44; i += 1) put('mandi.office', { x: 1622 + i * 5 + Math.floor(i / 15) * 12, y: 0.05, z: 1345, colour: ['#a3121a', '#3f6b66', '#a3121a', '#a3121a', '#b8642c'][i % 5] as string });
  for (let x = 1050; x < 2200; x += 150) put('mandi.mast', { x, z: 1100.8 });
  for (let x = 1125; x < 1800; x += 150) put('mandi.mast', { x, z: 1200.8 });
  put('mark.marketTower', { x: 2232, z: 1036 });
  for (const x of [1008, 1270, 1276, 1410, 1424, 1476, 1490, 1604, 1705, 1772, 1860, 1935, 2010]) tree('neem', x, 1361, 0.85);

  for (let cx = 10; cx < 22; cx += 1) {
    for (let cy = 10; cy < 13; cy += 1) {
      if (cx >= 18 && cy >= 11) continue;
      dressYard(cx, cy);
    }
  }
  function dressYard(cx: number, cy: number): void {
    const cell = cy * 1000 + cx;
    const [x0, z0] = [cx * 100, cy * 100];
    const lane = cx === 14;
    const kind = hash2(cx, cy, 21);
    // Three uses, as the day goes: wheat tipped and dressed, sacks filled and sewn, floor swept for the next.
    if (cy > 10 || kind < 0.2) {
      for (let i = 0; i < 8; i += 1) {
        if (lane && (i === 3 || i === 4)) continue;
        for (let j = 0; j < 9; j += 1) {
          const x = x0 + 7 + i * 12.4 + rnd.span(-0.6, 0.6);
          const z = z0 + 10 + j * 10 + rnd.span(-0.5, 0.5);
          // Whole patches are further on in the work than others.
          const stage = hash2(Math.floor((cx * 8 + i) / 3), Math.floor((cy * 9 + j) / 3), 77) * 0.7 + rnd.next() * 0.3;
          if (stage < 0.66) {
            const s = rnd.span(0.82, 1.08);
            put('mandi.heap', { x, z, y: 0.055, turn: rnd.span(-9, 9), size: [s, s * rnd.span(0.85, 1.15), s], cell });
            if (rnd.odds(0.3)) person(rnd.of(['manWorks', 'womanWorks', 'womanBends', 'manWorks']), x + rnd.span(-5, 5), z + rnd.of([-4.3, 4.4]), rnd.span(0, 360), { walk: [0, rnd.span(1.2, 2.6), rnd.next(), 0], cell });
          } else if (stage < 0.86) {
            const s = rnd.span(0.42, 0.7);
            put('mandi.heap', { x: x - 2, z, y: 0.055, turn: rnd.span(-20, 20), size: s, cell });
            put('mandi.sackRow', { x, z: z + 3.6, y: 0.06, turn: rnd.span(-3, 3), cell });
            put('mandi.sackRow', { x, z: z + 4.5, y: 0.06, turn: rnd.span(-3, 3), cell });
            if (rnd.odds(0.6)) put('mandi.scale', { x: x + 4.4, z: z - 0.6, y: 0.06, turn: rnd.span(-30, 30), cell });
            for (let k = 0; k < 4; k += 1) person(rnd.of(['manWorks', 'womanWorks', 'womanBends', 'manWalks']), x + rnd.span(-5, 5), z + rnd.span(1.6, 2.7), rnd.of([0, 180]) + rnd.span(-50, 50), { walk: [0, rnd.span(1.2, 2.6), rnd.next(), 0], cell });
          } else {
            for (let k = 0; k < 2; k += 1) put('mandi.sackPile', { x: x - 2.7 + k * 5.4, z: z + rnd.span(-0.4, 0.4), y: 0.06, turn: rnd.span(-4, 4), cell });
            if (rnd.odds(0.5)) walker('loader', x + rnd.span(-3, 3), z + 2.2, x + rnd.of([-22, 22]), z + 2.2 + rnd.span(-1, 1));
          }
        }
      }
    } else {
      // Along the line: sewn sacks in long ranks, waiting for wagons.
      for (let i = 0; i < 14; i += 1) {
        if (lane && i > 4 && i < 9) continue;
        for (let j = 0; j < 9; j += 1) {
          if (rnd.odds(hash2(Math.floor((cx * 14 + i) / 5), Math.floor(j / 3), 5) < 0.72 ? 0.93 : 0.08)) put('mandi.sackPile', { x: x0 + 5 + i * 6.7, z: z0 + 32 + j * 6.8, y: 0.06, turn: rnd.span(-2, 2), size: [1, rnd.span(0.9, 1.5), 1], cell });
          else if (rnd.odds(0.3)) person(rnd.of(['manWorks', 'womanWorks', 'manWalks', 'sits']), x0 + 5 + i * 6.7, z0 + 32 + j * 6.8, rnd.span(0, 360), { walk: [0, rnd.span(0.8, 1.6), rnd.next(), 0], cell });
        }
      }
    }
    for (let i = 0; i < 3; i += 1) if (rnd.odds(0.6)) put(rnd.odds(0.5) ? 'machine.grainTrolley' : 'machine.parkedTrolley', { x: x0 + 18 + i * 32 + (lane ? 16 : 0), z: z0 + 2.6, y: 0.06, turn: rnd.of([90, -90]) + rnd.span(-5, 5), colour: rnd.of(LIVERY), cell });
    for (let i = 0; i < 4; i += 1) walker(rnd.of(['loader', 'manWalks', 'womanWalks', 'loader']), x0 + rnd.span(4, 40), z0 + 2 + rnd.span(-1.5, 1.5), x0 + rnd.span(60, 98), z0 + 2 + rnd.span(-1.5, 1.5));
  }
  // By the gate they wait their turn to be weighed; covers lie out to dry.
  for (let i = 0; i < 9; i += 1) { put(rnd.odds(0.75) ? 'machine.grainTrolley' : 'machine.sackTrolley', { x: 1461 + (i % 2) * 5.2, z: 1338 - i * 5.6 - (i % 2) * 2.8, y: 0.06, turn: 180 + rnd.span(-3, 3), colour: rnd.of(LIVERY) }); if (i % 2 === 0) person(rnd.of(['sits', 'manWalks', 'manWalks']), 1458 + rnd.span(-1, 1), 1336 - i * 5.6, rnd.span(0, 360)); }
  put('mark.keepersHut', { x: 1440, z: 1334, y: 0.05, turn: -90 });
  for (const [x0, x1, z0, z1] of [[1404, 1436, 1304, 1326], [1482, 1520, 1304, 1344], [1012, 1270, 1303, 1328], [1604, 1790, 1303, 1328], [1804, 2180, 1303, 1328]] as const) {
    for (let x = x0; x < x1 - 8; x += 12.6) for (let z = z0; z < z1; z += 9) {
      const k = rnd.next();
      if (k < 0.34) put('mandi.spreadCover', { x: x + 6, z: z + 4, y: 0.06, turn: rnd.span(-6, 6) + (rnd.odds(0.5) ? 180 : 0), colour: rnd.of(['#3a6486', '#3a6486', '#41494d', '#8a8a72']) });
      else if (k < 0.5) put('mandi.heap', { x: x + 6, z: z + 4, y: 0.055, turn: rnd.span(-9, 9), size: rnd.span(0.6, 0.9) });
      else if (k < 0.72) for (let q = 0; q < 2; q += 1) put('mandi.sackPile', { x: x + 3.4 + q * 5.4, z: z + 4, y: 0.06, turn: rnd.span(-4, 4), size: [1, rnd.span(0.9, 1.5), 1] });
      else if (k < 0.84) put('machine.parkedTrolley', { x: x + 6, z: z + 4, y: 0.06, turn: rnd.span(0, 360), colour: rnd.of(LIVERY) });
      if (rnd.odds(0.4)) person(rnd.of(['manWorks', 'womanWorks', 'manWalks', 'womanWalks']), x + rnd.span(0, 12), z + rnd.span(-1, 0.5), rnd.span(0, 360), { walk: [0, rnd.span(0.8, 1.8), rnd.next(), 0] });
    }
  }
  for (let i = 0; i < 5; i += 1) drive('machine.grainTrolley', 1450 + (i % 2 === 0 ? 2 : -2), 1362, 1450 + (i % 2 === 0 ? 2 : -2), 1012, 3.2, i / 5);
  for (let i = 0; i < 24; i += 1) { put('yard.bed', { x: rnd.span(1292, 1392), y: 0.5, z: rnd.span(1311, 1333), turn: rnd.span(0, 180) }); if (i % 2 === 0) person('sits', rnd.span(1292, 1392), rnd.span(1311, 1333), rnd.span(0, 360), { y: 0.5 }); }
  for (let i = 0; i < 30; i += 1) { const x = rnd.span(1010, 2050); walker(rnd.of(['manWalks', 'womanWalks', 'loader']), x, 1353 + rnd.span(0, 4), x + rnd.span(20, 90), 1353 + rnd.span(0, 4)); }
  puffs.push({ x: ox + 1240, y: 1.4, z: oz + 1150, life: 12, size: 13, rise: 0.4, thick: 0.14, ink: [0.66, 0.52, 0.34], many: 6 }, { x: ox + 1650, y: 1.4, z: oz + 1230, life: 12, size: 13, rise: 0.4, thick: 0.15, ink: [0.66, 0.52, 0.34], many: 6 });
  puffs.push({ x: ox + 1360, y: 1.4, z: oz + 1260, life: 11, size: 12, rise: 0.4, thick: 0.13, ink: [0.66, 0.52, 0.34], many: 6 });

  // ------------------------------------------------------------ where people live

  // The village: seven hundred metres of it, with the tank, the gurdwara, and the pond at its edge.
  taken.push({ x0: 405, z0: 1528, x1: 432, z1: 1556 }, { x0: 560, z0: 1500, x1: 612, z1: 1540 }, { x0: 700, z0: 1700, x1: 805, z1: 1805 }, { x0: 250, z0: 1600, x1: 290, z1: 1634 });
  settle({ x0: 104, z0: 1404, x1: 796, z1: 1796 }, ['farmA', 'farmB', 'farmC', 'farmD', 'farmA', 'farmC'], 5.6, 22, 0.94, chance(61));
  put('mark.waterTank', { x: 418, z: 1542 });
  put('mark.gurdwara', { x: 582, z: 1520, turn: 0 });
  map.rect(area(560, 1500, 612, 1540), 'green', 0.3, 3);
  tree('pipal', 270, 1617);
  for (let i = 0; i < 7; i += 1) { put('yard.bed', { x: 262 + i * 2.6, z: 1622 + rnd.span(-3, 3), turn: rnd.span(0, 180) }); person('sits', 262 + i * 2.6, 1622 + rnd.span(-3, 3), rnd.span(0, 360)); }
  const pond = { x: 754, z: 1754, rx: 43, rz: 34 };
  map.disc(pond.x + ox, pond.z + oz, 38, 'wet', 0.9, 14).disc(pond.x + ox, pond.z + oz, 44, 'green', 0.2, 16);
  for (let i = 0; i < 9; i += 1) { const a = rnd.span(0, 6.28); put('yard.buffaloRests', { x: pond.x + Math.cos(a) * rnd.span(8, 30), z: pond.z + Math.sin(a) * rnd.span(6, 22), y: -0.35, turn: rnd.span(0, 360) }); }
  for (let i = 0; i < 13; i += 1) { const a = (i / 13) * Math.PI * 2; if (i % 4 !== 0) tree(rnd.of(['kikar', 'shisham', 'neem', 'bush']), pond.x + Math.cos(a) * 53, pond.z + Math.sin(a) * 44); }
  tree('pipal', 822, 1712, 0.9);

  // The labourers' quarter: smaller lots, older brick, the same care.
  taken.push({ x0: 2236, z0: 1572, x1: 2272, z1: 1602 });
  settle({ x0: 2104, z0: 1404, x1: 2396, z1: 1794 }, ['labourerA', 'labourerB', 'labourerA', 'labourerB', 'labourerB'], 4, 12.2, 0.93, chance(62));
  tree('pipal', 2254, 1587, 0.85);
  for (let i = 0; i < 9; i += 1) person(i % 2 === 0 ? 'sits' : 'womanWalks', 2244 + i * 2.4, 1592 + rnd.span(-2, 3), rnd.span(0, 360));

  // The town beside the market.
  taken.push({ x0: 2214, z0: 1018, x1: 2250, z1: 1054 });
  settle({ x0: 2208, z0: 1006, x1: 2896, z1: 1352 }, ['townA', 'townB', 'townC', 'townA', 'townB'], 8, 15, 0.97, chance(63));
  map.rect(area(2200, 1000, 2900, 1356), 'trodden', 0.75, 8);

  // The seed store across the road.
  for (let i = 0; i < 8; i += 1) put('mandi.office', { x: 2600 + i * 5, y: 0.05, z: 1391, turn: 180, colour: '#2f6d4f' });
  for (let i = 0; i < 4; i += 1) put('machine.parkedTrolley', { x: 2650 + i * 9, y: 0.05, z: 1390, turn: 90, colour: rnd.of(LIVERY) });

  // Open ground round the villages: ricks, fuel, cattle, paths that people made by walking.
  const rough: Rect[] = [{ x0: 810, z0: 1404, x1: 1436, z1: 1690 }, { x0: 1470, z0: 1404, x1: 2090, z1: 1690 }, { x0: 2404, z0: 1410, x1: 3190, z1: 1690 }, { x0: 10, z0: 1006, x1: 990, z1: 1350 }, { x0: 2910, z0: 1006, x1: 3190, z1: 1350 }, { x0: 0, z0: 1404, x1: 96, z1: 1690 }];
  for (const r of rough) {
    const wide = area(r.x0, r.z0, r.x1, r.z1);
    map.rect(wide, 'green', 0.5, 6);
    const many = ((r.x1 - r.x0) * (r.z1 - r.z0)) / 10000;
    const spot = (): [number, number] => [rnd.span(r.x0 + 6, r.x1 - 6), rnd.span(r.z0 + 6, r.z1 - 6)];
    const within = (x: number, z: number, by: number): boolean => x > r.x0 + by && x < r.x1 - by && z > r.z0 + by && z < r.z1 - by;
    // The land is not one brown: hollows hold the wet and stay green, rises are grazed to the dust.
    for (let i = 0; i < many * 1.3; i += 1) {
      const [x, z] = spot();
      const [value, size] = i % 5 < 3 ? [rnd.span(0.75, 1), rnd.span(16, 44)] : [rnd.span(0, 0.2), rnd.span(10, 26)];
      for (let k = 0; k < 4; k += 1) { const [px, pz, pr] = [x + rnd.span(-1, 1) * size * 1.3, z + rnd.span(-1, 1) * size * 0.8, size * rnd.span(0.4, 0.9)]; if (within(px, pz, pr * 0.6)) map.disc(px + ox, pz + oz, pr * 0.5, 'green', value, pr * 1.7); }
    }
    // Scrub comes in drifts, thick in the middle; between them a tree stands alone.
    for (let i = 0; i < many * 0.8; i += 1) {
      const [x, z] = spot();
      const [n, wideX, wideZ] = [5 + Math.floor(rnd.next() * 9), rnd.span(8, 30), rnd.span(5, 15)];
      const sort = rnd.of(['kikar', 'neem', 'shisham'] as const);
      for (let k = 0; k < n; k += 1) { const [px, pz] = [x + (rnd.next() + rnd.next() - 1) * wideX, z + (rnd.next() + rnd.next() - 1) * wideZ]; if (within(px, pz, 4)) { tree(rnd.odds(0.62) ? 'bush' : sort, px, pz, rnd.span(0.7, 1.35), cellOf(px, pz)); map.disc(px + ox, pz + oz, 3, 'green', 0.85, 6); } }
    }
    for (let i = 0; i < many * 0.5; i += 1) { const [x, z] = spot(); tree(rnd.of(['kikar', 'neem', 'shisham', 'kikar']), x, z, 1.05, cellOf(x, z)); }
    // Holdings lie together behind a hedge: fodder cut a little each day, a garden, fuel and straw by the gate.
    const gates: [number, number][] = [];
    for (let i = 0; i < Math.max(1, Math.round(many * 1.1)); i += 1) {
      const [x, z] = spot();
      const [nx, nz] = [1 + Math.floor(rnd.next() * 3), 3 + Math.floor(rnd.next() * 5)];
      const [w, d] = [nx * 47, nz * 11.4];
      if (!within(x, z, 8) || !within(x + w, z + d, 8)) continue;
      if (gates.some(([gx, gz]) => Math.abs(gx - x) < 155 && Math.abs(gz - z) < 82)) continue;
      gates.push([x - 5, z + d * 0.5]);
      const orchard = rnd.odds(0.3) ? Math.floor(rnd.next() * nx) : -1;
      for (let a = 0; a < nx; a += 1) {
        const kind = rnd.of(['yard.fodderStrip', 'yard.fodderStrip', 'yard.wheatStrip'] as const);
        if (a === orchard) { for (let k = 0; k < 7; k += 1) for (let q = 0; q < Math.floor(d / 6.4); q += 1) { const [px, pz] = [x + a * 47 + 3 + k * 6.4, z + 2 + q * 6.4]; tree('bush', px, pz, 1.9, cellOf(px, pz)); } continue; }
        for (let k = 0; k < nz; k += 1) {
          const [px, pz] = [x + a * 47 + 23, z + k * 11.4 + 5.5];
          if (rnd.odds(0.1)) continue;
          if (rnd.odds(0.14)) { for (const e of [-12, 12]) put('yard.garden', { x: px + e, z: pz, turn: rnd.span(-2, 2), size: [0.95, 1, 0.5], cell: cellOf(px + e, pz) }); continue; }
          put(rnd.odds(0.82) ? kind : 'yard.fodderStrip', { x: px, z: pz, turn: rnd.span(-0.6, 0.6), size: [rnd.span(0.96, 1.06), rnd.span(0.55, 1.25), 1], cell: cellOf(px, pz) });
        }
      }
      map.rect(area(x - 3, z - 2, x + w, z + d), 'green', 0.35, 7);
      for (const [hx0, hz0, hx1, hz1] of [[x - 3, z - 4, x + w + 3, z - 4], [x + w + 4, z - 4, x + w + 4, z + d + 3]] as const) {
        const n = Math.floor(Math.hypot(hx1 - hx0, hz1 - hz0) / 5.5);
        for (let k = 0; k <= n; k += 1) if (rnd.odds(0.72)) { const [px, pz] = [hx0 + ((hx1 - hx0) * k) / n + rnd.span(-1, 1), hz0 + ((hz1 - hz0) * k) / n + rnd.span(-1, 1)]; tree(rnd.odds(0.86) ? 'bush' : rnd.of(['kikar', 'shisham']), px, pz, rnd.span(0.8, 1.3), cellOf(px, pz)); }
      }
      for (let k = 0; k < 7; k += 1) { const [px, pz] = [x - 11 + rnd.span(-5, 4), z + d * rnd.span(0.1, 0.9)]; if (within(px, pz, 3)) { put(k % 3 !== 0 ? 'yard.fuelStack' : 'yard.strawRick', { x: px, z: pz, turn: rnd.span(0, 360), size: rnd.span(0.75, 1.1), cell: cellOf(px, pz) }); map.shade(px + ox, pz + oz, 4, 4, 0.5); } }
      map.disc(x - 10 + ox, z + d * 0.5 + oz, 10, 'trodden', 0.9, 9);
    }
    // The herd keeps together.
    for (let i = 0; i < many * 0.16; i += 1) { const [x, z] = spot(); for (let k = 0; k < 8; k += 1) { const [px, pz] = [x + (rnd.next() + rnd.next() - 1) * 24, z + (rnd.next() + rnd.next() - 1) * 15]; if (within(px, pz, 3)) put(rnd.odds(0.65) ? 'yard.buffalo' : 'yard.buffaloRests', { x: px, z: pz, turn: rnd.span(0, 360), size: rnd.span(0.8, 1.05), cell: cellOf(px, pz) }); } }
    // Paths go from gate to gate and out to the road. Feet do not keep to a line: they bow and wander a little.
    const stops: [number, number][] = [[r.x0 + 2, rnd.span(r.z0 + 20, r.z1 - 20)], ...gates.sort((a, b) => a[0] - b[0]), [r.x1 - 2, rnd.span(r.z0 + 20, r.z1 - 20)]];
    const tread = (ax: number, az: number, bx: number, bz: number, width: number): void => {
      const far = Math.hypot(bx - ax, bz - az);
      const mid: readonly [number, number] = [(ax + bx) / 2 + rnd.span(-0.2, 0.2) * far, (az + bz) / 2 + rnd.span(-0.16, 0.16) * far];
      const n = Math.max(6, Math.round(far / 14));
      const way: [number, number][] = [];
      for (let k = 0; k <= n; k += 1) { const t = k / n; const u = 1 - t; way.push([u * u * ax + 2 * u * t * mid[0] + t * t * bx + rnd.span(-1.6, 1.6) + ox, u * u * az + 2 * u * t * mid[1] + t * t * bz + rnd.span(-1.6, 1.6) + oz]); }
      map.path(way, width * 2.4, 'green', 0.1, 0.6).path(way, width, 'trodden', 1, 0.85);
      if (rnd.odds(0.6)) walker(rnd.of(['womanBundle', 'manWalks', 'womanWalks']), ax, az, mid[0], mid[1]);
    };
    for (let i = 1; i < stops.length; i += 1) { const [a, b] = [stops[i - 1] as [number, number], stops[i] as [number, number]]; tread(a[0], a[1], b[0], b[1], 3.4); }
    for (const [x, z] of gates) tread(x, z, Math.min(r.x1 - 3, Math.max(r.x0 + 3, x + rnd.span(-60, 60))), rnd.odds(0.5) ? r.z0 + 2 : r.z1 - 2, 2.6);
  }
  for (const [x, z] of [[800, 1455], [800, 1600], [2098, 1520], [1440, 1560], [1440, 1500]] as const) map.path([[ox + 796, oz + 1470], [ox + 1100, oz + 1500 + (x % 7) * 6], [ox + 1446, oz + z]], 4, 'trodden', 1, 0.8);
  // Common land: grazed short, with the herd on it. The landless families hold their share of it in strips.
  for (let i = 0; i < 5; i += 1) for (let k = 0; k < 4; k += 1) if (rnd.odds(0.86)) { const [x, z] = [1040 + i * 44, 1812 + k * 11.5]; put(rnd.odds(0.5) ? 'yard.wheatStrip' : 'yard.fodderStrip', { x, z, turn: 0, size: [1, rnd.span(0.8, 1.1), 1], cell: cellOf(x, z) }); }
  map.rect(area(806, 1706, 1396, 1894), 'green', 0.72, 5);
  for (let i = 0; i < 46; i += 1) { const [x, z] = [rnd.span(830, 1380), rnd.span(1715, 1885)]; put(rnd.odds(0.7) ? 'yard.buffalo' : 'yard.buffaloRests', { x, z, turn: rnd.span(0, 360), size: rnd.span(0.75, 1.05), cell: cellOf(x, z) }); }
  for (let i = 0; i < 34; i += 1) { const [x, z] = [rnd.span(830, 1380), rnd.span(1715, 1885)]; tree(rnd.of(['kikar', 'neem', 'bush', 'kikar', 'shisham']), x, z, 1, cellOf(x, z)); }

  const ponds = [{ x: pond.x + ox, z: pond.z + oz, rx: pond.rx, rz: pond.rz, y: 0.07 }];
  return { stands, bodies, water, ponds, parcels, spans, puffs, map, towns };
}
