// The refrain of The Internationale by Pierre De Geyter (1888; died 1932), a public domain
// composition (docs/assets/sources-audio.md, section 3). It is heard once in the whole game,
// at an ending that is won, and nowhere else. The notes were checked on 2026-12-27 against
// two transcriptions that agree but for a passing rhythm in the last line: French Wikipedia,
// "L'Internationale" (from the first printing), and John Chambers' ABC collection. The
// harmony and the setting are made here. No recording and no later arrangement was used. It
// stands in D, the home of everything else in the score.

/** Two bars a line; the first holds only the upbeat. */
export const REFRAIN = [
  '-:4 | -:3 F#4:.5 E4:.5', 'D4:2 A3:1.5 F#3:.5 | B3:2 G3:1 E4:.5 D4:.5', 'C#4:2 B3:1.5 A3:.5 | A3:2.5 -:.5 A3:1', 'F#4:2 E4:1 A3:1 | D4:2 C#4:1.5 C#4:.5',
  'B3:1.5 A#3:.5 B3:1 E4:1 | E4:2.5 -:.5 F#4:.5 E4:.5', 'D4:2 A3:1.5 F#3:.5 | B3:2 G3:1 E4:.5 D4:.5', 'C#4:2 B3:1.5 A3:.5 | F#4:2.5 -:.5 F#4:1',
  'A4:2 G4:1 F#4:1 | E4:.5 D#4:.5 E4:.5 F#4:.5 G4:1.5 G4:.5', 'F#4:1.5 F#4:.5 E4:1.5 E4:.5 | D4:3 -:1',
] as const;
/** Two low voices under it. */
export const REFRAIN_LOW = [
  'D3+A3:4 | D3+A3:4', 'D3+A3:4 | G2+D3:4', 'A2+C#3:4 | D3+A3:4', 'D3+A3:2 A2+C#3:2 | B2+D3:2 F#3+C#3:2',
  'E3+B2:4 | A2+C#3:4', 'D3+A3:4 | G2+D3:4', 'A2+C#3:4 | D3+A3:4', 'B2+D#3:2 E3+B2:2 | E3+B2:4', 'A2+D3:2 A2+C#3:2 | D3+A3:4',
] as const;
/** Two more in the middle, for the second half. */
export const REFRAIN_MIDDLE = ['F#3+D4:4 | G3+B3:4', 'E3+A3:4 | F#3+D4:4', 'F#3+A3:2 G3+B3:2 | G3+B3:4', 'F#3+D4:2 G3+A3:2 | F#3+D4:4'] as const;
