// Where saves live (spec save-load Req 4.1, 5): the SaveStore interface and its stores. Web: `localStorage` keys
// `<prefix><slot>` and `<prefix><slot>:bak`, every access in try/catch. Desktop: the preload bridge to the main
// process (atomic files with .bak, apps/desktop/src/saves.ts). Memory: a Storage for tests, with an optional quota.
import { isSlotId, SLOT_IDS, type SlotId } from './slots.ts';

/** A failed save: the previous tape is intact; `reason` is for "Couldn't record that tape: <reason>". */
export class SaveError extends Error {}

export interface SaveStore {
  readonly kind: 'web' | 'desktop';
  /** The slots that hold a tape. */
  list(): Promise<SlotId[]>;
  read(slot: SlotId): Promise<string | null>;
  readBackup(slot: SlotId): Promise<string | null>;
  /** Copies the old tape to the backup, then writes; throws SaveError and keeps the old tape on failure. */
  write(slot: SlotId, text: string): Promise<void>;
  remove(slot: SlotId): Promise<void>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function check(slot: SlotId): void {
  if (!isSlotId(slot)) throw new SaveError(`not a slot: "${String(slot)}"`);
}

const why = (e: unknown): string => (e instanceof Error ? (e.name === 'QuotaExceededError' ? 'the browser storage is full' : e.message) : String(e));

export class LocalSaveStore implements SaveStore {
  readonly kind = 'web';
  private readonly storage: StorageLike;
  private readonly prefix: string;
  private readonly maxBytes: number;

  constructor(storage: StorageLike, prefix: string, maxBytes: number) {
    this.storage = storage;
    this.prefix = prefix;
    this.maxBytes = maxBytes;
  }

  private get(key: string): string | null {
    try {
      return this.storage.getItem(key);
    } catch {
      return null;
    }
  }

  async list(): Promise<SlotId[]> {
    return SLOT_IDS.filter((s) => this.get(this.prefix + s) !== null);
  }

  async read(slot: SlotId): Promise<string | null> {
    check(slot);
    return this.get(this.prefix + slot);
  }

  async readBackup(slot: SlotId): Promise<string | null> {
    check(slot);
    return this.get(`${this.prefix}${slot}:bak`);
  }

  async write(slot: SlotId, text: string): Promise<void> {
    check(slot);
    if (text.length > this.maxBytes) throw new SaveError(`the tape is over ${this.maxBytes} bytes`);
    const key = this.prefix + slot;
    try {
      const old = this.storage.getItem(key);
      if (old !== null) this.storage.setItem(`${key}:bak`, old);
      this.storage.setItem(key, text);
    } catch (e) {
      throw new SaveError(why(e));
    }
  }

  async remove(slot: SlotId): Promise<void> {
    check(slot);
    try {
      this.storage.removeItem(this.prefix + slot);
    } catch (e) {
      throw new SaveError(why(e));
    }
  }
}

/** The desktop preload's saves (window.deadair.saves; the main process validates again). */
export interface DesktopSaves {
  list(): Promise<string[]>;
  read(slot: string): Promise<string | null>;
  readBackup(slot: string): Promise<string | null>;
  write(slot: string, text: string): Promise<void>;
  remove(slot: string): Promise<void>;
}

export class DesktopSaveStore implements SaveStore {
  readonly kind = 'desktop';
  private readonly bridge: DesktopSaves;

  constructor(bridge: DesktopSaves) {
    this.bridge = bridge;
  }

  async list(): Promise<SlotId[]> {
    return (await this.bridge.list()).filter(isSlotId);
  }

  async read(slot: SlotId): Promise<string | null> {
    check(slot);
    return this.bridge.read(slot);
  }

  async readBackup(slot: SlotId): Promise<string | null> {
    check(slot);
    return this.bridge.readBackup(slot);
  }

  async write(slot: SlotId, text: string): Promise<void> {
    check(slot);
    try {
      await this.bridge.write(slot, text);
    } catch (e) {
      throw new SaveError(why(e));
    }
  }

  async remove(slot: SlotId): Promise<void> {
    check(slot);
    await this.bridge.remove(slot);
  }
}

/** An in-memory Storage (tests, and a session with no storage): over `quota` characters it throws as a full browser does. */
export class MemoryStorage implements StorageLike {
  readonly items = new Map<string, string>();
  private readonly quota: number;

  constructor(quota = Number.POSITIVE_INFINITY) {
    this.quota = quota;
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    let used = value.length;
    for (const [k, v] of this.items) if (k !== key) used += v.length;
    if (used > this.quota) {
      const e = new Error('quota exceeded');
      e.name = 'QuotaExceededError';
      throw e;
    }
    this.items.set(key, value);
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }
}
