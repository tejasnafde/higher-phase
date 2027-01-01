// The promise of job 6: every intent can be reached from a controller alone and
// from a keyboard alone. Each row says how, and is played through mapInput.
import { describe, expect, it } from 'vitest';
import type { InputContext, IntentType } from '../../src/shared/input';
import { labelFor } from '../../src/input/labels';
import { key, keyUp, Table, withPad, type PadPose } from './helpers';

interface Way {
  context: Exclude<InputContext, 'radial'>;
  pad: PadPose[];
  keys: string[][];
}

const RADIAL: Pick<Way, 'pad' | 'keys'> = {
  pad: [{ down: ['north'] }, {}, { left: [1, 0] }, { down: ['south'] }],
  keys: [['KeyR'], ['ArrowRight'], ['Enter']],
};
const POINTER: Pick<Way, 'pad' | 'keys'> = {
  pad: [{ down: ['leftStick'] }, { left: [1, 0] }, { down: ['south'] }, {}],
  keys: [['KeyF'], ['ArrowRight'], ['Enter'], []],
};

/** Frames of a controller, and keys tapped frame by frame. The type makes the list complete. */
const WAYS: Record<IntentType, Way> = {
  navigate: { context: 'sheet', pad: [{ left: [0, 1] }], keys: [['ArrowDown']] },
  confirm: { context: 'sheet', pad: [{ down: ['south'] }], keys: [['Enter']] },
  back: { context: 'sheet', pad: [{ down: ['east'] }], keys: [['Escape']] },
  inspect: { context: 'map', pad: [{ down: ['west'] }], keys: [['KeyI']] },
  adjust: { context: 'sheet', pad: [{ right: [1, 0] }], keys: [['Equal']] },
  page: { context: 'sheet', pad: [{ down: ['rightShoulder'] }], keys: [['Tab']] },
  // A controller opens a table from the radial menu and turns to the next with its shoulders.
  sheet: { context: 'map', pad: [], keys: [['Digit2']] },
  changeScale: { context: 'map', pad: [{ down: ['rightShoulder'] }], keys: [['BracketRight']] },
  pan: { context: 'map', pad: [{ right: [1, 0] }], keys: [['KeyD']] },
  radialOpen: { context: 'map', ...RADIAL },
  radialAim: { context: 'map', ...RADIAL },
  radialClose: { context: 'sheet', ...RADIAL },
  pointerMove: { context: 'map', ...POINTER },
  pointerDown: { context: 'map', ...POINTER },
  pointerUp: { context: 'sheet', ...POINTER },
  snapCursor: { context: 'map', pad: [{ left: [1, 0] }], keys: [['ArrowRight']] },
  speed: { context: 'map', pad: [{ down: ['right'] }], keys: [['Period']] },
  pause: { context: 'map', pad: [{ down: ['down'] }], keys: [['Space']] },
  ready: { context: 'sheet', pad: [{ down: ['select'] }], keys: [['KeyT']] },
  pin: { context: 'map', pad: [{ down: ['rightTrigger'] }], keys: [['KeyP']] },
  menu: { context: 'sheet', pad: [{ down: ['start'] }], keys: [['KeyM']] },
  explain: { context: 'map', pad: [{ down: ['rightStick'] }], keys: [['KeyH']] },
  advise: { context: 'map', pad: [{ down: ['up'] }], keys: [['KeyN']] },
};
const ROWS = Object.entries(WAYS) as [IntentType, Way][];

describe('every intent', () => {
  it.each(ROWS.filter(([, way]) => way.pad.length > 0))('%s from a controller alone', (intent, way) => {
    const t = withPad(way.context);
    expect(way.pad.flatMap((pose) => t.hold(pose)).map((i) => i.type)).toContain(intent);
  });

  it.each(ROWS)('%s from a keyboard alone', (intent, way) => {
    const t = new Table();
    t.context = way.context;
    t.frame();
    const out = way.keys.flatMap((codes) => t.frame([...codes.map((c) => key(c)), ...codes.map((c) => keyUp(c))]));
    expect(out.map((i) => i.type)).toContain(intent);
  });

  it.each(ROWS)('%s has a name on every device', (intent, { context }) => {
    for (const device of ['mouse', 'keyboard'] as const) expect(labelFor(intent, device, null, context)).not.toBe('');
    for (const family of ['xbox', 'playstation', 'switch', 'generic'] as const) {
      expect(labelFor(intent, 'gamepad', family, context)).not.toBe('');
    }
  });

  it('is named by the letters on the pad in hand, and by the screen', () => {
    const confirm = (['xbox', 'playstation', 'switch', 'generic'] as const).map((f) => labelFor('confirm', 'gamepad', f, 'map'));
    expect(confirm).toEqual(['A', 'Cross', 'A', 'Bottom button']);
    expect(labelFor('back', 'gamepad', 'switch', 'map')).toBe('B');
    expect(labelFor('confirm', 'keyboard', 'xbox', 'map')).toBe('Enter');
    expect(labelFor('page', 'gamepad', 'xbox', 'sheet')).toBe('LB / RB');
    expect(labelFor('page', 'gamepad', 'xbox', 'map')).toBe('LT + LB / RB');
  });
});
