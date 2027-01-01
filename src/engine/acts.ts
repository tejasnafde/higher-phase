import type { Game } from './world';
export type Part =
  | { type: 'send'; good: number; from: string; to: string; kg: number; pledge?: number }
  | { type: 'offer'; to: string; good: number; from: string; at: string; kg: number }
  | { type: 'answer'; pledge: number; yes: boolean }
  | { type: 'mandate'; which: number; at: string; rounds: number; task: number }
  | { type: 'ready'; on: boolean }
  | { type: 'speed'; speed: number }
  | { type: 'control'; seat: string; control: 'player' | 'bot' | 'botHolding' };
export interface Act { seat: number; n: number; parts: Part[] }
export function playActs(_game: Game, _acts: readonly Act[]): void { throw new Error('not built yet'); }
