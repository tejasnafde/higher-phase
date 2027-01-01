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
    argument: 'Needs cannot be met from scarcity. Build the strongest industry first, then spread it.',
    bestArgument: 'You cannot share a machine shop you never built.',
    changesMindWhen: 'Mastery lags and the rated output is not reached.',
    onKits: 'To the strongest site first. Spread from there later.',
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
    argument: 'Change who decides at the workplace. People with a say have reason to produce.',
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
    argument: 'Soil, water and seed fail late, and for everyone. Restore them before asking more.',
    bestArgument: 'A faster pump empties the same well.',
    changesMindWhen: 'A need is unmet that only new plant can meet.',
    onKits: 'Hold output where it is. Send them where they rebuild soil and water.',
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
    argument: 'First stop regions living off others. Those that did reorganise their own economy.',
    bestArgument: 'The core has the machines our hours paid for.',
    changesMindWhen: 'The receiving site cannot yet staff the kit.',
    onKits: 'To those with the least first, with local crews, local parts and open drawings.',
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
    argument: 'Measure first. Councils resolve more disputes when they can read the plan and correct it.',
    bestArgument: 'We are arguing over a number we have not measured.',
    changesMindWhen: 'Councils lack trained readers.',
    onKits: 'First where the plan cannot yet measure, then where one more kit is worth most.',
    view: 'reserves',
    tieBreak: ['needsMissed', 'reserves', 'carbon'],
    theses: [
      { text: 'What is sent and what is received will agree by the due round.', measures: 'needsMissed', protects: null },
    ],
  },
];
