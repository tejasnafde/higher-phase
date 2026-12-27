// Faridabad: a works town. Halls under sawtooth roofs on both sides of the
// road, the yard where steel is sorted and kits are put together, the line
// with its spare tracks, and the blocks where people live, near enough to walk.
import type { GroundDef } from '../../shared/works';
import { kitFor, PLATFORM_Y, type Layout } from '../lay';
import type { Network } from '../network';
import type { Rect } from '../place';
import { layGround } from '../rails';
import { Solid } from '../solid';
import { avenue, blocks, farmland, pave, rough, traffic, villages, wall } from './common';

const FLATS = ['#d8c9a4', '#c9b48c', '#cbb39b', '#b7c0ae', '#d2b59a', '#c7bfae'] as const;

export function layWorks(ground: GroundDef, net: Network, country: readonly Rect[]): Layout {
  const kit = kitFor(ground, 1949);
  const { rnd, ox, oz, W, D, put, person, walker, tree, drive, puffs, taken, map } = kit;
  const bodies = [new Solid(), new Solid(), new Solid(), new Solid()];
  const [rail, roads, yard, walls] = bodies as [Solid, Solid, Solid, Solid];
  const parcels = farmland(kit, ground, country, 83, [{ x0: 4, z0: 304, x1: 1100, z1: 392 }, { x0: 2300, z0: 304, x1: W - 4, z1: 392 }]);
  layGround(kit, rail, net, ground);
  villages(kit, [[-900, 1500], [4100, 1750], [700, 2700], [2600, 3000], [3900, -1300], [-500, -1500], [1500, -2100], [5200, 400], [3000, -2900], [5600, -2600]], 84);

  // The platform south of the main line, and the way over to the homes in the north.
  for (let x = 1150; x < 1850; x += 100) put('rail.platform', { x: x + 50, z: 454.4, turn: 180 });
  for (let x = 1280; x < 1720; x += 20) put('rail.canopy', { x: x + 20, z: 454.4, turn: 180 });
  put('rail.footbridge', { x: 1500, z: 441, turn: 0, size: [1, 1, 1.25] });
  put('mark.station', { x: 1500, y: PLATFORM_Y - 1.1, z: 470, turn: 180 });
  for (const x of [1180, 1700]) { put('mark.boardFaridabad', { x, y: PLATFORM_Y, z: 462, turn: 180 }); put('mark.boardPosts', { x, y: PLATFORM_Y, z: 462, turn: 180 }); }
  for (let i = 0; i < 60; i += 1) person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks']), rnd.span(1160, 1840), 456.5 + rnd.span(0, 5.5), rnd.span(-40, 40) + 180, { y: PLATFORM_Y });
  put('rail.cabin', { x: 1010, z: 480 });
  put('rail.cabin', { x: 2110, z: 416, turn: 180 });

  // Roads.
  kit.road(roads, 'x', -3500, W + 3500, 850, 6.2);
  kit.road(roads, 'z', 856, D + 1600, 1950, 4.4);
  kit.road(roads, 'x', 380, 2700, 330, 3.2);
  avenue(kit, 'x', 40, W, 850, 12, 85, 13, (t) => Math.abs(t - 1950) < 16);
  avenue(kit, 'z', 880, D, 1950, 9, 86);
  avenue(kit, 'x', 400, 2680, 330, 7, 87, 16);
  traffic(kit, 'x', -800, W + 800, 850, ['works.lorrySteel', 'works.bus', 'works.lorrySacks', 'works.lorrySteel'], 16, 88);
  traffic(kit, 'z', 900, D + 700, 1950, ['machine.grainTrolley', 'works.lorrySacks', 'works.bus'], 5, 89);

  // North of the line: the first workers' colony.
  blocks(kit, { x0: 404, z0: 104, x1: 2596, z1: 318 }, ['works.flats'], 36, 11, 15, 10, FLATS, 0.9, 90);
  put('mark.waterTank', { x: 1500, z: 60 });

  // The yard: steel sorted by its shape under the travelling cranes, kits on their beds.
  pave(kit, yard, 600, 505, 1800, 798);
  wall(kit, walls, 598, 503, 3098, 800, { s: [900, 1500, 1990, 2500, 2900], n: [1100] });
  for (let cx = 6; cx < 18; cx += 1) for (let cy = 5; cy < 8; cy += 1) {
    const cell = cy * 1000 + cx;
    const [x0, z0] = [cx * 100, cy * 100];
    // Along the track what has come in, under the cranes; then roofs over the cutting; then the kits on their beds.
    if (cy === 5) {
      for (let i = 0; i < 2; i += 1) for (let j = 0; j < 3; j += 1) if (rnd.odds(0.94)) put(rnd.odds(0.6) ? 'works.steelBayA' : 'works.steelBayB', { x: x0 + 27 + i * 47, z: z0 + 26 + j * 25, y: 0.05, turn: rnd.of([0, 180]), cell });
      if (cx % 2 === 0) put('works.gantry', { x: x0 + 50, z: z0 + 36, y: 0.05, cell });
    } else if (cy === 6 && cx % 4 !== 3) {
      for (let j = 0; j < 2; j += 1) for (let i = 0; i < 2; i += 1) {
        const [x, z] = [x0 + 25.5 + i * 49, z0 + 28 + j * 42];
        put('works.openShed', { x, z, y: 0.05, cell });
        for (let k = 0; k < 3; k += 1) put(k === 1 ? 'works.kitOnBed' : rnd.of(['works.beams', 'works.plates']), { x: x - 15 + k * 15, z: z + rnd.span(-4, 4), y: 0.05, cell });
        for (let k = 0; k < 5; k += 1) person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends']), x + rnd.span(-20, 20), z + rnd.span(-9, 9), rnd.span(0, 360), { walk: [0, rnd.span(1.4, 2.6), rnd.next(), 0], cell });
      }
    } else if (cy === 7 && cx % 3 !== 2) {
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
        const [x, z] = [x0 + 13 + i * 24, z0 + 16 + j * 22];
        if (rnd.odds(0.82)) { put('works.kitOnBed', { x, z, y: 0.05, cell }); for (let k = 0; k < 3; k += 1) person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends']), x + rnd.span(-7, 7), z + rnd.of([-3.6, 3.6]), rnd.span(0, 360), { walk: [0, rnd.span(1.4, 2.6), rnd.next(), 0], cell }); } else put('works.steelBayB', { x, z, y: 0.05, size: [0.6, 1, 0.8], cell });
      }
    } else {
      // Lorries drawn up, and what they have brought.
      for (let i = 0; i < 9; i += 1) if (rnd.odds(0.75)) put(rnd.of(['works.lorrySteel', 'works.lorrySteel', 'works.lorrySacks']), { x: x0 + 10 + i * 9, z: z0 + 24, y: 0.05, turn: rnd.of([0, 180]), colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a', '#2f6d4f']), cell });
      for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) put(rnd.odds(0.5) ? 'works.steelBayA' : 'works.steelBayB', { x: x0 + 27 + i * 46, z: z0 + 56 + j * 25, y: 0.05, turn: rnd.of([0, 180]), cell });
    }
  }
  for (let x = 625; x < 1790; x += 24) if (rnd.odds(0.7)) tree(rnd.of(['neem', 'shisham', 'poplar']), x, rnd.of([508, 795]), 0.75, Math.floor(x / 100) + (x % 2 < 1 ? 5000 : 7000));
  for (let i = 0; i < 26; i += 1) { const x = rnd.span(620, 1700); const z = rnd.of([600, 700]) + rnd.span(-3, 3); walker(rnd.of(['manWalks', 'womanWalks', 'loader']), x, z, x + rnd.span(30, 90), z); }

  // The kit shop beside it: the high halls, and sawtooth roofs behind.
  pave(kit, yard, 1800, 505, 3096, 798, '#9a8b7b');
  for (let i = 0; i < 3; i += 1) put('works.hall', { x: 1850 + i * 68, z: 770, y: 0.05 });
  for (let i = 0; i < 41; i += 1) for (const z of [560, 640]) { const x = 1822 + i * 24 + Math.floor(i / 10) * 12; if (x < 3080) put('works.sawHall', { x, z, y: 0.05, turn: 0 }); }
  for (let i = 0; i < 40; i += 1) { const x = 2062 + i * 24 + Math.floor(i / 10) * 12; if (x < 3080) put('works.sawHall', { x, z: 736, y: 0.05 }); }
  put('works.chimney', { x: 1812, z: 602 });
  put('works.chimney', { x: 2440, z: 600 });
  put('works.chimney', { x: 2946, z: 690 });
  for (const [x, z] of [[1812, 602], [2440, 600]] as const) puffs.push({ x: x + ox, y: 46, z: z + oz, life: 40, size: 46, rise: 1.5, thick: 0.2, ink: [0.5, 0.48, 0.46], many: 22 });

  // South of the road: more works to the west, homes to the east, the canteen's ground between.
  pave(kit, yard, 204, 905, 1000, 1296, '#9a8b7b');
  wall(kit, walls, 202, 903, 1002, 1298, { n: [420, 780], e: [1100] });
  for (let r = 0; r < 4; r += 1) for (let i = 0; i < 31; i += 1) { const x = 220 + i * 24 + Math.floor(i / 8) * 14; if (x < 985) put('works.sawHall', { x, z: 940 + r * 88 + (r > 1 ? 6 : 0), y: 0.05 }); }
  put('works.chimney', { x: 610, z: 1074 });
  puffs.push({ x: ox + 610, y: 46, z: oz + 1074, life: 40, size: 46, rise: 1.5, thick: 0.2, ink: [0.5, 0.48, 0.46], many: 22 });
  for (let i = 0; i < 40; i += 1) { const x = rnd.span(220, 900); const z = rnd.of([984, 1072, 1166]) + rnd.span(-4, 4); walker(rnd.of(['manWalks', 'womanWalks', 'loader']), x, z, x + rnd.span(30, 80), z); }
  taken.push({ x0: 1300, z0: 1040, x1: 1480, z1: 1150 });
  blocks(kit, { x0: 1020, z0: 905, x1: 1800, z1: 1298 }, ['works.flats'], 36, 11, 15, 11, FLATS, 0.93, 91);
  // A green in the middle of the colony, with the school beside it.
  put('works.office', { x: 1390, z: 1060, turn: 0 });
  map.rect(kit.area(1300, 1072, 1480, 1150), 'green', 1, 6);
  for (let i = 0; i < 16; i += 1) tree(rnd.of(['neem', 'pipal', 'shisham']), rnd.span(1300, 1480), rnd.of([1076, 1148]) + rnd.span(-3, 3), 0.8);
  for (let i = 0; i < 40; i += 1) person(rnd.of(['manWalks', 'womanWalks', 'sits', 'womanWorks']), rnd.span(1310, 1470), rnd.span(1080, 1144), rnd.span(0, 360), { size: rnd.span(0.62, 0.8) });
  kit.settle({ x0: 2404, z0: 906, x1: 3096, z1: 1296 }, ['townA', 'townB', 'townC', 'townA'], 8, 15, 0.95, rnd);
  rough(kit, { x0: 2004, z0: 904, x1: 2396, z1: 1296 }, 92, 0.7);
  rough(kit, { x0: 4, z0: 1306, x1: 1930, z1: 1396 }, 93, 1.2);
  rough(kit, { x0: 1970, z0: 1306, x1: W, z1: 1396 }, 94, 1.2);
  rough(kit, { x0: 4, z0: 4, x1: W, z1: 90 }, 95);
  rough(kit, { x0: 4, z0: 506, x1: 590, z1: 830 }, 96);
  rough(kit, { x0: 4, z0: 870, x1: 196, z1: 1300 }, 97);
  rough(kit, { x0: 4, z0: 104, x1: 396, z1: 300 }, 98);
  rough(kit, { x0: 2610, z0: 104, x1: W, z1: 300 }, 99);
  // The shift changes: people in from the road, on foot, past those who go home.
  for (let i = 0; i < 70; i += 1) { const gate = rnd.of([900, 1500, 1990, 2500]); walker(rnd.of(['manWalks', 'womanWalks']), gate + rnd.span(-3, 3), 796, gate + rnd.span(-60, 60), 858 + rnd.span(0, 5)); }
  for (let i = 0; i < 5; i += 1) drive('works.lorrySteel', 1500, 842, 1500, 610, 4, i / 5);
  return { stands: kit.stands, bodies, water: [], ponds: [], parcels, spans: kit.spans, puffs, map, towns: kit.towns };
}
