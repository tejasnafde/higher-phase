import { describe, expect, it } from 'vitest';
import { IDLE_PAD, padFamily, readHat, readPad, type PadLike } from '../../src/input/pads';

const raw = (id: string, axes: number[], pressed: number[] = [], mapping = ''): PadLike => ({
  id, index: 0, connected: true, mapping, axes,
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
});
const pulled = (value: number): PadLike => ({
  ...raw('x', [0, 0, 0, 0], [], 'standard'),
  buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: false, value: i === 6 ? value : 0 })),
});

describe('padFamily', () => {
  it.each([
    ['Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02fd)', 'xbox'],
    ['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'xbox'],
    ['045e-0b13-Xbox Wireless Controller', 'xbox'],
    ['DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', 'playstation'],
    ['054c-09cc-Wireless Controller', 'playstation'],
    ['Wireless Controller', 'playstation'],
    ['Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)', 'switch'],
    ['Joy-Con L+R (STANDARD GAMEPAD Vendor: 057e Product: 200e)', 'switch'],
    ['8BitDo Something (STANDARD GAMEPAD Vendor: 2dc8 Product: 6001)', 'generic'],
    ['USB Gamepad', 'generic'],
  ])('%s is %s', (id, family) => expect(padFamily(id)).toBe(family));
});

describe('readPad', () => {
  it('reads a PlayStation pad the browser does not know: other button order, right stick on 2 and 5, d-pad as a hat', () => {
    const s = readPad(raw('054c-09cc-Wireless Controller', [0.1, 0.2, 0.3, -1, -1, 0.4, 0, 0, 0, -1], [1]));
    expect([...s.down].sort()).toEqual(['south', 'up']);
    expect(s.right).toEqual({ x: 0.3, y: 0.4 });
  });

  it('reads an Xbox pad with triggers and d-pad on axes, and ignores axes that have not reported', () => {
    expect([...readPad(raw('045e-0b13-Xbox', [0, 0, 0, 0, 0, 0, 0, 0])).down]).toEqual([]);
    expect([...readPad(raw('045e-0b13-Xbox', [0, 0, 1, 0, 0, -1, -1, 0], [7])).down].sort()).toEqual(['left', 'leftTrigger', 'start']);
  });

  it('knows all eight places of a hat, and its rest', () => {
    expect(readHat(-1)).toEqual(['up']);
    expect(readHat(-5 / 7)).toEqual(['up', 'right']);
    expect(readHat(1 / 7)).toEqual(['down']);
    expect(readHat(1)).toEqual(['left', 'up']);
    for (const rest of [undefined, 0, 9 / 7, 3.28, Number.NaN]) expect(readHat(rest)).toEqual([]);
  });

  it('keeps a trigger pressed until it is let well up, so it cannot chatter', () => {
    let s = readPad(pulled(0.45), IDLE_PAD);
    expect(s.down.has('leftTrigger')).toBe(false);
    s = readPad(pulled(0.55), s);
    expect(s.down.has('leftTrigger')).toBe(true);
    s = readPad(pulled(0.4), s);
    expect(s.down.has('leftTrigger')).toBe(true);
    expect(readPad(pulled(0.25), s).down.has('leftTrigger')).toBe(false);
  });

  it('turns nonsense from a driver into rest', () => {
    const s = readPad({ ...raw('x', [Number.NaN, Infinity], [], 'standard'), buttons: [] });
    expect(s).toEqual(IDLE_PAD);
  });
});
