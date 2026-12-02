// The kit's save parts (spec save-load Req 8.1): canonical JSON and the checksum, slots, the envelope (build, open,
// damaged, newer, migrated), the stores (web over a memory Storage with a quota, .bak, the desktop bridge), settings.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canonicalJson, sha256Hex } from './checksum.ts';
import { buildEnvelope, openEnvelope, type EnvelopeOpenOptions } from './envelope.ts';
import { migrateState } from './migrate.ts';
import { compileCheck } from './schema-check.ts';
import { mergeSettings, SettingsStore } from './settings.ts';
import { isSlotId } from './slots.ts';
import { DesktopSaveStore, LocalSaveStore, MemoryStorage, SaveError, type DesktopSaves } from './stores.ts';

const envelopeSchema = JSON.parse(readFileSync(new URL('../../schemas/save-envelope.schema.json', import.meta.url), 'utf8')) as object;
const checkEnvelope = compileCheck(envelopeSchema);
const label = { night: 1, place: 'DUSK', cash: 180, playSeconds: 12, finished: false };
const meta = { game: 'test-game', gameVersion: '1.0.0', stateVersion: 2, slot: 'slot-1' as const, label, savedAt: '2026-11-10T20:00:00.000Z' };
const opts: EnvelopeOpenOptions = {
  game: 'test-game',
  stateVersion: 2,
  checkEnvelope,
  checkState: (s) => (typeof s === 'object' && s !== null && 'v2' in s ? null : 'not a v2 state'),
  migrations: { 1: (s) => ({ ...(s as object), v2: true }) },
  maxBytes: 262144,
};

describe('canonical JSON and the checksum', () => {
  it('sorts keys at every level, drops undefined, no whitespace; SHA-256 hex', async () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: null }, u: undefined })).toBe('{"a":{"c":null,"d":[2,{"y":2,"z":1}]},"b":1}');
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(await sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    // Two blocks, and UTF-8 beyond ASCII (the value Node's own SHA-256 gives).
    expect(await sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(await sha256Hex('HORROR · KIT ñ 🎞')).toBe('3554c9d3ea3cc0fdfa4584405d26f67bad344e54e8048b06910a0b66f740a2b0');
  });

  it('slots are the four ids only', () => {
    expect(['auto', 'slot-1', 'slot-2', 'slot-3'].every(isSlotId)).toBe(true);
    expect(['slot-4', '../auto', 'AUTO', 1, null].some(isSlotId)).toBe(false);
  });
});

describe('the envelope', () => {
  it('builds a schema-valid envelope and opens it again (round trip)', async () => {
    const env = await buildEnvelope({ v2: true, n: 3 }, meta);
    expect(checkEnvelope(env)).toBeNull();
    const opened = await openEnvelope(JSON.stringify(env), opts);
    expect(opened).toMatchObject({ ok: true, state: { v2: true, n: 3 }, migratedFrom: null });
  });

  it('refuses a bad slot when building', async () => {
    await expect(buildEnvelope({}, { ...meta, slot: 'slot-9' as never })).rejects.toThrow('not a slot');
  });

  it('damaged: not JSON, schema, another game, the checksum, the state; a newer state is refused (not damaged)', async () => {
    const env = await buildEnvelope({ v2: true }, meta);
    expect(await openEnvelope('{oops', opts)).toMatchObject({ ok: false, damaged: true, reason: 'the tape is not JSON' });
    expect(await openEnvelope(JSON.stringify({ ...env, slot: 'x' }), opts)).toMatchObject({ ok: false, damaged: true });
    expect(await openEnvelope(JSON.stringify({ ...env, game: 'other' }), opts)).toMatchObject({ ok: false, damaged: true });
    expect(await openEnvelope(JSON.stringify({ ...env, state: { v2: true, n: 1 } }), opts)).toMatchObject({ ok: false, reason: 'the checksum does not match' });
    const wrong = await buildEnvelope({ other: 1 }, meta);
    expect(await openEnvelope(JSON.stringify(wrong), opts)).toMatchObject({ ok: false, damaged: true, reason: 'state: not a v2 state' });
    const newer = await buildEnvelope({ v2: true }, { ...meta, stateVersion: 3, gameVersion: '2.0.0' });
    expect(await openEnvelope(JSON.stringify(newer), opts)).toMatchObject({ ok: false, damaged: false, reason: expect.stringContaining('2.0.0') });
    expect(await openEnvelope('x'.repeat(300000), opts)).toMatchObject({ ok: false, damaged: true });
  });

  it('migrates an older state step by step, then validates it', async () => {
    const old = await buildEnvelope({ n: 1 }, { ...meta, stateVersion: 1 });
    expect(await openEnvelope(JSON.stringify(old), opts)).toMatchObject({ ok: true, state: { n: 1, v2: true }, migratedFrom: 1 });
    expect(migrateState({ a: 1 }, 1, 3, { 1: (s) => ({ ...(s as object), b: 2 }), 2: (s) => ({ ...(s as object), c: 3 }) })).toEqual({ a: 1, b: 2, c: 3 });
    expect(() => migrateState({}, 1, 3, { 1: (s) => s })).toThrow('no migration from state version 2 to 3');
  });
});

describe('the web store', () => {
  it('writes, keeps the old tape as .bak, lists, removes; refuses other names and oversize tapes', async () => {
    const storage = new MemoryStorage();
    const store = new LocalSaveStore(storage, 'deadair:save:', 1000);
    await store.write('slot-1', 'one');
    await store.write('slot-1', 'two');
    expect(await store.read('slot-1')).toBe('two');
    expect(await store.readBackup('slot-1')).toBe('one');
    expect(storage.getItem('deadair:save:slot-1:bak')).toBe('one');
    expect(await store.list()).toEqual(['slot-1']);
    await expect(store.write('../x' as never, 'a')).rejects.toBeInstanceOf(SaveError);
    await expect(store.write('auto', 'x'.repeat(1001))).rejects.toThrow('over 1000 bytes');
    await store.remove('slot-1');
    expect(await store.list()).toEqual([]);
  });

  it('a full storage throws a SaveError and the last good tape stays', async () => {
    const storage = new MemoryStorage(20);
    const store = new LocalSaveStore(storage, 'k:', 1000);
    await store.write('auto', 'good');
    await expect(store.write('auto', 'a much longer tape that does not fit')).rejects.toThrow('the browser storage is full');
    expect(await store.read('auto')).toBe('good');
  });

  it('storage that throws on read reads as empty (saving is off)', async () => {
    const broken = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); }, removeItem: () => undefined };
    const store = new LocalSaveStore(broken, 'k:', 1000);
    expect(await store.list()).toEqual([]);
    await expect(store.write('auto', 'x')).rejects.toBeInstanceOf(SaveError);
  });
});

describe('the desktop store', () => {
  it('passes through the bridge, keeps only slot ids, and turns a failed write into a SaveError', async () => {
    const files = new Map<string, string>();
    const bridge: DesktopSaves = {
      list: async () => [...files.keys(), 'evil'],
      read: async (s) => files.get(s) ?? null,
      readBackup: async () => null,
      write: async (s, t) => {
        if (t === 'fail') throw new Error('disk full');
        files.set(s, t);
      },
      remove: async (s) => void files.delete(s),
    };
    const store = new DesktopSaveStore(bridge);
    await store.write('auto', 'tape');
    expect(await store.read('auto')).toBe('tape');
    expect(await store.list()).toEqual(['auto']);
    await expect(store.write('auto', 'fail')).rejects.toThrow('disk full');
  });
});

describe('settings', () => {
  const defaults = { volume: { master: 0.8, music: 0.7 }, subtitles: true, mode: 'auto' };

  it('keeps valid values, fills missing or wrong ones from the defaults, and says it changed', () => {
    expect(mergeSettings(defaults, { volume: { master: 0.5 }, subtitles: 'yes' })).toEqual({ settings: { volume: { master: 0.5, music: 0.7 }, subtitles: true, mode: 'auto' }, changed: true });
    expect(mergeSettings(defaults, JSON.parse(JSON.stringify(defaults))).changed).toBe(false);
  });

  it('loads, rewrites invalid settings, saves at once, resets', async () => {
    let text: string | null = '{not json';
    const store = new SettingsStore({ read: async () => text, write: async (t) => void (text = t) }, defaults);
    expect(await store.load()).toEqual(defaults);
    expect(JSON.parse(text ?? '')).toEqual(defaults);
    await store.save({ ...defaults, subtitles: false });
    expect(JSON.parse(text ?? '').subtitles).toBe(false);
    await store.reset();
    expect(store.get()).toEqual(defaults);
  });
});
