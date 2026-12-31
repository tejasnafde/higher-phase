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
  grain: { title: 'Grain', what: 'Wheat, rice, maize and pulses, counted in [[load|loads]]. The figure on the strip leaves out what is held in [[reserve|reserve]].', then: '[[meals|Meals]] are cooked from it, and wheat is sown from it.' },
  meals: { title: 'Meals', what: 'The food cooked for people in one [[round|round]], at home or in a common kitchen. It cannot be kept for the next round.', then: 'When there is too little, the [[floor|minimum]] of every group is served first, and the rest is shared by need.' },
  kits: { title: 'Machine kits', what: 'Machines for one workplace, sent by train and fitted there. The figure on the strip counts the kits still to come.', then: 'A kit goes to one place. Every other place waits for the next one.' },
  freight: { title: 'Freight slots', what: 'Room for loads on the [[line|railway lines]] of your district. One slot carries one [[load|load]] over one line in one [[round|round]].', then: 'Loads booked beyond the slots do not travel in that round.' },
  seats: { title: 'Passenger seats', what: 'Room for people on the trains of your district. One seat carries one party of travellers.', then: 'A fitter who comes with a [[kits|kit]] needs a seat, and so do people who come for the season.' },
  trained: { title: 'Trained crew shifts', what: 'Shifts in a [[week|week]] that only trained [[crew|crews]] can work. The first figure is what the plan asks for, the second what they can give.', then: 'Work that asks for more trained shifts than there are is not done in full. [[training|Training]] adds more.' },
  groundwater: { title: 'Groundwater', what: 'How far the water under the fields has fallen since the start, in metres.', then: 'It falls when more is pumped than the rain puts back. [[crop-choice|What is planted]] decides how much is pumped.' },
  carbon: { title: 'Carbon', what: 'Loads carried by rail, counted once for every [[line|railway line]] they cross. The plan sets a limit for each year.', then: 'A shorter [[route|route]] or fewer [[load|loads]] uses less of it.' },
  seed: { title: 'Seed', what: '[[grain|Grain]] kept for the next sowing. The first figure is what is still kept or already in the ground, the second what was kept at the start.', then: 'Seed that is eaten or sent away cannot be sown, and the next harvest is smaller.' },

  // How the plan counts.
  round: { title: 'Round', what: 'A quarter of a plan year. Every train runs once in a round.', then: 'Goods that arrive in one round can be used from the next.' },
  load: { title: 'Load', what: 'One trainload of a good.', then: 'It takes one [[freight|slot]] on each railway line it crosses.' },
  crew: { title: 'Crew', what: 'The unit in which working people are counted.', then: 'A crew works [[shift|shifts]], paid at a workplace and unpaid at home.' },
  shift: { title: 'Shift', what: 'One [[crew|crew]] at work for one shift. The [[week|working week]] is counted in shifts.' },
  week: { title: 'Working week', what: 'All the [[shift|shifts]] each [[crew|crew]] of a group works in a week, [[paid|paid]] and [[unpaid|unpaid]] together.', then: 'New work makes somebody\'s week longer. It gets shorter when work is shared with others, or is no longer needed.' },
  paid: { title: 'Paid work', what: 'Work at a workplace or on a [[project|building site]].', then: 'A workplace with too few shifts does less than the plan says.' },
  unpaid: { title: 'Unpaid work at home', what: 'Cooking, housework and care. Nobody is paid for it, and it is counted in the [[week|week]] like any other work.', then: 'It gets shorter when a kitchen, a creche or another service takes the work over.' },
  'week-limit': { title: 'Most paid shifts a week', what: 'A limit you set for one group. The plan never assigns the group more [[paid|paid work]] than this.', then: 'If the work needs more, it is not all done.' },
  record: { title: 'At the start, and now', what: 'What the game opened with, beside how things stand today.', then: 'Several of the conditions for [[win|winning]] are measured against the start.' },
  win: { title: 'To win', what: 'The conditions this scenario sets. All of them have to hold in the years it names.' },
  delegation: { title: 'Delegation', what: 'What one player or one bot plays. Each decides for its own district and speaks for it in the [[congress|Congress]].', then: 'Nobody can change another district. They can [[request|ask]], [[order|agree on a delivery]] or [[appeal|appeal]].' },

  // The plan.
  stored: { title: 'In store', what: 'What the stores of the district report, with the [[reserve|reserves]] in it.' },
  reserve: { title: 'Reserve', what: 'Part of a store that is held back. The plan does not use it until you release it.', then: 'A reserve can be used once. Released [[seed|seed]] cannot be sown.' },
  used: { title: 'Used a round', what: 'How much of a good people in the district are to get in each [[round|round]].', then: 'More needs more goods and more work. Less means that people get less.' },
  floor: { title: 'At least', what: 'The amount that is given to people before any other use.', then: 'When a good is [[short|short]], every group gets this much first, as far as it lasts.' },
  free: { title: 'Free to all', what: 'A good is either free to everybody in the district, or [[work-done|shared by work done]].', then: 'You can change it here, for each district and each good.' },
  'work-done': { title: 'Shared by work done', what: 'A good handed out by how much each person worked, until it is [[free|free to all]].' },
  short: { title: 'Short', what: 'Less than was needed. The plan is worked through for the coming rounds, and this is what is missing in them.', then: 'People go without, or a [[project|building project]] stops. The card names where it starts and what can be done.' },
  work: { title: 'Planned work', what: 'How many times a piece of work is done in a [[round|round]].', then: 'It is done as often as the goods and the [[shift|shifts]] for it allow.' },
  remedy: { title: 'What can be done', what: 'Ways to end a shortage, worked out from the plan. Each names its cost.', then: 'Choosing one adds it to your [[draft|draft]], or opens the place where it is decided.' },
  'one-more': { title: 'One more of that', what: 'What a single unit more would give, at the place where the shortage starts.', then: 'More anywhere else in the chain does not help until this is solved.' },
  forecast: { title: 'Forecast', what: 'What the weather may do to the fields, the trains and the loading in a coming [[round|round]].', then: 'It becomes more certain as the round comes near. The plan already counts what is likely.' },
  draft: { title: 'Draft', what: 'Your changes that are not sent yet. You can keep two drafts and compare them.', then: 'Nothing takes effect until you [[send|send]] a draft.' },
  send: { title: 'Send', what: 'Makes the changes in your [[draft|draft]] take effect.', then: 'Every [[delegation|delegation]] sees them at once.' },
  ready: { title: 'Ready', what: 'Says that you have finished with this stage. You can take it back while others are still planning.', then: 'When every [[delegation|delegation]] is ready, the game moves on: the trains leave, or the [[congress|Congress]] goes to its next stage.' },
  speed: { title: 'Pause and speed', what: 'How fast time passes while the trains run. While you plan, the clock is stopped anyway.', then: 'It changes for every player.' },
  alert: { title: 'A pin', what: 'A pin marks the place where something needs you. Red is for now, black for soon, and a pale one is only for you to know.', then: 'Pressing it opens the place, or the card with the cause.' },
  emergency: { title: 'Emergency powers', what: 'Powers to take goods without the giver\'s signature. They work at once and are entered in the minutes.', then: 'What they cost comes later. It is written beside each power.' },

  // Trains and orders.
  order: { title: 'Order', what: 'A standing delivery from one [[delegation|delegation]] to another, or a journey or a [[kits|kit]] that was agreed.', then: 'The giver alone can raise it. Either side can ask for less.' },
  amount: { title: 'Amount', what: 'What this [[order|order]] sends in one [[round|round]].', then: 'Each load takes a [[freight|slot]], and it is missing where it came from.' },
  signature: { title: 'Signatures', what: 'An [[order|order]] is agreed when the delegations that give and receive have both signed.', then: 'A signed order is no longer [[compulsory|compulsory]].' },
  compulsory: { title: 'Compulsory', what: 'Taken by [[order|order]], without the giver\'s signature.', then: 'It stops being compulsory when the giver signs for it.' },
  receipt: { title: 'Sent and received', what: 'The giver writes down what it sent, the receiver what came. The two are kept side by side.', then: 'Where they differ, a work team can find out why.' },
  train: { title: 'Train', what: 'A regular service between two districts. It carries the [[order|orders]] that are booked on it.' },
  line: { title: 'Railway line', what: 'Track between two places. The narrowest stretch sets how many [[load|loads]] can pass in a [[round|round]].', then: 'More room anywhere else on the line moves nothing more.' },
  departure: { title: 'Time of departure', what: 'The part of the day in which a train leaves.', then: 'Two trains that leave in the same part of the day on one [[line|line]] block each other.' },
  'goes-first': { title: 'On a shared line', what: 'Which of two trains goes first when both leave at the same time on one [[line|line]].', then: 'The one that gives way delivers its last [[load|load]] a round late.' },
  runs: { title: 'This year', what: 'Whether the train runs this year.', then: 'A train that does not run carries nothing, and its [[order|orders]] stay where they are.' },
  route: { title: 'Route', what: 'The [[line|railway lines]] a train takes, one after the other.', then: 'Each load needs a [[freight|slot]] on every one of them.' },
  loading: { title: 'Loading and unloading', what: 'How many [[load|loads]] a district can put on trains and take off them in a [[round|round]].', then: 'What cannot be loaded does not leave, even when the train has room.' },
  request: { title: 'Request', what: 'Asking another [[delegation|delegation]] for goods or for a change to a train.', then: 'It commits nobody. They can agree or refuse.' },
  spare: { title: 'Spare grain', what: 'Grain left at the mandi when the trains have taken what is ordered. It can go to other cities or into a store.', then: 'What goes to one is not there for the other, and trains to other cities take [[freight|slots]].' },

  // Building.
  build: { title: 'Building', what: 'Buildings, sidings and work on the line, listed by what they are for.', then: 'Each takes goods, [[shift|shifts]] and rounds, and some need a [[kits|kit]]. You see all of it before you place anything.' },
  building: { title: 'A building', what: 'It works when it has a crew and the goods it needs.', then: 'Without one of them it is idle, and gives nothing.' },
  project: { title: 'Building project', what: 'Something being built, stage by stage. Each stage needs its own goods and [[shift|shifts]].', then: 'If something is missing it stops, and it is ready later.' },
  rank: { title: 'First in the queue', what: 'Which project in a district gets goods and crews first.', then: 'When there is not enough for all, the others wait.' },
  'take-down': { title: 'Take down', what: 'Removes a building or a siding.', then: 'It stops working at once. The work takes crews for a round, and some goods can come back.' },
  plot: { title: 'Plot', what: 'A piece of ground, and who holds it.', then: 'A building ends what the ground gave before.' },
  site: { title: 'Workplace', what: 'A place where people work: what is in store there, what is done and who does it.' },
  'line-work': { title: 'Work on the line', what: 'Track, loops and sidings. They change how many [[load|loads]] can pass or be [[loading|loaded]].', then: 'On a [[line|line]], only work on the narrowest stretch lets more through.' },
  repair: { title: 'Repair', what: 'Track gangs mend a damaged stretch.', then: 'Until they are done, fewer [[load|loads]] can pass. The gangs\' [[week|week]] gets longer for as long as it takes.' },
  'crop-choice': { title: 'What to plant', what: 'The fields can be planted in different ways. Each gives its own amount of [[grain|grain]], and takes its own water and [[shift|shifts]].', then: 'The choice counts for the next planting.' },

  // Machines and learning.
  technique: { title: 'A way of working', what: 'How a workplace does its work: with which machines, by whom, and who can repair them.', then: 'Another way changes what is made, whose [[week|week]] grows and what it takes from soil and water.' },
  'kit-place': { title: 'A place for the kit', what: 'One place where this [[kits|kit]] could go, compared with the others row by row.', then: 'The place that gets it is chosen by the [[delegation|delegation]] that makes the kit.' },
  'kit-worth': { title: 'What one more kit is worth', what: 'The plan is worked through again with a [[kits|kit]] at this place. This is the difference.', then: 'It does not count who could stop the machine.' },
  fitting: { title: 'How it is fitted', what: 'Either a fitter travels with the [[kits|kit]], or drawings are sent and a local crew is [[training|trained]].', then: 'With a fitter it works sooner. With drawings the local crew can repair it.' },
  custody: { title: 'Who holds it', what: 'Whether the machine belongs to the common plan or to the local council.', then: 'The holder decides on its use, and replaces it when it wears out.' },
  training: { title: 'Training', what: 'Crews sent to a class. They are away from other work until they finish.', then: 'Afterwards they can work [[trained|trained shifts]].' },

  // The Congress.
  congress: { title: 'The Congress', what: 'The meeting where the [[delegation|delegations]] vote. It settles one [[dispute|disputed order]] and hears one [[appeal|appeal]] in a session.', then: 'If no [[proposal|draft]] is adopted, the orders run as they are and no new building can start.' },
  stages: { title: 'Stages of the session', what: 'Promises, the dispute, drafts, amendments, and two ballots. Each ends when every delegation is [[ready|ready]].' },
  dispute: { title: 'The dispute', what: 'The [[order|order]] this session takes up: the one that threatens somebody soonest, or else the one due soonest.', then: 'The delegation it affects writes the first [[proposal|draft]].' },
  proposal: { title: 'A draft for the Congress', what: 'A change to orders, with what is given in return, put to the [[vote|vote]].', then: 'It is dropped before the vote unless every delegation it asks more of has [[burden|signed]].' },
  burden: { title: 'Signed by those it asks more of', what: 'A delegation that would work or give more under a [[proposal|draft]] has to sign it first.', then: 'When the draft changes, everybody must sign again.' },
  amendment: { title: 'Amendment', what: 'Changes one order in a [[proposal|draft]], and what is given in return for it.', then: 'If the sponsor accepts it, the draft becomes a new version and must be [[burden|signed]] again.' },
  support: { title: 'Support', what: 'Says that your delegation backs an alternative [[proposal|draft]].', then: 'Where there are several, the one with most support goes to the [[vote|vote]].' },
  vote: { title: 'Vote', what: 'Each delegation has one vote. A [[proposal|draft]] needs more than half of all votes, whether they are cast or not.', then: 'Voting also marks you [[ready|ready]].' },
  'bot-vote': { title: 'How a bot votes', what: 'A bot compares the choices row by row, in the order that its [[your-line|line]] ranks them.', then: 'The first row that differs decides its [[vote|vote]].' },
  appeal: { title: 'Appeal', what: 'Asks the [[congress|Congress]] to take up an [[order|order]].', then: 'One appeal is heard in a session, the oldest first. One that follows a missed [[promise|promise]] is heard before the others.' },
  promise: { title: 'Promise', what: 'Something owed by a date, with what follows if it is missed. It is made as part of a [[proposal|draft]].', then: 'Only the delegation it is owed to can release it.' },
  prediction: { title: 'Prediction', what: 'A public claim about what an order will do, with a number and a date.', then: 'When the date comes it is judged, and the result stays on record.' },
  'your-line': { title: 'Your line', what: 'The argument your delegation makes in public about what to do first. It gives no bonus.', then: 'You can change it while the [[congress|Congress]] sits.' },
  'no-change': { title: 'No change', what: 'All orders run as they are, for the rounds the plan looks ahead. Each [[proposal|draft]] is compared with this.' },
  'needs-missed': { title: 'Needs missed', what: 'Everything people would go without over the coming rounds, added up. Lower is better.', then: 'Each [[short|shortage]] in it has a card with its cause.' },
  'longest-week': { title: 'Longest week', what: 'The longest [[week|working week]] of any group, in [[shift|shifts]]. Lower is better.' },
  reserves: { title: 'Reserves at the end', what: 'What is still held in [[reserve|reserve]] when those rounds are over. Higher is better.' },
  longer: { title: 'Whose week gets longer', what: 'The groups that would work more than now, and by how many [[shift|shifts]] each [[crew|crew]].' },

  // Settings.
  sound: { title: 'Sound', what: 'How loud the game is. Volume changes everything, the other two change music and effects alone.' },
  'text-size': { title: 'Text size', what: 'Makes all text larger, in tables, on the map and in these notes.' },
  animation: { title: 'Animation', what: 'Off stops the wind on the map and the papers that slide in. Everything else goes on.' },
  'map-quality': { title: 'Map quality', what: 'How much detail the map shows. A lower setting is easier on the computer.' },
  adviser: { title: 'The adviser', what: 'The secretary of your delegation shows you the screen in a few steps, each when it is useful.', then: 'Turning it on starts again from the first step.' },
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
  hold: 'keep open', move: 'choose a word', open: 'open it', turn: 'next figure', close: 'close', card: 'answer me',
};

export const ADVISER = { name: 'Meera Joshi', job: 'secretary of your delegation' };
export type StepKey = 'figures' | 'pins' | 'build' | 'draft' | 'ready' | 'clock' | 'congress';
/** What she says at each step. `by` names a key or button of the device in use. */
export const STEPS: Record<StepKey, (by: (intent: IntentType) => string, pointer: boolean) => string> = {
  figures: (by, pointer) => (pointer ? 'These are the stores, trains and working week of your district. Rest the pointer on a figure to see why it stands where it does.'
    : `These are the stores, trains and working week of your district. Press ${by('explain')} to see why a figure stands where it does.`),
  pins: () => 'A pin marks a place that needs you. Open it to see the cause and what can be done.',
  build: () => 'What you can build is listed here, by what it is for. Each entry shows what it costs in goods and shifts.',
  draft: () => 'Your changes wait here as a draft. They take effect when you send them.',
  ready: () => 'Press Ready when you have finished planning. The trains leave when every delegation is ready.',
  clock: () => 'The trains are running. Here you can pause, or change the speed, for every player.',
  congress: () => 'The Congress is sitting. It goes through these stages, and each ends when every delegation is ready.',
};
