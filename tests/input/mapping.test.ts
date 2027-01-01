import { describe, expect, it } from 'vitest';
import { between, degreesOf, FEEL, shapeStick } from '../../src/input/feel';
import { mapInput, START } from '../../src/input/mapping';
import type { Intent } from '../../src/shared/input';
import { FRAME, key, keyUp, move, onSheet, pad, Table, types, withPad } from './helpers';

const steps = (list: Intent[]): number => list.reduce((n, i) => n + (i.type === 'adjust' ? i.steps : 0), 0);

describe('dead zone and curve', () => {
  it('reads a worn stick at rest as nothing, in every direction', () => {
    for (let a = 0; a < 360; a += 15) {
      const [x, y] = [Math.sin(a) * 0.13, Math.cos(a) * 0.13];
      expect(shapeStick({ x, y })).toEqual({ x: 0, y: 0 });
    }
    const t = withPad();
    expect(t.hold({ left: [0.1, 0.08], right: [-0.1, 0.05] }, 1)).toEqual([]);
    expect(t.state.device).toBe('mouse');
  });

  it('starts from zero at the edge, reaches full early and keeps the direction', () => {
    expect(Math.hypot(...Object.values(shapeStick({ x: 0.15, y: 0 })))).toBeLessThan(0.02);
    expect(shapeStick({ x: 0.95, y: 0 }).x).toBeCloseTo(1);
    const s = shapeStick({ x: 0.3, y: 0.4 });
    expect(s.x / s.y).toBeCloseTo(0.75);
  });

  it('counts degrees clockwise from the top', () => {
    expect([degreesOf(0, -1), degreesOf(1, 0), degreesOf(0, 1), degreesOf(-1, 0), degreesOf(-0.001, -1)]).toEqual([0, 90, 180, 270, 0]);
    expect(between(350, 10)).toBe(20);
  });
});

describe('purity', () => {
  it('gives the same answer twice and leaves its input alone', () => {
    const t = withPad('sheet');
    t.hold({ down: ['south'], left: [0, 1] });
    const before = structuredClone(t.state);
    const raw = {
      events: [key('KeyR'), move(5, 5), keyUp('KeyR')], pads: [pad({ right: [1, 0] })], focused: true,
      context: 'sheet' as const, radialItems: 8, viewport: { width: 100, height: 100 },
    };
    expect(mapInput(t.state, raw, FRAME)).toEqual(mapInput(t.state, raw, FRAME));
    expect(t.state).toEqual(before);
  });

  it('survives a time that is not a number', () => {
    expect(mapInput(START, { events: [], pads: [], focused: true, context: 'map', radialItems: 8, viewport: { width: 1, height: 1 } }, Number.NaN).intents).toEqual([]);
  });
});

describe('edges', () => {
  it('a held button acts once', () => {
    const t = withPad();
    expect(t.hold({ down: ['south'] }, 1)).toEqual([{ type: 'confirm' }]);
    t.hold({});
    expect(t.hold({ down: ['south'] })).toEqual([{ type: 'confirm' }]);
  });

  it('a key tapped between two frames is not lost, held direction or not', () => {
    expect(onSheet().frame([key('Enter'), keyUp('Enter')])).toEqual([{ type: 'confirm' }]);
    expect(onSheet().frame([key('ArrowDown'), keyUp('ArrowDown')])).toEqual([{ type: 'navigate', direction: 'down' }]);
  });

  it('keeps the order of events and folds a run of moves into the last', () => {
    const out = new Table().frame([move(1, 1), move(2, 2), { type: 'down', at: { x: 2, y: 2 }, button: 'primary' }, move(3, 3), key('KeyP')]);
    expect(out).toEqual([
      { type: 'pointerMove', at: { x: 2, y: 2 } }, { type: 'pointerDown', at: { x: 2, y: 2 }, button: 'primary' },
      { type: 'pointerMove', at: { x: 3, y: 3 } }, { type: 'pin' },
    ]);
  });

  it('confirms with A on a Switch pad, which lies to the east', () => {
    const t = withPad('map', 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)');
    const id = t.pads[0]!.id;
    expect(t.hold({ id, down: ['east'] })).toEqual([{ type: 'confirm' }]);
    expect(t.hold({ id, down: ['south'] })).toEqual([{ type: 'back' }]);
  });

  it('lets everything go when the window loses the focus', () => {
    const t = onSheet();
    t.frame([key('ArrowDown'), { type: 'down', at: { x: 4, y: 4 }, button: 'primary' }]);
    expect(t.frame([{ type: 'blur' }])).toEqual([{ type: 'pointerUp', at: { x: 4, y: 4 }, button: 'primary' }]);
    expect(t.wait(1)).toEqual([]);
  });

  it('forgets keys held with Command, whose release macOS never reports', () => {
    const t = onSheet();
    t.frame([key('ArrowDown')]);
    t.frame([keyUp('MetaLeft')]);
    expect(t.wait(1)).toEqual([]);
  });
});

describe('repeat', () => {
  it('waits, then repeats at an even pace', () => {
    const t = withPad('sheet');
    expect(t.hold({ left: [0, 1] }, FEEL.navigate.delay - 0.03)).toHaveLength(1);
    expect(t.wait(0.08 + FEEL.navigate.every * 4)).toHaveLength(5);
  });

  it('takes one navigation step after a slow frame, not a burst', () => {
    const t = onSheet();
    t.frame([key('ArrowDown')]);
    expect(t.frame([], 2)).toHaveLength(1);
  });

  it('counts numbers faster the longer they are held', () => {
    const t = withPad('sheet');
    const seconds = [0, 1, 2].map(() => steps(t.hold({ right: [1, 0] }, 1)));
    expect(seconds[0]).toBeGreaterThan(5);
    expect(seconds[1]).toBeGreaterThan(seconds[0]! * 1.8);
    expect(seconds[2]).toBeGreaterThan(seconds[1]! * 1.3);
  });

  it('counts the same whatever the frame rate, within one step', () => {
    const at = (fps: number): number => {
      const t = onSheet();
      let n = steps(t.frame([key('Equal')], 1 / fps));
      for (let i = 0; i < fps * 2; i++) n += steps(t.frame([], 1 / fps));
      return n;
    };
    expect(Math.abs(at(30) - at(144))).toBeLessThanOrEqual(1);
  });

  it('starts again when the direction turns', () => {
    const t = withPad('sheet');
    t.hold({ left: [0, 1] });
    expect(t.hold({ left: [1, 0] })).toEqual([{ type: 'navigate', direction: 'right' }]);
  });

  it('does not flicker between two directions near the diagonal', () => {
    const t = withPad('sheet');
    t.hold({ left: [0.7, -0.6] });
    const out = [...t.hold({ left: [0.65, -0.7] }), ...t.hold({ left: [0.7, -0.65] }), ...t.hold({ left: [0.66, -0.7] })];
    expect(out).toEqual([]);
  });

  it('snaps in any direction, and again when the stick turns by more than 45 degrees', () => {
    const t = withPad();
    expect(t.hold({ left: [0.7, -0.7] })).toEqual([{ type: 'snapCursor', degrees: 45 }]);
    expect(t.hold({ left: [0.9, -0.3] })).toEqual([]);
    expect(t.hold({ left: [0.7, 0.7] })).toEqual([{ type: 'snapCursor', degrees: 135 }]);
    const u = new Table();
    expect(u.frame([key('ArrowUp'), key('ArrowRight')])).toEqual([{ type: 'snapCursor', degrees: 45 }]);
  });
});

describe('context', () => {
  it('one stick moves the cursor on the map and the focus on a sheet', () => {
    expect(withPad('map').hold({ left: [1, 0] })).toEqual([{ type: 'snapCursor', degrees: 90 }]);
    expect(withPad('sheet').hold({ left: [1, 0] })).toEqual([{ type: 'navigate', direction: 'right' }]);
    expect(withPad('text').hold({ left: [0, 1] })).toEqual([{ type: 'navigate', direction: 'down' }]);
  });

  it('a stick held while the screen changes does nothing until it is let go', () => {
    const t = withPad('map');
    t.hold({ left: [1, 0] });
    t.context = 'sheet';
    expect(t.wait(2)).toEqual([]);
    t.hold({});
    expect(t.hold({ left: [1, 0] })).toHaveLength(1);
  });

  it('shoulders change scale on the map and turn the page on a sheet; the left trigger swaps them', () => {
    expect(withPad('map').hold({ down: ['rightShoulder'] })).toEqual([{ type: 'changeScale', by: 1 }]);
    expect(withPad('map').hold({ down: ['leftTrigger', 'rightShoulder'] })).toEqual([{ type: 'page', by: 1 }]);
    expect(withPad('sheet').hold({ down: ['leftShoulder'] })).toEqual([{ type: 'page', by: -1 }]);
    expect(withPad('sheet').hold({ down: ['leftTrigger', 'leftShoulder'] })).toEqual([{ type: 'changeScale', by: -1 }]);
  });

  it('the d-pad is the clock on the map, and on a sheet only with the left trigger', () => {
    expect(withPad('map').hold({ down: ['right'] })).toEqual([{ type: 'speed', by: 1 }]);
    expect(withPad('sheet').hold({ down: ['right'] })).toEqual([{ type: 'navigate', direction: 'right' }]);
    expect(withPad('sheet').hold({ down: ['leftTrigger', 'down'] })).toEqual([{ type: 'pause' }]);
  });

  it('leaves letters alone while the player types, wherever the ui thinks we are', () => {
    const t = new Table();
    expect(t.frame([key('KeyT', true), key('Space', true), key('Backspace', true), key('KeyR', true)])).toEqual([]);
    t.context = 'text';
    expect(t.frame([key('KeyT'), key('KeyP'), key('Tab')])).toEqual([]);
    expect(t.state.device).toBe('keyboard');
    expect(t.frame([key('Enter'), key('Escape')])).toEqual([{ type: 'confirm' }, { type: 'back' }]);
  });

  it('moves the camera with x to the right and y up', () => {
    const t = withPad();
    expect(t.hold({ right: [0, -1] })).toEqual([{ type: 'pan', x: 0, y: 1, turn: 0, zoom: 0 }]);
    expect(t.hold({ right: [0, -1], down: ['leftTrigger'] })).toEqual([{ type: 'pan', x: 0, y: 0, turn: 0, zoom: 1 }]);
    const k = new Table();
    const [pan] = k.frame([key('KeyW'), key('KeyD')]);
    // A diagonal is no faster than a straight line.
    expect(pan?.type === 'pan' && [pan.x > 0, pan.y > 0, Math.hypot(pan.x, pan.y).toFixed(6)]).toEqual([true, true, '1.000000']);
  });

  it('pays one notch of the wheel out as the same zoom at any frame rate', () => {
    const zoomed = (fps: number): number => {
      const t = new Table();
      let sum = 0;
      for (let i = 0; i < fps; i++) {
        for (const p of t.frame(i ? [] : [{ type: 'wheel', pixels: -100 }], 1 / fps)) if (p.type === 'pan') sum += p.zoom / fps;
      }
      return sum;
    };
    expect(zoomed(60)).toBeCloseTo(0.15);
    expect(zoomed(144)).toBeCloseTo(0.15);
  });
});

describe('radial menu', () => {
  it('held: open, aim, let go to choose', () => {
    const t = withPad();
    expect(t.hold({ down: ['north'] })).toEqual([{ type: 'radialOpen' }]);
    expect(t.hold({ down: ['north'], left: [1, 0] })).toEqual([{ type: 'radialAim', degrees: 90, reach: 1 }]);
    expect(t.wait(0.3)).toEqual([]);
    expect(t.hold({ left: [1, 0] })).toEqual([{ type: 'radialClose', choose: true }]);
    expect(t.wait(1)).toEqual([]);
  });

  it('a stick that springs back just before the button still chooses; one that rests at the centre does not', () => {
    const aimed = (rest: number): Intent | undefined => {
      const t = withPad();
      t.hold({ down: ['north'] });
      t.hold({ down: ['north'], left: [0, 1] }, 0.3);
      t.hold({ down: ['north'] }, rest);
      return t.hold({}).at(-1);
    };
    expect(aimed(0.05)).toEqual({ type: 'radialClose', choose: true });
    expect(aimed(0.3)).toEqual({ type: 'radialClose', choose: false });
  });

  it('tapped: stays open, keeps the aim, and closes with confirm or back', () => {
    for (const [button, choose] of [['south', true], ['north', true], ['east', false]] as const) {
      const t = withPad();
      t.hold({ down: ['north'] }, 0.1);
      expect(t.hold({}, 1)).toEqual([]);
      t.hold({ left: [-1, 0] });
      expect(t.hold({}, 1)).toEqual([]);
      expect(t.hold({ down: [button] })).toEqual([{ type: 'radialClose', choose }]);
    }
  });

  it('does not aim with a stick held from before it opened', () => {
    const t = withPad();
    t.hold({ left: [1, 0] });
    expect(t.hold({ left: [1, 0], down: ['north'] }, 0.4)).toEqual([{ type: 'radialOpen' }]);
    expect(t.hold({ left: [1, 0] })).toEqual([{ type: 'radialClose', choose: false }]);
  });

  it('by mouse: right button down, point, let go; the cursor stays put meanwhile', () => {
    const t = new Table();
    t.frame([move(100, 100)]);
    expect(types(t.frame([{ type: 'down', at: { x: 100, y: 100 }, button: 'secondary' }]))).toEqual(['pointerDown', 'radialOpen']);
    expect(t.frame([move(100, 190)])).toEqual([{ type: 'radialAim', degrees: 180, reach: 1 }]);
    expect(types(t.frame([{ type: 'up', at: { x: 100, y: 190 }, button: 'secondary' }]))).toEqual(['radialClose', 'pointerUp']);
  });

  it('by mouse, tapped: a left click chooses and is not also a click on the map', () => {
    const t = new Table();
    t.frame([{ type: 'down', at: { x: 0, y: 0 }, button: 'secondary' }]);
    t.frame([{ type: 'up', at: { x: 0, y: 0 }, button: 'secondary' }]);
    t.frame([move(90, 0)]);
    const click = t.frame([{ type: 'down', at: { x: 90, y: 0 }, button: 'primary' }, { type: 'up', at: { x: 90, y: 0 }, button: 'primary' }]);
    expect(click).toEqual([{ type: 'radialClose', choose: true }, { type: 'pointerMove', at: { x: 90, y: 0 } }]);
  });

  it('by number: 1 at the top, the rest clockwise, by how many there are', () => {
    const t = new Table();
    t.radialItems = 6;
    t.frame([key('KeyR'), keyUp('KeyR')]);
    expect(t.frame([key('Digit7')])).toEqual([]);
    expect(t.frame([key('Digit3')])).toEqual([{ type: 'radialAim', degrees: 120, reach: 1 }, { type: 'radialClose', choose: true }]);
  });

  it('leaves the numbers to the full tables while it is shut', () => {
    const t = new Table();
    expect(t.frame([key('Digit3')])).toEqual([{ type: 'sheet', number: 3 }]);
    expect(t.frame([key('Digit8')])).toEqual([]);
  });

  it('is given up when the ui never opens it, and closes quietly when the ui closes it', () => {
    const t = new Table();
    t.follow = false;
    t.frame([key('KeyR'), keyUp('KeyR')]);
    expect(t.frame()).toEqual([{ type: 'radialClose', choose: false }]);
    expect(t.frame([key('Enter')])).toEqual([{ type: 'confirm' }]);
    t.context = 'radial';
    t.frame();
    t.context = 'sheet';
    expect(t.frame([key('Enter')])).toEqual([{ type: 'confirm' }]);
  });

  it('closes without choosing when its controller goes away', () => {
    const t = withPad();
    t.hold({ down: ['north'] });
    t.hold({ down: ['north'], left: [1, 0] });
    t.pads = [];
    expect(t.frame()).toEqual([{ type: 'radialClose', choose: false }]);
  });
});

describe('free pointer', () => {
  it('moves from the middle of the window, presses, drags and lets go before it ends', () => {
    const t = withPad();
    expect(t.hold({ down: ['leftStick'] })).toEqual([{ type: 'pointerMove', at: { x: 640, y: 400 } }]);
    expect(types(t.hold({ left: [1, 0], down: ['south'] }))).toEqual(['pointerDown', 'pointerMove']);
    expect(t.state.pointer!.at.x).toBeCloseTo(640 + FEEL.pointerSpeed * FRAME);
    t.hold({ left: [1, 0], down: ['south'] }, 3);
    expect(t.state.pointer!.at.x).toBe(1280);
    expect(types(t.hold({ down: ['south', 'east'] }))).toEqual(['pointerUp']);
    expect(t.state.pointer).toBeNull();
  });

  it('ends when the mouse takes over', () => {
    const t = new Table();
    t.frame([key('KeyF')]);
    t.frame([move(0, 0), move(200, 0)]);
    expect(t.state.pointer).toBeNull();
  });
});

describe('device and hot plug', () => {
  it('follows the device used last', () => {
    const t = withPad();
    t.hold({ down: ['south'] });
    expect(t.state.device).toBe('gamepad');
    t.frame([key('KeyP')]);
    expect(t.state.device).toBe('keyboard');
    t.frame([{ type: 'down', at: { x: 0, y: 0 }, button: 'primary' }]);
    expect(t.state.device).toBe('mouse');
  });

  it('a knocked mouse takes nothing over, a moved one does', () => {
    const t = withPad();
    t.frame([move(0, 0)]);
    t.hold({ down: ['south'] });
    expect(t.frame([move(10, 0)])).toEqual([]);
    expect(t.state.device).toBe('gamepad');
    expect(t.frame([move(60, 0)])).toEqual([{ type: 'pointerMove', at: { x: 60, y: 0 } }]);
    expect(t.state.device).toBe('mouse');
  });

  it('a stick stuck to one side does not take the mouse away', () => {
    const t = withPad();
    t.hold({ left: [1, 0] });
    t.frame([{ type: 'down', at: { x: 0, y: 0 }, button: 'primary' }]);
    expect(t.wait(1)).toEqual([]);
    expect(t.state.device).toBe('mouse');
  });

  it('the press that wakes a controller only wakes it', () => {
    const t = new Table();
    expect(t.hold({ down: ['south'] }, 0.5)).toEqual([]);
    expect(t.state.device).toBe('gamepad');
  });

  it('falls back to the last desk device when the controller goes away, and takes a new one in its place', () => {
    const t = withPad();
    t.frame([key('KeyP')]);
    t.hold({ down: ['south'] });
    t.pads = [];
    t.frame();
    expect([t.state.device, t.state.padIndex]).toEqual(['keyboard', null]);
    const id = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
    t.hold({ id });
    expect(t.hold({ id, down: ['south'] })).toEqual([{ type: 'confirm' }]);
  });

  it('switches to the second controller when it is used, and hears one pad shown twice only once', () => {
    const t = new Table();
    t.pads = [pad(), pad({ index: 1 })];
    t.frame();
    t.pads = [pad(), pad({ index: 1, down: ['south'] })];
    expect(t.frame()).toEqual([{ type: 'confirm' }]);
    expect(t.state.padIndex).toBe(1);
    t.pads = [pad(), pad({ index: 1 })];
    t.frame();
    t.pads = [pad({ down: ['south'] }), pad({ index: 1, down: ['south'] })];
    expect(t.frame()).toEqual([{ type: 'confirm' }]);
    expect(t.state.padIndex).toBe(1);
  });

  it('ignores the controller while another window has the focus', () => {
    const t = withPad();
    t.focused = false;
    expect(t.hold({ down: ['select'], left: [1, 0] }, 0.5)).toEqual([]);
    t.focused = true;
    expect(t.wait(1)).toEqual([]);
  });
});
