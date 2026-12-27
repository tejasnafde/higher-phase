// Mumbai, as far as this scenario reaches: the docks on the harbour side, the
// line that ends there, old mills with their stacks, and most of the ground
// given to where people live: galleried blocks along the streets and the close
// lanes behind them, under blue sheets against the rain to come. People here
// are at work, or on their way there, or home.
import { chance } from '../chance';
import type { GroundDef } from '../../shared/works';
import { kitFor, PLATFORM_Y, type Layout } from '../lay';
import { sweep } from '../models/landmarks';
import type { Network } from '../network';
import { blocksOf, type Rect } from '../place';
import type { ModelKey } from '../registry';
import { layGround } from '../rails';
import { Solid } from '../solid';
import { avenue, pave, rough, traffic, villages } from './common';
import { parcelsOf } from '../plain/parcels';

const PLASTER = ['#c9bba0', '#b9a88c', '#c7a58c', '#a9b0a0', '#bfae8a', '#9fa8a8', '#c08f78'] as const;
/** Height of the sea under the quay. */
export const SEA = -1.7;

export function layHarbour(ground: GroundDef, net: Network, country: readonly Rect[]): Layout {
  const kit = kitFor(ground, 1946);
  const { rnd, ox, oz, D, put, person, walker, tree, puffs, map } = kit;
  const bodies = [new Solid(), new Solid(), new Solid(), new Solid(), new Solid()];
  const [rail, roads, yard, quay, shore] = bodies as [Solid, Solid, Solid, Solid, Solid];
  const parcels = parcelsOf([], country, 273);
  layGround(kit, rail, net, ground, { x: ox + 1950, z: oz + 1590 });
  villages(kit, [[-2600, -2600], [900, -3300], [3600, -2500], [-900, -4000], [5200, -3400]], 274);

  // The sea on three sides, for which the land leaves a hole.
  const water: Layout['water'] = [
    { x0: ox + 2600, x1: ox + 9000, z0: oz - 1500, z1: oz + 40000, y: SEA, way: 'z', sea: true },
    { x0: ox - 60000, x1: ox - 640, z0: oz - 1200, z1: oz + 40000, y: SEA, way: 'z', sea: true },
    { x0: ox - 640, x1: ox + 2600, z0: oz + D + 900, z1: oz + 40000, y: SEA, way: 'z', sea: true },
  ];
  // Rocks along the open shore.
  const rocks = (way: 'x' | 'z', a: number, b: number, at: number, out: 1 | -1): void => sweep(shore, way, a, b, at, (out === 1 ? [
    { from: [10, SEA - 1], to: [3, -0.6], colour: '#6d6358', surface: 'ballast', open: 0.7 }, { from: [3, -0.6], to: [-5, 0.35], colour: '#8a7d6c', surface: 'ballast' }, { from: [-5, 0.35], to: [-13, 0], colour: '#a08d74', surface: 'soil' },
  ] : [
    { from: [13, 0], to: [5, 0.35], colour: '#a08d74', surface: 'soil' }, { from: [5, 0.35], to: [-3, -0.6], colour: '#8a7d6c', surface: 'ballast' }, { from: [-3, -0.6], to: [-10, SEA - 1], colour: '#6d6358', surface: 'ballast', open: 0.7 },
  ]), 9, 2.2);
  // For a body along z, what is counted from its middle grows to the west.
  rocks('z', oz - 1500, oz + 396, ox + 2600, -1);
  rocks('z', oz + 1604, oz + D + 900, ox + 2600, -1);
  rocks('z', oz - 1200, oz + D + 900, ox - 640, 1);
  rocks('x', ox - 640, ox + 2600, oz + D + 900, 1);
  rocks('x', ox + 2600, ox + 9000, oz - 1500, 1);

  // The quay, its edge of stone, and the yard behind it.
  pave(kit, yard, 2004, 400, 2598, 1600, '#968a7a');
  quay.paint('#8c8071', 'concrete').box(ox + 2592, SEA - 3, oz + 396, ox + 2600, 0.3, oz + 1604, 'dw');
  quay.paint('#6b6258', 'brick', { open: 0.7 }).box(ox + 2599.8, SEA - 3, oz + 396, ox + 2600.25, -0.5, oz + 1604, 'dw');
  for (let z = 420; z < 1600; z += 24) quay.paint('#2a2725', 'plain').box(ox + 2600.2, -1.5, oz + z, ox + 2600.8, -0.2, oz + z + 2.4, 'w').paint('#3a3633', 'enamel').post(ox + 2597, 0.3, oz + z + 8, 0.35, 0.7, 8, 0.45);
  for (const x of [2574, 2583.2]) quay.paint('#4a4038', 'enamel').box(ox + x - 0.08, 0.05, oz + 404, ox + x + 0.08, 0.13, oz + 1596, '');
  const ships: [number, number][] = [[560, 180], [810, 180], [1390, 0]];
  for (const [z, turn] of ships) put('port.ship', { x: 2613.2, y: SEA, z, turn });
  put('port.ship', { x: 3900, y: SEA, z: 200, turn: 150 });
  put('port.ship', { x: 5200, y: SEA, z: 1500, turn: 20 });
  put('port.ship', { x: 3300, y: SEA, z: 3300, turn: 200 });
  for (const z of [500, 560, 625, 745, 800, 860, 1000, 1100, 1330, 1390, 1450, 1560]) { put('port.crane', { x: 2578.6, y: 0.1, z, turn: rnd.span(-14, 14), cell: kit.cellOf(2560, z) }); }
  // Behind the cranes a band of transit sheds, then stacks in the open, then the godowns, with lanes for lorries between.
  for (let cy = 4; cy < 16; cy += 1) {
    const z0 = cy * 100;
    const at = (x: number, z: number): number => kit.cellOf(x, z);
    for (let k = 0; k < 3; k += 1) {
      const z = z0 + 18 + k * 31;
      if (cy % 4 !== 1) put('port.shed', { x: 2528, y: 0.05, z, cell: at(2528, z) });
      if (cy % 3 !== 2) { put('port.shed', { x: 2214, y: 0.05, z, cell: at(2214, z) }); put('port.shed', { x: 2186.5, y: 0.05, z, cell: at(2186, z) }); }
    }
    // Between the sheds and the cranes lies what the docks have in store; building.ts puts it there from the state.
    for (let i = 0; i < 9; i += 1) { const [x, z] = [2392 + rnd.next() * 100, z0 + 9 + Math.floor(rnd.next() * 7) * 13 + 6.5]; person(rnd.of(['loader', 'manWorks', 'womanWorks']), x, z, rnd.span(0, 360), { walk: [0, rnd.span(1, 2.2), rnd.next(), 0] }); }
    for (let i = 0; i < 11; i += 1) if (rnd.odds(0.6)) { const z = z0 + 6 + i * 8.6; put(rnd.of(['works.lorrySacks', 'works.lorrySacks', 'works.lorrySteel']), { x: 2250, z, y: 0.05, turn: rnd.of([90, -90]), colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a', '#2f6d4f']), cell: at(2250, z) }); }
    for (let i = 0; i < 4; i += 1) if (rnd.odds(0.8)) { const z = z0 + 14 + i * 24; tree(rnd.of(['pipal', 'neem', 'neem', 'shisham']), 2150 + rnd.span(-2, 2), z, 0.95, at(2150, z)); }
    for (let i = 0; i < 6; i += 1) walker(rnd.of(['loader', 'loader', 'manWalks', 'womanWalks']), 2470 + rnd.span(0, 20), z0 + 8 + i * 15, 2566 + rnd.span(0, 8), z0 + 8 + i * 15 + rnd.span(-3, 3), 1.05);
  }
  // Bays marked on the paving and numbered by stripes, lamps over them, carts and boards left between.
  yard.paint('#d9cfb8', 'plaster');
  for (let z = 412; z < 1600; z += 52) for (const [x0, x1] of [[2384, 2508], [2062, 2140], [2280, 2350]] as const) for (let x = x0; x < x1; x += 31) yard.quad([ox + x, 0.14, oz + z + 0.22], [ox + Math.min(x1, x + 31), 0.14, oz + z + 0.22], [ox + Math.min(x1, x + 31), 0.14, oz + z - 0.22], [ox + x, 0.14, oz + z - 0.22]);
  for (const x of [2384, 2446, 2508, 2062, 2140, 2280, 2350]) for (let z = 412; z < 1580; z += 52) yard.quad([ox + x - 0.22, 0.14, oz + z + 52], [ox + x + 0.22, 0.14, oz + z + 52], [ox + x + 0.22, 0.14, oz + z], [ox + x - 0.22, 0.14, oz + z]);
  for (let z = 440; z < 1600; z += 104) for (const x of [2379, 2145]) put('mandi.mast', { x, z });
  for (let i = 0; i < 70; i += 1) { const [x, z] = [rnd.of([rnd.span(2540, 2570), rnd.span(2064, 2138), rnd.span(2284, 2346)]), rnd.span(420, 1580)]; put(rnd.of(['mandi.sackPile', 'works.coils', 'rail.railStack', 'site.masonry', 'mandi.sackPile']), { x, z, y: 0.06, turn: rnd.span(0, 180) }); }
  traffic(kit, 'z', 420, 1580, 2366, ['works.lorrySacks', 'works.lorrySteel'], 8, 275);
  puffs.push({ x: ox + 2613, y: 27, z: oz + 624, life: 22, size: 20, rise: 1.4, thick: 0.2, ink: [0.4, 0.38, 0.36], many: 14 });

  // The station at the end of the line, among the dockers' blocks.
  for (let z = 600; z < 1400; z += 100) put('rail.platform', { x: 1954.4, z: z + 50, turn: 90 });
  for (let z = 800; z < 1200; z += 20) put('rail.canopy', { x: 1954.4, z: z + 20, turn: 90 });
  for (const z of [640, 1360]) { put('mark.boardMumbai', { x: 1960, y: PLATFORM_Y, z, turn: 90 }); put('mark.boardPosts', { x: 1960, y: PLATFORM_Y, z, turn: 90 }); }
  put('rail.footbridge', { x: 1944, z: 980, turn: 90, size: [1, 1, 1.3] });
  for (let i = 0; i < 90; i += 1) person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks', 'manWalks']), 1956.5 + rnd.span(0, 5.5), rnd.span(610, 1390), rnd.span(0, 360), { y: PLATFORM_Y });
  put('rail.cabin', { x: 1912, z: 420, turn: 90 });

  // Streets.
  kit.road(roads, 'z', -1100, D + 800, 1450, 6);
  kit.road(roads, 'x', -560, 1900, 1050, 6);
  kit.road(roads, 'z', 1100, 1600, 1990, 3.6);
  avenue(kit, 'z', 10, D, 1450, 10.5, 276, 17, (t) => Math.abs(t - 1050) < 14);
  avenue(kit, 'x', 10, 1890, 1050, 10.5, 277, 17, (t) => Math.abs(t - 1450) < 14);
  traffic(kit, 'z', -600, D + 400, 1450, ['works.bus', 'works.bus', 'works.lorrySacks', 'works.lorrySteel'], 16, 278);
  traffic(kit, 'x', -400, 1890, 1050, ['works.bus', 'works.lorrySacks', 'works.bus'], 10, 279);

  // Homes: blocks along the streets, lanes behind them.
  const homes = (r: Rect, seed: number, tall: number): void => {
    const own = chance(seed);
    const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
    for (let z = r.z0 + 11; z < r.z1 - 6; z += 21.4) {
      for (let x = r.x0 + 14; x < r.x1 - 8; x += 27) {
        const [bx, bz] = [x + 5 * Math.sin(z / 63 + seed), z + 5 * Math.sin(x / 71 + seed)];
        // Whole neighbourhoods are of one sort: towers here, lanes there.
        const sort = 0.5 + 0.5 * Math.sin(x / 173 + seed * 1.7) * Math.cos(z / 141 + seed);
        const street = Math.abs(bx - 1450) < 40 || Math.abs(bz - 1050) < 34;
        if (street ? own.odds(0.82) : sort > 1 - tall) {
          const key: ModelKey = own.odds(street ? 0.75 : 0.5) ? own.of(['port.chawlA', 'port.chawlB']) : 'port.tower';
          const along = Math.abs(bx - 1450) < 40;
          put(key, { x: bx, z: bz, turn: along ? (bx < 1450 ? -90 : 90) : street ? (bz < 1050 ? 0 : 180) : own.of([0, 0, 180, 90]), size: [along ? 0.68 : 0.86, own.span(0.82, 1.12), 0.92], colour: own.of(PLASTER), own: own.next() });
          if (own.odds(0.3)) tree(own.of(['neem', 'pipal', 'shisham']), bx + 13, bz + 9, 0.7);
        } else if (own.odds(0.955)) put(own.of(['port.lanesA', 'port.lanesB', 'port.lanesC']), { x: bx, z: bz, turn: own.of([0, 180]) + own.span(-4, 4), size: [1.08, own.span(0.9, 1.15), 1.12], own: own.next() });
        else { tree('pipal', bx, bz, 0.85); for (let i = 0; i < 6; i += 1) person(own.of(['sits', 'womanWorks', 'sits', 'manWalks']), bx + own.span(-8, 8), bz + own.span(-6, 6), own.span(0, 360)); }
        map.shade(bx + kit.ox, bz + kit.oz, 24, 18, 0.55);
        if (own.odds(0.34)) walker(own.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), bx - 11, bz + 10.6, bx + 12, bz + 10.6 + own.span(-0.6, 0.6), 1.1);
      }
    }
    if (w > 0 && d > 0) map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'green', 0.05, 8).rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.7, 8);
  };
  blocksOf(ground, 'built').forEach((b, i) => homes({ x0: b.x0 - ox + 3, z0: b.z0 - oz + 3, x1: b.x1 - ox - (b.x1 - ox > 2590 ? 16 : 3), z1: b.z1 - oz - 3 }, 300 + i, i % 2 === 0 ? 0.3 : 0.22));
  // The city goes on past the ground, north and south and to the west shore.
  homes({ x0: -600, z0: -1000, x1: 2560, z1: -10 }, 331, 0.34);
  homes({ x0: -600, z0: 10, x1: -8, z1: D - 10 }, 332, 0.36);
  homes({ x0: -600, z0: D + 10, x1: 2560, z1: D + 860 }, 333, 0.4);
  // The cells of water in the west are a tidal creek that the lanes stop at.
  water.push({ x0: ox - 640, x1: ox + 96, z0: oz + 1404, z1: oz + 1996, y: SEA, way: 'z', sea: true });
  for (const list of kit.stands.values()) for (let i = list.length - 1; i >= 0; i -= 1) { const s = list[i]; if (s && s.y !== SEA && s.x < ox + 104 && s.x > ox - 660 && s.z > oz + 1396 && s.z < oz + 2004) list.splice(i, 1); }
  rocks('z', oz + 1404, oz + 1996, ox + 96, 1);
  rocks('x', ox - 640, ox + 96, oz + 1996, -1);
  rocks('x', ox - 640, ox + 96, oz + 1404, 1);
  for (let i = 0; i < 26; i += 1) put('port.boat', { x: rnd.span(-300, 70), y: SEA, z: rnd.span(1430, 1960), turn: rnd.span(0, 360), colour: rnd.of(['#a3121a', '#2f6fa8', '#d8a92e', '#3f6b66', '#e6dcc2']) });
  for (let i = 0; i < 14; i += 1) put('port.boat', { x: rnd.span(2700, 3600), y: SEA, z: rnd.span(-600, 2600), turn: rnd.span(0, 360), colour: rnd.of(['#a3121a', '#2f6fa8', '#d8a92e', '#3f6b66', '#e6dcc2']) });

  // The mill land: some mills still stand, some are down to their yards.
  pave(kit, yard, 804, 304, 1396, 896, '#8f8271', 'paving');
  for (const [cx, cy] of [[8, 3], [9, 3], [11, 3], [8, 5], [10, 5], [11, 5], [13, 6], [8, 7], [9, 7], [12, 8]] as const) put('port.mill', { x: cx * 100 + 50, z: cy * 100 + 42, y: 0.05, turn: rnd.of([0, 180]), cell: cy * 1000 + cx });
  // Between the mills the long weaving sheds, and low stores round their yards.
  const taken = new Set([8003, 9003, 11003, 8005, 10005, 11005, 13006, 8007, 9007, 12008].map((c) => (c % 1000) * 1000 + Math.floor(c / 1000)));
  for (let cx = 8; cx < 14; cx += 1) for (let cy = 3; cy < 9; cy += 1) {
    const cell = cy * 1000 + cx;
    if (taken.has(cell)) { put('port.shed', { x: cx * 100 + 50, z: cy * 100 + 88, y: 0.05, turn: 90, cell }); continue; }
    if ((cx * 7 + cy * 3) % 5 === 0) { rough(kit, { x0: cx * 100 + 8, z0: cy * 100 + 8, x1: cx * 100 + 92, z1: cy * 100 + 92 }, 700 + cell, 2.4); continue; }
    for (let k = 0; k < 4; k += 1) put('works.sawHall', { x: cx * 100 + 14 + k * 24, z: cy * 100 + 46, y: 0.05, cell });
  }
  for (const [cx, cy] of [[10, 3], [12, 5], [10, 7]] as const) put('port.stack', { x: cx * 100 + 20, z: cy * 100 + 40, y: 0.05, cell: cy * 1000 + cx });
  for (let i = 0; i < 90; i += 1) { const [x, z] = [rnd.span(810, 1390), rnd.span(310, 890)]; if (z % 100 > 62) tree(rnd.of(['neem', 'pipal', 'bush', 'bush', 'shisham']), x, z, rnd.span(0.6, 1), kit.cellOf(x, z)); }
  for (let i = 0; i < 50; i += 1) { const x = rnd.span(820, 1300); const z = Math.floor(rnd.span(3, 9)) * 100 + 72 + rnd.span(0, 20); walker(rnd.of(['manWalks', 'womanWalks', 'womanBundle', 'loader']), x, z, x + rnd.span(30, 80), z); }
  for (let i = 0; i < 40; i += 1) { const [x, z] = [rnd.span(820, 1380), Math.floor(rnd.span(3, 9)) * 100 + 80 + rnd.span(0, 12)]; put(rnd.of(['yard.brickStack', 'works.coils', 'works.bars', 'mandi.sackPile']), { x, z, y: 0.05, turn: rnd.span(0, 180), cell: kit.cellOf(x, z) }); }

  // Borivali: the depot with its godowns and its buses and lorries drawn up.
  pave(kit, yard, 804, 1304, 1396, 1796, '#94897b');
  for (let cx = 8; cx < 14; cx += 1) for (const cy of [13, 15]) for (let k = 0; k < 3; k += 1) put('port.shed', { x: cx * 100 + 17 + k * 32, z: cy * 100 + 24, y: 0.05, turn: 0, cell: cy * 1000 + cx });
  for (let cx = 8; cx < 14; cx += 1) for (const cy of [16, 17]) for (let i = 0; i < 12; i += 1) if (rnd.odds(0.7)) put(rnd.of(['works.bus', 'works.bus', 'works.lorrySacks']), { x: cx * 100 + 6 + i * 7.6, z: cy * 100 + 40, y: 0.05, turn: rnd.of([0, 0, 180]), colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a']), cell: cy * 1000 + cx });

  // Ground kept free: between the lanes, by the dock lines, and the dock school with its court.
  rough(kit, { x0: 204, z0: 1104, x1: 796, z1: 1296 }, 280, 1.3);
  rough(kit, { x0: 1504, z0: 404, x1: 1896, z1: 896 }, 281, 1.2);
  rough(kit, { x0: 1504, z0: 1104, x1: 1896, z1: 1596 }, 282, 0.9);
  put('works.office', { x: 1560, z: 1126, y: 0, cell: 11015 });
  for (let i = 0; i < 40; i += 1) { const [x, z] = [rnd.span(220, 780), rnd.span(1115, 1285)]; person(rnd.of(['manWalks', 'womanWalks', 'sits', 'womanWorks']), x, z, rnd.span(0, 360), { size: rnd.span(0.62, 1), cell: kit.cellOf(x, z) }); }
  for (let i = 0; i < 30; i += 1) { const [x, z] = [rnd.span(1520, 1890), rnd.span(1140, 1300)]; person(rnd.of(['manWalks', 'womanWalks', 'manWorks', 'womanWorks']), x, z, rnd.span(0, 360), { cell: kit.cellOf(x, z) }); }
  return { stands: kit.stands, bodies, water, ponds: [], parcels, spans: kit.spans, puffs, map, towns: kit.towns };
}
