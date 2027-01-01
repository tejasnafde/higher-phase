export interface GroupRow { minutes: number; adultDays: number; overLongest: number; unserved: number[]; adults: number; hadTurn: number; decided: number; recallShut: number }
export interface PlaceRow { charged: number; endangered: number; poor: number; living: number; waitingOverYear: number; forced: number; held: number; arms: number; force: number; ground: number; officeTasks: number; compelled: number; powersOpen: number; endedWrongly: number }
export interface PastRow { opening: number; ends: number[]; damaged: boolean }
export interface WorldRow { heat: number; heatBefore: number; veil: number; free: number; founding: number; takingPart: number; captured: number; offer: boolean; net: number; living: number; openingPeople: number; captive: number }
export interface Evidence { quarter: number; year: number; groups: GroupRow[]; places: PlaceRow[]; past: PastRow[]; world: WorldRow }
export interface Standing { passed: number[]; hungry: number; restored: number; apart: number }
export interface Breach { goal: number; row: number }
export interface Verdict { standing: Standing; breaches: Breach[]; won: boolean; lost: string | null }
export const GOALS = ['The short day', 'Needs are free', 'The planet is healing', 'Good places everywhere', 'The old powers are gone', 'Peace', 'People govern'] as const;
export function judge(_e: Evidence, _before: Standing): Verdict { throw new Error('not built yet'); }
export function overLimit(_paid: number, _crewDays: number, _unpaid: number, _adultDays: number): number { throw new Error('not built yet'); }
