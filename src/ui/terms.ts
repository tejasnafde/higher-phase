// The dictionary behind every tooltip, and what the adviser says. This file and
// reasons.ts hold all of that text. [[key|words]] marks words that open the
// entry of that key. An entry says what a thing is, and what follows from it.
// Why a figure stands where it does now is read off the game in reasons.ts.
import type { IntentType } from '../shared/input';

export interface Term {
  title: string;
  /** What it is, in one or two sentences. */
  what: string;
  /** What follows from it. */
  then?: string;
}

export const TERMS = {
  // Goods and stocks. These keys are the scenarios' own.
  grain: { title: 'Grain', what: 'Wheat, rice, maize and pulses. People eat it as [[meals|meals]], and the next wheat is sown from it.', then: 'It is counted in [[load|loads]]. This figure leaves out what is held in [[reserve|reserve]].' },
  meals: { title: 'Meals', what: 'What people eat in one [[round|round]], cooked at home or in a common kitchen. Meals cannot be stored.', then: 'When there is too little, each group first gets the amount set under [[floor|At least]]. The rest is shared by need.' },
  kits: { title: 'Machine kits', what: 'The machines for one workplace. One is built a year, so one place gets it and the others wait.', then: 'It comes by train and is fitted where it will work.' },
  freight: { title: 'Freight slots', what: 'How much your trains can carry. One slot is room for one [[load|load]] on one [[line|railway line]] for one [[round|round]].', then: 'A load with no slot stays behind that round.' },
  seats: { title: 'Passenger seats', what: 'Room for people on your trains. One seat carries one party of travellers.', then: 'Seasonal workers need seats, and so does the fitter who comes with a [[kits|kit]].' },
  trained: { title: 'Trained crew shifts', what: 'Work that only trained [[crew|crews]] can do. The first figure is the [[shift|shifts]] the plan asks for in a week, the second what the crews can give.', then: 'If more is asked than they can give, work is left undone. [[training|Training]] adds crews.' },
  groundwater: { title: 'Groundwater', what: 'How far the water under the fields has fallen since the start, in metres. The crops are watered from it.', then: 'It falls when more is pumped than the rain puts back. [[crop-choice|What is planted]] decides how much is pumped.' },
  carbon: { title: 'Carbon', what: 'The carbon cost of freight by rail. Each [[load|load]] counts once for every [[line|railway line]] it crosses. The plan sets a limit for each year.', then: 'A shorter [[route|route]] or fewer loads use less of it.' },
  seed: { title: 'Seed', what: '[[grain|Grain]] kept back to sow the next crop. The first figure is what is kept or already sown, the second what was kept at the start.', then: 'Seed that is eaten or sent away cannot be sown, and the next harvest is smaller.' },

  // How the plan counts.
  round: { title: 'Round', what: 'Three months: a quarter of a plan year. Every train runs once in a round.', then: 'Goods that arrive in one round can be used from the next.' },
  load: { title: 'Load', what: 'One trainload of a good.', then: 'It takes one [[freight|slot]] on each [[line|railway line]] it crosses.' },
  crew: { title: 'Crew', what: 'People who work together. The plan counts working people in crews.' },
  shift: { title: 'Shift', what: 'One spell of work by one [[crew|crew]]. The [[week|working week]] is counted in shifts.' },
  week: { title: 'Working week', what: 'The [[shift|shifts]] one [[crew|crew]] of a group works in a week, [[paid|paid]] and [[unpaid|unpaid]] together.', then: 'New work makes somebody\'s week longer. It gets shorter when work is shared with others, or is no longer needed.' },
  paid: { title: 'Paid work', what: 'Work at a workplace or on a [[project|building project]].', then: 'A workplace with too few shifts does less than the plan says.' },
  unpaid: { title: 'Unpaid work at home', what: 'Cooking, housework and care. It counts in the [[week|week]] like any other work.', then: 'It gets shorter when a kitchen, a creche or another service takes the work over.' },
  'week-limit': { title: 'Most paid shifts a week', what: 'A limit you set for one group. The plan never assigns the group more [[paid|paid work]] than this.', then: 'Work that needs more than this is left partly undone.' },
  record: { title: 'At the start, and now', what: 'How things stood when the game began, beside how they stand now.', then: 'Several of the conditions for [[win|winning]] are measured against the start.' },
  win: { title: 'To win', what: 'The conditions this scenario sets. All of them have to hold in the years it names.' },
  delegation: { title: 'Delegation', what: 'One player or one bot. Each plans its own district and speaks for it in the [[congress|Congress]].', then: 'No delegation can change another district. It can [[request|ask]], [[order|agree on a delivery]] or [[appeal|appeal]].' },

  // The plan.
  stored: { title: 'In store', what: 'What the stores of the district report, [[reserve|reserves]] included.' },
  reserve: { title: 'Reserve', what: 'Part of a store that is held back. The plan does not use it until you release it.', then: 'A reserve can be used once. Released [[seed|seed]] cannot be sown.' },
  used: { title: 'Used a round', what: 'How much of a good the people of the district get each [[round|round]].', then: 'Raising it takes more goods and more work.' },
  floor: { title: 'At least', what: 'The amount people are given before the good goes to any other use.', then: 'When a good is [[short|short]], every group gets this much first, as far as it lasts.' },
  free: { title: 'Free to all', what: 'A good is either free to everybody in the district or [[work-done|shared by work done]].', then: 'You can change it here, for each district and each good.' },
  'work-done': { title: 'Shared by work done', what: 'Handed out by how much each person has worked, until the good is made [[free|free to all]].' },
  short: { title: 'Short', what: 'Less than people or a building site need, now or in the coming rounds.', then: 'People go without, or a [[project|building project]] stops. Open it to see where it starts and what can be done.' },
  work: { title: 'Planned work', what: 'How many times a piece of work is done in a [[round|round]].', then: 'It is done only as often as the goods and the [[shift|shifts]] allow.' },
  remedy: { title: 'What can be done', what: 'Ways to end a shortage, worked out from the plan. Each names its cost.', then: 'Choosing one adds it to your [[draft|draft]], or opens the place where it is decided.' },
  'one-more': { title: 'One more of that', what: 'What one more unit would give at the place where the shortage starts.', then: 'More anywhere else does not help until this is solved.' },
  forecast: { title: 'Forecast', what: 'What the weather may do to the fields, the trains and the loading in a coming [[round|round]].', then: 'It grows more certain as the round comes near. The plan already counts on what is likely.' },
  draft: { title: 'Draft', what: 'Changes you have made and not yet sent. You can keep two drafts and compare them.', then: 'Nothing takes effect until you [[send|send]] a draft.' },
  send: { title: 'Send', what: 'Makes the changes in your [[draft|draft]] take effect.', then: 'Every [[delegation|delegation]] sees them at once.' },
  ready: { title: 'Ready', what: 'Tells the others you have finished this stage. You can take it back while anyone is still planning.', then: 'When every [[delegation|delegation]] is ready the trains leave, or the [[congress|Congress]] moves to its next stage.' },
  speed: { title: 'Pause and speed', what: 'How fast time passes while the trains run. The clock is stopped while you plan.', then: 'A change applies to every player.' },
  alert: { title: 'A pin', what: 'A place where something needs you. Red is now, black is soon, pale is only for information.', then: 'Pressing it opens the place, or the cause.' },
  emergency: { title: 'Emergency powers', what: 'Powers to take goods without the giver\'s signature. They work at once and are entered in the minutes.', then: 'The cost comes later, and is written beside each power.' },

  // Trains and orders.
  order: { title: 'Order', what: 'A regular delivery from one [[delegation|delegation]] to another, round after round. An agreed journey or [[kits|kit]] is an order too.', then: 'Only the giver can raise it. Either side can ask for less.' },
  amount: { title: 'Amount', what: 'What this [[order|order]] sends in one [[round|round]].', then: 'Each load takes a [[freight|slot]], and the giver has that much less.' },
  signature: { title: 'Signatures', what: 'An [[order|order]] is agreed once the giver and the receiver have both signed.', then: 'Once the giver has signed, it is no longer [[compulsory|compulsory]].' },
  compulsory: { title: 'Compulsory', what: 'A delivery the giver never agreed to. The goods are taken all the same.', then: 'It stops being compulsory when the giver signs it, at this amount or a smaller one.' },
  receipt: { title: 'Sent and received', what: 'The giver writes down what it sent, the receiver what came. The two are kept side by side.', then: 'Where they differ, a work team can find out why.' },
  train: { title: 'Train', what: 'A regular service between two districts. It carries the [[order|orders]] booked on it.' },
  line: { title: 'Railway line', what: 'Track between two places. The narrowest stretch sets how many [[load|loads]] can pass in a [[round|round]].', then: 'Room added anywhere else on the line lets nothing more through.' },
  departure: { title: 'Time of departure', what: 'The part of the day in which a train leaves.', then: 'Two trains that leave in the same part of the day on one [[line|line]] block each other.' },
  'goes-first': { title: 'On a shared line', what: 'Which of two trains goes first when both leave at the same time on one [[line|line]].', then: 'The one that gives way delivers its last [[load|load]] a round late.' },
  runs: { title: 'This year', what: 'Whether the train runs this year.', then: 'A train that does not run carries nothing, and its [[order|orders]] stay where they are.' },
  route: { title: 'Route', what: 'The [[line|railway lines]] a train takes, one after the other.', then: 'Each load needs a [[freight|slot]] on every one of them.' },
  loading: { title: 'Loading and unloading', what: 'How many [[load|loads]] a district can put on trains and take off them in a [[round|round]].', then: 'What cannot be loaded does not leave, even when the train has room.' },
  request: { title: 'Request', what: 'Asking another [[delegation|delegation]] for goods or for a change to a train.', then: 'It binds nobody. The other delegation can agree or refuse.' },
  spare: { title: 'Spare grain', what: 'Grain left at the grain market once the trains have taken what is ordered. It can go to other cities or into a store.', then: 'Grain sent to the cities cannot also be stored, and trains to other cities take [[freight|slots]].' },

  // Building.
  build: { title: 'Building', what: 'What you can build, listed by what it is for.', then: 'Each costs goods, [[shift|shifts]] of work and time. You see the cost before you place anything.' },
  building: { title: 'A building', what: 'It works when it has a crew and the goods it needs.', then: 'Without either it is idle.' },
  project: { title: 'Building project', what: 'Something being built, stage by stage. Each stage needs its own goods and [[shift|shifts]].', then: 'When something is missing the work stops, and it is ready later.' },
  rank: { title: 'First in the queue', what: 'Which project in a district gets goods and crews first.', then: 'When there is not enough for all, the others wait.' },
  'take-down': { title: 'Take down', what: 'Removes a building or a siding.', then: 'It stops working at once. Taking it down keeps crews busy for a round, and some goods can come back.' },
  plot: { title: 'Plot', what: 'A piece of ground, and who holds it.', then: 'Building on it ends what the ground gave before.' },
  site: { title: 'Workplace', what: 'A place where people work: what is in store there, what is done and who does it.' },
  'line-work': { title: 'Work on the line', what: 'Passing loops, second tracks and sidings. A siding is a side track where a train stands to be [[loading|loaded]].', then: 'On a [[line|line]], only work on the narrowest stretch lets more through.' },
  repair: { title: 'Repair', what: 'Track crews repair a damaged stretch of railway.', then: 'Until they finish, fewer [[load|loads]] can pass. Their [[week|week]] is longer for as long as the repair takes.' },
  'crop-choice': { title: 'What to plant', what: 'The fields can be planted in different ways. Each gives its own amount of [[grain|grain]], and takes its own water and [[shift|shifts]].', then: 'The choice takes effect at the next planting.' },

  // Machines and learning.
  technique: { title: 'A way of working', what: 'How a workplace does its work: with which machines, by whom, and who can repair them.', then: 'Another way changes what is made, whose [[week|week]] grows and what it takes from soil and water.' },
  'kit-place': { title: 'A place for the kit', what: 'One place where this [[kits|kit]] could go, compared with the others row by row.', then: 'The [[delegation|delegation]] that makes the kit chooses the place.' },
  'kit-worth': { title: 'What one more kit is worth', what: 'The difference a [[kits|kit]] would make here, found by working the plan through again with it in place.', then: 'It does not count who could stop the machine.' },
  fitting: { title: 'How it is fitted', what: 'Either a fitter travels with the [[kits|kit]], or drawings are sent and a local crew is [[training|trained]].', then: 'With a fitter it works sooner. With drawings the local crew can repair it.' },
  custody: { title: 'Who holds it', what: 'Whether the machine belongs to the common plan or to the local council.', then: 'The holder decides on its use, and replaces it when it wears out.' },
  training: { title: 'Training', what: 'Crews sent to a class. They are away from other work until they finish.', then: 'Afterwards they can work [[trained|trained shifts]].' },

  // The Congress.
  congress: { title: 'The Congress', what: 'The meeting where the [[delegation|delegations]] vote. In a session it decides one [[dispute|disputed order]] and hears one [[appeal|appeal]].', then: 'If no [[proposal|proposal]] is adopted, the orders run as they are and no new building can start.' },
  stages: { title: 'Stages of the session', what: 'Promises, the dispute, proposals, amendments, then two votes. Each ends when every delegation is [[ready|ready]].' },
  dispute: { title: 'The dispute', what: 'The [[order|order]] this session takes up: the one that threatens somebody soonest, or else the one due soonest.', then: 'The delegation it affects writes the first [[proposal|proposal]].' },
  proposal: { title: 'A proposal to the Congress', what: 'A change to orders, with what is given in return, put to the [[vote|vote]].', then: 'It is dropped before the vote unless every delegation it asks more of has [[burden|signed]].' },
  burden: { title: 'Signed by those it asks more of', what: 'A delegation that would work or give more under a [[proposal|proposal]] has to sign it first.', then: 'When the proposal changes, everybody must sign again.' },
  amendment: { title: 'Amendment', what: 'Changes one order in a [[proposal|proposal]], and what is given in return for it.', then: 'If the delegation that wrote the proposal accepts it, the proposal becomes a new version and must be [[burden|signed]] again.' },
  support: { title: 'Support', what: 'Says that your delegation backs an alternative [[proposal|proposal]].', then: 'Where there are several, the one with most support goes to the [[vote|vote]].' },
  vote: { title: 'Vote', what: 'Each delegation has one vote. A [[proposal|proposal]] needs more than half of all votes, whether they are cast or not.', then: 'Voting also marks you [[ready|ready]].' },
  'bot-vote': { title: 'How a bot votes', what: 'A bot compares the choices row by row, in the order that its [[your-line|line]] ranks them.', then: 'The first row that differs decides its [[vote|vote]].' },
  appeal: { title: 'Appeal', what: 'Asks the [[congress|Congress]] to take up an [[order|order]].', then: 'One appeal is heard in a session, the oldest first. One that follows a missed [[promise|promise]] is heard before the others.' },
  promise: { title: 'Promise', what: 'Something owed by a date, with what follows if it is missed. It is made as part of a [[proposal|proposal]].', then: 'Only the delegation it is owed to can release it.' },
  prediction: { title: 'Prediction', what: 'A public claim about what an order will do, with a number and a date.', then: 'When the date comes it is judged, and the result stays on record.' },
  'your-line': { title: 'Your line', what: 'The argument your delegation makes in public about what to do first. It gives no bonus.', then: 'You can change it while the [[congress|Congress]] sits.' },
  'no-change': { title: 'No change', what: 'All orders run as they are, for the rounds the plan looks ahead. Each [[proposal|proposal]] is compared with this.' },
  'needs-missed': { title: 'Needs missed', what: 'Everything people would go without over the coming rounds, added up. Lower is better.', then: 'Each [[short|shortage]] in it names its cause.' },
  'longest-week': { title: 'Longest week', what: 'The longest [[week|working week]] of any group, in [[shift|shifts]]. Lower is better.' },
  reserves: { title: 'Reserves left', what: 'What is still held in [[reserve|reserve]] when those rounds are over. Higher is better.' },
  longer: { title: 'Longer weeks', what: 'The groups that would work more than now, and by how many [[shift|shifts]] each [[crew|crew]].' },

  // Settings.
  sound: { title: 'Sound', what: 'Volume sets how loud everything is. The other two set music and sound effects on their own.' },
  'text-size': { title: 'Size of the interface', what: 'Makes all text, signs and buttons smaller or larger. The map itself stays as it is.' },
  frames: { title: 'Pictures a second', what: 'The most pictures the game draws in a second. Fewer make the map move less smoothly and use less power.' },
  window: { title: 'Window', what: 'Whether the game fills the whole screen. It opens the next time as you left it.' },
  animation: { title: 'Animation', what: 'Off stops the wind on the map and the sliding of panels. Nothing else changes.' },
  autosave: { title: 'Automatic saves', what: 'The game writes a save on this computer when a round or a year begins, and when you leave. With friends, the host\'s computer does it.', then: 'Load shows them apart from the saves you made.' },
  news: { title: 'News during the game', what: 'A short line at the foot of the screen says what has just happened. What needs attention stays listed on the map whatever you choose here.' },
  'tip-wait': { title: 'Tooltips', what: 'These notes open when the pointer rests on a thing. A longer wait keeps them away while you move across the screen.' },
  keys: { title: 'Keys', what: 'Which key does what. If a new key is already in use, the two actions change places, so no key means two things.' },
  'map-moves': { title: 'Moving the map', what: 'How fast the map follows the keys, the stick and the edge of the window.' },
  vibration: { title: 'Vibration', what: 'The controller shakes briefly when something cannot be done.' },
  'map-quality': { title: 'Map quality', what: 'How much detail the map shows. A lower setting is easier on the computer.' },
  adviser: { title: 'The adviser', what: 'The secretary of your delegation explains the screen in a few steps, each when you first need it.', then: 'Turning it on starts again from the first step.' },
} satisfies Record<string, Term>;
export type TermKey = keyof typeof TERMS;

/** Words, or words that open an entry. */
export type Piece = string | { opens: string; words: string };
/** Cuts a text at its marks. The part before a colon in a mark is the entry, the rest says which one of its kind is meant. */
export function pieces(text: string): Piece[] {
  return text.split(/(\[\[[^\]]+\]\])/).filter(Boolean).map((x) => {
    const m = /^\[\[([^|]+)\|([^\]]+)\]\]$/.exec(x);
    return m ? { opens: m[1]!, words: m[2]! } : x;
  });
}
/** A mark, for a sentence that is put together. */
export const mark = (opens: string, words: string): string => `[[${opens}|${words}]]`;

/** Small words that a tooltip and the adviser's card print round the text. */
export const FRAME = {
  why: 'Now', then: 'What follows', next: 'Next', skip: 'Skip all',
  hold: 'keep open', move: 'choose a word', open: 'open it', turn: 'next figure', close: 'close', card: 'answer',
};

export const ADVISER = { name: 'Meera Joshi', job: 'secretary of your delegation' };
export type StepKey = 'figures' | 'pins' | 'build' | 'draft' | 'ready' | 'clock' | 'congress';
/** What she says at each step. `by` names a key or button of the device in use. */
export const STEPS: Record<StepKey, (by: (intent: IntentType) => string, pointer: boolean) => string> = {
  figures: (by, pointer) => (pointer ? 'Along the top: what we have in store, what our trains carry, how long our people work. Rest the pointer on a figure to see its cause.'
    : `Along the top: what we have in store, what our trains carry, how long our people work. Press ${by('explain')} on a figure to see its cause.`),
  pins: () => 'A pin marks a place where something is wrong. Open the red one first: it shows the cause and what we can do.',
  build: () => 'Here is everything we can build. Each shows its cost in goods and in shifts of work before we place it.',
  draft: () => 'Nothing has happened yet: these changes are a draft that only we can see. Send them.',
  ready: () => 'Press Ready. When every delegation is ready the trains leave for one round, which is three months.',
  clock: () => 'The trains are running. We can pause or change the speed here, for every player.',
  congress: () => 'The Congress is meeting to decide one disputed order by vote. Each stage ends when every delegation is ready.',
};
