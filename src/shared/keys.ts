// Which key does what. A key that was moved is turned back into the one the
// game knows by heart before mapping.ts sees it, so nothing behind it changes.
/** What a player can put on another key. */
export type KeyAction = 'pause' | 'slower' | 'faster' | 'ready' | 'menu' | 'north' | 'west' | 'south' | 'east' | 'turnLeft' | 'turnRight' | 'closer' | 'farther' | 'scaleIn' | 'scaleOut' | 'pointer' | 'inspect' | 'radial' | 'pin' | 'explain' | 'advise';
/** The key of each action, by its `KeyboardEvent.code`. */
export type Keys = Readonly<Record<KeyAction, string>>;

/** The keys as they are at first. They are also what each action is called inside. */
export const FIRST_KEYS: Keys = {
  pause: 'Space', slower: 'Comma', faster: 'Period', ready: 'KeyT', menu: 'KeyM',
  north: 'KeyW', west: 'KeyA', south: 'KeyS', east: 'KeyD', turnLeft: 'KeyQ', turnRight: 'KeyE', closer: 'Equal', farther: 'Minus', scaleIn: 'BracketRight', scaleOut: 'BracketLeft', pointer: 'KeyF',
  inspect: 'KeyI', radial: 'KeyR', pin: 'KeyP', explain: 'KeyH', advise: 'KeyN',
};
export const KEY_ACTIONS = Object.keys(FIRST_KEYS) as KeyAction[];

/** Keys that work the screens themselves. They mean the same always, so that nobody can lock himself out. */
const FIXED = /^(Enter|NumpadEnter|Escape|Backspace|Tab|Arrow(Up|Down|Left|Right)|Digit\d|Numpad.*|Page(Up|Down)|(Shift|Control|Alt|Meta)(Left|Right)|CapsLock|OS.*|F\d+|Fn.*|Power|Sleep|WakeUp|Browser.*|Media.*|Audio.*|Launch.*|Unidentified|)$/;
export const canBind = (code: unknown): code is string => typeof code === 'string' && /^[A-Za-z0-9]+$/.test(code) && !FIXED.test(code);

/** Gives a key to an action. Who had it takes the old one, so no key ever means two things. Null for a key that is fixed. */
export function bind(keys: Keys, action: KeyAction, code: string): { keys: Keys; swapped: KeyAction | null } | null {
  if (!canBind(code)) return null;
  const had = KEY_ACTIONS.find((a) => a !== action && keys[a] === code) ?? null;
  return { keys: { ...keys, ...(had ? { [had]: keys[action] } : {}), [action]: code }, swapped: had };
}
/** The keys as they were kept. Each is read by itself, and one that cannot be has its first key. */
export function readKeys(raw: unknown): Keys {
  const all = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return KEY_ACTIONS.reduce((keys, a) => (canBind(all[a]) ? bind(keys, a, all[a])?.keys ?? keys : keys), FIRST_KEYS);
}
/** What the game takes a pressed key for. A key that was given away and has no new meaning has none. */
export function meant(keys: Keys, code: string): string {
  const action = KEY_ACTIONS.find((a) => keys[a] === code);
  if (action) return FIRST_KEYS[action];
  return KEY_ACTIONS.some((a) => FIRST_KEYS[a] === code) ? '' : code;
}

const NAMES: Record<string, string> = {
  Comma: ',', Period: '.', Equal: '=', Minus: '-', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: '\'', Slash: '/', Backslash: '\\', Backquote: '`', IntlBackslash: '<',
};
/** What is printed on a key, on a board laid out as in the United States. */
export const keyName = (code: string): string => NAMES[code] ?? code.replace(/^Key/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
