// MADE UP, ALL OF IT. The campaign has no simulation yet. These figures exist to
// draw the five pictures with, and say nothing about real places or the real game.
// The 2030 days lean on brief 09 (Time Use in India 2024, those who do both kinds of
// work); everything after 2030, and every group elsewhere, is invented.
import type { Choice, Day, DayOf, Ending, GroupDay, GroupLife, Kind, Mood, Move, Place, RegionHours, Trace, Voice } from '../campaign/types';

export type State = 'good' | 'middling' | 'bad';
export const STATES: readonly State[] = ['good', 'middling', 'bad'];

/** 'unpaid 2.5 water and fire; travel .5' as a day that begins at some hour. */
const day = (from: number, text: string): Day => ({ from, parts: text.split(';').map((t) => { const [kind, hours, ...what] = t.trim().split(' '); return { kind: kind as Kind, hours: Number(hours), ...(what.length ? { what: what.join(' ') } : {}) }; }) });

const MALWA = {
  women: day(4.5, 'unpaid 2.5 water, fire, food; travel .5; paid 4 weeding for others; unpaid 1.5 the midday meal; paid 2; travel .5; unpaid 2.5 supper and washing; rest 3.5; sleep 7'),
  men: day(5.5, 'rest .5; travel .5; paid 5; rest 1; paid 4; travel .5; rest 3.5; unpaid .5; council .5; sleep 8'),
};
const LANES = {
  women: day(5, 'unpaid 2.5 the water queue; travel .75; paid 6; travel .75; unpaid 3.5 supper, the children; rest 3.5; sleep 7'),
  men: day(6, 'rest 1; travel 1; paid 9; travel 1; rest 4.5; unpaid .5; sleep 7'),
};
const TRACK = {
  women: day(5, 'unpaid 3 water and maize; paid 5 the plot; unpaid 3.5; travel 1; rest 4; sleep 7.5'),
  men: day(6, 'travel 1; paid 9; travel 1; rest 5; council .5; sleep 7.5'),
};
const CLINIC = day(6, 'unpaid 1; travel 1; paid 8 the ward; travel 1; unpaid 1.5; rest 4; sleep 7.5');

const NOW: Record<State, { year: number; malwa: [Day, Day]; lanes: [Day, Day]; track: [Day, Day]; clinic: Day }> = {
  good: {
    year: 2058,
    malwa: [day(6.5, 'unpaid .5; rest 1; travel .25; paid 2.25 the pump works; rest 1.5 the common kitchen; study 2 school; council 1 council; travel .25; unpaid .25; rest 6.5; sleep 8.5'), day(6.5, 'unpaid .75; rest 1; travel .25; paid 2.5; rest 2; study 1.5; council .75; travel .25; rest 6.5; sleep 8.5')],
    lanes: [day(6.5, 'unpaid .5; rest 1; travel .25; paid 2.75 the tram shop; rest 2; council 1 council; study 1.5; unpaid .25; rest 6.25; sleep 8.5'), day(6.5, 'unpaid .75; rest 1; travel .25; paid 2.5; rest 2; study 1.5; council .5; rest 7; sleep 8.5')],
    track: [day(6, 'unpaid .5; paid 2.5 signals; rest 2; study 2 line school; council 1 council; travel .25; rest 7.25; sleep 8.5'), day(6, 'unpaid .5; travel .25; paid 2.75; rest 2; study 1.5; council 1; rest 7.5; sleep 8.5')],
    clinic: day(7, 'unpaid .5; travel .25; paid 2.75 the ward; study 2 teaching; council 1; unpaid .25; rest 8.75; sleep 8.5'),
  },
  middling: {
    year: 2044,
    malwa: [day(5.5, 'unpaid 1.5 breakfast; travel .5; paid 4 the packing shed; rest 1; study 1 school; unpaid 1.5 supper; council .5; rest 6; sleep 8'), day(6, 'unpaid .5; travel .5; paid 6; rest 1.5; study 1; unpaid .5; council 1; rest 5; sleep 8')],
    lanes: [day(5.5, 'unpaid 1.5 breakfast; travel .5; paid 5; travel .5; unpaid 2 supper; study .5; rest 6; sleep 8'), day(6, 'travel .5; paid 7; travel .5; unpaid .5; council 1; rest 6.5; sleep 8')],
    track: [day(5, 'unpaid 1.5; paid 4.5; unpaid 1.5; study 1.5 line school; council .5; rest 6.5; sleep 8'), day(6, 'travel .5; paid 7; travel .5; study 1; council 1; rest 6; sleep 8')],
    clinic: day(6.5, 'unpaid .75; travel .5; paid 6; travel .5; unpaid 1; study 1; council .5; rest 5.75; sleep 8'),
  },
  bad: {
    year: 2036,
    malwa: [day(4, 'unpaid 2.5 water, fire, food; travel .75; paid 5.5 the quota field; unpaid 1.5 the midday meal; paid 1.5; travel .75; unpaid 2.5 supper and washing; rest 2.5; sleep 6.5'), day(6, 'rest .5; travel .5; paid 7.5; travel .5; rest 5; council 1.5; unpaid .5; sleep 8')],
    lanes: [day(4.5, 'unpaid 3 the water queue; travel 1; paid 6.5; travel 1; unpaid 3.5 supper; rest 2.5; sleep 6.5'), day(6, 'travel 1; paid 7.5; travel 1; council 1; rest 5.5; unpaid .5; sleep 7.5')],
    track: [day(4.5, 'unpaid 3 water and maize; paid 6; unpaid 3.5; travel 1; rest 3.5; sleep 7'), day(6, 'travel 1; paid 10; travel 1; rest 4.5; sleep 7.5')],
    clinic: day(6, 'unpaid 1; travel .75; paid 7.5; travel .75; unpaid 1.5; council .5; rest 4.5; sleep 7.5'),
  },
};
const pair = (then: { women: Day; men: Day }, now: [Day, Day]): DayOf[] => [{ who: 'women', then: then.women, now: now[0] }, { who: 'men', then: then.men, now: now[1] }];

export function days(s: State): GroupDay[] {
  const n = NOW[s];
  return [
    { id: 'clinic', name: 'Clinic staff', place: 'Dresden', at: [13.7, 51], year: n.year, days: [{ who: 'everyone', then: CLINIC, now: n.clinic }] },
    { id: 'malwa', name: 'Families without land', place: 'The Malwa', at: [75.5, 30.5], year: n.year, days: pair(MALWA, n.malwa) },
    { id: 'lanes', name: 'Families of the mill lanes', place: 'Mumbai', at: [72.8, 18.4], year: n.year, days: pair(LANES, n.lanes) },
    { id: 'track', name: 'Families on the line', place: 'Mbeya', at: [33.4, -8.9], year: n.year, days: pair(TRACK, n.track) },
  ];
}

/** On the folded map of the region, in its metres: beside Bathinda, Sangrur, the canal fields, Ludhiana and the road to Ambala. */
const HOMES = { landless: [-5150, -8250], labour: [-3500, -7650], holders: [-3350, -9330], loaders: [-1950, -9350], staff: [-1500, -7950] } satisfies Record<string, Place>;

export function freed(s: State): RegionHours {
  const g = (id: string, name: string, at: Place, freedBy: [string, number][], to: [number, number, number, number] | null): RegionHours['groups'][number] => ({ id, name, at, freed: freedBy.map(([what, hours]) => ({ what, hours })), to: to && { rest: to[0], building: to[1], learning: to[2], governing: to[3] } });
  const groups = {
    good: [
      g('landless', 'Women without land', HOMES.landless, [['Kitchen', 7], ['Tap', 4]], [4, 2, 3, 2]), g('labour', 'Men without land', HOMES.labour, [['Harvesters', 6]], [2, 2, 1, 1]),
      g('holders', 'Small farmers', HOMES.holders, [['Shared pumps', 5]], [2, 1, 1, 1]), g('loaders', 'Mandi loaders', HOMES.loaders, [['Railhead', 8]], [3, 1, 3, 1]), g('nurses', 'Clinic staff', HOMES.staff, [['Second clinic', 5]], [2, 0, 2, 1]),
    ],
    middling: [
      g('landless', 'Women without land', HOMES.landless, [['Kitchen', 4]], [2, 1, 1, 0]), g('labour', 'Men without land', HOMES.labour, [['Harvesters', 5]], [1, 3, 0, 1]),
      g('holders', 'Small farmers', HOMES.holders, [['Shared pumps', 5]], [2, 0, 1, 2]), g('loaders', 'Mandi loaders', HOMES.loaders, [['Railhead', 7.5]], [1.5, 4, 2, 0]), g('nurses', 'Clinic staff', HOMES.staff, [['Second clinic', 3]], [1, 0, 1, 1]),
    ],
    bad: [
      g('landless', 'Women without land', HOMES.landless, [], [0, 0, 0, 0]), g('labour', 'Men without land', HOMES.labour, [['Harvesters', 5]], [0, 5, 0, 0]),
      g('holders', 'Small farmers', HOMES.holders, [['Shared pumps', 3]], [2, 1, 0, 0]), g('loaders', 'Mandi loaders', HOMES.loaders, [['Railhead', 6]], [0, 6, 0, 0]), g('office', 'Plan office staff', HOMES.staff, [['New machines', 7]], [2, 0, 1, 4]),
    ],
  }[s];
  return { region: 'The Malwa', from: 2035, until: 2040, groups };
}

/** Round India, through the strait and up to Taiwan. */
const LANE: Place[] = [[73.5, 13], [77, 6.6], [81, 5], [94.5, 6], [100.6, 3], [104.3, 1.6], [109, 7], [114.5, 15.5]];

/** The dry year in Taiwan, from docs/CAMPAIGN.md. Places are real, the events are not. */
export function trace(s: State): Trace {
  const malwa = [75.5, 30.5] as const; const mumbai = [72.8, 18.9] as const; const tainan = [120.2, 23] as const; const dam = [121.2, 24.3] as const; const sea = [123, 22.8] as const; const inset = [119.1, 20.4, 123.7, 26.4] as const; const penang = [100.4, 5.4] as const;
  const also = [{ name: 'Mbeya', what: 'signals dark', at: [33.4, -8.9] as const }, { name: 'Lima', what: 'clinic monitors', at: [-77, -12] as const }];
  if (s === 'good') return {
    title: 'The dry year in Taiwan stops at the quay in Mumbai', inset,
    stops: [
      { id: 'pumps', title: 'Every pump runs', at: malwa, card: [40, -92], when: 2041.6, paid: null, held: true },
      { id: 'quay', title: 'Six loads short', at: mumbai, card: [-250, 20], when: 2041.35, paid: { by: 'reserve', what: 'controls kept since 2037' } },
      { id: 'fab', title: 'Chip works at half', at: tainan, near: true, card: [-66, 76], when: 2041.1, paid: { by: 'reserve', what: 'Penang makes the rest' }, held: true },
      { id: 'dry', title: 'No storm, no rain', at: sea, near: true, card: [-166, 122], when: 2040.6, paid: { by: 'reserve', what: 'rice from the store' } },
      { id: 'vote', title: 'A second works, voted through', at: penang, card: [-392, 48], when: 2035.5, paid: null, act: true },
    ],
    links: [
      { effect: 'pumps', cause: 'quay', kind: 'track', delay: '1 round', bend: 0.12 }, { effect: 'quay', cause: 'fab', kind: 'sea', delay: '1 round', via: LANE, tell: 0.3 },
      { effect: 'fab', cause: 'dry', kind: 'water', delay: '2 seasons', bend: -0.12 }, { effect: 'fab', cause: 'vote', kind: 'promise', delay: 'kept in 4 years', bend: 0.2 },
    ],
    also: [],
  };
  const hard = s === 'bad';
  return {
    title: hard ? 'Why three pumps in ten stand still' : 'Why the Malwa pumps by hand', inset,
    stops: [
      { id: 'pumps', title: hard ? 'Pumps stand still' : 'Pumps wait for controls', at: malwa, card: [40, -92], when: 2041.6, paid: hard ? { by: 'need', what: 'a third of the paddy' } : { by: 'hours', what: 'women, 2 hours a day' } },
      { id: 'quay', title: 'Six loads never came', at: mumbai, card: [-250, 20], when: 2041.35, paid: { by: 'reserve', what: hard ? 'the store, for 3 weeks' : 'the store, for a round' } },
      { id: 'fab', title: 'Chip works at half', at: tainan, near: true, card: [-66, 76], when: 2041.1, paid: { by: 'hours', what: 'crews, six-day weeks' }, held: true },
      { id: 'dam', title: 'Dams too low for power', at: dam, near: true, card: [-128, -156], when: 2041.1, paid: { by: 'need', what: 'dark evenings, Taichung' } },
      { id: 'dry', title: 'No storm, no rain', at: sea, near: true, card: [-166, 122], when: 2040.6, paid: { by: 'need', what: 'rice fields left dry' } },
      { id: 'crews', title: 'Forty were never taught', at: [106.8, -6.2], card: [28, -14], when: 2037, paid: null },
      { id: 'vote', title: 'A second works, voted down', at: penang, card: [-392, 48], when: 2035.5, paid: null, act: true },
    ],
    links: [
      { effect: 'pumps', cause: 'quay', kind: 'track', delay: '1 round', bend: 0.12 }, { effect: 'quay', cause: 'fab', kind: 'sea', delay: '1 round', via: LANE, tell: 0.3 },
      { effect: 'fab', cause: 'dam', kind: 'wire', delay: 'same hour', bend: 0.1 }, { effect: 'dam', cause: 'dry', kind: 'water', delay: '2 seasons', bend: -0.2 },
      { effect: 'fab', cause: 'crews', kind: 'people', delay: '4 years', via: [[118.3, 14], [113, 3.5], [109.5, -3]], tell: 0.62 }, { effect: 'crews', cause: 'vote', kind: 'promise', delay: '1 year', bend: 0.12 },
    ],
    also,
  };
}

const PLACES: Move['places'] = {
  chemnitz: { name: 'Chemnitz', at: [12.9, 50.8], corner: 'sw' }, pune: { name: 'Pune', at: [73.9, 18.5], corner: 'se' }, mbeya: { name: 'Mbeya', at: [33.4, -8.9], corner: 'nw' }, khulna: { name: 'Khulna', at: [89.6, 22.8], corner: 'ne' },
};
const OPTIONS: Move['options'] = {
  from: [{ id: 'chemnitz', name: 'Chemnitz', note: 'Two of its five halls stand idle' }, { id: 'pune', name: 'Pune', note: 'One hall idle, needed again in 2041' }],
  to: [{ id: 'mbeya', name: 'Mbeya', note: 'Engines wait a year for parts' }, { id: 'khulna', name: 'Khulna', note: 'Pumps are mended by hand' }],
  crew: [{ id: 'own', name: 'Its own crew', note: 'They know every machine' }, { id: 'rail', name: 'The rail builders', note: 'Near, and quick to lift' }, { id: 'host', name: 'Those who will run it', note: 'They learn it as they build it' }],
  ask: [{ id: 'no', name: 'Do not ask', note: 'Begins this round' }, { id: 'ask', name: 'Ask first', note: 'Begins next round, if it says yes' }, { id: 'give', name: 'Ask, and give a tram shop', note: 'Takes steel from one hall' }],
};
type Way = NonNullable<Move['result']>['way'];
const TRIESTE: Place = [13.8, 45.6]; const DAR: Place = [39.3, -6.8]; const HORN: Place[] = [[43.2, 12.4], [48, 12.2], [52.5, 12.6]]; const RED_SEA: Place[] = [TRIESTE, [17, 41.5], [19.5, 37], [25, 34], [32.4, 31.2], [32.7, 29.2], [36.5, 23.5], [40.5, 17]];
const WAYS: Record<string, Way> = {
  'chemnitz mbeya': [{ by: 'track', places: [[12.9, 50.8], [14.6, 48], TRIESTE] }, { by: 'sea', places: [...RED_SEA, ...HORN, [51, 5], [44, -3], DAR] }, { by: 'track', places: [DAR, [36.5, -8], [33.4, -8.9]] }],
  'chemnitz khulna': [{ by: 'track', places: [[12.9, 50.8], [14.6, 48], TRIESTE] }, { by: 'sea', places: [...RED_SEA, ...HORN, [66, 9.5], [77, 6], [82.5, 6.5], [88, 14], [89.6, 22.8]] }],
  'pune mbeya': [{ by: 'track', places: [[73.9, 18.5], [72.8, 18.9]] }, { by: 'sea', places: [[72.8, 18.9], [64, 11], [52, 0], DAR] }, { by: 'track', places: [DAR, [36.5, -8], [33.4, -8.9]] }],
  'pune khulna': [{ by: 'track', places: [[73.9, 18.5], [79, 21.1], [85, 22], [88.3, 22.6], [89.6, 22.8]] }],
};
const TRAINS: Record<string, Place> = { 'chemnitz mbeya': [44, 20], 'chemnitz khulna': [47, 14], 'pune mbeya': [55, 6], 'pune khulna': [52, 16] };
const v = (who: string, says: string, mood: Mood): Voice => ({ who, says, mood });

/** Stands in for the simulation: what would follow from a choice. */
export function move(choice: Choice, sent = false): Move {
  const far = choice.from === 'chemnitz' ? 2 : 1;
  const home = PLACES[choice.from]?.name ?? ''; const away = PLACES[choice.to]?.name ?? '';
  const { ask, crew } = choice;
  const along = ask === 'give' ? (crew === 'own' ? 10 : 6) : ask === 'ask' ? (crew === 'own' ? 5 : 2) : 0;
  const learn = along >= 6 ? 1 : along > 0 ? 3 : 5;
  const waits = crew === 'own' ? { what: `trams wait in ${home}`, count: ask === 'give' ? 6 : 9, mark: 'tram' as const } : crew === 'rail' ? { what: 'stretches of track wait', count: 4, mark: 'track' as const } : { what: `wells wait round ${away}`, count: 7, mark: 'well' as const };
  return {
    options: OPTIONS, places: PLACES, choice, sent,
    result: {
      down: ask === 'no' ? (crew === 'own' ? 2 : 1) : 1, carry: far, up: crew === 'host' ? 3 : 2, learn, loads: 5, along, waits,
      left: ask === 'give' ? 'shop' : ask === 'ask' ? 'promise' : 'nothing',
      train: TRAINS[`${choice.from} ${choice.to}`] ?? [50, 10],
      way: WAYS[`${choice.from} ${choice.to}`] ?? [],
      town: ask === 'no' ? v('The town', 'Nobody asked us. What do we live from now?', 'against') : ask === 'ask' ? v('The town', 'It can go. Tell us what comes here instead.', 'unsure') : v('The town', 'Take it. The tram shop opens first.', 'with'),
      crew: ask === 'no' ? v('The crew', crew === 'own' ? 'We take it down, and stay here.' : 'Let them find out which bolt is which.', 'against') : ask === 'ask' ? v('The crew', 'How long are we away from home?', 'unsure') : v('The crew', 'We go, and we stay until it runs.', 'with'),
      host: along >= 6 ? v('Those who will run it', 'They teach us, and leave us the drawings.', 'with') : along > 0 ? v('Those who will run it', 'Two came to teach. Who holds the spare parts?', 'unsure') : v('Those who will run it', 'Crates, and nobody who knows them.', 'against'),
      passed: ask === 'no' ? v('Its council', 'Why them? We read it in the minutes.', 'against') : v('Its council', 'Why them? We want the next one in writing.', 'unsure'),
    },
  };
}
export const CHOICES: Record<State, Choice> = {
  good: { from: 'chemnitz', to: 'mbeya', crew: 'own', ask: 'give' }, middling: { from: 'chemnitz', to: 'mbeya', crew: 'own', ask: 'ask' }, bad: { from: 'chemnitz', to: 'mbeya', crew: 'own', ask: 'no' },
};

const MEASURES = [{ id: 'food', name: 'Eats well' }, { id: 'home', name: 'A sound home' }, { id: 'water', name: 'Water in it' }, { id: 'care', name: 'A clinic near' }, { id: 'school', name: 'Ten years of school' }, { id: 'say', name: 'Has sat on a council' }];
export function ending(s: State): Ending {
  const g = days(s === 'good' ? 'good' : s === 'middling' ? 'middling' : 'bad');
  const life = (id: string, then: number[], now: (number | null)[]): GroupLife => { const x = g.find((d) => d.id === id)!; return { id, name: x.days.length > 1 ? x.name.replace('Families', 'Women') : x.name, place: x.place, day: x.days[0]!, life: Object.fromEntries(MEASURES.map((m, i) => [m.id, [then[i] ?? null, now[i] ?? null] as const])) }; };
  const NAMES: [string, string][] = [['needs', 'Food, home and care are free'], ['access', 'The same clinic everywhere'], ['planet', 'Carbon and water in their limits'], ['armed', 'No army apart from the people'], ['turns', 'Office goes by turns'], ['day', 'Four hours of work'], ['powers', 'The last power voted away']];
  const goals = (rows: [number, number | null][]): Ending['goals'] => NAMES.map(([id, name], i) => ({ id, name, held: rows[i]![0], needed: i === 6 ? 5 : 10, proved: rows[i]![1] }));
  if (s === 'good') return {
    came: 'won', title: 'Nobody\u2019s day is spent to keep another\u2019s short', from: 2030, year: 2058, measures: MEASURES,
    goals: goals([[26, 2042], [22, 2046], [16, 2052], [29, 2039], [19, 2049], [11, 2057], [5, 2058]]),
    groups: [life('malwa', [5, 3, 2, 4, 3, 1], [10, 10, 10, 10, 9, 8]), life('lanes', [6, 2, 1, 5, 5, 1], [10, 9, 10, 10, 10, 7]), life('track', [4, 4, 2, 2, 3, 2], [10, 10, 9, 9, 9, 8]), life('clinic', [9, 9, 10, 9, 10, 1], [10, 10, 10, 10, 10, 6])],
  };
  if (s === 'middling') return {
    came: 'open', title: 'Three goals stand, four are not yet proved', from: 2030, year: 2044, measures: MEASURES,
    goals: goals([[12, 2042], [6, null], [2, null], [10, 2044], [10, 2043], [0, null], [0, null]]),
    groups: [life('malwa', [5, 3, 2, 4, 3, 1], [9, 6, 8, 7, 5, 4]), life('lanes', [6, 2, 1, 5, 5, 1], [9, 5, 7, 8, 7, 2]), life('track', [4, 4, 2, 2, 3, 2], [8, 6, 5, 5, 5, 4]), life('clinic', [9, 9, 10, 9, 10, 1], [9, 8, 10, 10, 10, 4])],
  };
  return {
    came: 'lost', title: 'The common plan broke in its sixth year', from: 2030, year: 2036, measures: MEASURES,
    goals: goals([[2, null], [0, null], [0, null], [0, null], [1, null], [0, null], [0, null]]),
    groups: [life('malwa', [5, 3, 2, 4, 3, 1], [4, 4, 2, 5, 3, 0]), life('lanes', [6, 2, 1, 5, 5, 1], [5, 4, 2, 5, 5, 0]), life('track', [4, 4, 2, 2, 3, 2], [3, 4, 2, 2, null as unknown as number, 1]), life('clinic', [9, 9, 10, 9, 10, 1], [9, 9, 10, 8, 10, 3])],
  };
}
