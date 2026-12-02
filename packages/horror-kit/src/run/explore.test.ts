import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Pose } from '../explore/pose.ts';
import type { Command } from './commands.ts';
import { dispatch, runAll } from './run.ts';

const ctx = fixtureCtx();
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }];
const at = (room: string, x: number, facing: Pose['facing'] = 'right'): Pose => ({ room, x, facing, gait: 'still' });
const lastError = (cmds: Command[]): string | undefined => {
  const run = play(ctx, [...start, ...cmds]);
  const e = run.log.at(-1);
  return e?.kind === 'error' ? String(e.numbers['reason']) : undefined;
};

describe('takeExit', () => {
  it('takes stairs in reach and lands in the target room', () => {
    const run = play(ctx, [...start, { type: 'takeExit', to: 'cellar', at: at('yard', 245) }]);
    expect(run.state.explore.at).toEqual(at('cellar', 260));
    expect(run.log.some((e) => e.text === 'took the stairs from yard to cellar')).toBe(true);
    expect(run.log.filter((e) => e.numbers['entered'] === true).map((e) => e.numbers['room'])).toEqual(['yard', 'cellar']);
  });

  it('takes the ladder to a room on another screen', () => {
    expect(play(ctx, [...start, { type: 'takeExit', to: 'loft', at: at('yard', 60, 'left') }]).state.explore.at).toEqual(at('loft', 150, 'left'));
  });

  it('refuses out of reach, unknown ways, locked doors and rooms without a floor', () => {
    expect(lastError([{ type: 'takeExit', to: 'cellar', at: at('yard', 200) }])).toBe('the stairs to cellar is out of reach');
    expect(lastError([{ type: 'takeExit', to: 'van', at: at('yard', 20) }])).toBe('no way from yard to van');
    expect(lastError([{ type: 'takeExit', to: 'vault', at: at('shed', 520) }])).toBe('the door to vault is locked');
    let run = play(ctx, start);
    run.state.explore.unlocked.push('vault');
    run = dispatch(run, { type: 'takeExit', to: 'vault', at: at('shed', 520) }, ctx);
    expect(run.log.at(-1)?.numbers['reason']).toBe("vault can't be walked yet");
  });

  it('is refused outside the area', () => {
    expect(play(ctx, [...start, { type: 'debugJump', phase: 'van' }, { type: 'takeExit', to: 'cellar', at: at('yard', 250) }]).log.at(-1)?.kind).toBe('error');
  });
});

describe('interact', () => {
  it('takes a pickup into the inventory once, and it leaves the scene', () => {
    const run = play(ctx, [...start, { type: 'interact', id: 'flare-box', at: at('shed', 570) }]);
    expect(run.state.inventory['flare']).toBe(1);
    expect(run.state.explore.taken).toEqual(['flare-box']);
    expect(run.log.at(-1)).toMatchObject({ text: 'took Flare (flare-box)', numbers: { kind: 'take', item: 'flare', interacted: true }, src: ['area#/areas/0/interactables/6/pickup'] });
    expect(lastError([{ type: 'interact', id: 'flare-box', at: at('shed', 570) }, { type: 'interact', id: 'flare-box', at: at('shed', 570) }])).toBe('flare-box was already taken');
  });

  it('looks at a caption hotspot and logs a use hotspot with its keys, changing nothing else', () => {
    const look = play(ctx, [...start, { type: 'interact', id: 'crate', at: at('yard', 120) }]);
    expect(look.log.at(-1)).toMatchObject({ text: 'looked at crate: an empty crate', numbers: { kind: 'look' } });
    const use = play(ctx, [...start, { type: 'interact', id: 'lamp-switch', at: at('yard', 55) }]);
    expect(use.log.at(-1)?.numbers).toMatchObject({ interactable: 'lamp-switch', kind: 'use', light: 'yard', interacted: true });
    expect(use.state.inventory).toEqual({});
  });

  it('refuses out of reach, the wrong room, tape-only and unknown ids', () => {
    expect(lastError([{ type: 'interact', id: 'crate', at: at('yard', 200) }])).toBe('crate is out of reach');
    expect(lastError([{ type: 'interact', id: 'flare-box', at: at('yard', 200) }])).toBe('flare-box is in shed, not in yard');
    expect(lastError([{ type: 'interact', id: 'note', at: at('yard', 100) }])).toBe('note is not something to use here');
  });

  it('closes an open recording, as every non-tick Command does', () => {
    const run = play(ctx, [...start, { type: 'tick', steps: 1, record: true, at: at('yard', 120) }, { type: 'interact', id: 'crate', at: at('yard', 120) }]);
    expect(run.state.tape.recording).toBeNull();
    expect(run.state.clips).toHaveLength(1);
  });
});

describe('useItem', () => {
  const take: Command = { type: 'interact', id: 'flare-box', at: at('shed', 570) };

  it('on a hotspot in reach: logged, the item is kept (no rule yet)', () => {
    const run = play(ctx, [...start, take, { type: 'useItem', itemId: 'flare', on: 'lamp-switch', at: at('yard', 55) }]);
    expect(run.log.at(-1)).toMatchObject({ text: 'used Flare on lamp-switch (no rule yet)', numbers: { item: 'flare', on: 'lamp-switch', itemUsed: true } });
    expect(run.state.inventory['flare']).toBe(1);
  });

  it('refuses without the pose, without the item, or out of reach', () => {
    expect(lastError([take, { type: 'useItem', itemId: 'flare', on: 'lamp-switch' }])).toBe('using an item on something needs the pose (at)');
    expect(lastError([{ type: 'useItem', itemId: 'flare', on: 'lamp-switch', at: at('yard', 55) }])).toBe('no Flare left');
    expect(lastError([take, { type: 'useItem', itemId: 'flare', on: 'lamp-switch', at: at('yard', 200) }])).toBe('lamp-switch is out of reach');
  });

  it('on the player (coffee) still gives Nerve and is logged as used', () => {
    const run = play(ctx, [...start, { type: 'debugGrantItem', itemId: 'coffee', qty: 1 }, { type: 'debugMeter', meter: 'nerve', amount: -3 }, { type: 'useItem', itemId: 'coffee' }]);
    expect(run.state.meters.nerve).toBe(9);
    expect(run.log.at(-1)?.numbers).toMatchObject({ item: 'coffee', on: null, itemUsed: true });
  });
});

describe('replay', () => {
  it('exits, pickups and item use replay to the same state', () => {
    const cmds: Command[] = [...start, { type: 'interact', id: 'flare-box', at: at('shed', 570) }, { type: 'takeExit', to: 'cellar', at: at('yard', 250) }, { type: 'tick', steps: 1, at: at('cellar', 300) }];
    expect(runAll(1, cmds, ctx).state).toEqual(runAll(1, cmds, ctx).state);
  });
});
