export interface Supplies { many: number; noon: [number, number][][]; evening: [number, number][][] }
export interface Claim { rank: number; place?: number; units: number; noon?: number; evening?: number; takes: readonly (readonly [number, number])[] }
export interface Asks { n: number; rank: Int32Array; place: Int32Array; units: Float64Array; noon: Float64Array; evening: Float64Array; from: Int32Array; thing: Int32Array; per: Float64Array; turn: Int32Array }
export function asksOf(_claims: readonly Claim[], _turn?: Int32Array): Asks { throw new Error('not built yet'); }
export function grantAll(_asks: Asks, _have: Float64Array, _regions: number, _by: Supplies, _below: Int32Array, _got: Float64Array, _before?: (rank: number) => void): void { throw new Error('not built yet'); }
