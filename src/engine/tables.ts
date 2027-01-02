// The columns that the twenty systems use, looked up once by the names of ENGINE-TABLES.md.
import { at, type Block, type Col, col, cols } from './block';
import { SIZE } from './layout';

export const { R, G, W, C, A, Q, L, O } = SIZE;
/** Places of a lot: two ways of working, four of each. */
export const LOTS = 8;
const c = col;

export const HEAD = { round: c('head', 'round'), tick: c('head', 'tick'), seed: c('head', 'seed'), accepted: c('head', 'commands accepted') };
export const STOCK = { yard: c('stock', 'in the yard'), kept: c('stock', 'kept back and left out of the books'), promised: c('stock', 'promised to a load, pledge or site'), reserve: c('stock', 'reserve, for rank 1 alone') };
export const RAN = {
  units: c('ran', 'line-days run'), wanted: c('ran', 'line-days wanted'), refused: c('ran', 'what refused the rest'), missing: c('ran', 'how much of it was missing'), where: c('ran', 'where, a quarter and one'),
  waited: c('ran', 'rounds it has waited'), tools: c('ran', 'hands saved by better tools, in thousandths'),
};
export const LOT = { running: c('lot', 'lines running'), shut: c('lot', 'lines shut'), repair: c('lot', 'repair'), rounds: c('lot', 'rounds run') };
export const PROJECT = {
  region: c('project', 'region'), kind: c('project', 'kind'), lines: c('project', 'lines'), stage: c('project', 'stage'), due: c('project', 'due'), state: c('project', 'state'), quarter: c('project', 'quarter'), other: c('project', 'other quarter'),
  begun: c('project', 'begun in round'), earliest: c('project', 'earliest round it can open'), held: c('project', 'what held it back'), missing: c('project', 'what was missing'), by: c('project', 'asked by, a seat and one'),
  goods: cols('project', 'goods brought'), done: c('project', 'minutes done'), needed: c('project', 'minutes needed'), rooms: c('project', 'empty rooms it is made in'),
};
export const QUARTER = { kind: c('quarter', 'town, country or none'), east: c('quarter', 'east, in cells'), north: c('quarter', 'north, in cells'), name: c('quarter', 'its own name, or built since'), places: cols('quarter', 'places in sound, poor, endangered homes'), rooms: c('quarter', 'rooms that stand empty, in lines of offices') };
export const STANDING = c('standing', 'lines that stand here'), LIVING = c('living', 'persons at home in this quarter');
export const LINE = { kind: c('localLine', 'road, bus or rail'), a: c('localLine', 'from quarter'), b: c('localLine', 'to quarter'), metres: c('localLine', 'metres'), places: c('localLine', 'places an hour'), railways: c('localLine', 'railways that run on it, as bits') };
export const PLOT = { region: c('plot', 'region'), kind: c('plot', 'kind'), quarter: c('plot', 'quarter'), east: c('plot', 'east'), north: c('plot', 'north'), wide: c('plot', 'cells wide'), deep: c('plot', 'cells deep'), project: c('plot', 'its project, and one'), state: c('plot', 'state') };
export const WAY = { posts: c('commute', 'posts'), filled: c('commute', 'posts filled'), beyond: c('commute', 'posts nobody can reach in time'), over: c('commute', 'of those filled, persons over the mark'), minutes: c('commute', 'minutes one way, added up'), workers: c('commute', 'workers who live here'), idle: c('commute', 'of these, with no work in reach'), crushed: c('commute', 'of these, who ride crushed') };
export const LOOKING = cols('looking', 'grown persons at work, without a way to a post, without child care, without training, with a trade and no post, with neither, too old, studying, ill, with a small child by choice, waiting for the season in the fields');
export const RIDERS = { n: c('riders', 'riders each way a day'), crushed: c('riders', 'of these, more than it has places for') };
export const AREA = cols('area', 'hectares: 5 food crops, pulses, fibre, herds, resting, forest, wet land, built');
export const FIELDS = { will: c('field', 'will to sow'), agreed: c('field', 'bundle agreed'), delivered: c('field', 'bundle delivered'), season: cols('field', 'worst season so far, of each crop') };
export const GROUND = { now: cols('ground', 'soil, wells, river store, cover, ice, in millionths'), rest: cols('ground', 'remainders') };
export const WOOD = cols('wood', 'hectares burnt, young, grown, old');
export const SKIES = { carbon: c('sky', 'carbon in the air since 2030, kg'), net: c('sky', 'net of this year'), fuel: cols('sky', 'fuel dug, fuel burnt'), methane: c('sky', 'methane'), haze: c('sky', 'haze'), heat: cols('sky', 'heat of the last 24 rounds') };
export const HOT = cols('hot', 'minutes a day too hot to work outside, inside'), EMITTED = cols('emitted', 'kg this year by place, by final use');
export const POWER = { all: cols('power', 'free, made, used, refused, each noon and evening'), battery: c('power', 'battery'), room: c('power', 'battery room') };
export const TRACK = { paths: c('track', 'paths a round'), repair: c('track', 'repair'), sets: c('track', 'sets') };
export const WANT = { kg: c('want', 'still wanted, kg'), offered: c('want', 'still offered, kg') };
export const AGE = c('age', 'persons at home here, each once'), HOME = cols('home', 'persons in sound, poor, endangered homes, and empty places');
export const CREW = c('crew', 'persons by their one main trade'), STUDY = c('study', 'minutes learnt toward the next crews');
export const MOVE = cols('move', 'persons this year: wish to go, found a home, chosen, agreed, forced, held, came, left, waiting over a year, sick'), LIVES = cols('move', 'born, died this round'), PUT_OUT = c('move', 'put out of work that ended, and not yet placed'), REST = cols('peopleRest', 'remainders of births, deaths, sickness');
export const USE = cols('use', 'minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest'), BASE = cols('base', 'minutes a day at the opening of the game, the year, the plan period');
export const UNSERVED = { food: cols('unserved', 'persons without food in month 1, 2, 3'), rest: cols('unserved', 'home, water, light and heat, care, school and creche, household goods, journey') };
export const CHOICE = { value: c('choice', 'value'), round: c('choice', 'round of the last change'), cause: c('choice', 'cause') };
export const COUNCILS = { tasks: c('council', 'tasks open'), each: c('council', 'minutes each'), people: c('council', 'settled by the people'), office: c('council', 'settled by an office'), step: c('council', 'step of hardening'), checks: c('council', 'seven checks as bits'), captured: c('council', 'captured'), quiet: c('council', 'quiet rounds'), work: c('council', 'office work done, in thousandths of what is needed') };
export const TURN = { had: c('turn', 'people who had a turn with a vote this year, each once'), sitting: c('turn', 'people sitting now'), made: c('turn', 'proposals made'), decided: c('turn', 'decided'), shut: c('turn', 'rounds recall was shut') };
export const BOOKS = { stock: cols('books', 'stock of 16 goods'), lines: cols('books', 'lines of 39 kinds'), slow: cols('books', 'soil, wells, cover'), round: c('books', 'round they are of') };
export const TRUSTS = c('trust', "in the council's word"), LOSS = { taken: c('loss', 'taken and not given back'), round: c('loss', 'round'), act: c('loss', 'act that did it') };
export const MEETING = { about: c('meeting', 'about which live act'), missing: c('meeting', 'what was missing'), due: c('meeting', 'due'), before: c('meeting', 'longest day before'), came: c('meeting', 'persons who came'), state: c('meeting', 'state') };
export const HABITS = { step: c('habit', 'step'), since: c('habit', 'since'), said: c('habit', 'what is said') }, QUESTION = { habit: c('question', 'habit'), means: c('question', 'means'), due: c('question', 'due'), state: c('question', 'state') };
export const BAND = { core: c('band', 'core persons'), arms: c('band', 'arms'), state: c('band', 'state of the ground'), since: c('band', 'since'), militia: c('band', 'militia out'), stores: c('band', 'stores, kg') }, FOLLOWER = c('follower', 'persons, each once');
export const MACHINE = { use: cols('machine', 'use of drafts in four jobs'), skill: c('machine', 'skill by hand') }, ROBOTS = c('robot', 'robots at work');
export const HIT = { size: c('hit', 'size of the blow'), left: c('hit', 'rounds left') };
export const RECEIPT = { roll: c('receipt', 'roll'), odds: c('receipt', 'odds'), base: c('receipt', 'base'), place: c('receipt', 'place'), round: c('receipt', 'round') };
export const PLEDGE = { giver: c('pledge', 'giver'), receiver: c('pledge', 'receiver'), to: c('pledge', 'to region'), due: c('pledge', 'due'), state: c('pledge', 'state'), amount: cols('pledge', "promised, reserved, sent, arrived, released, in the good's own unit") };
export const WORDS_KEPT = cols('word', 'pledges kept, broken');
export const MANDATE = { which: c('mandate', 'which'), where: c('mandate', 'where'), until: c('mandate', 'until'), by: c('mandate', 'asked by'), done: c('mandate', 'task done') };
export const RULE = c('rule', 'value');
export const ACCOUNT = { waited: c('waited', 'minutes above the day of this game since round one'), year: cols('year', 'the yearly account') };

/** A field of many that share one name in the layout begins at the first; this adds up a row of them. */
export const sumAt = (block: Block, many: readonly Col[], row: number): number => many.reduce((n, x) => n + at(block, x, row), 0);

export const lotRow = (r: number, kind: number, place: number): number => (r * W + kind) * LOTS + place;
export const standRow = (r: number, q: number, kind: number): number => (r * Q + q) * W + kind;
export const crewRow = (r: number, kind: number, g: number, band: number): number => ((r * W + kind) * C + g) * 4 + band;

/** Rows of `choice`: how each kind of works runs, how many lines a round end of each that is needed no longer, and then what the district trains for. */
export const RUNS = 0, ENDING = 39, TRAIN_KIND = 43, TRAIN_MANY = 44, CONSENT = 45;
export const RUN_PLAIN = 0, RUN_STOPPED = 1, RUN_AGREED = 2, RUN_ORDERED = 3;
/** From here on a shorter shift: two for each number of hours under the plain shift, the even one agreed and the odd one ordered. */
export const RUN_SHORT = 4;
export const isOrdered = (run: number): boolean => run === RUN_ORDERED || (run >= RUN_SHORT && run % 2 === 1);
/** Bands of age of a trade: 15 to 24, 25 to 49, 50 to 64. Who is 65 has laid down the trade. */
export const BANDS = [15, 25, 50, 65] as const;
/** Groups: four of the town and four of the country; in each two kept out and two free; women, then men. */
export const isWoman = (g: number): boolean => g % 2 === 0;
export const TOWN = 1, COUNTRY = 2;
