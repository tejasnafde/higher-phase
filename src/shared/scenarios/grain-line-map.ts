// The ground of the Punjab to Mumbai scenario, its lines, and what can be
// built there. Places and stated lengths are from docs/research/09, sections 2,
// 6 and 8. One ground stands for its whole area: the Plain's for five districts
// of the Malwa, the Harbour's for the Mumbai and Thane rationing area. So a
// building here stands for a block of such buildings, and the layouts are drawn
// for play, not surveyed. Distances between the grounds are folded together;
// the true ones are in StretchDef.km.
//
// Every cost, duration, slot and effect below is `tuning`: no source gives one.
// Job 8 of docs/BUILD_PLAN.md owns the numbers; the ids and layouts are fixed.
import { FIXED_ZERO, fx, type Fixed } from '../fixed';
import type { GoodId, PathId } from '../ids';
import type { MapPoint, ShiftNeed } from '../scenario';
import type { Quantity } from '../terms';
import type { BuildingTypeDef, MapDef, StageDef, StretchDef, TouchRule } from '../works';
import {
  BUILDING, GOOD, GROUND, GROUP, KIT, LINE_WORK, PATH, PLOT, PROCESS, REGION, SITE, SKILL, STOCK, STRETCH, TECHNIQUE,
} from './grain-line-ids';

const need = (good: GoodId, amount: number): Quantity => ({ good, amount: fx(amount) });
const crews = (shifts: number): ShiftNeed => ({ kind: 'assigned', skill: null, shifts: fx(shifts) });
const trained = (shifts: number): ShiftNeed => ({ kind: 'assigned', skill: SKILL.trained, shifts: fx(shifts) });
const groundwork = (goods: Quantity[], shifts: number, rounds = 1, season: number[] = []): StageDef => ({ key: 'ground', name: 'Groundwork', goods, shifts: [crews(shifts)], rounds, season });
const frame = (goods: Quantity[], shifts: number, rounds = 1): StageDef => ({ key: 'frame', name: 'Frame and roof', goods, shifts: [crews(shifts)], rounds, season: [] });
/** A kit is made in three rounds and fitted in the last round of the year. */
const fitting: StageDef = { key: 'fitting', name: 'Fitting the kit', goods: [], shifts: [trained(2)], rounds: 1, season: [4] };
const besideRoad: TouchRule = { what: 'road', type: null, within: 1, length: 0 };
const oneKit = { kitType: KIT, count: 1 };

function building(b: Pick<BuildingTypeDef, 'id' | 'key' | 'name' | 'note' | 'menu' | 'size' | 'siteKinds' | 'stages' | 'uses'> & Partial<BuildingTypeDef>): BuildingTypeDef {
  return { buildable: true, terrain: ['open', 'yard'], touches: [], seats: [], most: 0, kit: null, technique: null, demolition: [crews(4)], salvage: [], ...b };
}

const single = (slots: number, perLoop = 1): StretchDef['slots'] => ({ single: fx(slots), perLoop: fx(perLoop), double: fx(8) });
const double: StretchDef['slots'] = { single: fx(4), perLoop: fx(1), double: fx(10) };
function stretch(id: StretchDef['id'], path: PathId, name: string, km: number | null, at: [MapPoint, MapPoint], tracks: 1 | 2, slots: StretchDef['slots']): StretchDef {
  return { id, path, name, km, at, tracks, loops: 0, mostLoops: tracks === 1 ? 2 : 0, slots, site: SITE.yard };
}
const loading = (slots: number): Fixed => fx(slots);

/** Ground, plots, lines and catalogue. */
export const grainLineMap: MapDef = {
  // The Plain: canal in the north, the line across the middle with the mandi on
  // it, villages south of the road. The Harbour: water to the east, the dock
  // and its line, the old mill land, dense housing to the west.
  grounds: [
    {
      id: GROUND.plain, key: 'plain', name: 'The Malwa', region: REGION.plain, at: { x: -5100, y: 10000 }, cell: 100, loading: loading(2),
      rows: [
        'ffffffffffffffffffffffffffffffff',
        'ffffffffffffffffffffffffffffffff',
        'kkkkkkkkkkkkkkkkkkkkkkkkkkkkkkkk',
        'fffffffffrffffffffffffffffffkfff',
        'fffffffffrffffffffffffffffffkfff',
        'fffffffffrffffffffffffffffffkfff',
        'fffffffffrffffffffffffffffffkfff',
        'fffffffffrffffffffffffffffffkfff',
        'fffffffffrffffffffffffffffffkfff',
        'llllllllllllllllllllllllllllllll',
        '..........yyyyyyyyyyyyhhhhhhh...',
        '..........yyyyyyyyyyyyhhhhhhh...',
        '..........yyyyyyyyyyyyhhhhhhh...',
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
        '.hhhhhhh......r......hhh........',
        '.hhhhhhh......r......hhh........',
        '.hhhhhhh......r......hhh........',
        'fhhhhhhhccccccrffffffhhhffffffff',
        'ffffffffccccccrfffffffffffffffff',
        'ffffffffffffffrfffffffffffffffff',
      ],
    },
    {
      id: GROUND.harbour, key: 'harbour', name: 'The port and the mill district', region: REGION.harbour, at: { x: -6600, y: -11000 }, cell: 100, loading: loading(4),
      rows: [
        'hhhhhhhhhhhhhhrhhhhlhhhhhhwwwwww',
        'hhhhhhhhhhhhhhrhhhhlhhhhhhwwwwww',
        'hhhhhhhhhhhhhhrhhhhlhhhhhhwwwwww',
        'hhhhhhhhyyyyyyrhhhhlhhhhhhwwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'hhhhhhhhhhhhhhrhhhhlyyyyyywwwwww',
        'rrrrrrrrrrrrrrrrrrrlyyyyyywwwwww',
        'hh......hhhhhhr....lyyyyyywwwwww',
        'hh......hhhhhhr....lyyyyyywwwwww',
        'hhhhhhhhyyyyyyr....lyyyyyywwwwww',
        'whhhhhhhyyyyyyr....lyyyyyywwwwww',
        'whhhhhhhyyyyyyr....lyyyyyywwwwww',
        'whhhhhhhyyyyyyrhhhhlhhhhhhwwwwww',
        'wwhhhhhhyyyyyyrhhhhlhhhhhhwwwwww',
        'wwhhhhhhhhhhhhrhhhhlhhhhhhwwwwww',
        'wwhhhhhhhhhhhhrhhhhlhhhhhhwwwwww',
      ],
    },
    {
      id: GROUND.works, key: 'works', name: 'Faridabad', region: REGION.works, at: { x: 3400, y: 3000 }, cell: 100, loading: loading(2),
      rows: [
        '................................',
        '....hhhhhhhhhhhhhhhhhhhhhhh.....',
        '....hhhhhhhhhhhhhhhhhhhhhhh.....',
        '................................',
        'llllllllllllllllllllllllllllllll',
        '......yyyyyyyyyyyyhhhhhhhhhhhhh.',
        '......yyyyyyyyyyyyhhhhhhhhhhhhh.',
        '......yyyyyyyyyyyyhhhhhhhhhhhhh.',
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
        '..hhhhhhhhhhhhhhhh.r....hhhhhhh.',
        '..hhhhhhhhhhhhhhhh.r....hhhhhhh.',
        '..hhhhhhhhhhhhhhhh.r....hhhhhhh.',
        '..hhhhhhhhhhhhhhhh.r....hhhhhhh.',
        '...................r............',
        'fffffffffffffffffffrffffffffffff',
        'fffffffffffffffffffrffffffffffff',
        'fffffffffffffffffffrffffffffffff',
        'fffffffffffffffffffrffffffffffff',
        'fffffffffffffffffffrffffffffffff',
        'fffffffffffffffffffrffffffffffff',
      ],
    },
    {
      id: GROUND.junction, key: 'junction', name: 'Rewari', region: REGION.junction, at: { x: -1600, y: 1000 }, cell: 100, loading: loading(3),
      rows: [
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffffffffffffffffffffff',
        'fffffffflfffhhhhhhhhhfffffffffff',
        'fffffffflfffhhhhhhhhhfffffffffff',
        '........l...hhhhhhhhh...........',
        '........l.......................',
        'llllllllllllllllllllllllllllllll',
        '..........yyyyyyyyyyyyy.........',
        '..........yyyyyyyyyyyyy.........',
        '..........yyyyyyyyyyyyy.........',
        'rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr',
        '...............hhhhhhhhhh.r.....',
        '...............hhhhhhhhhh.r.....',
        'fffffffffffffffhhhhhhhhhhfrfffff',
        'ffffffffffffffffffffffffffrfffff',
        'ffffffffffffffffffffffffffrfffff',
      ],
    },
  ],

  plots: [
    { id: PLOT.mandiYard, key: 'mandiYard', name: 'Mandi yard, Sangrur', ground: GROUND.plain, site: SITE.mandi, x: 10, y: 10, w: 12, d: 3, holder: { kind: 'public', group: null }, serves: [GROUP.labourers, GROUP.migrants], yields: [] },
    { id: PLOT.besideMandi, key: 'besideMandi', name: 'Ground beside the mandi', ground: GROUND.plain, site: SITE.mandi, x: 1, y: 10, w: 9, d: 3, holder: { kind: 'cooperative', group: GROUP.owners }, serves: [GROUP.migrants], yields: [] },
    { id: PLOT.seedStore, key: 'seedStore', name: 'Seed store', ground: GROUND.plain, site: SITE.seedStore, x: 24, y: 14, w: 5, d: 3, holder: { kind: 'cooperative', group: GROUP.owners }, serves: [], yields: [] },
    { id: PLOT.villageEdge, key: 'villageEdge', name: 'Village edge, Moga', ground: GROUND.plain, site: SITE.villages, x: 8, y: 14, w: 6, d: 3, holder: { kind: 'public', group: null }, serves: [GROUP.owners], yields: [] },
    { id: PLOT.labourersQuarter, key: 'labourersQuarter', name: 'The labourers\' quarter, Bathinda', ground: GROUND.plain, site: SITE.villages, x: 15, y: 14, w: 6, d: 3, holder: { kind: 'households', group: GROUP.labourers }, serves: [GROUP.labourers], yields: [] },
    { id: PLOT.commonLand, key: 'commonLand', name: 'Village common land, Malerkotla', ground: GROUND.plain, site: SITE.canalAndWells, x: 8, y: 17, w: 6, d: 2, holder: { kind: 'commons', group: GROUP.labourers }, serves: [GROUP.labourers], yields: [] },
    { id: PLOT.canalSide, key: 'canalSide', name: 'Fields by the canal, Sri Muktsar Sahib', ground: GROUND.plain, site: SITE.canalAndWells, x: 10, y: 3, w: 16, d: 2, holder: { kind: 'households', group: GROUP.owners }, serves: [GROUP.owners], yields: [{ site: SITE.fields, process: PROCESS.sowWheat, runs: fx(0.01) }] },
    { id: PLOT.dockside, key: 'dockside', name: 'Dockside', ground: GROUND.harbour, site: SITE.docks, x: 20, y: 4, w: 6, d: 12, holder: { kind: 'public', group: null }, serves: [GROUP.dockers], yields: [] },
    { id: PLOT.borivali, key: 'borivali', name: 'Borivali depot', ground: GROUND.harbour, site: SITE.borivali, x: 8, y: 13, w: 6, d: 5, holder: { kind: 'public', group: null }, serves: [], yields: [] },
    { id: PLOT.laneGround, key: 'laneGround', name: 'Ground between the lanes', ground: GROUND.harbour, site: SITE.harbourHomes, x: 2, y: 11, w: 6, d: 2, holder: { kind: 'households', group: GROUP.settlement }, serves: [GROUP.settlement], yields: [] },
    { id: PLOT.dockersGround, key: 'dockersGround', name: 'Ground by the dock lines', ground: GROUND.harbour, site: SITE.harbourHomes, x: 15, y: 4, w: 4, d: 5, holder: { kind: 'public', group: null }, serves: [GROUP.dockers, GROUP.instructors], yields: [] },
    { id: PLOT.millLand, key: 'millLand', name: 'Old mill land', ground: GROUND.harbour, site: SITE.millLand, x: 8, y: 3, w: 6, d: 6, holder: { kind: 'public', group: null }, serves: [GROUP.settlement, GROUP.dockers], yields: [] },
    { id: PLOT.schoolGround, key: 'schoolGround', name: 'Dock school', ground: GROUND.harbour, site: SITE.dockSchool, x: 15, y: 11, w: 4, d: 5, holder: { kind: 'public', group: null }, serves: [GROUP.instructors], yields: [] },
    { id: PLOT.worksYard, key: 'worksYard', name: 'Works yard', ground: GROUND.works, site: SITE.kitShop, x: 6, y: 5, w: 12, d: 3, holder: { kind: 'public', group: null }, serves: [GROUP.engineers], yields: [] },
    { id: PLOT.worksCanteen, key: 'worksCanteen', name: 'Canteen ground', ground: GROUND.works, site: SITE.worksCanteen, x: 20, y: 9, w: 4, d: 4, holder: { kind: 'public', group: null }, serves: [GROUP.engineers, GROUP.worksCooks], yields: [] },
    { id: PLOT.goodsYard, key: 'goodsYard', name: 'Goods yard', ground: GROUND.junction, site: SITE.yard, x: 10, y: 11, w: 13, d: 3, holder: { kind: 'public', group: null }, serves: [GROUP.trainCrews], yields: [] },
    { id: PLOT.colony, key: 'colony', name: 'Railway colony', ground: GROUND.junction, site: SITE.colonyCanteen, x: 10, y: 15, w: 5, d: 2, holder: { kind: 'public', group: null }, serves: [GROUP.trainCrews, GROUP.colony], yields: [] },
  ],

  // The 447 km from Ludhiana to Dadri are one track. Slots are invented: brief
  // 09, section 13, found no line capacity. The names are stations on the line.
  stretches: [
    stretch(STRETCH.ludhianaAmbala, PATH.singleLine, 'Ludhiana and Ambala', null, [{ x: -1900, y: 9050 }, { x: 1000, y: 8200 }], 1, single(4)),
    stretch(STRETCH.ambalaSaharanpur, PATH.singleLine, 'Ambala and Saharanpur', null, [{ x: 1000, y: 8200 }, { x: 3400, y: 7200 }], 1, single(3)),
    stretch(STRETCH.saharanpurKhurja, PATH.singleLine, 'Saharanpur and Khurja', null, [{ x: 3400, y: 7200 }, { x: 5600, y: 5400 }], 1, single(4)),
    stretch(STRETCH.khurjaDadri, PATH.singleLine, 'Khurja and Dadri', null, [{ x: 5600, y: 5400 }, { x: 6600, y: 2550 }], 1, single(5)),
    stretch(STRETCH.bathindaHisar, PATH.oldLine, 'Bathinda and Hisar', null, [{ x: -5100, y: 9050 }, { x: -4600, y: 5600 }], 1, single(2)),
    stretch(STRETCH.hisarBhiwani, PATH.oldLine, 'Hisar and Bhiwani', null, [{ x: -4600, y: 5600 }, { x: -3000, y: 2600 }], 1, single(2)),
    stretch(STRETCH.bhiwaniRewari, PATH.oldLine, 'Bhiwani and Rewari', null, [{ x: -3000, y: 2600 }, { x: -750, y: 1000 }], 1, single(3)),
    stretch(STRETCH.dadriRewari, PATH.trunkNorth, 'Dadri and Rewari', 127, [{ x: 3400, y: 2550 }, { x: 1600, y: -50 }], 2, double),
    stretch(STRETCH.rewariMadar, PATH.trunkSouth, 'Rewari and Madar', 306, [{ x: -1600, y: -50 }, { x: -3600, y: -3200 }], 2, double),
    stretch(STRETCH.madarPalanpur, PATH.trunkSouth, 'Madar and Palanpur', 353, [{ x: -3600, y: -3200 }, { x: -4800, y: -6600 }], 2, double),
    // 1,504 less 127, 306 and 353.
    stretch(STRETCH.palanpurPort, PATH.trunkSouth, 'Palanpur and the port', 718, [{ x: -4800, y: -6600 }, { x: -4650, y: -11000 }], 2, double),
  ],

  buildingTypes: [
    building({
      id: BUILDING.railhead, key: 'railhead', name: 'Railhead', menu: 'rail', size: { w: 4, d: 2 },
      note: 'Silo, bulk loading, cleaning and a dryer for paddy, beside a siding a whole train fits in. It ends the carrying of sacks, and the wage of those who carry them.',
      siteKinds: ['store'], touches: [{ what: 'track', type: null, within: 1, length: 7 }], most: 1, kit: oneKit, technique: TECHNIQUE.railhead,
      stages: [groundwork([need(GOOD.masonry, 2)], 8), frame([need(GOOD.steelwork, 1)], 10), fitting],
      uses: [{ key: 'open', name: 'Loading trains', effects: [{ kind: 'loading', slots: fx(3) }] }],
      demolition: [crews(8)], salvage: [need(GOOD.steelwork, 0.5)],
    }),
    building({
      id: BUILDING.commonKitchen, key: 'commonKitchen', name: 'Common kitchen', menu: 'kitchens', size: { w: 2, d: 2 },
      note: 'A block of kitchens with boilers. Part of the plate is jowar, bajra and pulses from Maharashtra. Whoever lives near it stops cooking at home; whoever does not, cooks on.',
      siteKinds: ['kitchen', 'homes'], touches: [besideRoad], most: 1, kit: oneKit, technique: TECHNIQUE.commonKitchen,
      stages: [groundwork([need(GOOD.masonry, 2)], 6), frame([need(GOOD.steelwork, 1)], 6), fitting],
      uses: [{ key: 'open', name: 'Cooking for the lanes', effects: [] }],
      salvage: [need(GOOD.steelwork, 0.5)],
    }),
    building({
      id: BUILDING.coveredStore, key: 'coveredStore', name: 'Covered store', menu: 'stores', size: { w: 2, d: 2 },
      note: 'A roof over the plinths. It saves little grain, because little is lost. It saves the work of covering the stacks, and trains can be loaded in the rain.',
      siteKinds: ['store'], touches: [besideRoad], most: 1,
      stages: [groundwork([need(GOOD.masonry, 1)], 4), frame([need(GOOD.steelwork, 1)], 6)],
      uses: [{
        key: 'open', name: 'Storing grain', effects: [
          { kind: 'takesOver', process: PROCESS.plinthLoss, runs: fx(1) }, { kind: 'takesOver', process: PROCESS.coverStacks, runs: fx(1) },
          { kind: 'loading', slots: fx(0.125) },
        ],
      }],
      salvage: [need(GOOD.steelwork, 0.5)],
    }),
    building({
      id: BUILDING.canteen, key: 'canteen', name: 'Canteen', menu: 'kitchens', size: { w: 1, d: 1 },
      note: 'Meals from the same grain, for a few, with no kit. It takes more shifts for each plate than a common kitchen. The langar has its own standing and is not on this list: nobody can place it or requisition it.',
      siteKinds: ['homes', 'kitchen'], touches: [besideRoad], most: 2,
      stages: [groundwork([need(GOOD.masonry, 1)], 5)],
      uses: [{ key: 'open', name: 'Serving meals', effects: [{ kind: 'process', process: PROCESS.canteen, runs: fx(2) }] }],
    }),
    building({
      id: BUILDING.creche, key: 'creche', name: 'Creche', menu: 'care', size: { w: 1, d: 1 },
      note: 'Children are looked after together, by crews on the public rota. The care does not vanish: fewer people do it, and it is counted.',
      siteKinds: ['homes', 'kitchen'], touches: [besideRoad], most: 2,
      stages: [groundwork([need(GOOD.masonry, 1)], 5)],
      uses: [{
        key: 'open', name: 'Looking after children', effects: [
          { kind: 'process', process: PROCESS.creche, runs: fx(1) }, { kind: 'relieves', work: 'care', process: null, shifts: fx(5) },
        ],
      }],
    }),
    building({
      id: BUILDING.housing, key: 'housing', name: 'Housing', menu: 'homes', size: { w: 2, d: 1 },
      note: 'Rooms with water and washrooms. Beside the mandi it houses those who come for the harvest, who now sleep in the sheds. In the lanes it is for those who live there.',
      siteKinds: ['homes', 'store'], touches: [], most: 3,
      stages: [groundwork([need(GOOD.masonry, 2)], 8), frame([need(GOOD.steelwork, 1)], 8)],
      uses: [{ key: 'open', name: 'Lived in', effects: [{ kind: 'houses', crews: fx(2) }, { kind: 'relieves', work: 'household', process: null, shifts: fx(2) }] }],
      demolition: [crews(6)],
    }),
    building({
      id: BUILDING.rechargeWell, key: 'rechargeWell', name: 'Recharge well', menu: 'water', size: { w: 1, d: 1 },
      note: 'Leads the monsoon back into the ground. Slow, and it stands on common land that landless families have fought for.',
      siteKinds: ['waterworks'], terrain: ['open', 'common', 'field'], most: 6,
      stages: [groundwork([need(GOOD.masonry, 0.5)], 4, 1, [1, 4])],
      uses: [{ key: 'open', name: 'Taking in water', effects: [{ kind: 'ecology', stock: STOCK.groundwater, amount: fx(-0.01) }] }],
      demolition: [crews(1)],
    }),
    building({
      id: BUILDING.linedCourse, key: 'linedCourse', name: 'Lined watercourse', menu: 'water', size: { w: 4, d: 1 },
      note: 'Brings canal water to the field without losing it on the way, so that less is pumped. It takes a strip of somebody\'s field.',
      siteKinds: ['waterworks'], terrain: ['field'], touches: [{ what: 'canal', type: null, within: 1, length: 0 }], most: 3,
      stages: [groundwork([need(GOOD.masonry, 2)], 8, 1, [4])],
      uses: [{ key: 'open', name: 'Carrying water', effects: [{ kind: 'ecology', stock: STOCK.groundwater, amount: fx(-0.03) }] }],
    }),
    building({
      id: BUILDING.schoolWorkshop, key: 'schoolWorkshop', name: 'School workshop', menu: 'works', size: { w: 2, d: 2 }, buildable: false, // Kept for the campaign, like the jig shop.
      note: 'Machines to learn on. Twice the trainees in the same class, and no more grain and no fewer hours this year.',
      siteKinds: ['school'], touches: [besideRoad], most: 1, kit: oneKit, technique: TECHNIQUE.workshop,
      stages: [groundwork([need(GOOD.masonry, 1)], 5), fitting], uses: [{ key: 'open', name: 'Teaching', effects: [] }],
    }),
    building({
      id: BUILDING.jig, key: 'jig', name: 'Jig shop', menu: 'works', size: { w: 2, d: 1 }, buildable: false,
      note: 'The Works keeps a kit to make the next ones with less labour. Whoever was promised that kit waits a year.',
      siteKinds: ['works'], most: 1, kit: oneKit, technique: TECHNIQUE.jig,
      stages: [groundwork([need(GOOD.steelwork, 1)], 4), fitting], uses: [{ key: 'open', name: 'Building kits', effects: [] }],
    }),
    building({
      id: BUILDING.openPlinth, key: 'openPlinth', name: 'Open plinth', menu: 'stores', size: { w: 2, d: 2 }, buildable: false,
      note: 'Sacks stacked on a raised floor under covers. What is worked here is on the mandi\'s own card.',
      siteKinds: ['store'], stages: [], uses: [{ key: 'open', name: 'Storing grain', effects: [] }],
    }),
  ],

  lineWorks: [
    {
      id: LINE_WORK.siding, key: 'siding', name: 'Siding', kind: 'siding', minCells: 7, maxCells: 12, terrain: ['open', 'yard', 'field', 'common'], loading: FIXED_ZERO,
      note: 'A track off the line where a whole train can stand while it is loaded. By itself it loads nothing. A railhead needs one.',
      stages: [groundwork([need(GOOD.steelwork, 0.2), need(GOOD.masonry, 0.1)], 8)],
    },
    {
      id: LINE_WORK.loop, key: 'loop', name: 'Passing loop', kind: 'loop', minCells: 0, maxCells: 0, terrain: [], loading: FIXED_ZERO,
      note: 'Lets one train wait while another passes. It adds a slot on this stretch only, so it is worth nothing unless this stretch is the tightest.',
      stages: [groundwork([need(GOOD.steelwork, 2), need(GOOD.masonry, 1)], 10, 2)],
    },
    {
      id: LINE_WORK.secondTrack, key: 'secondTrack', name: 'Second track', kind: 'secondTrack', minCells: 0, maxCells: 0, terrain: [], loading: FIXED_ZERO,
      note: 'The whole stretch doubled. More steel than the Works can spare in these years; a campaign can finish it.',
      stages: [groundwork([need(GOOD.masonry, 6)], 20, 3), { key: 'track', name: 'Laying track', goods: [need(GOOD.steelwork, 12)], shifts: [crews(20)], rounds: 3, season: [] }],
    },
    {
      id: LINE_WORK.repair, key: 'repair', name: 'Repair the line', kind: 'repair', minCells: 0, maxCells: 0, terrain: [], loading: FIXED_ZERO,
      note: 'Puts back the bank and the rails where water took them. Until it is done the stretch carries less, and so does the whole path.',
      stages: [groundwork([need(GOOD.steelwork, 0.25)], 8)],
    },
  ],

  buildings: [
    { type: BUILDING.openPlinth, spot: { ground: GROUND.plain, x: 18, y: 11, turn: 0 } },
    { type: BUILDING.openPlinth, spot: { ground: GROUND.plain, x: 20, y: 11, turn: 0 } },
  ],
  tracks: [
    { work: LINE_WORK.siding, spot: { ground: GROUND.harbour, x: 20, y: 5, turn: 1, length: 8 } },
    { work: LINE_WORK.siding, spot: { ground: GROUND.junction, x: 11, y: 11, turn: 0, length: 10 } },
  ],
};
