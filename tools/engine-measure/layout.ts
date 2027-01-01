// The state of the campaign engine as data, for docs/ENGINE.md and its appendix. Not engine code: it is the list the documents are printed from.
// `node tools/engine-measure/layout.ts` checks it and prints sizes and the matrix; with `doc` it prints docs/ENGINE-TABLES.md.
// Every cell is an Int32. "x 2 words" is one whole number kept in two cells, base 1e9. The engine stops when a value leaves its range.
export const SIZE = { R: 315, N: 339, E: 1024, G: 16, W: 32, C: 8, A: 90 } as const // regions, places with sea zones, stretches, goods, kinds of works, groups by sex, years of age
export const SYSTEMS = {
  W: 'Works', B: 'Building, moving', L: 'Land', D: 'Ground', K: 'Sky', E: 'Power', T: 'Transport', S: 'Stores', P: 'People', H: 'Hours',
  N: 'Needs', C: 'Councils', U: 'Trust', O: 'Habits', R: 'Reaction', M: 'Machines', V: 'Events', G: 'Pledges', Q: 'Congress', Z: 'Goals',
} as const
export type Sys = keyof typeof SYSTEMS
const { R, E, G, W, C, A } = SIZE
type Table = [name: string, owner: Sys | 'F', rows: number, shape: string, what: string] // F is the frame: no system, it keeps time and the post
export const TABLES: Table[] = [
  ['head', 'F', 64, 'world', 'version, seed, round, tick, which turn comes next (close, open, play), number of accepted commands, free rows of each list'],
  ['late', 'F', 4096 * 10, '4,096 rows x 10', 'post for the next opening: identity, from, to, kind, place, what, amount in 2 words, cause, state'],
  // stores
  ['stock', 'S', R * G * 2, 'region x good x 2 words', 'kg (chips: pieces), everything in the yards, 0 to 2e12'],
  ['held', 'S', R * G, 'region x good', 'tonnes of stock kept back and left out of the books'],
  ['promised', 'S', R * G * 2, 'region x good x 2 words', 'kg of stock booked for a load, a pledge or a site, and for nothing else'],
  ['ledger', 'S', G * 8 * 2, 'good x 8 x 2 words', 'opened, made, used, eaten, spoiled, lost, salvaged, on the way; kg'],
  // works
  ['ran', 'W', R * W, 'region x kind', 'line-days run last round, whole number'],
  ['limit', 'W', R * W, 'region x kind', 'which thing refused it: hands, noon, evening, water, a good, repair, no need, held ground'],
  // building and moving. A lot is the same plant in the same place, way, state and repair
  ['lot', 'B', 16384 * 12, '16,384 rows x 12', 'place, kind, way, lines, state (kit, running, shut, in pieces, on the way, being put up), repair 0 to 1,000, round opened, taught by, for whom, pledge, load, site'],
  ['project', 'B', 4096 * 16, '4,096 rows x 16', 'region, kind, way, lines, lot, stage, kg of 4 goods delivered, minutes done in 2 words, due, meeting, order, answers of four as bits, state'],
  ['rig', 'B', R, 'region', 'practice at taking down and putting up, 0 to 1,000'],
  // land
  ['area', 'L', R * 12, 'region x 12 uses', 'hectares; 5 food crops, pulses, fibre, herds, resting, forest, wet land, built'],
  ['field', 'L', R * 10, 'region x 10', 'irrigated, dried rice, will to sow, herds, small, common, co-operative, landless, bundle agreed, bundle delivered'],
  // ground
  ['ground', 'D', R * 5, 'region x 5', 'soil, wells, river store, cover, ice; millionths of whole, 0 to 1e6'],
  ['groundRest', 'D', R * 5, 'region x 5', 'remainders, one for each stock'],
  ['wood', 'D', R * 4, 'region x 4', 'hectares of forest burnt, young, grown, old'],
  // sky
  ['sky', 'K', 64, 'world', 'carbon in kg (3 words), net of this year, methane, haze, sea, veil; heat of the last 24 rounds; remainders'],
  ['hot', 'K', R * 2, 'region x 2', 'minutes a day too hot to work outside, inside; 0 to 480'],
  ['emitted', 'K', 16 * 4, 'seat x 2 x 2 words', 'tonnes this year by place and by final use'],
  // power
  ['power', 'E', R * 9, 'region x 9', 'noon and evening made, used, refused (MWh); lake, battery held, battery room'],
  ['wire', 'E', E * 3, 'stretch x 3', 'MWh a round it can carry in one of the two hours; noon and evening used'],
  // transport
  ['track', 'T', E * 14, 'stretch x 14', 'train paths a round, single or double, repair, closed until, days; sets, sets fit, sets coming, crews, berths; tonnes of room out and back, used out and back'],
  ['consignment', 'T', 12288 * 10, '12,288 rows x 10', 'what, kg in 2 words, from, to, pin, arrives, rank, for whom (pledge or site), state'],
  // people
  ['age', 'P', R * C * A, 'region x 8 groups x 90 years', 'persons at home here, each counted once'],
  ['home', 'P', R * 2 * 4, 'region x town, country x 4', 'persons housed: sound, poor, in danger; and empty places'],
  ['crew', 'P', R * W * 2 * 4, 'region x kind x women, men x 4 ages', 'persons by their one main trade; the sum is never more than the adults of that age'],
  ['study', 'P', R * W, 'region x kind', 'thousand hours learnt toward the next crews'],
  ['away', 'P', 1024 * 10, '1,024 rows x 10', 'persons lent: home, where, trade, group, age band, number, back in round, doing what, pledge, state'],
  ['move', 'P', R * 10, 'region x 10', 'persons this year: wish to go, found a home, chosen, agreed, forced, held; came, left; waiting over a year; sick'],
  ['peopleRest', 'P', R * C * 4, 'region x group x 4', 'remainders of births, deaths, sickness, moves'],
  // hours
  ['use', 'H', R * C * 11 * 2, 'region x group x 11 uses x 2 words', 'minutes last round: works, field, building, mending, home, care, journey, guard, learning, governing, rest'],
  ['asked', 'H', R * C * 2, 'region x group x 2 words', 'minutes of the above that were given unasked'],
  ['base', 'H', R * C * 3, 'region x group x 3', 'minutes a day: at the opening of the game, of the year, of the plan period'],
  ['freed', 'H', R * C * 4 * 2, 'region x group x 4 x 2 words', 'minutes freed this plan period: to rest, building, learning, governing'],
  // needs
  ['unserved', 'N', R * C * 8, 'region x group x 8 needs', 'persons who did not get it last round: food, home, water, light and heat, care, school and creche, household goods, journey'],
  ['paid', 'N', R * 8 * 3, 'region x need x 3', 'persons served from the reserve, by extra hours, and asked for payment'],
  // councils
  ['choice', 'C', R * 24 * 3, 'region x 24 choices x 3', 'value, round of the last change, cause of the last change'],
  ['council', 'C', R * 10, 'region x 10', 'tasks open, minutes each, tasks the people settled, tasks an office settled, step of hardening 0 to 5, seven checks as bits, captured, who decides, quiet rounds, turn in the queue'],
  ['reported', 'C', R * (G + W + 3), 'region x goods, kinds, soil, wells, cover', 'what the books say; planning reads nothing else'],
  ['report', 'C', R * 5, 'region x 5', 'round it is of, by hand or drafted, last checked by hand, gap filled in, last count by another district'],
  // trust
  ['trust', 'U', R * C, 'region x group', 'in the council\'s word, 0 to 1,000'],
  ['loss', 'U', R * C * 8 * 3, 'region x group x 8 causes x 3', 'what each cause has taken and not given back, its round, the act that did it'],
  ['meeting', 'U', 1024 * 10, '1,024 rows x 10', 'region, about which live act, what was missing then, due, day before, persons who came, objections, answer, shifts unasked, state'],
  ['judged', 'U', 1024 * 12, '1,024 rows x 12', 'orders under judgement: act, region, group, until; meals missed, day, carrying and child care before; taken; state'],
  ['told', 'U', R * 2, 'region x 2', 'times told to, times came unasked, this year'],
  // habits
  ['habit', 'O', R * 6 * 5, 'region x 6 x 5', 'step 0 to 3, since, what is said, years children lived so, slid back until'],
  ['question', 'O', R * 2 * 10, 'region x 2 x 10', 'habit, for, against, means, example, argument, a trial of our own, due, by order, state'],
  // reaction
  ['band', 'R', R * 10, 'region x 10', 'core persons, arms, tonnes of stores, state of the ground, since, militia out, standing force, arms of the district, signs shown, who keeps the keys'],
  ['follower', 'R', R * 10, 'region x 10 causes', 'persons, each once by main cause: 5 inherited, 5 of our own making'],
  ['door', 'R', 512 * 9, '512 rows x 9', 'region, kind of works, good, reason, amount, seen or reported or not known, since, state'],
  ['case', 'R', 512 * 12, '512 rows x 12', 'accused and wronged: who, act, need, gain, ruling, truth, told by, held since, hearing by, truth out by'],
  // thinking machines
  ['machine', 'M', R * 8, 'region x 8', 'use of drafts in four jobs, skill by hand, maker, trials, fault'],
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
  ['pledge', 'G', 4096 * 18, '4,096 rows x 18', 'giver, receiver, what, promised, reserved, sent, arrived, released (kg, 2 words each), due, otherwise, signatures as bits, state'],
  ['word', 'G', 16 * 16 * 2, 'seat x seat x 2', 'pledges kept, broken'],
  // Congress
  ['rule', 'Q', 64, 'world', 'share for machines, carbon share by seat, what is free, what may be traded, order of ranks, age of each rule'],
  ['mandate', 'Q', 512 * 8, '512 rows x 8', 'orders and powers: which, where, since, until, asked by, body that takes over, task, how it ended'],
  ['seat', 'Q', 16 * 12, 'seat x 12', 'who plays it, line, votes, voted out until, ready, matters open, captured'],
  ['ballot', 'Q', 32 * 16, '32 rows x 16', 'drafts before the Congress: terms, by whom, votes as bits'],
  // goals: what proves a win or a loss, and nothing else decides it
  ['proof', 'Z', R * C * 16, 'region x group x 16', 'this quarter: minutes worked, adult-days, longest trade (2 words each), persons unserved of six needs, adults who took a turn with a vote, proposals decided, recall open; quarters failed this year as bits'],
  ['place', 'Z', R * 12, 'region x 12', 'this year: persons charged, in danger, in poor homes, waiting over a year to move, forced, held; compelled acts, arms, standing force, held ground, tasks an office settled, quarters failed as bits'],
  ['past', 'Z', R * 3 * 7, 'region x soil, wells, cover x 7', 'at the opening, and at the last six year ends; millionths'],
  ['streak', 'Z', 16, 'world', 'rounds in a row of each way to lose; net carbon of the year; veil used; won in round'],
  ['goal', 'Z', 7 * 4, '7 x 4', 'quarters passed this year as bits, since, last broken, where'],
  ['waited', 'Z', R * C * 2, 'region x group x 2 words', 'minutes above four hours, summed from round one'],
  ['start', 'Z', R * C * 8, 'region x group x 8', 'each measure of life at the opening'],
  ['year', 'Z', 40 * 32, '40 x 32', 'the yearly account'],
]
// What each system reads from others, as it stands when its phase begins. Goals read only their own evidence.
export const READS: Record<Sys, string> = {
  W: 'lot choice hit band council learnt robot machine rule crew mandate habit',
  B: 'crew choice trust rule pledge consignment band hit meeting habit',
  L: 'ground hot hit choice trust band robot rule machine habit learnt',
  D: 'area field lot hit sky choice',
  K: 'ground wood area lot rule field',
  E: 'lot hit hot ground crew rule choice band',
  T: 'reported choice hit band crew pledge mandate lot rule word project',
  S: 'mandate choice lot hot rule',
  P: 'unserved use hot hit lot band choice habit trust project question rule',
  H: 'age crew choice robot hot hit band away mandate home machine habit council question meeting project',
  N: 'habit age home lot rule choice power',
  C: 'use lot limit crew age promised consignment project area field hot power track unserved paid trust loss habit band machine learnt question hit blow card mark pledge word rule mandate goal study home sky wire move',
  U: 'unserved paid use base mandate pledge habit project card case council choice move band machine',
  O: 'hot use crew lot trust mandate case council move age meeting area robot',
  R: 'trust loss unserved council mandate held field habit age project track pledge move crew hit',
  M: 'ground hot lot crew council trust reported power report rule use',
  V: 'lot wood ground sky hot use trust council habit band pledge machine unserved home area goal move crew mandate age project learnt',
  G: 'consignment project trust rule away band council card seat lot',
  Q: 'council pledge unserved band goal habit sky use move emitted word case card age waited',
  Z: '',
}
// Messages. The class says when a message is made, when it is used, what a refusal means and how it is kept.
export const CLASSES = {
  ask: ['Ask', 'Grant', 'The part refused does not run. Its reason goes to `limit` or `unserved`. It is asked again next round, never owed', 'Not kept: both phases are in the closing turn'],
  post: ['Run', 'Post', 'Cannot be refused: it was granted', 'Not kept: same turn'],
  word: ['Post, Live or Judge', 'a later phase of the same closing', 'Cannot be refused: it is a fact', 'Not kept: same turn'],
  late: ['any phase of the closing, or Blows', 'Blows, at the next opening', 'Taken as far as the thing is there; the rest lapses, and the row says so', 'A row of `late`, in every save until used'],
  plan: ['Choose', 'Settle or Book, same opening', 'Back to the list of open wants with its reason', 'Not kept: same turn. What is accepted is a row of its owner'],
  act: ['Play: a command', 'the same turn, after all claims of that turn are heard', 'The seat is told why, and what would make it possible', 'The accepted act is a row of its owner; the command is in the log'],
  tick: ['Play: the turn of its pin or date', 'the same turn', 'Goods and path were reserved. If the way is shut, the load waits or turns back', 'The load\'s row'],
} as const
export type Class = keyof typeof CLASSES
export const SENDS: [Sys, Sys, Class, string][] = [
  ['W', 'S', 'ask', 'inputs of a recipe'], ['W', 'S', 'post', 'goods made'], ['W', 'E', 'ask', 'current'], ['W', 'H', 'ask', 'hands'], ['W', 'D', 'ask', 'water'], ['W', 'K', 'post', 'coal, gas and cement burnt'], ['W', 'N', 'post', 'meals, water, care, teaching given'], ['W', 'B', 'post', 'wear; kits finished'], ['W', 'T', 'post', 'train sets mended, track mended'], ['W', 'M', 'post', 'robots built'],
  ['B', 'S', 'ask', 'steel, cement, copper, parts'], ['B', 'H', 'ask', 'building hours'], ['B', 'T', 'plan', 'pieces to carry'], ['B', 'S', 'post', 'steel from scrapped plant'], ['B', 'P', 'word', 'homes finished'], ['B', 'L', 'word', 'ground built on'], ['B', 'E', 'word', 'new wire'], ['B', 'T', 'word', 'new track'], ['B', 'G', 'word', 'job finished'],
  ['L', 'S', 'ask', 'fertiliser, seed'], ['L', 'H', 'ask', 'field hours'], ['L', 'D', 'ask', 'water'], ['L', 'E', 'ask', 'pumping'], ['L', 'S', 'post', 'harvest'], ['L', 'K', 'post', 'methane'], ['L', 'D', 'post', 'soil worked, land cleared'],
  ['D', 'K', 'word', 'carbon taken up by wood and soil, or lost by fire'], ['D', 'Z', 'word', 'soil, wells, cover at the year\'s end'], ['K', 'Z', 'word', 'heat, net carbon, veil'],
  ['E', 'S', 'ask', 'fuel'], ['E', 'H', 'ask', 'station hands'], ['E', 'D', 'ask', 'cooling water'], ['E', 'K', 'post', 'fuel burnt'],
  ['T', 'H', 'ask', 'train and dock crews'], ['T', 'E', 'ask', 'traction'], ['T', 'K', 'post', 'ships and lorries'], ['T', 'S', 'tick', 'loads out and in'], ['T', 'B', 'tick', 'pieces arrived'], ['T', 'G', 'tick', 'receipt of a load'],
  ['P', 'H', 'ask', 'study, journeys'], ['P', 'T', 'late', 'seats for those who move'], ['P', 'Z', 'word', 'homes, wishes to move, forced, held'],
  ['H', 'P', 'post', 'hours of study'], ['H', 'C', 'post', 'hours to govern'], ['H', 'Z', 'word', 'minutes worked, adult-days, longest trade'],
  ['N', 'S', 'ask', 'food, household goods, medicine'], ['N', 'H', 'ask', 'work by hand for what failed'], ['N', 'E', 'ask', 'light and heat'], ['N', 'K', 'post', 'cooking and heating fires'], ['N', 'D', 'post', 'waste returned or not'], ['N', 'P', 'word', 'hunger, sickness'], ['N', 'U', 'word', 'who went without, who paid'], ['N', 'Z', 'word', 'persons unserved, persons charged'],
  ['C', 'H', 'ask', 'hours for the tasks that are open'], ['C', 'B', 'plan', 'sites begun'], ['C', 'G', 'plan', 'offers, asks'], ['C', 'O', 'plan', 'questions opened'], ['C', 'T', 'plan', 'wants and surpluses'], ['C', 'V', 'plan', 'answers when nobody else does'], ['C', 'U', 'act', 'meetings called'], ['C', 'R', 'word', 'an office that became a core'], ['C', 'Z', 'word', 'turns taken, proposals decided, recall open, tasks an office settled'],
  ['U', 'S', 'late', 'what is kept back or given out again'], ['U', 'H', 'late', 'shifts unasked for a live act'],
  ['O', 'U', 'word', 'an argument won fairly'], ['O', 'Q', 'late', 'a movement votes a delegate out'],
  ['R', 'S', 'late', 'goods through a door, raids'], ['R', 'T', 'late', 'track cut'], ['R', 'P', 'late', 'dead, gone over, come back'], ['R', 'B', 'late', 'plant damaged'], ['R', 'U', 'word', 'people held, freed, killed'], ['R', 'H', 'ask', 'guards'], ['R', 'Z', 'word', 'arms, standing force, held ground'],
  ['M', 'H', 'ask', 'checking by hand'], ['M', 'C', 'late', 'drafts for the next books'],
  ['V', 'B', 'late', 'plant broken'], ['V', 'P', 'late', 'dead, sick'], ['V', 'D', 'late', 'forest burnt'], ['V', 'S', 'late', 'goods lost'], ['V', 'T', 'late', 'track washed out'], ['V', 'G', 'late', 'a need named on a card'], ['V', 'O', 'late', 'a door opened to a question'], ['V', 'R', 'late', 'a wrong, a leak'], ['V', 'C', 'late', 'a recall'], ['V', 'M', 'late', 'one fault in all drafts of one maker'], ['V', 'H', 'ask', 'hands an answer costs'],
  ['G', 'S', 'act', 'goods reserved'], ['G', 'T', 'act', 'path reserved'], ['G', 'B', 'act', 'plant reserved'], ['G', 'P', 'act', 'crews reserved'], ['G', 'D', 'ask', 'river water let down as promised'], ['G', 'E', 'ask', 'current promised over a wire'], ['G', 'U', 'word', 'kept, broken'],
  ['Q', 'U', 'act', 'ordered, given back'], ['Q', 'G', 'act', 'pledges adopted'], ['Q', 'C', 'act', 'mandates of offices'], ['Q', 'R', 'word', 'rulings, force raised or ended'], ['Q', 'Z', 'word', 'acts that compelled somebody, what is free, who took part'],
]
const names = new Map(TABLES.map((t) => [t[0], t])), ids = Object.keys(SYSTEMS) as Sys[]
export function check(): string[] {
  const bad: string[] = []
  if (names.size !== TABLES.length) bad.push('a table stands twice')
  for (const s of ids) for (const n of READS[s].split(' ').filter(Boolean)) { const t = names.get(n); if (!t) bad.push(`${s} reads ${n}, which is not there`); else if (t[1] === s) bad.push(`${s} lists its own ${n}`) }
  const own = new Set(['stock', 'ledger', 'ran', 'rig', 'groundRest', 'peopleRest', 'asked', 'freed', 'judged', 'told', 'follower', 'door', 'receipt', 'person', 'ballot', 'start', 'year', 'proof', 'place', 'past', 'streak']) // read by their owner, the screen or a test alone
  for (const t of TABLES) if (t[1] !== 'F' && !own.has(t[0]) && !ids.some((s) => READS[s].split(' ').includes(t[0]))) bad.push(`nobody reads ${t[0]}`)
  for (const n of own) if (!names.has(n)) bad.push(`${n} is gone`); else if (ids.some((s) => READS[s].split(' ').includes(n))) bad.push(`${n} has a reader`)
  for (const [a, b] of SENDS) if (a === b) bad.push(`${a} sends to itself`)
  if (new Set(SENDS.map((s) => s.join())).size !== SENDS.length) bad.push('a message stands twice')
  for (const s of ids) if (READS.C.includes('stock ') || READS.C.includes('ground ')) { bad.push(`${s}: planning may read only the books`); break }
  if (ids.some((a) => a !== 'Z' && SENDS.some(([x, y, c]) => x === a && y === 'Z' && c !== 'word'))) bad.push('evidence is a fact and comes as a word')
  return bad
}
export const words = TABLES.reduce((n, t) => n + t[2], 0)
const matrix = (): [string, string[], number] => {
  const none: string[] = []; let out = '   ' + ids.join(' ') + '\n'
  for (const a of ids) { let row = a + '  '
    for (const b of ids) { const r = READS[b].split(' ').some((n) => n && names.get(n)![1] === a), s = SENDS.some((x) => x[0] === a && x[1] === b); row += (a === b ? '#' : r && s ? 'b' : r ? 'r' : s ? 's' : '.') + ' '; if (a !== b && !r && !s) none.push(a + b) }
    out += row.trimEnd() + '\n' }
  return [out, none.filter((p) => p[0]! < p[1]! && none.includes(p[1]! + p[0]!)), ids.length * (ids.length - 1) - none.length]
}
if (process.argv[1]?.endsWith('layout.ts')) {
  const bad = check(); if (bad.length) { console.log(bad.join('\n')); process.exit(1) }
  const [grid, pairs, links] = matrix(), total = `${TABLES.length} tables, ${words.toLocaleString('en')} whole numbers, ${(words * 4 / 1e6).toFixed(2)} MB`, name = (s: Sys | 'F') => (s === 'F' ? 'the frame' : SYSTEMS[s])
  if (process.argv[2] !== 'doc') console.log(`layout is sound\n${total}\n\n${grid}\n${links} of ${ids.length * (ids.length - 1)} one-way links; no link either way: ${pairs.length}: ${pairs.join(' ')}\n${SENDS.length} messages`)
  else {
    console.log('# The campaign engine: tables and messages\n\nPrinted by `node tools/engine-measure/layout.ts doc`. Do not edit by hand. The rules stand in `ENGINE.md`.\n')
    console.log(`## Tables\n${total}. Every cell is a signed 32-bit whole number. "2 words" is one number kept in two cells, base 1,000 million.\n\n| Table | Owner | Shape | Cells | What, unit, range |\n|---|---|---|---|---|`)
    for (const t of TABLES) console.log(`| ${t[0]} | ${name(t[1])} | ${t[3]} | ${t[2].toLocaleString('en')} | ${t[4]} |`)
    console.log('\n## Classes of message\n| Class | Made in | Used in | If refused | How it is kept |\n|---|---|---|---|---|')
    for (const [k, c] of Object.entries(CLASSES)) console.log(`| **${k}** | ${c.join(' | ')} |`)
    console.log('\n## Messages\n| From | To | Class | What |\n|---|---|---|---|')
    for (const [a, b, c, w] of SENDS) console.log(`| ${name(a)} | ${name(b)} | ${c} | ${w} |`)
    console.log('\n## What each system reads\n| System | Tables of others |\n|---|---|')
    for (const s of ids) console.log(`| ${name(s)} | ${READS[s] ? READS[s].split(' ').join(', ') : 'none: only its own evidence'} |`)
  }
}
