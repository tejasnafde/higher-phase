// The pictograms: flat shapes on a grid of 48, drawn for this game. One ink is
// the text colour; the other is the ground they stand on, `--under` in ui.css.
import type { Scenario, SeatDef, SiteKind } from '../shared/scenario';
import type { Menu } from './model';
import { h, type VNode } from './vnode';

/** What each one is called, for a label, a pointer and a screen reader. */
export const SIGN_NAMES = {
  grain: 'Grain',
  school: 'Crew school',
  kit: 'Machine kit',
  steel: 'Steel',
  timetable: 'Timetable',
  gang: 'Track crews',
  crew: 'Unloading crew',
  seed: 'Seed',
  meals: 'Meals',
  water: 'Water',
  freight: 'Freight',
  seats: 'Passengers',
  trained: 'Trained crew',
  home: 'Work at home',
  people: 'Delegations',
  women: 'Women',
  men: 'Men',
  shifts: 'Shifts',
  round: 'Round',
  masonry: 'Masonry',
  rain: 'Weather',
  warn: 'Trouble',
  stopped: 'Stopped',
  ask: 'Request',
  order: 'By order',
  rail: 'Rail',
  store: 'In store',
  care: 'Care',
  homes: 'Homes',
  works: 'Works',
  down: 'Take down',
  fields: 'Fields',
  railhead: 'Railhead', canteen: 'Canteen', plinth: 'Open plinth', into: 'Comes in',
  out: 'Goes out',
  back: 'Back',
  tick: 'Chosen',
  time: 'Time to play',
  year: 'Years',
  player: 'Players',
  globe: 'The whole world',
  screen: 'Display',
  sound: 'Sound',
  access: 'Accessibility',
  keys: 'Controls',
  // Who works. Each is told apart by what is carried or worn, and never by a face.
  labourer: 'Landless labourers', owner: 'Households with land', seasonal: 'Seasonal workers', settlement: 'Workers of the informal settlements', instructor: 'Instructors', fitter: 'Fitters', trainCrew: 'Train crews', cook: 'Kitchen crews',
  // What is done, and what stands in the way.
  harvest: 'Harvest', signature: 'Signature', appeal: 'Appeal', pause: 'Pause', go: 'Start', less: 'Less', limit: 'Limit', route: 'Route', closed: 'Line closed', idle: 'Idle',
  heat: 'Heat', fog: 'Fog', flood: 'Flood on the line',
  well: 'Well', dock: 'Dock', clinic: 'Clinic', power: 'Power', mine: 'Mine',
  plan: 'Plan', minutes: 'Minutes', carbon: 'Carbon', ballot: 'Vote',
} as const;
export type Sign = keyof typeof SIGN_NAMES;

const ink = (d: string): VNode => h('path', { d });
const cut = (d: string): VNode => h('path', { class: 'cut', d });
const ring = (cx: number, cy: number, r: number, kind = ''): VNode => h('circle', { cx, cy, r, class: kind || null });

/** Eight teeth round a hub, as one outline. */
function gear(cx: number, cy: number, root: number, tip: number): string {
  const at = (r: number, a: number): string => `${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`;
  const step = Math.PI / 4;
  return `M${Array.from({ length: 8 }, (_, n) => { const a = n * step; return [at(root, a - 0.27), at(tip, a - 0.19), at(tip, a + 0.19), at(root, a + 0.27)].join('L'); }).join('L')}Z`;
}
const ear = (y: number): string => `M25.6 ${y}V${y - 5}L32 ${y - 11.5}H38.5V${y - 7}L31.5 ${y}ZM22.4 ${y}V${y - 5}L16 ${y - 11.5}H9.5V${y - 7}L16.5 ${y}Z`;

const DRAWN: Record<Sign, () => VNode[]> = {
  // An ear, every grain cut from the same slant.
  grain: () => [ink(`M24 1L29 7V12L24 17L19 12V7Z${ear(25)}${ear(34)}${ear(43)}M22.4 36H25.6V48H22.4Z`)],
  // A wheel on the blackboard, and two who learn it.
  school: () => [ink('M3 2H45V31H3Z'), ring(24, 14.5, 9, 'cut'), ring(24, 14.5, 5.5), ring(24, 14.5, 2, 'cut'),
    cut('M3.5 48V39L7 33.5A8 8 0 1 1 20 33.5L24 39L28 33.5A8 8 0 1 1 41 33.5L44.5 39V48Z'), ring(13.5, 29, 5.4), ring(34.5, 29, 5.4), ink('M4 48V41L8.5 36.5H18.5L23 41V48ZM25 48V41L29.5 36.5H39.5L44 41V48Z')],
  // A machine coming out of its crate.
  kit: () => [ink(gear(24, 19, 13.5, 18.5)), ring(24, 19, 6, 'cut'), cut('M2 24H46V48H2Z'), ink('M3 26.5H45V47H3Z'), cut('M8 31H35.5L8 41.2ZM40 32.3V42.5H12.5Z')],
  // The end of a beam.
  steel: () => [ink('M3 19H29V26.5H20.5V38.5H29V46H3V38.5H11.5V26.5H3ZM5.2 16.5L18.7 3H43.5L30 16.5ZM31.5 18.5L45 5V12L31.5 25.5ZM31.5 38L45 24.5V31.5L31.5 45ZM23 28.5H32L40 20.5V26L29.5 36.5H23Z')],
  // Two arms on one mast: one train may go, the other waits.
  timetable: () => [ink('M9 1H16V42H23V47H2V42H9Z'), ink('M18.5 15.5L36.5 1.5L42.5 9.2L24.5 23.2H18.5ZM18.5 27H46V36H18.5Z'), cut('M29.3 7.1L32.8 4.4L38.8 12.1L35.3 14.8ZM34 27H38V36H34Z')],
  // Two carry a rail to where it is laid.
  gang: () => [ring(12, 6.5, 5.2), ring(36, 6.5, 5.2), ink('M5 14H19V40H13.3V30H10.7V40H5ZM29 14H43V40H37.3V30H34.7V40H29Z'), cut('M0 18.5H48V28.5H0Z'), ink('M0 20.5H48V26.5H0ZM0 42H48V46.5H0Z')],
  // One with a sack on the shoulder.
  crew: () => [ring(17, 13, 5.4), ink('M10 21H24L31 27V32H24V48H18.4V35H15.6V48H10Z'), ink('M25 3H39L46 9V18L40 24H29L24 19.5V7Z'), cut('M33 3H35.5V24H33Z')],
  // A shoot, with more of it below the ground than above.
  seed: () => [ink('M3 37H45V44H3ZM21.6 20H26.4V38H21.6Z'), ink('M21.6 31C10 31 5 24 4 12C15 12 21.6 19 21.6 31ZM26.4 23C26.4 12 33 5 44 4C44 16 38 23 26.4 23Z')],
  meals: () => [ink('M3 23H45C45 34 39 40 33 41.5V46H15V41.5C9 40 3 34 3 23Z'), ink('M12 18L16.5 4H21.5L17 18ZM21.5 18L26 4H31L26.5 18ZM31 18L35.5 4H40.5L36 18Z')],
  water: () => [ink('M24 1L37.5 21.5A16 16 0 1 1 10.5 21.5Z'), cut('M15 29H20A6 6 0 0 0 26 36V41A11.5 11.5 0 0 1 15 29Z')],
  freight: () => [ink('M2 10H46V34H2Z'), cut('M8 15H13V29H8ZM17.5 15H22.5V29H17.5ZM27 15H32V29H27ZM36 15H41V29H36Z'), ring(12, 37, 7.5, 'cut'), ring(36, 37, 7.5, 'cut'), ring(12, 37, 6), ring(36, 37, 6)],
  seats: () => [ink('M2 14L8 6H40L46 14V34H2Z'), cut('M7 15H15V23H7ZM20 15H28V23H20ZM33 15H41V23H33Z'), ring(12, 37, 7.5, 'cut'), ring(36, 37, 7.5, 'cut'), ring(12, 37, 6), ring(36, 37, 6)],
  trained: () => [ring(24, 9, 7.2), ink('M8 46V24L14 18H34L40 24V46Z'), h('path', { class: 'cut', d: gear(24, 32, 7.5, 10.5) }), ring(24, 32, 3)],
  home: () => [ink('M24 2L47 22V28H42V46H6V28H1V22Z'), cut('M12 27H36C36 34 32 37 29 38V41H19V38C16 37 12 34 12 27ZM18 24L20 17H23.5L21.5 24ZM25 24L27 17H30.5L28.5 24Z')],
  people: () => [ring(24, 9, 6.2), ring(8.5, 16, 5.4), ring(39.5, 16, 5.4), ink('M15 27L18.5 17.5H29.5L33 27ZM2 27V23.5H12L13 27ZM46 27V23.5H36L35 27ZM1 30H47V36H1ZM6 36H12V46H6ZM36 36H42V46H36Z')],
  women: () => [ring(24, 7.5, 6.2), ink('M18 15.5H30L40 37H31V47H25.4V37H22.6V47H17V37H8Z')],
  men: () => [ring(24, 7.5, 6.2), ink('M13 15.5H35V33H31.5V47H25.4V33H22.6V47H16.5V33H13Z')],
  shifts: () => [ring(24, 24, 22), ring(24, 24, 15.5, 'cut'), ink('M21.5 11.5H26.5V22L34.5 27L31.8 31.2L21.5 25Z')],
  // A quarter of the year.
  round: () => [ring(24, 24, 22), cut('M24 24V7A17 17 0 1 0 41 24Z'), ink('M26.5 21.5V7.2A17 17 0 0 1 40.8 21.5Z')],
  masonry: () => [ink('M2 8H22V18H2ZM26 8H46V18H26ZM2 21H10V31H2ZM14 21H34V31H14ZM38 21H46V31H38ZM2 34H22V44H2ZM26 34H46V44H26Z')],
  rain: () => [ink('M12 27A9.5 9.5 0 0 1 11 8.5A13 13 0 0 1 35 9.5A9 9 0 0 1 37 27Z'), ink('M12 31H17.5L12 46H6.5ZM24 31H29.5L24 46H18.5ZM36 31H41.5L36 46H30.5Z')],
  warn: () => [ink('M24 2L47 45H1Z'), cut('M21 16H27L26 31H22ZM21.3 34.5H26.7V40H21.3Z')],
  stopped: () => [ink('M15 2H33L46 15V33L33 46H15L2 33V15Z'), cut('M10 19.5H38V28.5H10Z')],
  ask: () => [ink('M2 4H46V35H25L13 46V35H2Z'), cut('M10 11.5H38V16.5H10ZM10 21.5H29V26.5H10Z')],
  // The stamp of an office.
  order: () => [ring(24, 9, 7.5), ink('M20 14H28L30 27H40V37H8V27H18ZM4 41H44V46H4Z')],
  // A second track beside the line.
  rail: () => [ink('M0 9H48V15.5H0ZM3 15.5H11.5L21 31H48V37.5H17Z'), ink('M5 4H9V9H5ZM15 4H19V9H15ZM25 4H29V9H25ZM35 4H39V9H35ZM25 37.5H29V43H25ZM35 37.5H39V43H35Z')],
  store: () => [ink('M24 3L47 16V46H1V16Z'), cut('M7 22H41V46H7Z'), ink('M9.5 46V38L12 35.5H20.5L23 38V46ZM25 46V38L27.5 35.5H36L38.5 38V46ZM17 33.5V27.5L19.5 25H28.5L31 27.5V33.5Z')],
  care: () => [ring(16, 8, 6.4), ink('M7 17H25V21L33 29V34H29L24 29.5V47H17.6V34H14.4V47H7Z'), ring(37.5, 24, 5), ink('M31.5 31H43.5V41H41V47H34V41H31.5Z')],
  homes: () => [ink('M17 4L33 17V46H1V17Z'), ink('M36 20H47V46H36Z'), cut('M13 30H21V46H13ZM8 20H14V25H8ZM20 20H26V25H20ZM39.5 25H43.5V30H39.5ZM39.5 34H43.5V39H39.5Z')],
  works: () => [ink('M2 46V24L13 15V24L24 15V24L33 16.6V3H42V46Z'), cut('M8 31H14V37H8ZM19 31H25V37H19ZM30 31H36V37H30Z')],
  down: () => [ink('M8 4C26 4 41 16 44 36L37 33C33 20 24 12 8 11Z'), ink('M26 15L31.5 20.5L9 46H2V39Z')],
  fields: () => [ink('M2 6H46V12H2ZM2 46L14 16H20L13 46ZM19 46L22 16H26L29 46ZM35 46L28 16H34L46 46Z')],
  // A silo over a wagon.
  railhead: () => [ink('M4 8L16 1L28 8V22H4ZM8 24H24L19 30H13ZM32 6H46V12H32Z'), ink('M32 12H38V30H32ZM1 32H47V42H1Z'), ring(10, 43, 4.6), ring(24, 43, 4.6), ring(38, 43, 4.6)],
  canteen: () => [ring(27, 24, 19), ring(27, 24, 12.5, 'cut'), ring(27, 24, 8), ink('M1 3H3.5V14H5V3H7.5V14H9V3H11.5V17L8.5 21V46H4V21L1 17Z')],
  // Sacks on a slab, with no roof.
  plinth: () => [ink('M1 39H47V46H1ZM5 37V29L7.5 26H20L22.5 29V37ZM25.5 37V29L28 26H40.5L43 29V37ZM15 24V16L17.5 13H30.5L33 16V24Z')],
  into: () => [ink('M40 2H47V46H40ZM1 19H20V7L37 24L20 41V29H1Z')],
  out: () => [ink('M1 2H8V46H1ZM12 19H29V7L46 24L29 41V29H12Z')],
  back: () => [ink('M47 18H24V5L3 24L24 43V30H47Z')],
  tick: () => [ink('M3 25L10 18L19 27L39 6L46 13L19 41Z')],
  // Outside a game. An hourglass, because the clock already means shifts.
  time: () => [ink('M6 1H42V8H6ZM6 40H42V47H6ZM10 10H38V14L27.5 24L38 34V38H10V34L20.5 24L10 14Z'), cut('M15.5 14.5H32.5L24 22.5ZM24 29L33 36H15Z')],
  // A sheet of the calendar.
  year: () => [ink('M2 7H46V46H2ZM10 1H16V6H10ZM32 1H38V6H32Z'), cut('M7 18H41V41H7Z'), ink('M10 21H19V28H10ZM22 21H31V28H22ZM10 31H19V38H10Z')],
  // Two heads at one table.
  player: () => [ring(14, 13, 7.2), ring(34, 13, 7.2), ink('M2 36V28L7 22.5H21L23 25L25 22.5H41L46 28V36ZM2 39H46V45H2Z'), cut('M23 27H25V36H23Z')],
  screen: () => [ink('M1 5H47V37H1ZM13 41H35V46H13Z'), cut('M6 10H42V32H6Z'), ink('M10 28L19 17L25 24L30 19L38 28Z')],
  sound: () => [ink('M2 17H12L25 6V42L12 31H2ZM30 15L34 12C40 18 40 30 34 36L30 33C34 28 34 20 30 15ZM37 9L41 6C49 15 49 33 41 42L37 39C43 31 43 17 37 9Z')],
  keys: () => [ink('M1 11H47V38H1Z'), cut('M6 16H12V22H6ZM16 16H22V22H16ZM26 16H32V22H26ZM36 16H42V22H36ZM6 27H12V33H6ZM16 27H32V33H16ZM36 27H42V33H36Z')],
  access: () => [ring(24, 7, 6), ink('M3 15L5 10.5L18 15H30L43 10.5L45 15L31 21V29L37 46H31.5L25 32H23L16.5 46H11L17 29V21Z')],
  globe: () => [ring(24, 24, 22.5), ring(24, 24, 18.5, 'cut'), ink('M4 22H44V26H4ZM22 4H26V44H22Z'), h('path', { class: 'line', d: 'M24 4C12 13 12 35 24 44M24 4C36 13 36 35 24 44' })],
  // A hoe, its blade to the right.
  labourer: () => [ring(15, 8.5, 5.8), ink('M7 16H23V34H19.8V47H16.1V34H13.9V47H10.2V34H7ZM23 18.5H33V23H23Z'), ink('M32 3H36.5V47H32ZM36.5 3H47V8L36.5 12.5Z')],
  // Two people on their own furrows.
  owner: () => [ring(14, 7, 5.4), ring(34, 7, 5.4), ink('M6.5 14H21.5V31H6.5ZM26.5 14H41.5V31H26.5Z'), ink('M1 34H47V38H1ZM1 48L7 41H13L9 48ZM16 48L19 41H25L24 48ZM31 48L29 41H35L39 48Z')],
  // All one owns in a bundle on a stick.
  seasonal: () => [ring(14, 10, 5.8), ink('M7 17.5H21V33L27 47H21.6L15.5 34.5L10 47H4.6L8.5 33Z'), ink('M18 26L16 22.5L33 12L35 15.5Z'), ring(37, 13, 9.5), ink('M34 2H40V6H34Z')],
  // One in front of a house of sheet iron.
  settlement: () => [ink('M17 17L47 9V14L44.5 14.7V46H19.5V21.4L17 22Z'), cut('M29 27H37.5V46H29ZM24 21.5H26V42H24ZM40.5 18H42.5V42H40.5Z'), cut('M1 47V22L5 17.5A8 8 0 1 1 19 17.5L23.5 22V47Z'), ring(12, 12.5, 5.6), ink('M4 20H20V36H17V47H13.4V36H10.6V47H7V36H4Z')],
  instructor: () => [ink('M21 2H47V25H21Z'), cut('M25 6.5H37V9.5H25ZM25 12H33V15H25Z'), ring(11, 12, 5.8), ink('M3 19.5H19V37H15.8V47H12.1V37H9.9V47H6.2V37H3ZM18 19.5L38 15L39 18.5L19 25.5Z')],
  // A spanner on the chest.
  fitter: () => [ring(24, 9, 7.2), ink('M8 46V24L14 18H34L40 24V46Z'), cut('M15.5 39.5L25 30A6.5 6.5 0 0 1 33.5 22L30 25.8L32.4 28.2L36 24.6A6.5 6.5 0 0 1 28 33L18.6 42.6Z')],
  // A cap with a peak, and a hand lamp.
  trainCrew: () => [ink('M14.5 9.5V6L18 1H30L33.5 6V9.5H39V13H14.5Z'), ink('M17 14.5H31A7 7 0 0 1 17 14.5Z'), ink('M8 47V28L14 23H34L40 28V47Z'), ring(24, 35, 9, 'cut'), ring(24, 35, 5)],
  cook: () => [ring(24, 12.5, 6.4), ink('M15 7.5A5 5 0 0 1 19.5 1H28.5A5 5 0 0 1 33 7.5Z'), ink('M8 47V27L14 21.5H34L40 27V47Z'), cut('M13.5 31.5H34.5C34.5 38 31 41.5 27.5 42.5V44.5H20.5V42.5C17 41.5 13.5 38 13.5 31.5ZM19 25H22V29.5H19ZM26 25H29V29.5H26Z')],
  // A sickle round an ear.
  harvest: () => [ink('M10 38C-2 18 13 0 38 2L46 7C25 6 14 18 19 34Z'), ink('M8.5 38.5L20.5 35L23.5 44L11.5 48Z'), ink('M34 12L38 17L34 22L30 17ZM35.3 31V27L40 22H45V25.5L40 31ZM32.7 31V27L28 22H23V25.5L28 31ZM32.4 32H35.6V47H32.4Z')],
  signature: () => [ink('M36.5 1L47 11.5L23.5 35L10 38.5L13 24.5Z'), cut('M31.2 7.5L33.4 5.3L42.7 14.6L40.5 16.8Z'), ink('M2 42H46V46.5H2Z')],
  // A paper held up so that all can see it.
  appeal: () => [ink('M24 1H46V21H24Z'), cut('M28.5 5.5H41.5V8.5H28.5ZM28.5 11.5H37V14.5H28.5Z'), ring(13, 16, 5.8), ink('M5 47V24H21L28 18V23H33V21H33V27L22 36V47Z')],
  // A chimney and its smoke.
  carbon: () => [ink('M4 47V33H12L14 17H24L26.5 47ZM29 36H45V47H29Z'), ring(21, 9.5, 5.5), ring(30, 9, 7), ring(40, 12, 6.5)],
  // A paper going into the box.
  ballot: () => [ink('M14 1H34V22H14Z'), cut('M18 9.5L20.8 6.7L23 8.9L27.8 4L30.6 6.8L23 14.6Z'), ink('M2 24H10V20H12V26H36V20H38V24H46V47H2Z'), cut('M10 29.5H38V33H10Z')],
  pause: () => [ink('M7 4H20V44H7ZM28 4H41V44H28Z')],
  go: () => [ink('M8 2L44 24L8 46Z')],
  less: () => [ink('M17 2H31V19H43L24 38L5 19H17ZM4 41H44V46.5H4Z')],
  limit: () => [ink('M2 2H46V9H2ZM24 12L41 29H31V46H17V29H7Z')],
  route: () => [ring(9, 38, 7.5), ring(9, 38, 3, 'cut'), ring(39, 10, 7.5), ring(39, 10, 3, 'cut'), ink('M18 35H31V27H17V7H30V12.5H22.5V21.5H36.5V40.5H18Z')],
  // A trestle across the rails.
  closed: () => [ink('M2 7H46V21H2Z'), cut('M9 9.5H16L10.5 18.5H4.5ZM23 9.5H30L24.5 18.5H17.5ZM37 9.5H43.5L38.5 18.5H31.5Z'), ink('M8 21H13V35H8ZM35 21H40V35H35ZM0 37H48V41.5H0ZM6 41.5H11V47H6ZM21.5 41.5H26.5V47H21.5ZM37 41.5H42V47H37Z')],
  idle: () => [h('path', { d: gear(24, 24, 16, 22) }), ring(24, 24, 7, 'cut'), cut('M0 36L36 0L48 12L12 48Z'), ink('M3 40.5L40.5 3L45 7.5L7.5 45Z')],
  heat: () => [ring(24, 24, 10.5), ink('M21.5 1H26.5V10H21.5ZM21.5 38H26.5V47H21.5ZM1 21.5H10V26.5H1ZM38 21.5H47V26.5H38ZM6 9.5L9.5 6L15.8 12.3L12.3 15.8ZM32.2 35.7L35.7 32.2L42 38.5L38.5 42ZM38.5 6L42 9.5L35.7 15.8L32.2 12.3ZM12.3 32.2L15.8 35.7L9.5 42L6 38.5Z')],
  fog: () => [ink('M8 5H46V11H8ZM2 16H34V22H2ZM12 27H47V33H12ZM3 38H38V44H3Z')],
  flood: () => [ink('M2 4H46V10H2ZM8 10H13V17H8ZM21.5 10H26.5V17H21.5ZM35 10H40V17H35Z'), ink('M1 23L9 19L18 24L27 19L36 24L47 19V27L36 32L27 27L18 32L9 27L1 31ZM1 38L9 34L18 39L27 34L36 39L47 34V42L36 47L27 42L18 47L9 42L1 46Z')],
  well: () => [ink('M2 27H46V33H42V47H6V33H2Z'), cut('M10 36H21V39H10ZM25 36H38V39H25ZM14 42H30V45H14Z'), ink('M24 1L31.5 12.5A8.8 8.8 0 1 1 16.5 12.5Z')],
  dock: () => [ink('M6 9L15 2H19V9H46V15H19V38H10V15H2V9ZM38 15H41V22H38ZM33 22H46V31H33ZM1 40H47V46H1Z')],
  clinic: () => [ink('M24 2L46 17V46H2V17Z'), cut('M20 18H28V25H35V33H28V40H20V33H13V25H20Z')],
  power: () => [ink('M28 1L8 27H21L17 47L40 18H26Z')],
  mine: () => [ink('M1 46V24A23 23 0 0 1 47 24V46H38V25A14 14 0 0 0 10 25V46Z'), ink('M14 27H34L31.5 38H16.5ZM12 43H36V47H12Z'), ring(20, 40.5, 2.8), ring(28, 40.5, 2.8)],
  plan: () => [ink('M2 3H46V45H2Z'), cut('M6.5 15H17.5V21H6.5ZM21 15H30V21H21ZM33.5 15H42V21H33.5ZM6.5 25H17.5V31H6.5ZM21 25H30V31H21ZM6.5 35H17.5V41H6.5ZM33.5 35H42V41H33.5Z')],
  // The book lies open.
  minutes: () => [ink('M1 7C9 4 17 5 22.5 9V45C17 41 9 40 1 43ZM47 7C39 4 31 5 25.5 9V45C31 41 39 40 47 43Z'), cut('M5.5 14C10 13 14.5 13.6 18 15.5V19C14.5 17 10 16.5 5.5 17.5ZM5.5 24C10 23 14.5 23.6 18 25.5V29C14.5 27 10 26.5 5.5 27.5ZM42.5 14C38 13 33.5 13.6 30 15.5V19C33.5 17 38 16.5 42.5 17.5Z')],
};

/** A pictogram with its name for a screen reader. No `title`: the browser would show a tooltip of its own over ours. Inside another drawing it takes a place and a size. */
export function sign(what: Sign, at: { x: number; y: number; size: number } | null = null): VNode {
  return h('svg.pic', { viewBox: '0 0 48 48', role: 'img', 'aria-label': SIGN_NAMES[what], ...(at ? { x: at.x, y: at.y, width: at.size, height: at.size } : {}) }, ...DRAWN[what]());
}

/** What each delegation gives, the main thing first. It says in pictures what `SeatDef.gives` says in words. */
const GIFTS: Record<string, Record<string, readonly Sign[]>> = {
  grainLine: { plain: ['grain'], harbour: ['school'], works: ['kit', 'steel'], junction: ['timetable', 'gang'] },
  fourPlaces: { plain: ['grain'], harbour: ['homes'], works: ['kit'], junction: ['rail'] },
  corridor: { plain: ['grain'], harbour: ['school'], works: ['kit'], junction: ['timetable', 'crew'] },
};
export const giftsOf = (s: Scenario, seat: SeatDef): readonly Sign[] => GIFTS[s.key]?.[seat.key] ?? [];

/** A number as that many symbols, in the manner of Isotype. A part of one is a symbol cut off at its share, and a large number is not drawn. */
export const MOST_REPEATED = 6;
export function repeated(what: Sign, amount: number, lacking = 0): VNode | null {
  const all = amount + lacking;
  if (all <= 0 || all > MOST_REPEATED) return null;
  return h('span.repeat', { 'aria-hidden': 'true' }, ...Array.from({ length: Math.ceil(all) }, (_, n) => {
    const share = Math.min(1, all - n);
    return h('span', { class: n >= amount ? 'lack' : null, style: share < 1 ? `--share: ${Math.round(share * 100)}%` : null }, sign(what));
  }));
}

const GOOD_SIGNS: Record<string, Sign> = { grain: 'grain', meals: 'meals', kits: 'kit', freight: 'freight', seats: 'seats', trained: 'trained', crop: 'fields', steelwork: 'steel', masonry: 'masonry' };
export const goodSign = (s: Scenario, good: number): Sign => GOOD_SIGNS[s.goods[good]!.key] ?? 'store';

export const MENU_SIGNS: Record<Menu, Sign> = { rail: 'rail', stores: 'store', kitchens: 'meals', care: 'care', homes: 'homes', water: 'water', works: 'works' };
const BUILDING_SIGNS: Record<string, Sign> = { railhead: 'railhead', commonKitchen: 'meals', coveredStore: 'store', canteen: 'canteen', creche: 'care', housing: 'homes', rechargeWell: 'water', openPlinth: 'plinth', linedCourse: 'fields', schoolWorkshop: 'school', jig: 'kit' };
export const buildingSign = (s: Scenario, type: number): Sign => { const t = s.map!.buildingTypes[type]!; return BUILDING_SIGNS[t.key] ?? MENU_SIGNS[t.menu]; };
const SITE_SIGNS: Record<SiteKind, Sign> = {
  farm: 'fields', store: 'store', homes: 'homes', kitchen: 'meals', school: 'school', clinic: 'care', creche: 'care', port: 'store', yard: 'rail', works: 'works',
  mine: 'works', power: 'works', waterworks: 'water', restoration: 'fields', institute: 'school', office: 'people', repairShop: 'kit',
};
export const siteSign = (s: Scenario, site: number): Sign => SITE_SIGNS[s.sites[site]!.kind];

/** What the entries of the dictionary are about, where a picture helps. */
const TERM_SIGNS: Partial<Record<string, Sign>> = {
  grain: 'grain', meals: 'meals', kits: 'kit', freight: 'freight', seats: 'seats', trained: 'trained', groundwater: 'water', seed: 'seed', round: 'round', load: 'freight', crew: 'crew', shift: 'shifts', week: 'shifts', unpaid: 'home', delegation: 'people', stored: 'store', short: 'warn',
  forecast: 'rain', emergency: 'warn', order: 'freight', compulsory: 'order', train: 'freight', line: 'rail', loading: 'freight', request: 'ask', 'take-down': 'down', 'line-work': 'rail', repair: 'gang', 'crop-choice': 'fields', training: 'school', ready: 'people',
};
export const termSign = (ref: string): Sign | null => { const [key = '', of = ''] = ref.split(':'); return key === 'build' ? MENU_SIGNS[of as Menu] ?? null : TERM_SIGNS[key] ?? null; };
