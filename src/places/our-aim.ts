// What the sixteen rounds are judged by, as the foot of the screen says it. This table is the one place to change it: nothing else names these aims.
// They follow docs/WORK.md: a short day counts only when nobody is kept from work. The words are drafts for a writer.
import type { CampaignState } from '../engine/index';
import type { Sign } from '../ui/pictograms';
import { about } from './lines';

export interface OurAim { sign: Sign; /** Under the figure. */ word: string; figure(s: CampaignState, mine: string): string }
export const OUR_AIM = 'Our aim: work for all, and a short day.';
export const AIM_TABLE: readonly OurAim[] = [
  { sign: 'idle', word: 'kept from work', figure: (s, mine) => about(s.place(mine).noWork) },
  { sign: 'time', word: 'a day of work', figure: (s, mine) => { const day = s.place(mine).dayAtWork; return `${Math.floor(day / 60)} h ${String(day % 60).padStart(2, '0')}`; } },
];
