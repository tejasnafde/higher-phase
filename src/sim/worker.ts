// The thread the sim runs in, so that no turn and no preview ever holds up a frame.
import { createCore, type ToWorker } from './worker-core';

// Only the DOM's types are loaded here, and in them postMessage is a window's.
const thread = globalThis as unknown as { postMessage(m: unknown): void; onmessage: ((e: { data: ToWorker }) => void) | null };
const work = createCore((m) => thread.postMessage(m));
thread.onmessage = (e) => work(e.data);
