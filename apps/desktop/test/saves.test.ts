// The desktop save files (spec save-load Req 4.1, 4.5, 5.1): atomic writes with .bak, slot ids only, size and format
// checks, settings.
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fileSaves, fileSettings } from '../src/saves.ts';

let dir = '';
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'ns-saves-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

const tape = (n: number): string => JSON.stringify({ format: 'horror-kit-save', n });

describe('save files', () => {
  it('writes atomically, keeps the previous tape as .bak, lists and removes; no .tmp is left', async () => {
    const saves = fileSaves(path.join(dir, 'saves'), 1000);
    expect(await saves.list()).toEqual([]);
    await saves.write('slot-1', tape(1));
    await saves.write('slot-1', tape(2));
    expect(await saves.read('slot-1')).toBe(tape(2));
    expect(await saves.readBackup('slot-1')).toBe(tape(1));
    expect((await readdir(path.join(dir, 'saves'))).sort()).toEqual(['slot-1.json', 'slot-1.json.bak']);
    expect(await saves.list()).toEqual(['slot-1']);
    await saves.remove('slot-1');
    expect(await saves.list()).toEqual([]);
    expect(await saves.read('auto')).toBeNull();
  });

  it('refuses other names, oversize tapes and non-envelopes, and keeps the last good tape', async () => {
    const saves = fileSaves(dir, 100);
    await saves.write('auto', tape(1));
    await expect(saves.write('../evil', tape(1))).rejects.toThrow('not a slot');
    await expect(saves.read('slot-4')).rejects.toThrow('not a slot');
    await expect(saves.write('auto', JSON.stringify({ format: 'horror-kit-save', pad: 'x'.repeat(200) }))).rejects.toThrow('over 100 bytes');
    await expect(saves.write('auto', '{"format":"other"}')).rejects.toThrow('not a save envelope');
    expect(await readFile(path.join(dir, 'auto.json'), 'utf8')).toBe(tape(1));
  });

  it('settings: read, atomic write', async () => {
    const settings = fileSettings(path.join(dir, 'settings.json'));
    expect(await settings.read()).toBeNull();
    await settings.write('{"a":1}');
    expect(await settings.read()).toBe('{"a":1}');
  });
});
