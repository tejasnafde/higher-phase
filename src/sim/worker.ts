// The thread the sim runs in, so that no turn and no preview ever holds up a frame.
import { watchThread } from '../monitor/worker';
import { createCore, type ToWorker } from './worker-core';

// Only the DOM's types are loaded here, and in them postMessage is a window's.
const thread = globalThis as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: ToWorker }) => void) | null };
const watch = watchThread((m) => thread.postMessage(m));
const work = createCore((m) => {
  // While the piece of work is still open, so that the monitor can name it.
  if (m.t === 'failed') watch.caught(m.error);
  thread.postMessage(m);
});
thread.onmessage = ({ data }) => {
  const name = data.t === 'ask' ? `ask ${data.question.kind}` : data.t;
  watch.probe.begin(name);
  work(data);
  watch.probe.end(name);
  watch.tell();
};
