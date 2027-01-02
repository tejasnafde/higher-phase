// The thread the four places are played in, so that no turn holds up a picture.
import { watchThread } from '../monitor/worker';
import { createCore, type ToCore } from './core';

// Only the DOM's types are loaded here, and in them postMessage is a window's.
const thread = globalThis as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: ToCore }) => void) | null };
const watch = watchThread((m) => thread.postMessage(m));
const work = createCore((m) => { if (m.t === 'failed') watch.caught(m.error); thread.postMessage(m); }, watch.probe);
thread.onmessage = ({ data }) => { watch.probe.begin(data.t); work(data); watch.probe.end(data.t); watch.tell(); };
