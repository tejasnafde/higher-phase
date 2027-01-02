/**
 * Names the stretch of work that begins or ends, so that somebody outside can time it.
 * The simulation holds no clock: it only calls these, and never reads anything back.
 */
export interface Probe {
  begin(name: string): void;
  end(name: string): void;
}

/** What runs when nobody is looking. */
export const NO_PROBE: Probe = { begin() {}, end() {} };
