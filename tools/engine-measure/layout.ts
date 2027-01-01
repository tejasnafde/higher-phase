// The state of the campaign engine as data, for docs/ENGINE.md and its appendix. Not engine code: it is the list the documents are printed from.
// `node tools/engine-measure/layout.ts` checks it and prints sizes and the matrix; with `doc` it prints docs/ENGINE-TABLES.md.
// Every cell is an Int32. The engine stops when a value passes the most its field can hold.
export const SIZE = { R: 315, N: 339, E: 1024, G: 16, W: 32, C: 8, A: 90 } as const // regions, places with sea zones, stretches, goods, kinds of works, groups by sex, years of age
export const SYSTEMS = {
  W: 'Works', B: 'Building, moving', L: 'Land', D: 'Ground', K: 'Sky', E: 'Power', T: 'Transport', S: 'Stores', P: 'People', H: 'Hours',
  N: 'Needs', C: 'Councils', U: 'Trust', O: 'Habits', R: 'Reaction', M: 'Machines', V: 'Events', G: 'Pledges', Q: 'Congress', Z: 'Goals',
} as const
export type Sys = keyof typeof SYSTEMS
const { R, E, G, W, C, A } = SIZE
type Table = [name: string, owner: Sys | 'F', rows: number, of: string, fields: string] // F is the frame: no system, it keeps time
// Fields of one row, divided by ';'. 'name xN 2w <= most': N of them, each in 2 words, and the most that can really stand there. Without 2w one word.
// The most follows from these: 200 million people in a region, 2 thousand million tonnes of a good in a yard, 92 days, 1,440 minutes a day.
const MAN = '2e8', KG = '2e12', MIN = '2.7e13', WORLD = '8e15', ID = '2e9', ROUND = '1e6'
export const TABLES: Table[] = [
  ['head', 'F', 1, 'world', `version; seed; round; tick; next turn (close, open, play); speed; bot point; commands accepted; won in round; lost in round; free rows x20; spare x34 <= ${ID}`],
  // stores
  ['stock', 'S', R * G, 'region x good', `in the yard 2w <= ${KG}; kept back and left out of the books 2w <= ${KG}; promised to a load, pledge or site 2w <= ${KG}; reserve, for rank 1 alone 2w <= ${KG}`],
  ['ledger', 'S', G, 'good', `opened, made, used, eaten, spoiled, lost, salvaged, on the way x8 2w <= ${WORLD}`],
  // works
  ['ran', 'W', R * W, 'region x kind', 'line-days run <= 1e8; what refused the rest <= 64'],
  // building and moving
  ['lot', 'B', R * W * 2 * 4, 'region x kind x way x 4 places', `lines running; lines shut <= 1e6; repair <= 1000; rounds run <= 1000; taught by <= ${ID}`],
  ['kit', 'B', R * W, 'region x kind', 'kits waiting; of these promised to a site <= 1e6'],
  ['project', 'B', 4096, 'row', `region; kind; way; lines; plant taken from (region, kind, way, place); repair; stage; due; meeting; order; four answers as bits; state; load <= ${ID}; goods brought x4 2w <= ${KG}; minutes done 2w <= ${MIN}; minutes needed 2w <= ${MIN}`],
  ['rig', 'B', R, 'region', 'practice at taking down and putting up <= 1000'],
  // land
  ['area', 'L', R, 'region', 'hectares: 5 food crops, pulses, fibre, herds, resting, forest, wet land, built x12 <= 1e9'],
  ['field', 'L', R, 'region', `irrigated; dried rice; small; common; co-operative <= 1e9; will to sow <= 1000; herds; landless <= 1e9; bundle agreed 2w; bundle delivered 2w <= ${KG}`],
  // ground
  ['ground', 'D', R, 'region', 'soil, wells, river store, cover, ice, in millionths x5 <= 1e6; remainders x5 <= 1e9'],
  ['wood', 'D', R, 'region', 'hectares burnt, young, grown, old x4 <= 1e9'],
  // sky
  ['sky', 'K', 1, 'world', `carbon in the air since 2030, kg 2w; net of this year 2w; fuel dug, fuel burnt x2 2w <= ${WORLD}; methane; haze; sea; veil <= 1e8; heat of the last 24 rounds x24 <= 1e8; remainders x4 <= 1e9`],
  ['hot', 'K', R, 'region', 'minutes a day too hot to work outside, inside x2 <= 480'],
  ['emitted', 'K', 16, 'seat', `kg this year by place, by final use x2 2w <= ${WORLD}`],
  // power
  ['power', 'E', R, 'region', 'free noon and evening; made; used; refused, each noon and evening x8; lake; battery; battery room <= 2e9; restart fuel, kg <= 2e9'],
  ['line', 'E', R * 4, 'region x 4 supplies over wires', 'from region; kind of station; noon; evening room, MWh; loss in thousandths; wires used as row <= 2e9'],
  ['wire', 'E', E, 'stretch', 'MWh a round in one hour; noon; evening booked <= 2e9'],
  // transport
  ['track', 'T', E, 'stretch', `single or double; paths a round; repair; closed until; days; home region <= ${ID}; sets; sets fit; sets coming; crews; berths <= 1e6; trips possible; trips reserved; trips left <= 1e6; tonnes booked out, back x2 <= 2e9`],
  ['want', 'T', R * G, 'region x good', `still wanted, kg 2w <= ${KG}; since round <= ${ROUND}`],
  ['load', 'T', 12288, 'row', `good; from; to; pin; rank; for whom; project or pledge; state; leg now; leaves it at tick; number of legs <= ${ID}; kg 2w <= ${KG}; way, 3 stretches in a cell x8 <= 1073741823`],
  ['committed', 'T', R, 'region', `this round's trips: minutes of 8 groups, reserved and charged x16 2w <= ${MIN}; noon, evening, water, reserved and charged x6 2w <= ${KG}`],
  // people
  ['age', 'P', R * C * A, 'region x group x year of age', `persons at home here, each once <= ${MAN}`],
  ['home', 'P', R * 2, 'region x town, country', `persons in sound, poor, endangered homes; empty places x4 <= ${MAN}`],
  ['crew', 'P', R * W * C * 4, 'region x kind x group x 4 ages', `persons by their one main trade <= ${MAN}`],
  ['study', 'P', R * W, 'region x kind', `minutes learnt toward the next crews 2w <= ${MIN}`],
  ['away', 'P', 1024, 'row', `home; where; trade; group; age band; persons; back in round; doing what; pledge; state <= ${ID}`],
  ['move', 'P', R, 'region', `persons this year: wish to go, found a home, chosen, agreed, forced, held, came, left, waiting over a year, sick x10 <= ${MAN}`],
  ['peopleRest', 'P', R * C, 'region x group', 'remainders of births, deaths, sickness x3 <= 1e7'],
  // hours
  ['use', 'H', R * C, 'region x group', `minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest x11 2w; of these unasked 2w <= ${MIN}`],
  ['base', 'H', R * C, 'region x group', 'minutes a day at the opening of the game, the year, the plan period x3 <= 1440'],
  ['freed', 'H', R * C, 'region x group', `minutes freed this plan period to rest, building, learning, governing x4 2w <= 6e14`],
  // needs
  ['unserved', 'N', R * C, 'region x group', `persons without food in month 1, 2, 3 x3; home, water, light and heat, care, school and creche, household goods, journey x7 <= ${MAN}`],
  ['paid', 'N', R * 8, 'region x need', `persons served from the reserve, by extra hours, asked for payment x3 <= ${MAN}`],
  // councils
  ['choice', 'C', R * 24, 'region x 24 choices', `value; round of the last change; cause <= ${ID}`],
  ['council', 'C', R, 'region', `tasks open; minutes each; settled by the people; settled by an office; step of hardening; seven checks as bits; captured; quiet rounds; turn in the queue; who keeps the keys <= ${ID}`],
  ['turn', 'C', R * C, 'region x group', `people who had a turn with a vote this year, each once; people sitting now; proposals made; decided <= ${MAN}; rounds recall was shut <= 4`],
  ['books', 'C', R, 'region', `stock of 16 goods x16 2w <= ${KG}; lines of 32 kinds x32 <= 1e6; soil, wells, cover x3 <= 1e6; round they are of; by hand or drafted; last checked; gap filled in; last count by others <= ${ROUND}`],
  // trust
  ['trust', 'U', R * C, 'region x group', 'in the council\'s word <= 1000'],
  ['loss', 'U', R * C * 8, 'region x group x cause', `taken and not given back <= 1000; round; act that did it <= ${ID}`],
  ['meeting', 'U', R, 'region', `about which live act; what was missing; due; longest day before; persons who came; objections; answer; shifts unasked; state <= ${ID}`],
  ['judged', 'U', R * C, 'region x group', `order under judgement; until; meals missed; day; carrying; child care before; taken; state <= ${ID}`],
  ['told', 'U', R, 'region', 'times told to, came unasked, this year x2 <= 1e6'],
  // habits
  ['habit', 'O', R * 6, 'region x habit', `step; since; what is said; years children lived so; slid back until <= ${ROUND}`],
  ['question', 'O', R * 2, 'region x 2', `habit; for; against; means; example; argument; a trial of our own; due; by order; state <= ${ID}`],
  // reaction
  ['band', 'R', R, 'region', `core persons; arms; state of the ground; since; militia out; standing force; arms of the district; signs shown <= ${MAN}; stores, kg 2w <= ${KG}`],
  ['follower', 'R', R * 10, 'region x cause', `persons, each once <= ${MAN}`],
  ['door', 'R', R * 3, 'region x 3', `kind of works; good; reason; seen, reported or not known; since; state <= ${ID}; kg a round 2w <= ${KG}`],
  ['strike', 'R', R, 'region', `what the band will do at the next opening: kind; good; stretch; kind of works; lines; persons killed; persons gone over; signs <= ${ID}; kg 2w <= ${KG}`],
  ['case', 'R', 4096, 'row', `accused; wronged; region; act; need; gain; ruling; truth; told by; held since; hearing by; truth out by; repaired; state <= ${ID}`],
  // thinking machines
  ['machine', 'M', R, 'region', `use of drafts in four jobs x4; skill by hand; maker; trials; fault <= ${ID}`],
  ['robot', 'M', R * W, 'region x kind', 'robots at work <= 1e9'],
  ['learnt', 'M', 16, 'kind of job', `what trials have shown x4 <= ${ID}`],
  // events
  ['hit', 'V', R * 8, 'region x kind', 'size of the blow; rounds left <= 1000'],
  ['blow', 'V', 4, 'row', `long blows: kind; place; from; until; stage; stance; depth <= ${ID}`],
  ['card', 'V', 64, 'row', `which; where; who; need; due; answer; state <= ${ID}; amount needed 2w; met 2w <= ${KG}`],
  ['receipt', 'V', 16384, 'ring', `roll; odds; base; place; round; three factors with their acts x6; called by; answer <= ${ID}`],
  ['mark', 'V', 4096, 'row', `what an answer left behind: kind; place; who; size; until <= ${ID}`],
  ['person', 'V', 512, 'row', `born; home; trade; side; office; group; alive; text x5 <= ${ID}`],
  // pledges
  ['pledge', 'G', 4096, 'row', `giver; receiver; what; for which month; due; otherwise; signatures as bits; state <= ${ID}; promised, reserved, sent, arrived, released, in the good's own unit x5 2w <= ${KG}`],
  ['word', 'G', 16 * 16, 'seat x seat', 'pledges kept, broken x2 <= 1e6'],
  // Congress
  ['rule', 'Q', 64, 'rule', `value <= ${ID}`],
  ['mandate', 'Q', 512, 'row', `which; where; since; until; asked by; body that takes over; task; task done; how it ended <= ${ID}`],
  ['seat', 'Q', 16, 'seat', `who plays it; line; votes; voted out until; ready; matters open; captured; takes part x8 <= ${ID}`],
  ['ballot', 'Q', 32, 'row', `draft: by whom; votes as bits; terms x14 <= ${ID}`],
  // goals: what proves a win or a loss, and nothing else decides it
  ['proof', 'Z', R * C, 'region x group', `this quarter: minutes worked 2w; adult-days 2w <= ${MIN}; longest trade over its limit, minutes 2w <= ${MIN}; persons unserved of six needs, food by month x8; adults; had a turn this year, each once <= ${MAN}; proposals decided; rounds recall was shut; quarters failed as bits <= 1e6`],
  ['place', 'Z', R, 'region', `persons charged; in danger; in poor homes; living here; waiting over a year; forced; held; arms with a band; standing force <= ${MAN}; ground held; tasks an office settled; acts that compelled; powers open; powers ended wrongly this year; quarters failed as bits <= 1e6`],
  ['past', 'Z', R * 3, 'region x soil, wells, cover', 'millionths at the opening and the last six year ends x7 <= 1e6'],
  ['streak', 'Z', 1, 'world', `heat now, and 20 rounds ago x2; veil used; rounds in a row of each way to lose x4; what is free, as bits; seats taking part; seats captured <= ${ID}; net carbon of the year, kg 2w; people living 2w; opening people under restoration 2w <= ${WORLD}`],
  ['goal', 'Z', 7, 'goal', `quarters passed as bits; since; last broken; where <= ${ID}`],
  ['waited', 'Z', R * C, 'region x group', `minutes above four hours since round one 2w <= 5e15`],
  ['start', 'Z', R * C, 'region x group', `each measure of life at the opening x8 <= ${ID}`],
  ['year', 'Z', 40, 'year', `the yearly account x32 2w <= ${WORLD}`],
]
export type Field = { name: string; many: number; wide: number; most: number }
/** Reads the fields of a row. A limit holds for every field since the last one. */
export const fieldsOf = (t: Table): Field[] => { const out: Field[] = []; let open: Field[] = []
  for (const part of t[4].split(';')) { const m = /^\s*(.*?)(?: x(\d+))?( 2w)?(?: <= ([\d.e]+))?\s*$/.exec(part)!, f = { name: m[1]!, many: Number(m[2] ?? 1), wide: m[3] ? 2 : 1, most: NaN }; out.push(f); open.push(f); if (m[4]) { for (const o of open) o.most = Number(m[4]); open = [] } }
  return out }
export const cellsOf = (t: Table): number => t[2] * fieldsOf(t).reduce((n, f) => n + f.many * f.wide, 0)
// What each system reads from others, as it stands when its phase begins. Goals read only their own evidence.
export const READS: Record<Sys, string> = {
  W: 'lot choice hit band council learnt robot machine rule crew mandate habit',
  B: 'crew choice trust rule pledge load band hit meeting habit ran',
  L: 'ground hot hit choice trust band robot rule machine habit learnt',
  D: 'area field lot hit sky choice',
  K: 'ground wood area lot rule field',
  E: 'lot hit hot ground crew rule choice band books',
  T: 'books choice hit band crew pledge mandate lot rule word project move power',
  S: 'mandate choice lot hot rule trust',
  P: 'unserved use hot hit lot band choice habit trust project question rule',
  H: 'age crew choice robot hot hit band away mandate home machine habit council question meeting project trust committed',
  N: 'habit age home lot rule choice power',
  C: 'use lot ran crew age load project area field hot power track want unserved paid trust loss habit band machine learnt question hit blow card mark pledge word rule mandate goal study home sky wire move',
  U: 'unserved paid use base mandate pledge habit project card case council turn choice move band machine',
  O: 'hot use crew lot trust mandate case council turn move age meeting area robot',
  R: 'trust loss unserved council mandate field habit age project track pledge move crew hit',
  M: 'ground hot lot crew council trust books power rule use',
  V: 'lot wood ground sky hot use trust council habit band pledge machine unserved home area goal move crew mandate age project learnt',
  G: 'load project trust rule away band council card seat lot',
  Q: 'council pledge unserved band goal habit question sky use move emitted word case card age waited',
  Z: '',
}
// Read in the phase Books alone, to write them: nobody plans with the truth.
export const TO_WRITE_BOOKS = 'stock ground lot'
// Messages. The class says when a message is made, when it is used, what a refusal means and how it is kept.
export const CLASSES = {
  ask: ['Ask', 'Grant', 'The part refused does not run. Its reason is stored. It is asked again next round, never owed', 'Not kept: both phases are in the closing turn'],
  post: ['Run', 'Post', 'Cannot be refused: it was granted', 'Not kept: same turn'],
  word: ['Post, Live or Judge', 'a later step of the same closing: the receiver has not been worked yet', 'Cannot be refused: it is a fact', 'Not kept: same turn'],
  blow: ['Blows', 'Blows, before Books', 'Taken as far as the thing is there, booked as lost', 'Not kept: same turn. What a band will do stands in `strike` from the closing before'],
  plan: ['Choose', 'Settle or Book, same opening', 'Back to `want`, or to next round\'s choice, with its reason', 'Not kept: same turn. What is accepted is a row of its owner'],
  act: ['A command', 'the same turn, in the order of its key', 'The seat is told why, and what would make it possible', 'The accepted act is a row of its owner; the command is in the log'],
  tick: ['A pin, a date or a month\'s end', 'the same turn', 'Everything was reserved. If the way is shut before it leaves, the whole trip is given back. If later, it waits where it is', 'The load\'s row'],
} as const
export type Class = keyof typeof CLASSES
export const SENDS: [Sys, Sys, Class, string][] = [
  ['W', 'S', 'ask', 'inputs of a recipe'], ['W', 'S', 'post', 'goods made'], ['W', 'E', 'ask', 'current'], ['W', 'H', 'ask', 'hands'], ['W', 'D', 'ask', 'water'], ['W', 'K', 'post', 'coal, gas and cement burnt'], ['W', 'N', 'post', 'meals, water, care, teaching given'], ['W', 'B', 'post', 'wear; kits finished'], ['W', 'T', 'post', 'train sets mended, track mended'], ['W', 'M', 'post', 'robots built'],
  ['B', 'S', 'ask', 'steel, cement, copper, parts'], ['B', 'H', 'ask', 'building hours'], ['B', 'T', 'plan', 'pieces to carry'], ['B', 'S', 'post', 'steel from scrapped plant'], ['B', 'P', 'word', 'homes finished'], ['B', 'L', 'word', 'ground built on'], ['B', 'E', 'word', 'new wire'], ['B', 'T', 'word', 'new track'], ['B', 'G', 'word', 'job finished'],
  ['L', 'S', 'ask', 'fertiliser, seed'], ['L', 'H', 'ask', 'field hours'], ['L', 'D', 'ask', 'water'], ['L', 'E', 'ask', 'pumping'], ['L', 'S', 'post', 'harvest'], ['L', 'K', 'post', 'methane'], ['L', 'D', 'post', 'soil worked, land cleared'],
  ['D', 'K', 'word', 'carbon taken up by wood and soil, or lost by fire'], ['D', 'Z', 'word', 'soil, wells, cover at the year\'s end'], ['K', 'Z', 'word', 'heat, net carbon, veil'],
  ['E', 'S', 'ask', 'fuel, inside the claim that uses the current'], ['E', 'H', 'ask', 'station hands, the same'], ['E', 'D', 'ask', 'cooling water, the same'], ['E', 'K', 'post', 'fuel burnt'],
  ['T', 'H', 'tick', 'crew minutes of a whole trip, charged when it leaves'], ['T', 'E', 'tick', 'traction of a whole trip, charged when it leaves'], ['T', 'K', 'tick', 'fuel of trains and ships'], ['T', 'S', 'tick', 'loads out and in'], ['T', 'B', 'tick', 'pieces arrived'], ['T', 'G', 'tick', 'receipt of a load'],
  ['P', 'H', 'ask', 'study, journeys'], ['P', 'Z', 'word', 'homes, wishes to move, forced, held'],
  ['H', 'P', 'post', 'hours of study'], ['H', 'C', 'post', 'hours to govern'], ['H', 'Z', 'word', 'minutes worked, adult-days, longest trade'],
  ['N', 'S', 'ask', 'food of the third month, household goods, medicine'], ['N', 'S', 'tick', 'food of the first and second month'], ['N', 'H', 'ask', 'work by hand for what failed'], ['N', 'E', 'ask', 'light and heat'], ['N', 'K', 'post', 'cooking and heating fires'], ['N', 'D', 'post', 'waste returned or not'], ['N', 'P', 'word', 'hunger, sickness'], ['N', 'U', 'word', 'who went without, who paid'], ['N', 'Z', 'word', 'persons unserved, persons charged'],
  ['C', 'H', 'ask', 'hours for the tasks that are open'], ['C', 'B', 'plan', 'sites begun'], ['C', 'G', 'plan', 'offers, asks'], ['C', 'O', 'plan', 'questions opened'], ['C', 'T', 'plan', 'wants and surpluses'], ['C', 'V', 'plan', 'answers when nobody else does'], ['C', 'U', 'act', 'meetings called'], ['C', 'R', 'word', 'an office that became a core'], ['C', 'Z', 'word', 'people who had a turn, each once; proposals decided; rounds recall was shut; tasks an office settled'],
  ['O', 'U', 'word', 'an argument won fairly'],
  ['R', 'S', 'blow', 'goods through a door, raids'], ['R', 'T', 'blow', 'track cut'], ['R', 'P', 'blow', 'dead, gone over, come back'], ['R', 'B', 'blow', 'plant damaged'], ['R', 'U', 'word', 'people held, freed, killed'], ['R', 'H', 'ask', 'guards'], ['R', 'Z', 'word', 'arms, standing force, held ground'],
  ['M', 'H', 'ask', 'checking by hand'],
  ['V', 'B', 'blow', 'plant broken'], ['V', 'P', 'blow', 'dead, sick'], ['V', 'D', 'blow', 'forest burnt'], ['V', 'S', 'blow', 'goods lost'], ['V', 'T', 'blow', 'track washed out'], ['V', 'G', 'blow', 'a need named on a card'], ['V', 'O', 'blow', 'a door opened to a question'], ['V', 'R', 'blow', 'a wrong, a leak'], ['V', 'C', 'blow', 'a recall'], ['V', 'M', 'blow', 'one fault in all drafts of one maker'], ['V', 'H', 'ask', 'hands an answer costs'],
  ['G', 'S', 'act', 'goods reserved'], ['G', 'T', 'act', 'path reserved'], ['G', 'B', 'act', 'plant reserved'], ['G', 'P', 'act', 'crews reserved'], ['G', 'D', 'ask', 'river water let down as promised'], ['G', 'E', 'ask', 'current promised over a wire'], ['G', 'U', 'word', 'kept, broken'],
  ['Q', 'U', 'act', 'ordered, given back'], ['Q', 'G', 'act', 'pledges adopted'], ['Q', 'C', 'act', 'mandates of offices'], ['Q', 'R', 'word', 'rulings, force raised or ended'], ['Q', 'Z', 'word', 'acts that compelled somebody, powers still open, powers ended wrongly, what is free, who took part'],
]
const names = new Map(TABLES.map((t) => [t[0], t])), ids = Object.keys(SYSTEMS) as Sys[]
// The order of work inside a closing. A word may only go to somebody who comes later.
export const STEPS: [phase: string, who: string][] = [['Post', 'S W B L E T H N'], ['Live', 'D K L E T P'], ['Judge', 'C Q G R O M U'], ['Prove', 'Z']]
export function check(): string[] {
  const bad: string[] = []
  if (names.size !== TABLES.length) bad.push('a table stands twice')
  const read = (s: Sys) => READS[s].split(' ').filter(Boolean)
  for (const s of ids) for (const n of read(s)) { const t = names.get(n); if (!t) bad.push(`${s} reads ${n}, which is not there`); else if (t[1] === s) bad.push(`${s} lists its own ${n}`) }
  const own = new Set(['stock', 'ledger', 'kit', 'rig', 'peopleRest', 'line', 'freed', 'judged', 'told', 'follower', 'door', 'strike', 'receipt', 'person', 'ballot', 'start', 'year', 'proof', 'place', 'past', 'streak']) // read by their owner, the screen or a test alone
  for (const t of TABLES) if (t[1] !== 'F' && !own.has(t[0]) && !ids.some((s) => read(s).includes(t[0]))) bad.push(`nobody reads ${t[0]}`)
  for (const n of own) if (!names.has(n)) bad.push(`${n} is gone`); else if (ids.some((s) => read(s).includes(n))) bad.push(`${n} has a reader`)
  for (const t of TABLES) for (const f of fieldsOf(t)) { if (!(f.most > 0)) bad.push(`${t[0]}, ${f.name}: no physical maximum`); if (f.most > (f.wide === 2 ? Number.MAX_SAFE_INTEGER : 2 ** 31 - 1)) bad.push(`${t[0]}, ${f.name}: ${f.most} does not fit`) }
  for (const n of ['stock', 'ground']) if (read('C').includes(n)) bad.push('planning may read only the books')
  if (new Set(SENDS.map((s) => s.join())).size !== SENDS.length) bad.push('a message stands twice')
  const last = (s: Sys) => STEPS.reduce((n, [, who], i) => (who.split(' ').includes(s) ? i * 100 + who.split(' ').indexOf(s) : n), -1), firstOf = (s: Sys) => { const i = STEPS.findIndex(([, who]) => who.split(' ').includes(s)); return i * 100 + STEPS[i]![1].split(' ').indexOf(s) }
  for (const [a, b, c, w] of SENDS) { if (a === b) bad.push(`${a} sends to itself`); if (c === 'word' && firstOf(a) >= last(b)) bad.push(`${a} to ${b}, ${w}: ${b} has already been worked`) }
  if (SENDS.some(([, b, c]) => b === 'Z' && c !== 'word')) bad.push('evidence is a fact and comes as a word')
  return bad
}
export const words = TABLES.reduce((n, t) => n + cellsOf(t), 0)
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
    console.log(`## Tables\n${total}. Every cell is a signed 32-bit whole number. "2w" is one number kept in two cells, base 1,000 million; "x4" is four of them. "<=" is the most that can really stand there, for all fields since the last such mark. The script refuses a field whose most does not fit its width. Goods are in kg, chips in pieces, work in minutes, current in MWh.\n\n| Table | Owner | One row for each | Rows | Cells | Fields |\n|---|---|---|---|---|---|`)
    for (const t of TABLES) console.log(`| ${t[0]} | ${name(t[1])} | ${t[3]} | ${t[2].toLocaleString('en')} | ${cellsOf(t).toLocaleString('en')} | ${t[4]} |`)
    console.log(`\n**Working room,** never saved: the claims of a closing, the worths and wishes of an opening, and one copy of the block as it stood at the last bot point.`)
    console.log('\n## Classes of message\n| Class | Made in | Used in | If refused | How it is kept |\n|---|---|---|---|---|')
    for (const [k, c] of Object.entries(CLASSES)) console.log(`| **${k}** | ${c.join(' | ')} |`)
    console.log('\n## Messages\n| From | To | Class | What |\n|---|---|---|---|')
    for (const [a, b, c, w] of SENDS) console.log(`| ${name(a)} | ${name(b)} | ${c} | ${w} |`)
    console.log('\n## What each system reads\n| System | Tables of others |\n|---|---|')
    for (const s of ids) console.log(`| ${name(s)} | ${READS[s] ? READS[s].split(' ').join(', ') : 'none: only its own evidence'} |`)
    console.log(`\nIn the phase Books alone, Councils also read ${TO_WRITE_BOOKS.split(' ').join(', ')}, to write their books.\n\n**Order of work inside a closing.** ${STEPS.map(([p, w]) => `${p}: ${w.split(' ').map((x) => SYSTEMS[x as Sys]).join(', ')}`).join('. ')}.`)
  }
}
