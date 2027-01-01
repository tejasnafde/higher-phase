// Three directions for the sound of the game, each with the same two pieces, for the
// owner to choose from on dev/soundtrack.html. The game itself does not import this.
import { band } from './band';
import { steel } from './steel';
import { workshop } from './workshop';
import type { Piece } from './write';

export const PIECES: readonly Piece[] = [...steel(), ...band(), ...workshop()];
