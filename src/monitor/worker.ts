// The monitor's end in a worker: times what is done there, and hands the figures to the page in one small message every
// two seconds while there is work. An error goes at once.
import { Timers, type Line } from './figures';

/** An error as it can be sent and written down. `inside` is what had begun and not ended. */
export interface Broken { kind: 'error' | 'rejection'; message: string; stack: string; inside: string[] }
export interface Watched { t: 'watched'; lines: Line[]; broken?: Broken }

export function brokenBy(thrown: unknown, kind: Broken['kind'], inside: string[]): Broken {
  const e = thrown instanceof Error ? thrown : null;
  return { kind, message: (e ? `${e.name}: ${e.message}` : String(thrown)).slice(0, 2000), stack: (e?.stack ?? '').slice(0, 4000), inside };
}

const EVERY_MS = 2000;

export interface ThreadWatch {
  /** For an engine that takes a Probe. */
  readonly probe: Timers;
  /** Call after each piece of work. */
  tell(): void;
  /** An error that somebody caught and passes on. */
  caught(thrown: unknown): void;
}

export function watchThread(post: (m: Watched) => void, self: Pick<EventTarget, 'addEventListener'> = globalThis): ThreadWatch {
  const probe = new Timers(256);
  let told = performance.now();
  const broke = (thrown: unknown, kind: Broken['kind']): void => {
    post({ t: 'watched', lines: probe.lines(), broken: brokenBy(thrown, kind, probe.open()) });
    probe.drop();
  };
  self.addEventListener('error', (e) => broke((e as ErrorEvent).error ?? (e as ErrorEvent).message, 'error'));
  self.addEventListener('unhandledrejection', (e) => broke((e as PromiseRejectionEvent).reason, 'rejection'));
  return {
    probe,
    tell() {
      const now = performance.now();
      if (now - told < EVERY_MS) return;
      told = now;
      post({ t: 'watched', lines: probe.lines() });
    },
    caught: (thrown) => broke(thrown, 'error'),
  };
}
