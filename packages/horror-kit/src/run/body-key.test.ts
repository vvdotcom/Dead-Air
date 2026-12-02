// The body and the locked door (spec farmhouse-v2 Req 8, design D9-D10; inventory-loot task 16): the body is a container
// searched once (Nerve, minutes) with the key in it; unlockExit opens a locked exit in reach with its key carried; the
// exit then works as an open one; exits locked without a key stay hidden.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { withBag } from '../__fixtures__/bag.ts';
import { parkInHouse, withHouse } from '../__fixtures__/house.ts';
import { areaMapOf, exitInReach, lockedExitInReach } from '../explore/area-map.ts';
import { hotspotById } from '../explore/hotspots.ts';
import type { Pose } from '../explore/pose.ts';
import type { Command } from './commands.ts';
import { runAll } from './run.ts';

const ctx = fixtureCtx((d) => {
  withBag(d);
  withHouse(d);
});
const plain = fixtureCtx();
const at = (room: string, x: number): Pose => ({ room, x, facing: 'right', gait: 'still' });
const search: Command = { type: 'search', id: 'the-body', at: at('cellar', 430) };
// Searching the body, then taking what was on it: the key.
const body: Command[] = [search, { type: 'takeAll', from: 'the-body' }];
const unlock: Command = { type: 'unlockExit', to: 'vault', at: at('shed', 520) };
const reason = (cmds: Command[]): unknown => play(ctx, [...parkInHouse, ...cmds]).log.at(-1)?.numbers['reason'];

describe('the body', () => {
  it('is a container to search, with a text close-up', () => {
    const h = hotspotById(ctx.data.area.areas[0]!, 'the-body');
    expect(h).toMatchObject({ kind: 'search', inspectText: { live: 'A MAN, FACE DOWN.', tape: 'HIS EYES ARE OPEN.' }, inspect: null, search: { table: 'the-body', nerve: 1 } });
    expect(h).not.toHaveProperty('gives');
  });

  it('is searched once (Nerve, the loot logged with its table); the key is taken from it', () => {
    const nerve = play(ctx, parkInHouse).state.meters.nerve;
    const run = play(ctx, [...parkInHouse, ...body]);
    expect(run.state.inventory['house-key']).toBe(1);
    expect(run.state.explore.searched).toEqual(['the-body']);
    expect(run.state.meters.nerve).toBe(nerve - 1);
    const found = run.log.filter((e) => e.numbers['searched'] === true);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ text: 'searched the-body: house-key', src: ['items#/loot/tables/the-body'] });
    expect(play(ctx, [...parkInHouse, ...body, search]).log.at(-1)?.numbers['reason']).toBe('the-body was already searched');
  });
});

describe('locked exits', () => {
  it('lockedExitInReach finds a locked exit with a key, and exitInReach skips it until unlocked', () => {
    const map = areaMapOf(ctx.data.area.areas[0]!, ctx.data);
    expect(lockedExitInReach(map, 'shed', 515, 24, [])).toMatchObject({ to: 'vault', key: 'house-key', requires: 'vault' });
    expect(exitInReach(map, 'shed', 515, 24, [])).toBeNull();
    expect(lockedExitInReach(map, 'shed', 515, 24, ['vault'])).toBeNull();
    expect(exitInReach(map, 'shed', 515, 24, ['vault'])?.to).toBe('vault');
    // Without a key the exit stays invisible (Req 8.6).
    const bare = areaMapOf(plain.data.area.areas[0]!, plain.data);
    expect(lockedExitInReach(bare, 'shed', 515, 24, [])).toBeNull();
  });

  it('refuses without the key, out of reach, unknown or already open', () => {
    expect(reason([unlock])).toBe('the door to vault is locked: no House key');
    expect(reason([...body, { type: 'unlockExit', to: 'vault', at: at('shed', 400) }])).toBe('the door to vault is out of reach');
    expect(reason([...body, { type: 'unlockExit', to: 'yard', at: at('shed', 520) }])).toBe('no locked way from shed to yard');
    expect(reason([...body, unlock, unlock])).toBe('the door to vault is not locked');
  });

  it('unlocks with the key (kept), logs it, and the exit then works', () => {
    const run = play(ctx, [...parkInHouse, ...body, unlock, { type: 'takeExit', to: 'vault', at: at('shed', 520) }]);
    expect(run.state.explore.unlocked).toEqual(['vault']);
    expect(run.state.inventory['house-key']).toBe(1);
    expect(run.log.find((e) => e.numbers['unlocked'] === true)).toMatchObject({ text: 'unlocked the door from shed to vault with the House key', src: ['area#/areas/0/rooms/1/exits/1/key'] });
    expect(run.state.explore.at).toMatchObject({ room: 'vault', x: 150 });
  });

  it('replays to the same state', () => {
    const cmds = [...parkInHouse, ...body, unlock];
    expect(runAll(1, cmds, ctx).state).toEqual(play(ctx, cmds).state);
  });
});
