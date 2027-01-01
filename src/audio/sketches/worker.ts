// The long work of the sketches, away from the page: making the models, and setting a
// finished piece to its loudness.
import { master } from './loudness';
import { makeModel, type ModelId } from './sources';

export type Order = { id: number } & ({ model: ModelId; midi: number } | { left: Float32Array; right: Float32Array; rate: number; target: number });

const page = self as unknown as { onmessage: ((e: MessageEvent<Order>) => void) | null; postMessage(m: unknown, move: Transferable[]): void };

page.onmessage = ({ data }) => {
  if ('model' in data) {
    const made = makeModel(data.model, data.midi);
    page.postMessage({ id: data.id, ...made }, [made.sound.left.buffer as ArrayBuffer, made.sound.right.buffer as ArrayBuffer]);
  } else {
    const { left, right, rate, target } = data;
    const turned = master(left, right, rate, target);
    page.postMessage({ id: data.id, left, right, turned }, [left.buffer as ArrayBuffer, right.buffer as ArrayBuffer]);
  }
};
