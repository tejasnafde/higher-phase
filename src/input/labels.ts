// What a key or button is called, for each device and controller family. Words
// only: the ui draws shapes if it wants them.
import type { InputContext, InputDevice, IntentType, PadFamily } from '../shared/input';
import { FIRST_KEYS, keyName, type KeyAction, type Keys } from '../shared/keys';

const keyboard = (intent: IntentType, k: Keys): string => {
  const two = (a: KeyAction, b: KeyAction): string => `${keyName(k[a])} / ${keyName(k[b])}`;
  switch (intent) {
    case 'navigate': case 'radialAim': case 'snapCursor': return 'Arrow keys';
    case 'confirm': case 'radialClose': return 'Enter';
    case 'back': return 'Esc';
    case 'inspect': return keyName(k.inspect);
    case 'adjust': return two('farther', 'closer');
    case 'page': return 'Tab';
    case 'sheet': return '1 to 6';
    case 'changeScale': return two('scaleOut', 'scaleIn');
    case 'pan': return [k.north, k.west, k.south, k.east].map(keyName).join(' ');
    case 'radialOpen': return keyName(k.radial);
    case 'pointerMove': return `${keyName(k.pointer)}, then arrow keys`;
    case 'pointerDown': case 'pointerUp': return `${keyName(k.pointer)}, then Enter`;
    case 'speed': return two('slower', 'faster');
    case 'pause': return keyName(k.pause);
    case 'ready': return keyName(k.ready);
    case 'pin': return keyName(k.pin);
    case 'menu': return keyName(k.menu);
    case 'explain': return keyName(k.explain);
    case 'advise': return keyName(k.advise);
  }
};

/** What the mouse does itself. For the rest a hand is on the keyboard. */
const MOUSE: Partial<Record<IntentType, string>> = {
  confirm: 'Left click', radialOpen: 'Right click', radialAim: 'Mouse', radialClose: 'Left click',
  pointerMove: 'Mouse', pointerDown: 'Left click', pointerUp: 'Left click', snapCursor: 'Mouse',
};

interface PadNames {
  south: string; east: string; west: string; north: string;
  leftShoulder: string; rightShoulder: string; leftTrigger: string; rightTrigger: string;
  select: string; start: string; leftClick: string; rightClick: string;
}

const PADS: Record<PadFamily, PadNames> = {
  xbox: {
    south: 'A', east: 'B', west: 'X', north: 'Y', leftShoulder: 'LB', rightShoulder: 'RB', leftTrigger: 'LT', rightTrigger: 'RT',
    select: 'View', start: 'Menu', leftClick: 'LS', rightClick: 'RS',
  },
  playstation: {
    south: 'Cross', east: 'Circle', west: 'Square', north: 'Triangle', leftShoulder: 'L1', rightShoulder: 'R1',
    leftTrigger: 'L2', rightTrigger: 'R2', select: 'Create', start: 'Options', leftClick: 'L3', rightClick: 'R3',
  },
  switch: {
    south: 'B', east: 'A', west: 'Y', north: 'X', leftShoulder: 'L', rightShoulder: 'R', leftTrigger: 'ZL', rightTrigger: 'ZR',
    select: 'Minus', start: 'Plus', leftClick: 'Left stick click', rightClick: 'Right stick click',
  },
  generic: {
    south: 'Bottom button', east: 'Right button', west: 'Left button', north: 'Top button', leftShoulder: 'L1', rightShoulder: 'R1',
    leftTrigger: 'L2', rightTrigger: 'R2', select: 'Select', start: 'Start', leftClick: 'Left stick click', rightClick: 'Right stick click',
  },
};

function padLabel(intent: IntentType, family: PadFamily, context: InputContext): string {
  const p = PADS[family];
  const [yes, no] = family === 'switch' ? [p.east, p.south] : [p.south, p.east];
  const shoulders = `${p.leftShoulder} / ${p.rightShoulder}`;
  const layer = (name: string): string => `${p.leftTrigger} + ${name}`;
  const onSheet = context === 'sheet';
  switch (intent) {
    case 'navigate': case 'snapCursor': case 'radialAim': return 'Left stick';
    case 'confirm': case 'radialClose': return yes;
    case 'back': return no;
    case 'inspect': return p.west;
    case 'adjust': case 'pan': return 'Right stick';
    case 'page': case 'sheet': return onSheet ? shoulders : layer(shoulders);
    case 'changeScale': return onSheet ? layer(shoulders) : shoulders;
    case 'radialOpen': return p.north;
    case 'pointerMove': return `${p.leftClick}, then left stick`;
    case 'pointerDown': case 'pointerUp': return `${p.leftClick}, then ${yes}`;
    case 'speed': return onSheet ? layer('D-pad left / right') : 'D-pad left / right';
    case 'pause': return onSheet ? layer('D-pad down') : 'D-pad down';
    case 'ready': return p.select;
    case 'pin': return p.rightTrigger;
    case 'menu': return p.start;
    case 'explain': return p.rightClick;
    case 'advise': return onSheet ? layer('D-pad up') : 'D-pad up';
  }
}

export function labelFor(intent: IntentType, device: InputDevice, family: PadFamily | null, context: InputContext, keys: Keys = FIRST_KEYS): string {
  if (device === 'gamepad') return padLabel(intent, family ?? 'generic', context);
  return (device === 'mouse' && MOUSE[intent]) || keyboard(intent, keys);
}
