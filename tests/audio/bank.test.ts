import { expect, test } from 'vitest';
import type { Ask } from '../../src/audio/asks';
import { Bank } from '../../src/audio/bank';

const ctx = { createBuffer: (_: number, length: number) => ({ length, getChannelData: () => new Float32Array(length) }) } as unknown as BaseAudioContext;
const fake = () => {
  const sent: Ask[] = [];
  const worker = { onmessage: null, onerror: null, terminate: () => {}, postMessage: (a: Ask) => { sent.push(a); } } as unknown as Worker;
  return { sent, worker };
};
const sound = { rate: 48000, left: new Float32Array(4), right: new Float32Array(4), loop: false };

test('the worker gets one sound at a time, and what is urgent goes next', () => {
  const { sent, worker } = fake();
  const bank = new Bank(ctx, worker);
  bank.wantEffect('stamp');
  bank.work(5);
  bank.work(5);
  expect(sent).toHaveLength(1);
  expect(bank.effect('stamp', 0)).toBeNull();
  bank.wantEffect('paper');
  bank.wantNote('bowed', 48, true);
  worker.onmessage!({ data: sound } as MessageEvent);
  expect(bank.effect('stamp', 0)).not.toBeNull();
  expect(sent[1]).toHaveProperty('instrument');
});

test('without a worker the page works out what was lost', () => {
  const { worker } = fake();
  const bank = new Bank(ctx, worker);
  bank.wantEffect('stamp');
  bank.work(5);
  worker.onerror!({} as ErrorEvent);
  bank.finishAll();
  expect(bank.effect('stamp', 0)).not.toBeNull();
});
