// All pieces of the global campaign by family, for the registry and the page
// that shows them.
import type { Model } from '../scatter';
import { pieceLights, pieceModel, type Piece } from './campaign';
import { CIVIC, type CivicName } from './civic';
import { COUNTRY, type CountryName } from './country';
import { HEAVY, type HeavyName } from './heavy';
import { HOMES, type HomeName } from './homes';
import { MOVING, type MovingName } from './moving';
import { POWER, type PowerName } from './power';

export const PIECES = { move: MOVING, power: POWER, home: { ...HOMES, ...COUNTRY }, civic: CIVIC, heavy: HEAVY } as const satisfies Record<string, Readonly<Record<string, Piece>>>;
export type PieceKey = `move.${MovingName}` | `power.${PowerName}` | `home.${HomeName | CountryName}` | `civic.${CivicName}` | `heavy.${HeavyName}`;
export const PIECE_KEYS = Object.entries(PIECES).flatMap(([family, all]) => Object.keys(all).map((name) => `${family}.${name}` as PieceKey));

/** The piece behind a key. */
export function pieceOf(key: PieceKey): Piece {
  const [family, name] = key.split('.') as [keyof typeof PIECES, string];
  return (PIECES[family] as Readonly<Record<string, Piece>>)[name] as Piece;
}
export const madeOf = (key: PieceKey): Model => pieceModel(pieceOf(key));
export const lightsOf = (key: PieceKey): Model => pieceLights(pieceOf(key));
