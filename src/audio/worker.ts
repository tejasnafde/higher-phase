// Works sounds out away from the page, so that no frame waits for a violin.
import { jobOf, type Ask } from './asks';
import { finish } from './dsp';
import { loudnessOf } from './sources';

const page = self as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: unknown, move: Transferable[]): void };

page.onmessage = ({ data }) => {
  const sound = finish(jobOf(data));
  const sides = new Set([sound.left.buffer as ArrayBuffer, sound.right.buffer as ArrayBuffer]);
  page.postMessage({ sound, loud: 'model' in data ? loudnessOf(sound) : 0 }, [...sides]);
};
