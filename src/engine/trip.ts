import type { Game } from './world';
export interface NewLoad { good: number; from: number; to: number; kg: number; way: readonly number[]; pin: number; rank: number; pledge?: number; seat?: number }
export function reserve(_game: Game, _load: NewLoad): string | null { throw new Error('not built yet'); }
export function advanceLoads(_game: Game, _tick: number): void { throw new Error('not built yet'); }
export function shut(_game: Game, _stretch: number, _until: number): void { throw new Error('not built yet'); }
export function serveQueue(_game: Game): void { throw new Error('not built yet'); }
export function onHand(_game: Game): Float64Array { throw new Error('not built yet'); }
export function openTrips(_game: Game): void { throw new Error('not built yet'); }
