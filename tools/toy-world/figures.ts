// Every figure of the toy world, in one place. Each says where it comes from.
// "brief NN" means docs/research/NN. "invented" means nobody measured it: it is a guess that makes
// the structure run, and `main.ts flips` reports which verdicts hang on it.
// Hours are hundredths of an hour for each adult for each day. Goods, power and room are hundredths.
// A block is ten million adults; people are counted in hundred thousands, so 100 people-units = 1 block.

export const SEATS = [
  'North America', 'Europe', 'Northern Eurasia', 'China and Mongolia', 'South Asia', 'Pacific Arc',
  'West Asia, N. Africa', 'West, Central Africa', 'East, South Africa', 'Latin America',
] as const
export const BRANCHES = ['food', 'kitchens', 'care', 'homes', 'cloth and tools', 'power', 'rail', 'steel', 'machines', 'chips'] as const
export const GOODS = ['grain', 'steel', 'cement', 'chips', 'cloth and tools'] as const
export const S = 10, B = 10, G = 5, ROUNDS = 160, YEAR = 4, PERIOD = 20
export const [FOOD, HOUSE, CARE, HOMES, CLOTH, POWER, RAIL, STEEL, MACH, CHIPS] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
export const [gGRAIN, gSTEEL, gCEMENT, gCHIPS, gCLOTH] = [0, 1, 2, 3, 4]

type Figure = { value: number | readonly number[]; sourced: boolean; from: string }
const sourced = <T extends number | readonly number[]>(value: T, from: string) => ({ value, sourced: true, from })
const invented = <T extends number | readonly number[]>(value: T, from: string) => ({ value, sourced: false, from })

const table = {
  // people. Order of seats as in SEATS
  adults: invented([2550, 3900, 1900, 9900, 13500, 6800, 3800, 3300, 3800, 4600], 'general knowledge, rounded, no brief gives them'),
  kidsPer1000: invented([290, 240, 330, 240, 390, 350, 480, 800, 720, 370], 'children for each 1000 adults, general knowledge'),
  oldPer1000: invented([290, 330, 250, 230, 110, 200, 90, 50, 60, 150], 'old people for each 1000 adults, general knowledge'),
  birthPer10000: invented([45, 38, 45, 32, 60, 48, 75, 125, 115, 55], 'births a round for each 10000 adults, general knowledge'),
  schoolRounds: sourced(60, 'brief 03 and panel: schooling takes fifteen years'),
  workRounds: sourced(200, 'arithmetic: fifty years between 15 and 65'),
  oldRounds: invented(64, 'sixteen years after 65'),
  groupShare: invented([600, 250, 150, 720, 180, 100, 620, 260, 120, 540, 340, 120, 300, 450, 250, 450, 400, 150, 500, 350, 150, 350, 500, 150, 350, 480, 170, 580, 250, 170], 'town, country, kept-out people in each 1000'),
  excludedGap: invented([200, 160, 160, 160, 300, 200, 260, 220, 260, 240], 'extra load of the kept-out group, in 1000'),
  womenUnpaid: sourced([630, 650, 680, 720, 766, 720, 800, 780, 760, 730], 'South Asia: brief 03, 289 of 377 minutes. The other seats are invented'),
  womenPaid: invented([440, 440, 460, 440, 300, 420, 260, 420, 420, 400], 'women out of 1000 paid hours'),
  // hours each need takes by hand, and what a full works saves
  hand: invented([200, 280, 120, 80, 120], 'food, kitchens and water, care, homes and journey, cloth and tools'),
  save: invented([170, 215, 65, 60, 90], 'hours a fully run works saves'),
  unpaidPart: invented([100, 850, 700, 500, 100], 'share of the hand hours nobody pays'),
  staff: invented([12, 14, 40, 70, 80], 'hours to run one power, rail, steel, machine, chip works'),
  // opening works: life branches in 1000 of need; base branches counted
  openLife: invented([
    950, 900, 700, 780, 900, 900, 850, 780, 820, 950, 750, 650, 650, 680, 600, 600, 650, 500, 700, 1350, 300, 250, 200, 330, 500,
    550, 600, 500, 570, 900, 500, 500, 450, 580, 500, 150, 120, 120, 240, 200, 200, 180, 180, 290, 250, 550, 500, 450, 480, 500], 'by seat: food, kitchens, care, homes, cloth'),
  openPower: invented([1150, 1080, 1100, 1050, 880, 1000, 1100, 700, 820, 980], 'power made, in 1000 of what the opening works ask'),
  openRail: invented([1250, 1300, 1150, 1250, 950, 1100, 850, 650, 800, 850], 'freight room, in 1000 of what the opening works ask'),
  openSteel: invented([3, 5, 5, 26, 6, 8, 3, 0, 1, 2], 'steel and cement works'),
  openMach: invented([5, 9, 2, 14, 2, 7, 0, 0, 1, 1], 'machine works'),
  openChips: sourced([1, 1, 0, 3, 0, 7, 0, 0, 0, 0], 'brief 14: China 24, Taiwan 18, Korea 17, Japan 17, USA 10, Europe 8 percent, of 12 works'),
  openCrew: invented([850, 880, 900, 920, 800, 900, 820, 700, 760, 850], 'works with a trained crew, in 1000'),
  idlePlant: invented([5, 5, 2, 6, 0, 3, 1, 0, 0, 1], 'works that made luxuries or arms, and can make cloth and tools'),
  emptyHomes: invented([4, 6, 2, 14, 8, 6, 3, 1, 1, 4], 'blocks that spare homes can house. Brief 16 gives Mumbai only, near four homes for ten slum households'),
  coalShare: invented([600, 450, 650, 700, 780, 700, 900, 500, 750, 380], 'power works that burn, in 1000'),
  // the drain
  drainPer100: sourced(52, 'brief 03: imported hours are 52 percent of the core\'s own; brief 10 gives 85 as the high case'),
  coreShare: invented([1000, 900, 0, 0, 0, 350, 0, 0, 0, 0], 'how far the seat lived from the drain'),
  drainFades: invented(18, 'in 1000 a round, as wasteful needs are given up and clerks retrained'),
  // running a works for one round
  usesPower: invented([100, 200, 100, 100, 250, 0, 200, 1000, 400, 800], 'power for one works'),
  makesPower: invented(1000, 'one power works'),
  usesRoom: invented([100, 50, 20, 50, 150, 30, 0, 400, 100, 20], 'freight room for one works'),
  makesRoom: invented(1000, 'one rail works'),
  throughRoom: invented(200, 'of 1000 room, kept for what comes from other seats'),
  oneGood: invented(600, 'of 1000 room, the most one good may take; otherwise grain keeps cement out for ever'),
  carts: invented(120, 'freight room without a railway, for each 100 people-units'),
  partsBite: invented(120, 'of 1000 works, how many stop each round when no spare parts come at all'),
  partsMend: invented(100, 'how many run again each round once parts come'),
  usesChips: invented([2, 2, 2, 1, 2, 3, 3, 4, 6, 6], 'spare parts for one works'),
  makesSteel: invented(400, 'one steel works'),
  makesCement: invented(600, 'one steel works'),
  makesChips: invented(1100, 'one chip works'),
  makesKits: invented(160, 'one machine works, 100 = one kit'),
  kitSteel: invented(200, 'steel in one kit'),
  kitChips: invented(100, 'chips in one kit'),
  siteSteel: invented(150, 'steel to put one works up'),
  siteCement: invented(400, 'cement to put one works up; homes take twice as much'),
  uncrewed: sourced(30, 'brief 14: a new line gives 30 percent'),
  wearPer10000: invented(50, 'works lost to wear a round: a life of about 50 years'),
  yard: invented(8, 'rounds of building work a council lets stand before it refuses more kits'),
  siteWork: invented([350, 350, 320, 530, 280, 440, 440, 620, 570, 1000], 'crew work to finish one works, in hours times blocks'),
  studyWork: invented([250, 250, 700, 200, 280, 480, 420, 500, 700, 1700], 'learning to make one trained crew'),
  teacherGain: sourced(2, 'brief 14: sixteen rounds alone, eight with teachers'),
  teacherReach: invented(3, 'crews one visiting crew can bring on in a round'),
  // carriage
  weight: invented([20, 40, 40, 5, 60], 'room for 100 of each good, at both ends'),
  kitWeight: invented(200, 'room for one kit'),
  plantWeight: invented(400, 'room for one works taken down'),
  takeDown: invented(300, 'crew work to take one works down. Brief 13: Komati takes up to four years'),
  wireRoom: invented(1500, 'power one wire carries; it grows with power works at both ends'),
  wireLoss: sourced(12, 'brief 13: 12 percent of supply lost'),
  // food and ground
  land: invented([2500, 1250, 1900, 1120, 1120, 1040, 620, 1060, 1080, 1850], 'harvest at full means, in 1000 of the seat\'s need'),
  eats: invented(10, 'grain for one people-unit a round'),
  handYield: invented(720, 'harvest without machines, in 1000'),
  smallholders: invented([100, 300, 200, 700, 800, 650, 600, 850, 800, 400], 'land held by small farmers, in 1000'),
  landless: invented([20, 20, 40, 20, 300, 150, 150, 100, 220, 300], 'working people without land or post, in 1000'),
  landShared: invented(20, 'of 1000 without land or post, how many get one each round; trust adds up to ten'),
  openWater: invented([800, 850, 750, 650, 580, 800, 480, 850, 750, 850], 'water stock, 1000 = full'),
  openSoil: invented([750, 750, 700, 680, 650, 750, 600, 700, 650, 750], 'soil, 1000 = whole'),
  draw: invented([5, 4, 5, 7, 9, 5, 8, 3, 5, 4], 'water drawn a round at full pumping'),
  regrow: invented(4, 'water that returns a round'),
  carbonRoom: sourced(642, 'brief 03: 3 tonnes a head allowed against 4.67 spent, in 1000 of forty years at the opening rate'),
  steelCarbon: invented(150, 'carbon of one steel works round, against 100 for one coal works'),
  // blows
  blowPer1000: invented([22, 10, 12, 10, 9, 7], 'odds a round and seat: drought, line down, station down, chip line down, flood, sickness'),
  blowSize: invented([350, 500, 350, 700, 60, 60], 'share lost in 1000; for sickness, hours'),
  blowRounds: invented([3, 4, 3, 4, 1, 3], 'how long'),
  worldSpread: invented(150, 'how far each opening figure differs from world to world, in 1000'),
  // people and rule
  dayCap: invented(1200, 'above twelve hours a need goes unmet instead'),
  openTrust: invented([300, 330, 350, 420, 360, 340, 300, 330, 350, 400], 'DESIGN job 10 opens at 300 to 400'),
  orderCost: invented(60, 'trust lost when people pay and nobody asked'),
  keptGain: invented(12, 'trust for a year of promises kept'),
  brokenCost: invented(40, 'trust for a year of promises broken'),
  loadPerWorks: invented(9, 'what there is to decide: for each works a head'),
  freeDay: invented(950, 'day above which nobody has an evening to give'),
  guardGap: invented(150, 'a day this much shorter than the world\'s starts to be guarded'),
  // goals
  goalDay: sourced(400, 'DESIGN: four hours, paid and unpaid, in every group'),
  goalNeed: invented(850, 'a need counts as met, in 1000'),
  lapse: invented(3, 'rounds a goal may lapse before its clock starts again'),
  goalGap: invented(100, 'days between seats count as even'),
  // ---- second round. A, open goals: six needs, each met in one of two ways
  wayOpen: invented(1150, 'work to put up one works of a way nobody here has gone, in 1000'),
  wayEase: invented(450, 'how much of that falls away once everything of the kind stands that way'),
  lean: invented([
    -100, 50, 0, 200, -100, -50, 150, -150, -100, -200, -50, -150, 200, -100, -50, -150, -150, -200, 0, -200, -150, -200, -200, -200, -200, 100, 100, -100, 150, 50,
    200, -200, -100, -250, -150, 0, 250, -50, -50, -150, 50, -100, -200, 200, 150, 150, 200, 200, -100, 150, 150, 200, 100, 150, -150, 50, 50, 0, 50, 100], 'by seat, how the ground favours the second way: food, kitchens, care, homes, cloth, power'),
  altRoom: invented([120, -30, -10, 60, -90, 0], 'more freight room for a works of the second way: food carried, small kitchens, small clinics, many towns, small shops, small power'),
  altPower: invented([0, 60, 40, -30, 70, 0], 'more power for the same'),
  // B, worlds that differ
  lag: invented(300, 'how far a seat may stand ahead or behind its usual opening in one branch, in 1000'),
  longCount: invented(7, 'long disasters in one game; the short ones are halved in return'),
  longSize: invented(600, 'share lost, in 1000'),
  longRounds: invented(12, 'three years'),
  // C, moved plant
  idle: invented([
    40, 25, 0, 0, 30, 45, 40, 6, 9, 0, 0, 35, 25, 0, 35, 20, 45, 0, 11, 3, 45, 0, 0, 0, 0, 40, 0, 6, 0, 0, 0, 30, 25, 0, 45, 60, 25, 12, 14, 0, 0, 0, 0, 0, 10, 0, 0, 0, 0, 0,
    10, 20, 25, 0, 15, 15, 0, 5, 6, 7, 0, 0, 0, 0, 0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10, 0, 0, 0, 25, 0, 0, 0, 10, 0, 0, 0, 0, 0], 'plant that stands shut, by seat and branch'),
  earlyKits: invented(300, 'of 1000 kits, how many are made in the first ten years'),
  idleRust: invented(100, 'idle plant lost to rust a round, in 10000'),
  rigGain: invented(40, 'skill at stripping and erecting won with each works moved, 0 to 1300'),
  coverPer: invented(40, 'of 1000, how much of a neighbour\'s stoppage each works left standing takes away, up to half'),
  // D, the spare that must arrive in time
  jobOdds: invented(25, 'in 1000 a round, for each branch in each seat: something breaks that needs one right part'),
  downRounds: invented(10, 'how long the branch limps if the part comes too late'),
  downLoss: invented(600, 'share of its works that stand meanwhile, in 1000'),
  spareWeight: invented(150, 'room for one such part with its crew'),
  spareMade: invented(8, 'parts a machine works makes a round, in hundredths'),
  // E, governing as a question
  askOdds: invented(250, 'in 1000 a round and seat: an order is contested'),
  askCost: invented(10, 'hours of one round to settle it, once'),
  tiltGain: invented(150, 'the branch the council chose runs so much better, in 1000, fading over fifteen rounds'),
  tiltLoss: invented(60, 'both branches run so much worse if nobody settled it'),
  // third round, a second attempt: only the town knows what its shut plant can still do, only the place knows what it can take
  matchKinds: invented(3, 'kinds of each plant and of each place, dealt again every year; they fit when they are the same'),
  matchGain: invented(600, 'part of the erecting saved when they fit, in 1000. Half of it is lost when they do not, so blind sending gains nothing'),
  // fourth round. J, joint works, and W, weightier matters
  rainLoss: invented(500, 'plant that is unloaded where no ground is ready, lost in 1000'),
  readyPart: invented(333, 'of the work of taking down and loading, what the receiver does with ground and crew, in 1000'),
  smallMove: invented(1, 'works a giver may still send in silence each round'),
  lot: invented(12, 'works in one weighty job, or all that stands or is wanted if less'),
} satisfies Record<string, Figure>

type Table = typeof table
type Open<T> = T extends number ? number : number[]
export type Figures = { -readonly [K in keyof Table]: Open<Table[K]['value']> }
export type FigureName = keyof Table
export const FIGURES: Record<FigureName, Figure> = table
function fresh(): Figures {
  const out = { ...table } as unknown as Record<string, number | number[]>
  for (const [k, f] of Object.entries(FIGURES)) out[k] = typeof f.value === 'number' ? f.value : [...f.value]
  return out as unknown as Figures
}
/** The figures in use. Only `withFigure` and the variants change them, and they put them back. */
export const F: Figures = fresh()
export function resetFigures(): void { Object.assign(F, fresh()) }
export function scaleFigure(name: FigureName, num: number, den: number): void {
  const v = F[name] as number | number[]
  const one = (x: number) => Math.trunc((x * num + (x < 0 ? -den : den) / 2) / den)
  ;(F as Record<string, number | number[]>)[name] = typeof v === 'number' ? Math.max(1, one(v)) : v.map(one)
}

/** Three cures to try if a recipe wins, one at a time. All off in the base world. */
export const variant = { sharp: 0, scarce: 0, blows: 0, ways: 0, differ: 0, plant: 0, spares: 0, question: 0, match: 0, joint: 0, weighty: 0 }
/** In 1000 of the figures: output of machine shops, and hours by hand. Hours by hand are set for each variant so that all are equally hard. */
export const pace = { kits: 1000, hand: 1000 }
