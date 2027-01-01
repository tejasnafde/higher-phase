// The state of the campaign engine as data, for docs/ENGINE.md. Not engine code: it is the list the document is printed from.
// `node tools/engine-measure/layout.ts` checks that every table has one writer and some reader, and prints sizes and the matrix.
// Every cell is an Int32. A range is what the rules may write; the engine throws when a value leaves it.
export const SIZE = { R: 315, N: 339, E: 1024, G: 16, W: 32, C: 8, A: 90 } as const // regions, nodes with sea zones, stretches, goods, kinds of works, groups by sex, years of age
export const SYSTEMS = {
  W: 'Works', B: 'Building, moving', L: 'Land', D: 'Ground', K: 'Sky', E: 'Power', T: 'Transport', S: 'Stores', P: 'People', H: 'Hours',
  N: 'Needs', C: 'Councils', U: 'Trust', O: 'Habits', R: 'Reaction', M: 'Machines', V: 'Events', G: 'Pledges', Q: 'Congress', Z: 'Goals',
} as const
export type Sys = keyof typeof SYSTEMS
const { R, E, G, W, C, A } = SIZE
type Table = [name: string, owner: Sys, rows: number, shape: string, what: string]
export const TABLES: Table[] = [
  // stores
  ['stock', 'S', R * G, 'region x good', 'tonnes (chips: thousands), 0 to 2e9'],
  ['held', 'S', R * G, 'region x good', 'of that, kept back and not reported; same unit'],
  ['ledger', 'S', G * 12, 'good x 6 counts x 2 words', 'opened, made, used, eaten, spoiled, lost; two words, base 1e9'],
  ['stockRest', 'S', R * G, 'region x good', 'remainders of spoiling, 0 to 9,999'],
  // works
  ['stand', 'W', R * W, 'region x kind', 'lines that stand, 0 to 1e6'],
  ['small', 'W', R * W, 'region x kind', 'of these, built the second way'],
  ['idle', 'W', R * W, 'region x kind', 'lines shut and not scrapped'],
  ['fit', 'W', R * W, 'region x kind', 'state of repair, 0 to 1,000'],
  ['ran', 'W', R * W, 'region x kind', 'share that ran last round, 0 to 1,000'],
  ['limit', 'W', R * W, 'region x kind', 'what held it: 0 nothing, hands, power, a good, room, no need, heat, held ground'],
  ['workRest', 'W', R * W, 'region x kind', 'remainders of wear, 0 to 9,999'],
  // building and moving a works
  ['project', 'B', 4096 * 16, '4,096 rows x 16', 'region, kind, way, lines, source region or 0, stage, 4 goods in, hours done, due, pin, meeting, order, state'],
  ['rig', 'B', R, 'region', 'practice at taking down and putting up, 0 to 1,000'],
  // land
  ['area', 'L', R * 12, 'region x 12 uses', 'hectares; 5 food crops, pulses, fibre, herds, resting, forest, wet land, built'],
  ['field', 'L', R * 10, 'region x 10', 'irrigated, dried rice, will to sow, herds, small, common, co-operative, landless, goods sent back, grain given'],
  // ground
  ['ground', 'D', R * 5, 'region x 5', 'soil, wells, river, cover, ice; millionths of whole, 0 to 1e6'],
  ['groundRest', 'D', R * 5, 'region x 5', 'remainders'],
  // sky
  ['sky', 'K', 32, 'world', 'carbon in million tonnes, methane, haze, sea, veil; heat of the last 24 rounds; spare'],
  ['hot', 'K', R * 2, 'region x 2', 'minutes a day too hot to work outside, inside; 0 to 480'],
  ['emitted', 'K', 16 * 2, 'seat x 2', 'million tonnes by place and by final use'],
  // power
  ['power', 'E', R * 7, 'region x 7', 'noon and evening made, got, short (MWh); lake behind the dams'],
  ['wire', 'E', E * 3, 'stretch x 3', 'MW it can carry, noon and evening flow'],
  // transport
  ['track', 'T', E * 6, 'stretch x 6', 'trains a round, state of repair, closed until, used, loops, queue'],
  ['rolling', 'T', R * 5, 'region x 5', 'train sets, fit to run, away, port berths, berths used'],
  ['coming', 'T', 2 * R * G, '2 rounds x region x good', 'tonnes on the way'],
  ['consignment', 'T', 4096 * 14, '4,096 rows x 14', 'what, how much, from, to, leaves, arrives, where now, pledge, project, pin, rank, state'],
  // people
  ['age', 'P', R * C * A, 'region x 8 groups x 90 years', 'persons, each counted'],
  ['home', 'P', R * 2 * 4, 'region x town, country x 4', 'persons housed: sound, poor, in danger; and empty places'],
  ['crew', 'P', R * W * 4, 'region x kind x 4', 'trained persons: women and men, free and kept out'],
  ['study', 'P', R * W, 'region x kind', 'thousand hours learnt toward the next crews'],
  ['away', 'P', 1024 * 9, '1,024 rows x 9', 'teachers, riggers, relief: from, to, kind, persons, group, back in round, doing what'],
  ['move', 'P', R * 8, 'region x 8', 'persons this year: chosen, agreed, forced, held; came, left; newcomers; sick'],
  ['peopleRest', 'P', R * C * 4, 'region x group x 4', 'remainders of births, deaths, sickness, moves'],
  // hours
  ['use', 'H', R * C * 12, 'region x group x 12 uses', 'thousand hours last round: works, field, building, mending, home, care, journey, learning, governing, guard, asked extra, rest'],
  ['day', 'H', R * C * 3, 'region x group x 3', 'minutes a day per adult: now, at the opening, at the last Congress'],
  ['freed', 'H', R * C * 4, 'region x group x 4', 'hours freed this plan period: to rest, building, learning, governing'],
  // needs
  ['met', 'N', R * C * 8, 'region x group x 8 needs', 'share met last round, 0 to 1,000: food, home, water, light and heat, care, school and creche, goods, journey'],
  ['paid', 'N', R * 8 * 3, 'region x need x 3', 'thousand hours or person-rounds: from store, by extra hours, unmet'],
  // councils
  ['choice', 'C', R * 24 * 3, 'region x 24 choices x 3', 'value, round of the last change, cause of the last change'],
  ['rank', 'C', R * W, 'region x kind', 'what it would build next, 0 to 1e6'],
  ['council', 'C', R * 8, 'region x 8', 'hours it has, hours it needs, office, step of hardening 0 to 5, seven checks as bits, captured, who decides, quiet rounds'],
  ['reported', 'C', R * (G + W), 'region x goods and kinds', 'stock and lines as the books say'],
  ['report', 'C', R * 4, 'region x 4', 'round it is of, by hand or drafted, last checked by hand, gap filled in'],
  // trust
  ['trust', 'U', R * C, 'region x group', 'in the council\'s word, 0 to 1,000'],
  ['cause', 'U', 8192 * 10, '8,192 rows x 10', 'region, group, kind, round, amount, act, good, seat, mended in, before'],
  ['meeting', 'U', 1024 * 8, '1,024 rows x 8', 'region, about, said round, due, day before, way, state'],
  ['told', 'U', R * 2, 'region x 2', 'times told to, times came unasked, this year'],
  // habits
  ['habit', 'O', R * 6 * 5, 'region x 6 x 5', 'step 0 to 3, since, what is said, years children lived so, slid back until'],
  ['question', 'O', R * 2 * 10, 'region x 2 x 10', 'habit, for, against, means, example, argument, teacher, due, by order, state'],
  // reaction
  ['band', 'R', R * 8, 'region x 8', 'core persons, arms, stores in rounds, state of the ground, since, guards of ours out, standing force, signs shown'],
  ['follower', 'R', R * 10, 'region x 10 causes', 'persons: 5 inherited kinds of cause, 5 of our own making'],
  ['door', 'R', 512 * 9, '512 rows x 9', 'region, kind of works, good, reason, amount, seen or reported or not known, since, state'],
  ['case', 'R', 512 * 12, '512 rows x 12', 'accused and wronged: who, act, need, gain, ruling, truth, told by, held since, repaired'],
  // thinking machines
  ['machine', 'M', R * 8, 'region x 8', 'use of drafts in four jobs, skill by hand, halls lit for what, trials, fault'],
  ['robot', 'M', R * W, 'region x kind', 'robots at work'],
  ['learnt', 'M', 64, 'world', 'what trials have shown of how good machines are, by kind of job'],
  // events
  ['hit', 'V', R * 8 * 2, 'region x 8 kinds x 2', 'size of the blow 0 to 1,000, rounds left'],
  ['blow', 'V', 4 * 8, '4 x 8', 'the long blows: kind, place, from, until, stage, stance, depth'],
  ['card', 'V', 64 * 10, '64 rows x 10', 'open matters: which, where, who, need, met, due, answer'],
  ['receipt', 'V', 16384 * 12, '16,384 rows x 12', 'roll, odds, base, place, round, three factors with their acts, called by, answer'],
  ['mark', 'V', 4096 * 5, '4,096 rows x 5', 'what an answer left behind, and until when'],
  ['person', 'V', 512 * 12, '512 rows x 12', 'people known by name: born, home, trade, side, office, alive'],
  // pledges
  ['pledge', 'G', 4096 * 16, '4,096 rows x 16', 'giver, receiver, what, how much, due, fallback, signatures as bits, came, state, need'],
  ['word', 'G', 16 * 16 * 2, 'seat x seat x 2', 'pledges kept, broken'],
  // Congress
  ['rule', 'Q', 64, 'world', 'share for machines, carbon share by seat, what is free, what may be traded, age of each rule'],
  ['mandate', 'Q', 512 * 8, '512 rows x 8', 'emergency powers: which, where, since, until, asked by, body that takes over, task, ended'],
  ['seat', 'Q', 16 * 12, 'seat x 12', 'who plays it, line, votes, voted out until, ready, matters open'],
  ['ballot', 'Q', 32 * 16, '32 rows x 16', 'drafts before the Congress: terms, by whom, votes as bits'],
  // goals
  ['goal', 'Z', 7 * 4, '7 x 4', 'true now, since, last broken, where'],
  ['waited', 'Z', R * C * 2, 'region x group x 2 words', 'hours above four, summed from round one'],
  ['start', 'Z', R * C * 8, 'region x group x 8', 'each measure of life at the opening'],
  ['year', 'Z', 40 * 32, '40 x 32', 'the yearly account'],
]
// What each system reads from the state as it stands when its step begins. Its own tables are left out.
export const READS: Record<Sys, string> = {
  W: 'stock trust hot hit band council learnt robot machine rule crew home mandate habit',
  B: 'stock idle crew use choice trust rule pledge coming band hit study small habit',
  L: 'stock ground hot hit choice trust band crew robot rule machine habit',
  D: 'area field stand hit sky choice ran',
  K: 'ground area stand rule ran field',
  E: 'stand fit ran stock hit hot ground crew rule small choice band',
  T: 'stock reported choice hit band crew pledge mandate stand rule word habit project trust',
  S: 'trust mandate choice stand habit hot ran',
  P: 'met day hot hit stand ground band choice habit trust ran idle project question rule',
  H: 'age crew choice trust robot hot hit band away move mandate home stand machine habit council question meeting project',
  N: 'habit age home stock stand ran rule choice power area',
  C: 'use day stand idle fit ran limit crew age stock coming project ground area field hot power track rolling met paid trust held habit band machine learnt question hit blow card mark pledge word rule mandate goal study home consignment sky wire',
  U: 'met paid day use mandate pledge habit project card case council choice move band machine',
  O: 'hot use held crew idle stand trust mandate case council move age met meeting area day robot',
  R: 'trust met council mandate held field habit stock age project track pledge move day crew hit',
  M: 'ground hot stand crew ran council trust reported stock power report rule use day',
  V: 'fit ground sky hot stand use trust council habit band pledge machine met home day area goal move crew idle mandate age project learnt sick'.replace(' sick', ''),
  G: 'coming consignment project trust rule away band council card stock seat',
  Q: 'council pledge met band goal habit sky day move emitted word case card age waited',
  Z: 'day met sky ground band mandate move council use habit age home emitted case held',
}
// What one system hands to another in the round: amounts, never a write in the other's table.
export const SENDS: [Sys, Sys, string][] = [
  ['W', 'S', 'inputs taken, goods made'], ['W', 'K', 'coal, gas, cement burnt'], ['W', 'E', 'power wanted'], ['W', 'H', 'hours staffed'], ['W', 'D', 'water drunk, dust'], ['W', 'B', 'kits finished'], ['W', 'T', 'sets mended'], ['W', 'M', 'robots built'],
  ['B', 'W', 'lines opened, taken down'], ['B', 'S', 'steel, cement, copper'], ['B', 'T', 'kits and plant to carry; new track'], ['B', 'H', 'building hours'], ['B', 'P', 'homes finished, riggers sent'], ['B', 'L', 'ground built on'], ['B', 'E', 'new wire'], ['B', 'G', 'job finished'],
  ['L', 'S', 'harvest, fertiliser'], ['L', 'D', 'water pumped, soil worked, land cleared'], ['L', 'K', 'methane'], ['L', 'H', 'field hours'], ['L', 'E', 'pumping'],
  ['K', 'V', 'heat for the odds'], ['E', 'S', 'fuel burnt'], ['E', 'K', 'fuel burnt'], ['E', 'W', 'power served'], ['E', 'N', 'evening light and heat'], ['E', 'D', 'cooling water, lake'],
  ['T', 'S', 'loads out and in'], ['T', 'H', 'train and dock crews'], ['T', 'E', 'traction'], ['T', 'K', 'ships and lorries'], ['T', 'G', 'loads delivered'], ['T', 'B', 'plant arrived'], ['T', 'N', 'near loads, seats'],
  ['S', 'L', 'seed left'], ['S', 'K', 'rot'], ['P', 'H', 'hours of study, journeys'], ['P', 'T', 'seats wanted'],
  ['H', 'W', 'hands that came'], ['H', 'L', 'hands that came'], ['H', 'B', 'hands that came'], ['H', 'T', 'hands that came'], ['H', 'P', 'hours of study'], ['H', 'C', 'hours to govern'], ['H', 'N', 'extra hours given'], ['H', 'R', 'hours on guard'],
  ['N', 'S', 'food, goods, medicine used'], ['N', 'H', 'hours by hand'], ['N', 'P', 'hunger, sickness, deaths'], ['N', 'U', 'who paid and was not asked'], ['N', 'D', 'waste returned or not'], ['N', 'E', 'light and heat wanted'],
  ['C', 'H', 'hours asked for'], ['C', 'B', 'sites begun'], ['C', 'G', 'offers, asks'], ['C', 'U', 'meetings called'], ['C', 'O', 'questions opened'], ['C', 'T', 'loads asked for'], ['C', 'V', 'answers when nobody else does'],
  ['O', 'U', 'an argument won fairly'], ['O', 'Q', 'a movement votes a seat out'], ['R', 'S', 'goods through a door, raids'], ['R', 'T', 'track cut'], ['R', 'P', 'dead, gone over'], ['R', 'U', 'held, freed, killed'], ['R', 'W', 'works damaged'],
  ['M', 'H', 'hours saved, hours to check'], ['M', 'C', 'drafts'], ['V', 'W', 'works broken'], ['V', 'P', 'dead, sick'], ['V', 'D', 'cover burnt'], ['V', 'S', 'goods lost'], ['V', 'T', 'track washed out'], ['V', 'G', 'needs named on a card'], ['V', 'O', 'doors opened to a question'], ['V', 'R', 'a wrong, a leak'], ['V', 'C', 'a recall'], ['V', 'H', 'hands an answer costs'], ['V', 'M', 'one fault everywhere on one morning'], ['N', 'K', 'cooking and heating fires'],
  ['G', 'T', 'paths booked'], ['G', 'B', 'plant promised'], ['G', 'P', 'crews promised'], ['G', 'D', 'river water let down as promised'], ['G', 'E', 'power promised over a wire'], ['G', 'U', 'kept, broken'], ['Q', 'U', 'ordered, given back'], ['Q', 'R', 'rulings, force raised or ended'], ['Q', 'G', 'pledges adopted'], ['Q', 'C', 'mandates of offices'],
]
const names = new Map(TABLES.map((t) => [t[0], t])), ids = Object.keys(SYSTEMS) as Sys[]
export function check(): string[] {
  const bad: string[] = []
  if (names.size !== TABLES.length) bad.push('a table stands twice')
  for (const s of ids) for (const n of READS[s].split(' ')) { const t = names.get(n); if (!t) bad.push(`${s} reads ${n}, which is not there`); else if (t[1] === s) bad.push(`${s} lists its own ${n}`) }
  const own = new Set(['ledger', 'stockRest', 'workRest', 'groundRest', 'peopleRest', 'rig', 'receipt', 'person', 'freed', 'told', 'start', 'year', 'follower', 'door', 'rank', 'cause', 'ballot']) // read by their owner, the screen or a test alone
  for (const t of TABLES) if (!own.has(t[0]) && !ids.some((s) => READS[s].split(' ').includes(t[0]))) bad.push(`nobody reads ${t[0]}`)
  return bad
}
export const words = TABLES.reduce((n, t) => n + t[2], 0)
if (process.argv[1]?.endsWith('layout.ts')) {
  const bad = check()
  console.log(bad.length ? bad.join('\n') : 'layout is sound', '\n')
  for (const t of TABLES) console.log(`| ${t[0]} | ${t[1]} | ${t[3]} | ${t[2].toLocaleString('en')} | ${t[4]} |`)
  console.log(`\n${TABLES.length} tables, ${words.toLocaleString('en')} whole numbers, ${(words * 4 / 1e6).toFixed(2)} MB`)
  console.log('\n   ' + ids.join(' ') + '\n')
  const none: string[] = []
  for (const a of ids) {
    let row = a + '  '
    for (const b of ids) {
      const r = READS[b].split(' ').some((n) => names.get(n)![1] === a), s = SENDS.some((x) => x[0] === a && x[1] === b)
      row += (a === b ? '#' : r && s ? 'b' : r ? 'r' : s ? 's' : '.') + ' '
      if (a !== b && !r && !s) none.push(a + b)
    }
    console.log(row)
  }
  const pairs = none.filter((p) => p[0]! < p[1]! && none.includes(p[1]! + p[0]!))
  console.log(`\n${ids.length * (ids.length - 1) - none.length} of ${ids.length * (ids.length - 1)} one-way links; no link either way: ${pairs.length} pairs: ${pairs.join(' ')}`)
  for (const a of ids) console.log(a, 'does not act on', none.filter((p) => p[0] === a).map((p) => p[1]).join(' '))
}
