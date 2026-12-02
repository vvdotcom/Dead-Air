// The player's settings (spec save-load Req 7, menus Req 4): never inside a tape. Desktop: window.deadair.settings
// (<userData>/settings.json); web: localStorage `deadair:settings` in try/catch; else this session only. Defaults and
// any missing or wrong key come from game.json save.settingsDefaults.
import { SettingsStore, type SettingsBackend } from 'horror-kit';
import gameData from '../../data/game.json';

export type GameSettings = typeof gameData.save.settingsDefaults;

const KEY = 'deadair:settings';

function backend(): SettingsBackend {
  const bridge = typeof window !== 'undefined' ? (window as { deadair?: { settings?: SettingsBackend } }).deadair?.settings : undefined;
  if (bridge) return bridge;
  let memory: string | null = null;
  return {
    read: async () => {
      try {
        return window.localStorage.getItem(KEY);
      } catch {
        return memory;
      }
    },
    write: async (text) => {
      memory = text;
      try {
        window.localStorage.setItem(KEY, text);
      } catch {
        // Saving settings is off for this session; they still apply.
      }
    },
  };
}

let store: SettingsStore<GameSettings> | null = null;
const listeners: ((s: GameSettings) => void)[] = [];

function theStore(): SettingsStore<GameSettings> {
  store ??= new SettingsStore(backend(), gameData.save.settingsDefaults);
  return store;
}

/** The current settings (defaults until loaded). */
export function settings(): GameSettings {
  return theStore().get();
}

export async function loadSettings(): Promise<GameSettings> {
  const s = await theStore().load();
  for (const l of listeners) l(s);
  return s;
}

/** Saves at once and tells the listeners (the sound volume, the camcorder's reduce flashing). */
export async function changeSettings(next: GameSettings): Promise<void> {
  await theStore().save(next);
  for (const l of listeners) l(next);
}

export function onSettings(cb: (s: GameSettings) => void): () => void {
  listeners.push(cb);
  return () => {
    const i = listeners.indexOf(cb);
    if (i >= 0) listeners.splice(i, 1);
  };
}
