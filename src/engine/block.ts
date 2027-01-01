export interface Block { readonly cells: Int32Array; undo: number[] | null }
export interface Col { table: string; name: string; rows: number; low: number; high: number; most: number; least: number }
export function col(_table: string, _field: string, _i = 0): Col { throw new Error('not built yet'); }
export function at(_block: Block, _col: Col, _row: number): number { throw new Error('not built yet'); }
export function put(_block: Block, _col: Col, _row: number, _value: number): void { throw new Error('not built yet'); }
export function copyOf(_block: Block): Block { throw new Error('not built yet'); }
export function takeRow(_block: Block, _list: string): number { throw new Error('not built yet'); }
