import { expect, test, vi } from 'vitest';
import type { Ask } from '../../src/audio/asks';
import { Bank } from '../../src/audio/bank';

const ctx = {
  createBuffer: (_: number, length: number) => ({ length, getChannelData: () => new Float32Array(length) }),
} as unknown as BaseAudioContext;
const fake = () => {
  const sent: Ask[] = [];
  const worker = { onmessage: null, onerror: null, terminate: () => {}, postMessage: (a: Ask) => { sent.push(a); } } as unknown as Worker;
  return { sent, worker };
};
const data = { sound: { rate: 48000, left: new Float32Array(4), right: new Float32Array(4), loop: false }, loud: -23 };
const answer = (worker: Worker): void => worker.onmessage!({ data } as MessageEvent);
const bow = { model: 'bowed', midi: 48 } as const;
const pipe = { model: 'pipe', midi: 66 } as const;

test('the worker gets one sound at a time: what the hands need, then the score in its order', () => {
  const { sent, worker } = fake();
  const bank = new Bank(ctx, worker);
  bank.wantEffect('ballot');
  bank.want([pipe, bow]);
  bank.work(5);
  expect(sent).toHaveLength(1);
  while (sent.at(-1)! && 'effect' in sent.at(-1)!) answer(worker);
  expect(sent.at(-1)).toEqual(pipe);
  expect(bank.has('pipe:66')).toBe(false);
  answer(worker);
  expect(bank.has('pipe:66')).toBe(true);
  expect(sent.at(-1)).toEqual(bow);
  answer(worker);
  expect(bank.idle).toBe(true);
});

test('what the score no longer needs is dropped, also when it is still being made', () => {
  const { sent, worker } = fake();
  const bank = new Bank(ctx, worker);
  bank.want([pipe, bow]);
  answer(worker);
  bank.want([{ model: 'reed', midi: 60 }]);
  answer(worker);
  expect([bank.has('pipe:66'), bank.has('bowed:48')]).toEqual([false, false]);
  expect(sent.at(-1)).toEqual({ model: 'reed', midi: 60 });
  answer(worker);
  expect(bank.bytes).toBe(32);
});

test('recordings come four at a time, and one that fails is not asked for again', async () => {
  const { worker } = fake();
  const files = ['cl_a', 'cl_b', 'cl_c', 'cl_d', 'cl_e', 'cl_f'].map((file) => ({ file }));
  let open = 0;
  let most = 0;
  const load = vi.fn(async (file: string) => {
    most = Math.max(most, ++open);
    await Promise.resolve();
    open--;
    if (file === 'cl_b') throw new Error('gone');
    return { length: 1 } as AudioBuffer;
  });
  const bank = new Bank(ctx, worker, load);
  bank.want(files);
  await vi.waitFor(() => expect(bank.idle).toBe(true));
  expect(most).toBeLessThanOrEqual(4);
  expect(bank.lost).toBe(1);
  expect(files.map((f) => bank.has(f.file))).toEqual([true, false, true, true, true, true]);
  bank.want(files);
  expect(load).toHaveBeenCalledTimes(6);
});

test('without a worker the page works out what was lost', () => {
  const { worker } = fake();
  const bank = new Bank(ctx, worker);
  bank.wantEffect('stamp');
  bank.work(5);
  worker.onerror!({} as ErrorEvent);
  while (!bank.idle) bank.work(1000);
  expect(bank.effect('stamp', 0)).not.toBeNull();
});
