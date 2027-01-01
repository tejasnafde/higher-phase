export interface Graph { N: number; E: number; a: Int32Array; b: Int32Array; days: Int32Array; first: Int32Array; arc: Int32Array }
export interface Way { from: number; to: number; amount: number; days: number; arcs: number[] }
export function graph(_N: number, _links: readonly (readonly [number, number, number])[]): Graph { throw new Error('not built yet'); }
export function trips(_single: boolean, _paths: number, _setDays: number, _days: number, _byCrews: number): number { throw new Error('not built yet'); }
export function timely(_g: Graph, _spare: Float64Array, _want: Float64Array, _room: Float64Array, _turn: Int32Array, _left: number, _out: Way[]): number { throw new Error('not built yet'); }
