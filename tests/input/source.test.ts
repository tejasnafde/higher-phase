// createInput with a window made of plain event targets.
import { describe, expect, it, vi } from 'vitest';
import { createInput, type InputEnv } from '../../src/input';
import { pad } from './helpers';

function room() {
  const window = new EventTarget();
  const target = new EventTarget();
  const pads: (Gamepad | null)[] = [null];
  const env: InputEnv = {
    window, getGamepads: () => pads, hasFocus: () => true, viewport: () => ({ width: 800, height: 600 }), now: () => 0,
  };
  const input = createInput(target as HTMLElement, env);
  const send = (to: EventTarget, type: string, fields: object = {}): Event => {
    const e = Object.assign(new Event(type, { cancelable: true }), fields);
    to.dispatchEvent(e);
    return e;
  };
  return { window, target, pads, input, send };
}

describe('createInput', () => {
  it('turns browser events into intents once', () => {
    const { window, target, input, send } = room();
    expect(send(window, 'keydown', { code: 'Tab' }).defaultPrevented).toBe(true);
    send(target, 'mousedown', { button: 0, clientX: 3, clientY: 4 });
    expect(input.poll(0.016)).toEqual([{ type: 'page', by: 1 }, { type: 'pointerDown', at: { x: 3, y: 4 }, button: 'primary' }]);
    expect(input.poll(0.016)).toEqual([]);
  });

  it('leaves browser shortcuts and other keys alone', () => {
    const { window, input, send } = room();
    expect(send(window, 'keydown', { code: 'KeyR', metaKey: true }).defaultPrevented).toBe(false);
    expect(send(window, 'keydown', { code: 'F5' }).defaultPrevented).toBe(false);
    expect(input.poll(0.016)).toEqual([]);
  });

  it('takes Ctrl and click for the right button, even if Ctrl is let go first', () => {
    const { window, target, input, send } = room();
    send(target, 'mousedown', { button: 0, ctrlKey: true, clientX: 0, clientY: 0 });
    send(window, 'mouseup', { button: 0, clientX: 0, clientY: 0 });
    expect(input.poll(0.016)).toContainEqual({ type: 'pointerUp', at: { x: 0, y: 0 }, button: 'secondary' });
  });

  it('starts the free pointer where the ui says its cursor stands', () => {
    const { window, input, send } = room();
    input.setCursor?.({ x: 70, y: 80 });
    send(window, 'keydown', { code: 'KeyF' });
    expect(input.poll(0.016)).toEqual([{ type: 'pointerMove', at: { x: 70, y: 80 } }]);
  });

  it('names buttons and rumbles for the controller in use, and a tick does not cut off a thump', () => {
    const { window, pads, input, send } = room();
    const playEffect = vi.fn(() => Promise.resolve('complete'));
    const show = (...down: 'south'[]): void => {
      pads[0] = { ...pad({ down }), vibrationActuator: { playEffect } } as unknown as Gamepad;
      input.poll(0.016);
    };
    show();
    input.rumble(1, 1, 100);
    expect(playEffect).not.toHaveBeenCalled();
    show('south');
    expect([input.device, input.padFamily, input.label('confirm')]).toEqual(['gamepad', 'xbox', 'A']);
    input.rumble(0, 2, 100);
    input.rumble(0.2, 0, 20);
    expect(playEffect).toHaveBeenCalledOnce();
    expect(playEffect).toHaveBeenCalledWith('dual-rumble', { startDelay: 0, duration: 100, weakMagnitude: 0, strongMagnitude: 1 });
    input.dispose();
    send(window, 'keydown', { code: 'KeyP' });
    expect(input.poll(0.016)).toEqual([]);
  });
});
