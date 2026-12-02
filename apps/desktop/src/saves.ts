// The desktop shell's save files (spec save-load Req 4.1, 5.1; desktop.md): `<userData>/saves/<slot>.json` and
// `<slot>.json.bak`, and `<userData>/settings.json`. The main process serves these through the preload bridge
// (window.deadair.saves / .settings). Every slot id is checked against the four names; nothing else is ever a file
// name. Writes are atomic: the old tape is copied to .bak, the new one is written to a .tmp file, flushed, and renamed.
import { promises as fs } from 'node:fs';
import path from 'node:path';

const SLOT = /^(auto|slot-[1-3])$/;

function missing(e: unknown): boolean {
  return (e as { code?: string } | null)?.code === 'ENOENT';
}

async function readOrNull(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch (e) {
    if (missing(e)) return null;
    throw e;
  }
}

/** Writes `text` to `file` atomically (tmp, fsync, rename); copies the old file to `.bak` first when asked. */
export async function atomicWrite(file: string, text: string, backup: boolean): Promise<void> {
  await fs.mkdir(path.dirname(file), { recursive: true });
  if (backup) {
    try {
      await fs.copyFile(file, `${file}.bak`);
    } catch (e) {
      if (!missing(e)) throw e;
    }
  }
  const tmp = `${file}.tmp`;
  const handle = await fs.open(tmp, 'w');
  try {
    await handle.writeFile(text, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await fs.rename(tmp, file);
}

export interface FileSaves {
  list(): Promise<string[]>;
  read(slot: string): Promise<string | null>;
  readBackup(slot: string): Promise<string | null>;
  write(slot: string, text: string): Promise<void>;
  remove(slot: string): Promise<void>;
}

/** The save files in `folder` (`<userData>/saves`); tapes over `maxBytes` or not a save envelope are refused. */
export function fileSaves(folder: string, maxBytes: number): FileSaves {
  const fileOf = (slot: string): string => {
    if (typeof slot !== 'string' || !SLOT.test(slot)) throw new Error(`not a slot: "${String(slot)}"`);
    return path.join(folder, `${slot}.json`);
  };
  return {
    async list() {
      try {
        return (await fs.readdir(folder)).filter((n) => n.endsWith('.json')).map((n) => n.slice(0, -5)).filter((s) => SLOT.test(s));
      } catch (e) {
        if (missing(e)) return [];
        throw e;
      }
    },
    read: async (slot) => readOrNull(fileOf(slot)),
    readBackup: async (slot) => readOrNull(`${fileOf(slot)}.bak`),
    async write(slot, text) {
      const file = fileOf(slot);
      if (typeof text !== 'string' || Buffer.byteLength(text, 'utf8') > maxBytes) throw new Error(`the tape is over ${maxBytes} bytes`);
      const parsed = JSON.parse(text) as { format?: unknown } | null;
      if (parsed === null || typeof parsed !== 'object' || parsed.format !== 'horror-kit-save') throw new Error('not a save envelope');
      await atomicWrite(file, text, true);
    },
    async remove(slot) {
      try {
        await fs.rm(fileOf(slot));
      } catch (e) {
        if (!missing(e)) throw e;
      }
    },
  };
}

/** `<userData>/settings.json`, written atomically (no .bak: defaults replace a broken file). */
export function fileSettings(file: string): { read(): Promise<string | null>; write(text: string): Promise<void> } {
  return { read: () => readOrNull(file), write: (text) => atomicWrite(file, text, false) };
}
