// Settings (spec save-load Req 7): stored apart from saves. Missing or invalid settings fall back to the game's
// defaults (`save.settingsDefaults`) key by key, and the file is rewritten. The backend is a Storage key (web) or the
// desktop bridge.

export interface SettingsBackend {
  read(): Promise<string | null>;
  write(text: string): Promise<void>;
}

export type Settings = Record<string, unknown>;

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Each default key keeps its default unless the stored value has the same type (objects: key by key). */
export function mergeSettings<T extends Settings>(defaults: T, stored: unknown): { settings: T; changed: boolean } {
  const out: Settings = {};
  let changed = stored === null || typeof stored !== 'object' || Array.isArray(stored);
  const src = changed ? {} : (stored as Settings);
  for (const [k, d] of Object.entries(defaults)) {
    const v = src[k];
    if (d !== null && typeof d === 'object' && !Array.isArray(d)) {
      const sub = mergeSettings(d as Settings, v ?? null);
      out[k] = sub.settings;
      if (sub.changed) changed = true;
    } else if (typeof v === typeof d && v !== undefined) out[k] = v;
    else {
      out[k] = d;
      changed = true;
    }
  }
  return { settings: out as T, changed };
}

export class SettingsStore<T extends Settings> {
  private readonly backend: SettingsBackend;
  private readonly defaults: T;
  private current: T;

  constructor(backend: SettingsBackend, defaults: T) {
    this.backend = backend;
    this.defaults = defaults;
    this.current = clone(defaults);
  }

  get(): T {
    return this.current;
  }

  /** Reads the stored settings, keeps what is valid, and rewrites them when anything was missing or wrong. */
  async load(): Promise<T> {
    let parsed: unknown = null;
    try {
      const text = await this.backend.read();
      parsed = text === null ? null : (JSON.parse(text) as unknown);
    } catch {
      parsed = null;
    }
    const { settings, changed } = mergeSettings(this.defaults, parsed);
    this.current = settings;
    if (changed) await this.save(settings);
    return settings;
  }

  /** Saves at once (Req 7.1); a failure keeps the settings for this session. */
  async save(settings: T): Promise<boolean> {
    this.current = settings;
    try {
      await this.backend.write(JSON.stringify(settings));
      return true;
    } catch {
      return false;
    }
  }

  reset(): Promise<boolean> {
    return this.save(clone(this.defaults));
  }
}
