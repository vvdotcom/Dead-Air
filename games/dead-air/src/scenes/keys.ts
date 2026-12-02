// Sandbox key bindings (GDD §13: move A/D or ←/→, record R held). F9 switches the scale mode (workspace Req 2.14).
import Phaser from 'phaser';

export interface SandboxKeys {
  a: Phaser.Input.Keyboard.Key;
  d: Phaser.Input.Keyboard.Key;
  left: Phaser.Input.Keyboard.Key;
  right: Phaser.Input.Keyboard.Key;
  record: Phaser.Input.Keyboard.Key;
}

/** F9 switches the scale mode. Read from the native keydown (see sandbox.ts), as KeyboardEvent.code. */
export const SCALE_MODE_CODE = 'F9';

/** F2 switches between the Area scene and the Sandbox (dev key, exploration Req 11.4). */
export const SCENE_SWITCH_CODE = 'F2';

/** Sandbox dev keys (camcorder-view design 9.4), as KeyboardEvent.code. None is a game control (GDD §13). */
export const DEV_CODES = { view: 'KeyT', background: 'KeyB', staticUp: 'Digit1', nerveDown: 'Digit2' } as const;

/**
 * Listens to the native keydown for dev keys (workspace task 12 finding: Phaser's key queue drops or replays quick
 * presses). One call per real press, no auto-repeat. Returns the remover.
 */
export function onDevKeys(actions: Readonly<Record<string, () => void>>): () => void {
  const listener = (e: KeyboardEvent): void => {
    const action = actions[e.code];
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) action();
  };
  window.addEventListener('keydown', listener);
  return () => window.removeEventListener('keydown', listener);
}

const K = Phaser.Input.Keyboard.KeyCodes;

export function addSandboxKeys(keyboard: Phaser.Input.Keyboard.KeyboardPlugin): SandboxKeys {
  return {
    a: keyboard.addKey(K.A),
    d: keyboard.addKey(K.D),
    left: keyboard.addKey(K.LEFT),
    right: keyboard.addKey(K.RIGHT),
    record: keyboard.addKey(K.R),
  };
}
