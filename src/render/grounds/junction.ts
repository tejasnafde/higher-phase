// Rewari: where the older line from the north meets the freight line. The
// station with its platforms, a goods yard, the engine shed, and the colony of
// those who run the trains: quarters in rows with an arcade before each.
import type { GroundDef } from '../../shared/works';
import { kitFor, PLATFORM_Y, type Layout } from '../lay';
import type { Network } from '../network';
import type { Rect } from '../place';
import { layGround, track } from '../rails';
import { Solid } from '../solid';
import { avenue, blocks, farmland, pave, rough, traffic, villages } from './common';

const QUARTERS = ['#c98f6a', '#d2a27a', '#c9b48c', '#bf8a70', '#d8c9a4'] as const;

export function layJunction(ground: GroundDef, net: Network, country: readonly Rect[]): Layout {
  const kit = kitFor(ground, 1873);
  const { rnd, ox, oz, W, D, put, person, walker, tree, puffs, taken, map } = kit;
  const bodies = [new Solid(), new Solid(), new Solid()];
  const [rail, roads, yard] = bodies as [Solid, Solid, Solid];
  const parcels = farmland(kit, ground, country, 173);
  layGround(kit, rail, net, ground);
  villages(kit, [[-1100, 700], [-2200, -800], [-1500, 2700], [900, 3300], [2700, 2900], [3700, 800], [-3400, 1900], [1900, -1200], [2500, 4300], [-400, 4700]], 174);

  // Two platforms with the main lines between them, and one beside the older line.
  for (let x = 1500; x < 2200; x += 100) { put('rail.platform', { x: x + 50, z: 1062.4, turn: 180 }); if (x < 2100) put('rail.platform', { x: x + 50, z: 1030 }); }
  for (let x = 1700; x < 2000; x += 20) { put('rail.canopy', { x: x + 20, z: 1062.4, turn: 180 }); put('rail.canopy', { x: x + 20, z: 1030 }); }
  put('rail.footbridge', { x: 1840, z: 1046, size: [1, 1, 1.25] });
  put('mark.station', { x: 1760, y: PLATFORM_Y - 1.1, z: 1078, turn: 180 });
  for (const x of [1540, 2160]) { put('mark.boardRewari', { x, y: PLATFORM_Y, z: 1068, turn: 180 }); put('mark.boardPosts', { x, y: PLATFORM_Y, z: 1068, turn: 180 }); }
  for (let z = 300; z < 800; z += 100) put('rail.platform', { x: 844.2, z: z + 50, turn: -90 });
  for (let z = 480; z < 640; z += 20) put('rail.canopy', { x: 844.2, z: z + 20, turn: -90 });
  for (let i = 0; i < 90; i += 1) person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks', 'sits']), rnd.span(1520, 2180), rnd.odds(0.5) ? 1064.5 + rnd.span(0, 5.5) : 1022 + rnd.span(0, 6), rnd.span(0, 360), { y: PLATFORM_Y });
  for (let i = 0; i < 34; i += 1) person(rnd.of(['sits', 'manWalks', 'womanWalks', 'sits']), 837 + rnd.span(0, 5.5), rnd.span(320, 780), rnd.span(0, 360), { y: PLATFORM_Y });
  for (const [x, z, t] of [[1180, 1072, 0], [2500, 1030, 180], [880, 905, 90]] as const) put('rail.cabin', { x, z, turn: t });

  // The goods yard: three roads with wagons on them, sheds, and what waits for a train.
  pave(kit, yard, 1000, 1105, 2300, 1398, '#93806b', 'paving');
  for (const z of [1190, 1195.3, 1200.6, 1236, 1241.3, 1300, 1305.3]) {
    track(kit, Array.from({ length: 96 }, (_, i) => ({ x: ox + 1030 + i * 12, z: z + oz })), (x, q) => kit.cellOf(x - ox, q - oz));
    let x = 1060 + rnd.span(0, 200);
    while (x < 2120) {
      const run = 6 + Math.floor(rnd.next() * 14);
      for (let k = 0; k < run && x < 2140; k += 1, x += 14.4) put(rnd.of(['rail.wagon', 'rail.wagon', 'rail.wagonGoods', 'rail.wagonGrain', 'rail.wagonMasonry']), { x, y: 0.985, z, turn: -90, colour: rnd.of(['#7a3a2a', '#6b3a2e', '#51585a', '#84452f']), cell: kit.cellOf(x, z) });
      x += rnd.span(60, 190);
    }
  }
  for (let cx = 10; cx < 23; cx += 1) if (cx % 4 !== 3) for (let k = 0; k < 3; k += 1) put('rail.goodsShed', { x: cx * 100 + 18 + k * 31, z: 1270, y: 0.05, cell: 12000 + cx });
  for (let cx = 10; cx < 23; cx += 1) {
    // By the road: ranks of sacks and steel, and the lorries that bring and fetch them.
    const cell = 13000 + cx;
    const kind = cx % 5;
    for (let i = 0; i < 2; i += 1) {
      const x = cx * 100 + 27 + i * 47;
      if (kind === 1 || kind === 4) { put(kind === 1 ? 'works.steelBayA' : 'works.steelBayB', { x, z: 1330, y: 0.05, cell }); put('yard.brickStack', { x, z: 1352, y: 0.05, size: 1.6, cell }); } else for (let a = 0; a < 6; a += 1) for (let b = 0; b < 4; b += 1) if (rnd.odds(0.86)) put('mandi.sackPile', { x: x - 17 + a * 6.8, z: 1322 + b * 6.6, y: 0.06, turn: rnd.span(-2, 2), size: [1, rnd.span(0.9, 1.5), 1], cell });
    }
    for (let i = 0; i < 10; i += 1) if (rnd.odds(0.5)) put(rnd.of(['works.lorrySacks', 'works.lorrySteel', 'works.lorrySacks']), { x: cx * 100 + 8 + i * 9, z: 1376, y: 0.05, turn: rnd.of([0, 180]), colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a', '#2f6d4f']), cell });
    for (let i = 0; i < 7; i += 1) person(rnd.of(['manWorks', 'womanWorks', 'loader', 'manWalks']), cx * 100 + rnd.span(4, 96), rnd.of([1218, 1290, 1364]) + rnd.span(-4, 4), rnd.span(0, 360), { walk: [0, rnd.span(1, 2.2), rnd.next(), 0], cell });
  }
  for (let i = 0; i < 40; i += 1) { const x = rnd.span(1020, 2200); const z = rnd.of([1220, 1290, 1345]) + rnd.span(-3, 3); walker(rnd.of(['loader', 'loader', 'manWalks', 'womanWalks']), x, z, x + rnd.span(20, 70), z); }

  // The engine shed on the west side, with its engines in the open before the doors.
  for (let i = 0; i < 4; i += 1) { put('rail.engineShed', { x: 460 + i * 28, z: 1190 }); for (let k = 0; k < 3; k += 1) { const x = 450.7 + i * 28 + k * 9.3; track(kit, Array.from({ length: 12 }, (_, j) => ({ x: ox + x, z: oz + 1180 + j * 12 }))); if (rnd.odds(0.5)) put('rail.loco', { x, y: 0.985, z: 1228 + rnd.span(0, 50), turn: rnd.of([0, 180]) }); } }
  yard.paint('#6e655a', 'ballast').quad([ox + 440, 0.68, oz + 1312], [ox + 560, 0.68, oz + 1312], [ox + 560, 0.68, oz + 1160], [ox + 440, 0.68, oz + 1160]);
  put('mark.waterTank', { x: 600, z: 1200 });
  put('works.office', { x: 680, z: 1330 });
  for (let i = 0; i < 20; i += 1) person(rnd.of(['manWorks', 'womanWorks', 'manWalks']), rnd.span(440, 560), rnd.span(1230, 1310), rnd.span(0, 360), { y: 0.7, walk: [0, rnd.span(1, 2), rnd.next(), 0] });

  // Roads, and the town north of the line.
  kit.road(roads, 'x', -4000, W + 3500, 1450, 5);
  kit.road(roads, 'z', 1456, D + 3000, 2650, 3.8);
  kit.road(roads, 'x', 980, 2800, 960, 3.4);
  avenue(kit, 'x', 20, W, 1450, 10, 175, 13, (t) => Math.abs(t - 2650) < 14);
  avenue(kit, 'z', 1470, D, 2650, 8, 176);
  traffic(kit, 'x', -900, W + 900, 1450, ['works.lorrySacks', 'works.bus', 'machine.grainTrolley', 'works.lorrySteel'], 12, 177);
  kit.settle({ x0: 1206, z0: 606, x1: 2096, z1: 896 }, ['townA', 'townB', 'townC', 'townA', 'townB'], 8, 15, 0.95, rnd);
  map.rect(kit.area(1200, 600, 2100, 900), 'trodden', 0.6, 10);

  // The colony.
  taken.push({ x0: 1920, z0: 1590, x1: 2080, z1: 1690 });
  blocks(kit, { x0: 1510, z0: 1470, x1: 2492, z1: 1796 }, ['rail.quarters'], 16, 18, 11, 5, QUARTERS, 0.96, 178, 0.75);
  map.rect(kit.area(1920, 1590, 2080, 1690), 'green', 1, 6);
  for (let i = 0; i < 18; i += 1) tree(rnd.of(['pipal', 'neem', 'neem']), 1925 + (i % 9) * 19, i < 9 ? 1594 : 1686, 0.9);
  for (let i = 0; i < 36; i += 1) person(rnd.of(['manWalks', 'womanWalks', 'sits']), rnd.span(1930, 2070), rnd.span(1600, 1680), rnd.span(0, 360), { size: rnd.span(0.62, 1) });
  put('mark.waterTank', { x: 2520, z: 1560 });
  for (const [r, s] of [[{ x0: 4, z0: 1070, x1: 430, z1: 1430 }, 180], [{ x0: 2310, z0: 1080, x1: W, z1: 1430 }, 181], [{ x0: 4, z0: 1470, x1: 1000, z1: 1690 }, 182], [{ x0: 1004, z0: 1470, x1: 1496, z1: 1690 }, 183], [{ x0: 2670, z0: 1470, x1: W, z1: 1690 }, 184], [{ x0: 4, z0: 806, x1: 790, z1: 990 }, 185], [{ x0: 2110, z0: 806, x1: W, z1: 1000 }, 186]] as const) rough(kit, r, s);
  puffs.push({ x: ox + 500, y: 11, z: oz + 1185, life: 18, size: 18, rise: 1, thick: 0.16, ink: [0.4, 0.38, 0.36], many: 10 });
  return { stands: kit.stands, bodies, water: [], ponds: [], parcels, spans: kit.spans, puffs, map, towns: kit.towns };
}
