// NIGHT STRINGER's tapes (spec save-load Req 8.2): a Dusk run round-trips through a tape; the v1 fixture migrates to
// a valid v2 state at that night's Dusk; damaged tapes fall back to the older recording; recording is home only.
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { compileCheck, dispatch, MemoryStorage, sha256Hex, canonicalJson, type RunContext } from 'horror-kit';
import stateSchema from '../schemas/save-state.schema.json';
import { buildContext } from '../src/data/context.ts';
import { gameKitData } from '../src/data/game-data.ts';
import { v1ToV2 } from '../src/save/migrations.ts';
import { continueSlot, playTape, readShelf, recordTape, resetSaveStore, finishAuto } from '../src/save/tapes.ts';
import { newNightRun } from '../src/scenes/night-run.ts';

const fixture = JSON.parse(readFileSync(new URL('./fixtures/save-v1.json', import.meta.url), 'utf8')) as { checksum: string; state: unknown };
const ctx: RunContext = buildContext(gameKitData());
let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  (globalThis as unknown as { window: unknown }).window = { localStorage: storage };
  resetSaveStore();
});
afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
  resetSaveStore();
});

describe('a tape of a Dusk run', () => {
  it('round-trips: record at Dusk, play back, the same state; record again gives the same state', async () => {
    const run = newNightRun([{ type: 'buy', key: 'coffee', qty: 2 }, { type: 'buyUpgrade', id: 'curtain' }]);
    run.playSeconds = 42;
    expect(await recordTape('slot-1', run)).toBeNull();
    const back = await playTape('slot-1');
    if (!('run' in back)) throw new Error(back.error);
    expect(back.run.state()).toEqual(run.state());
    expect(back.run.playSeconds).toBe(42);
    expect(await recordTape('slot-2', back.run)).toBeNull();
    const env1 = JSON.parse(storage.getItem('deadair:save:slot-1') ?? '{}') as { state: unknown };
    const env2 = JSON.parse(storage.getItem('deadair:save:slot-2') ?? '{}') as { state: unknown };
    expect(env2.state).toEqual(env1.state);
  });

  it('is deterministic after loading: the same road event every time', async () => {
    const run = newNightRun();
    await recordTape('auto', run);
    const draws: unknown[] = [];
    for (let i = 0; i < 2; i++) {
      const back = await playTape('auto');
      if (!('run' in back)) throw new Error(back.error);
      back.run.send({ type: 'pickCall', areaId: 'vance-farmhouse' });
      draws.push(back.run.state().drive?.eventIds);
    }
    expect(draws[0]).toEqual(draws[1]);
  });

  it('home only: a run on the road is not recorded', async () => {
    const run = newNightRun([{ type: 'pickCall', areaId: 'vance-farmhouse' }]);
    expect(await recordTape('slot-1', run)).toContain('home only');
    expect(storage.getItem('deadair:save:slot-1')).toBeNull();
  });

  it('the shelf: labels, Continue picks the newest unfinished tape, an ending marks AUTO finished', async () => {
    const run = newNightRun();
    await recordTape('auto', run);
    await new Promise((r) => setTimeout(r, 5));
    await recordTape('slot-3', run);
    const shelf = await readShelf();
    expect(shelf.map((t) => [t.slot, t.label?.night ?? null])).toEqual([['auto', 1], ['slot-1', null], ['slot-2', null], ['slot-3', 1]]);
    expect(await continueSlot()).toBe('slot-3');
    await finishAuto();
    expect((await readShelf())[0]?.label?.finished).toBe(true);
  });

  it('a damaged tape says so and the older recording still plays', async () => {
    const run = newNightRun();
    await recordTape('slot-1', run);
    await recordTape('slot-1', run);
    storage.setItem('deadair:save:slot-1', '{"format":"horror-kit-save", broken');
    const shelf = await readShelf();
    expect(shelf[1]).toMatchObject({ slot: 'slot-1', backup: true });
    expect(shelf[1]?.damaged).toBe('the tape is not JSON');
    expect(await playTape('slot-1')).toMatchObject({ error: expect.stringContaining('DAMAGED TAPE') });
    expect('run' in (await playTape('slot-1', true))).toBe(true);
  });

  it('a full storage: the tape is not recorded, the last good one stays', async () => {
    storage = new MemoryStorage(30000);
    (globalThis as unknown as { window: unknown }).window = { localStorage: storage };
    resetSaveStore();
    const run = newNightRun();
    const first = await recordTape('auto', run);
    if (first === null) {
      const before = storage.getItem('deadair:save:auto');
      const big = newNightRun();
      for (let i = 0; i < 400; i++) big.send({ type: 'note', text: 'x'.repeat(50) });
      (big.state() as { history: unknown[] }).history.push(...Array.from({ length: 300 }, () => ({ night: 1, call: 'x'.repeat(40), sold: [], lost: [], rentPaid: null })));
      expect(await recordTape('auto', big)).not.toBeNull();
      expect(storage.getItem('deadair:save:auto')).toBe(before);
    } else expect(first).toContain('full');
  });
});

describe('the v1 fixture (keep forever)', () => {
  it('migrates to a valid v2 state at that night\'s Dusk', () => {
    const v2 = v1ToV2(fixture.state, ctx) as { run: { night: number; phase: string; meters: { cash: number }; upgrades: string[]; areas: Record<string, string> } };
    expect(compileCheck(stateSchema)(v2)).toBeNull();
    expect(v2.run).toMatchObject({ night: 2, phase: 'dusk', meters: { cash: 103000 }, upgrades: ['roof-antenna'], areas: { 'vance-farmhouse': 'done' } });
    // The migrated run plays on: a Dusk Command works.
    const run = dispatch({ seed: 0, state: v2.run as never, log: [], inputs: [], snapshots: [] }, { type: 'buy', key: 'coffee', qty: 1 }, ctx);
    expect(run.log.at(-1)?.kind).not.toBe('error');
  });

  it('its recorded checksum does not match its state under the documented canonical form (a finding, not fixed: the file is kept as is)', async () => {
    expect(await sha256Hex(canonicalJson(fixture.state))).not.toBe(fixture.checksum);
  });
});
