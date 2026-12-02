// Area scene keys (GDD §13). Held keys come from Phaser (A/D, ←/→, Shift, R); presses come from the native keydown and
// are queued for the next update, so a quick tap is never lost (workspace task 12 finding). Dev keys: T, F2, F9.
import Phaser from 'phaser';

export interface HeldKeys {
  a: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  shift: Phaser.Input.Keyboard.Key;
  record: Phaser.Input.Keyboard.Key;
  carried: Phaser.Input.Keyboard.Key;
  /** E held: hiding at a hide spot (spec farmhouse-v2 Req 9). */
  interact: Phaser.Input.Keyboard.Key;
}

const K = Phaser.Input.Keyboard.KeyCodes;

export function addHeldKeys(keyboard: Phaser.Input.Keyboard.KeyboardPlugin): HeldKeys {
  return {
    a: keyboard.addKey(K.A),
    d: keyboard.addKey(K.D),
    left: keyboard.addKey(K.LEFT),
    right: keyboard.addKey(K.RIGHT),
    shift: keyboard.addKey(K.SHIFT),
    record: keyboard.addKey(K.R),
    carried: keyboard.addKey(K.I),
    interact: keyboard.addKey(K.E, false),
  };
}

/** One-press actions, by KeyboardEvent.code. */
export type PressAction = 'interact' | 'up' | 'down' | 'turn' | 'light' | 'van' | 'close' | 'bag' | 'endNight' | `item${number}`;

export const PRESS_CODES: Readonly<Record<string, PressAction>> = {
  KeyE: 'interact',
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyQ: 'turn',
  KeyF: 'light',
  Tab: 'van',
  Escape: 'close',
  KeyI: 'bag',
  /** In the van: end the night and go to the sale (spec slice-check Req 1.1). */
  Enter: 'endNight',
  Digit1: 'item1',
  Digit2: 'item2',
  Digit3: 'item3',
  Digit4: 'item4',
  Digit5: 'item5',
  Digit6: 'item6',
  Digit7: 'item7',
  Digit8: 'item8',
  Digit9: 'item9',
};

/** Key letters shown in prompts. */
export const KEY_LABELS = { interact: 'E', up: 'W', down: 'S', van: 'TAB' } as const;

/** Queues presses from the native keydown (no auto-repeat). Returns the queue and the remover. */
export function pressQueue(): { queue: PressAction[]; remove: () => void } {
  const queue: PressAction[] = [];
  const listener = (e: KeyboardEvent): void => {
    const action = PRESS_CODES[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) queue.push(action);
  };
  window.addEventListener('keydown', listener);
  return { queue, remove: () => window.removeEventListener('keydown', listener) };
}
