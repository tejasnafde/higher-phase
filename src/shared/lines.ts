// The five lines a delegation can hold, from docs/DESIGN.md and brief 07 (M10).
// A line is named by its argument. It carries no bonus and no penalty: it gives
// a starting set of forecasts, a view to open with and its bot's tie-break.
import { id, type LineId } from './ids';
import type { LineDef } from './scenario';

/** Every scenario offers these, in this order. */
export const LINES: LineDef[] = [
  {
    id: id<LineId>(0),
    key: 'forces',
    name: 'Productive forces first',
    argument: 'Need cannot be met out of scarcity. Build the strongest base first and spread from it.',
    bestArgument: 'You cannot share a machine shop you never built.',
    changesMindWhen: 'Mastery lags and the rated output is not reached.',
    onKits: 'Concentrate, then spread from strength.',
    view: 'needsMissed',
    tieBreak: ['reserves', 'longestWeek', 'carbon'],
    theses: [
      { text: 'This kit at one site will raise its output without a longer week there.', measures: 'output', protects: 'longestWeek' },
    ],
  },
  {
    id: id<LineId>(1),
    key: 'politics',
    name: 'Politics in command',
    argument: 'Change who decides at the workplace, and output will follow from people who have reason to give it.',
    bestArgument: 'Send the drawings with the kit, or you have sent a leash.',
    changesMindWhen: 'Quality fails, or the harvest loses its crews.',
    onKits: 'Spread them, with mixed teams and local repair.',
    view: 'longestWeek',
    tieBreak: ['longestWeek', 'reserves', 'carbon'],
    theses: [
      { text: 'A trained local crew will need fewer shifts for the same work.', measures: 'shiftsNeeded', protects: 'output' },
    ],
  },
  {
    id: id<LineId>(2),
    key: 'rift',
    name: 'Repair the metabolic rift first',
    argument: 'Soil, water and seed fail late and for everyone. Restore them before asking more of them.',
    bestArgument: 'A faster pump empties the same well.',
    changesMindWhen: 'A need is unmet that only new plant can meet.',
    onKits: 'Hold output, and rebuild the soil and the flows that return to it.',
    view: 'carbon',
    tieBreak: ['carbon', 'reserves', 'longestWeek'],
    theses: [
      { text: 'Stopping the loss will feed as many as a larger harvest, and leave the seed alone.', measures: 'stock', protects: 'ecology' },
    ],
  },
  {
    id: id<LineId>(3),
    key: 'equal',
    name: 'Equalise the world first',
    argument: 'The first act is to stop the drain. Those who drew on others reorganise their own economy.',
    bestArgument: 'The core has the machines our hours paid for.',
    changesMindWhen: 'The receiving site cannot yet staff the kit.',
    onKits: 'To the lowest access first, with all five lamps lit.',
    view: 'needsMissed',
    tieBreak: ['longestWeek', 'needsMissed', 'reserves'],
    theses: [
      { text: 'The receiving region will feed itself on less than the old claim.', measures: 'needsMissed', protects: 'stock' },
    ],
  },
  {
    id: id<LineId>(4),
    key: 'cybernetic',
    name: 'Cybernetic planning',
    argument: 'Measure first. A plan that councils can read and correct settles more than a louder argument.',
    bestArgument: 'We are arguing over a number we have not measured.',
    changesMindWhen: 'Councils lack trained readers.',
    onKits: 'Reach first, then the site where one more kit is worth most.',
    view: 'reserves',
    tieBreak: ['needsMissed', 'reserves', 'carbon'],
    theses: [
      { text: 'What is sent and what is received will agree by the due round.', measures: 'needsMissed', protects: null },
    ],
  },
];
