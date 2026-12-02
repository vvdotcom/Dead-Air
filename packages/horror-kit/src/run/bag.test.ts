// The grid inventory in the run (spec inventory-loot): the bag follows the counts, searching rolls loot once and costs
// time, Noise and (the body) Nerve, units move between the bag, the open container and the van stash, weight limits.
import { describe, expect, it } from 'vitest';
import { withBag } from '../__fixtures__/bag.ts';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Pose } from '../explore/pose.ts';
import type { Command } from './commands.ts';
import { cameraPlacement, carriedWeight } from './bag.ts';
import { loadOf, overMax } from '../inventory/grid.ts';
import { canRun } from '../inventory/weight.ts';
import { runAll } from './run.ts';

const ctx = fixtureCtx(withBag);
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }];
const at = (room: string, x: number): Pose => ({ room, x, facing: 'right', gait: 'still' });
const chest: Command = { type: 'search', id: 'chest', at: at('shed', 420) };
const body: Command = { type: 'search', id: 'body', at: at('cellar', 320) };
const reason = (cmds: Command[]): unknown => play(ctx, [...start, ...cmds]).log.at(-1)?.numbers['reason'];
const grant = (itemId: string, qty = 1): Command => ({ type: 'debugGrantItem', itemId, qty });

describe('the bag follows the counts', () => {
  it('places arriving units in fill order (pocket, then pack), turned when needed', () => {
    const run = play(ctx, [...start, grant('flare', 3), grant('crowbar')]);
    expect(run.state.bag).toEqual([
      { item: 'flare', c: 'pocket', x: 0, y: 0, rot: false },
      { item: 'flare', c: 'pocket', x: 1, y: 0, rot: false },
      { item: 'flare', c: 'pack', x: 0, y: 0, rot: false },
      { item: 'crowbar', c: 'pack', x: 0, y: 1, rot: true },
    ]);
    expect(carriedWeight(run.state, ctx.data)).toBe(3.4);
  });

  it('a used-up unit leaves the bag (the last placed first); no room means loose', () => {
    let run = play(ctx, [...start, grant('coffee', 2), { type: 'useItem', itemId: 'coffee' }]);
    expect(run.state.bag).toEqual([{ item: 'coffee', c: 'pocket', x: 0, y: 0, rot: false }]);
    run = play(ctx, [...start, grant('crowbar', 3)]);
    expect(run.state.bag.map((p) => p.c)).toEqual(['pack', 'pack', 'loose']);
  });
});

describe('search', () => {
  it('spends the minutes, adds Noise, rolls the table once into the container, and logs the odds', () => {
    const run = play(ctx, [...start, chest]);
    const list = run.state.explore.containers['chest']!;
    expect(list[0]).toEqual({ item: 'crowbar', c: 'chest', x: 0, y: 0, rot: false });
    expect(run.state.clockSec).toBe(60);
    expect(run.state.meters.noise).toBeGreaterThan(0);
    const e = run.log.find((x) => x.numbers['searched'] === true)!;
    expect(e.text).toMatch(/^searched chest: crowbar.* \(rolled (flare|nothing) \(1 in 2\); (flare|nothing) \(1 in 2\)\)$/);
    expect(e.src).toEqual(['items#/loot/tables/chest']);
    expect(run.state.inventory).toEqual({});
  });

  it('the body costs Nerve the first time', () => {
    const before = play(ctx, start).state.meters.nerve;
    expect(play(ctx, [...start, body]).state.meters.nerve).toBe(before - 1);
  });

  it('refuses a second search, out of reach, and things that are not containers', () => {
    expect(reason([chest, chest])).toBe('chest was already searched');
    expect(reason([{ type: 'search', id: 'chest', at: at('shed', 520) }])).toBe('chest is out of reach');
    expect(reason([{ type: 'search', id: 'crate', at: at('yard', 120) }])).toBe('crate is not something to search');
  });

  it('replays to the same finds', () => {
    const cmds = [...start, chest, body];
    expect(runAll(1, cmds, ctx).state).toEqual(play(ctx, cmds).state);
    expect(play(ctx, cmds, 1).state.explore.containers).toEqual(play(ctx, cmds, 1).state.explore.containers);
  });
});

describe('moveItem and takeAll', () => {
  const take: Command = { type: 'moveItem', item: 'crowbar', from: 'chest', fx: 0, fy: 0, to: 'right-hand', tx: 0, ty: 0, rot: false };

  it('picks up from the open container into a hand (counted), and puts back down (uncounted)', () => {
    let run = play(ctx, [...start, chest, take]);
    expect(run.state.inventory['crowbar']).toBe(1);
    expect(run.state.bag).toContainEqual({ item: 'crowbar', c: 'right-hand', x: 0, y: 0, rot: false });
    expect(run.log.at(-1)?.text).toBe('moved Crowbar from chest to right-hand (picked up); carrying 2.5 kg');
    run = play(ctx, [...start, chest, take, { type: 'moveItem', item: 'crowbar', from: 'right-hand', fx: 0, fy: 0, to: 'chest', tx: 2, ty: 0, rot: false }]);
    expect(run.state.inventory['crowbar']).toBe(0);
    expect(run.state.bag).toEqual([]);
  });

  it('refuses what does not fit, an unknown unit, a container out of reach, and the van outside the van', () => {
    expect(reason([chest, { ...take, to: 'pack', tx: 0, ty: 0, rot: false }])).toBe("Crowbar doesn't fit in pack at 0,0");
    expect(reason([chest, { ...take, fx: 2, fy: 2 }])).toBe('no crowbar in chest at 2,2');
    expect(reason([chest, { type: 'tick', steps: 1, at: at('shed', 560) }, take])).toBe('chest is out of reach');
    expect(reason([grant('flare'), { type: 'moveItem', item: 'flare', from: 'pocket', fx: 0, fy: 0, to: 'van', tx: 0, ty: 0, rot: false }])).toBe('the van stash is only open in the van');
  });

  it('refuses picking up over the max carry', () => {
    const safe: Command = { type: 'search', id: 'safe', at: at('yard', 160) };
    const anvil = (fx: number, to: string): Command => ({ type: 'moveItem', item: 'anvil', from: 'safe', fx, fy: 0, to, tx: 0, ty: 0, rot: false });
    expect(reason([safe, anvil(0, 'left-hand'), anvil(1, 'right-hand')])).toBe('too heavy: 8 kg is over 5 kg');
  });

  it('takeAll moves what fits into the bag in fill order', () => {
    const run = play(ctx, [...start, chest, { type: 'takeAll', from: 'chest' }]);
    expect(run.state.explore.containers['chest']).toEqual([]);
    expect(run.state.inventory['crowbar']).toBe(1);
    expect(run.state.bag.find((p) => p.item === 'crowbar')).toMatchObject({ c: 'pack', rot: true });
  });

  it('in the van: units go to the stash and stay there', () => {
    const toVan: Command = { type: 'moveItem', item: 'flare', from: 'pocket', fx: 0, fy: 0, to: 'van', tx: 3, ty: 1, rot: false };
    const run = play(ctx, [...start, grant('flare'), { type: 'walkToVan' }, toVan]);
    expect(run.state.stash).toEqual([{ item: 'flare', c: 'van', x: 3, y: 1, rot: false }]);
    expect(run.state.inventory['flare']).toBe(0);
    expect(run.state.bag).toEqual([]);
  });

  it('at dusk (the van at the motel) the stash is open too; on the road it is not (spec van-hq Req 5.2)', () => {
    const toVan: Command = { type: 'moveItem', item: 'flare', from: 'pocket', fx: 0, fy: 0, to: 'van', tx: 0, ty: 0, rot: false };
    let run = play(ctx, [grant('flare'), toVan]);
    expect(run.state.phase).toBe('dusk');
    expect(run.state.stash).toEqual([{ item: 'flare', c: 'van', x: 0, y: 0, rot: false }]);
    run = play(ctx, [grant('flare'), toVan, { type: 'takeAll', from: 'van' }]);
    expect(run.state.stash).toEqual([]);
    expect(run.state.inventory['flare']).toBe(1);
    const road = play(ctx, [grant('flare'), { type: 'pickCall', areaId: 'old-mill' }, toVan]);
    expect(road.log.at(-1)?.kind).toBe('error');
    expect(road.state.stash).toEqual([]);
  });
});

describe('weight: one max for every arrival, no running when heavy (task 13)', () => {
  const pose = (gait: Pose['gait']): Pose => ({ room: 'yard', x: 100, facing: 'right', gait });
  const tick = (gait: Pose['gait']): Command => ({ type: 'tick', steps: 1, at: pose(gait) });
  const noiseAfter = (cmds: Command[]): number => play(ctx, [...start, ...cmds]).state.meters.noise;

  it('the max may be reached, never passed (overMax)', () => {
    const bag = ctx.data.items.bag!;
    expect(overMax(4.5, 0.5, bag)).toBeNull();
    expect(overMax(4.5, 0.6, bag)).toBe('too heavy: 5.1 kg is over 5 kg');
    expect(loadOf(5, bag)).toBe('full');
  });

  it('running is only for a light load; a heavy run step is a walk step (its Noise, its gait), logged once', () => {
    expect(canRun(play(ctx, start).state, ctx.data)).toBe(true);
    const heavy = [grant('anvil')];
    expect(canRun(play(ctx, [...start, ...heavy]).state, ctx.data)).toBe(false);
    expect(noiseAfter([tick('run')])).toBeGreaterThan(noiseAfter([tick('walk')]));
    expect(noiseAfter([...heavy, tick('run')])).toBe(noiseAfter([...heavy, tick('walk')]));
    const run = play(ctx, [...start, ...heavy, tick('run'), tick('run'), tick('run')]);
    expect(run.state.explore.at?.gait).toBe('walk');
    expect(run.log.filter((e) => e.numbers['heavyWalk'] === true)).toHaveLength(1);
  });

  it('a pickup over the max is refused; under it is taken', () => {
    const box: Command = { type: 'interact', id: 'flare-box', at: { room: 'shed', x: 570, facing: 'right', gait: 'still' } };
    expect(reason([grant('anvil'), grant('knife', 3), box])).toBe('too heavy: 5.2 kg is over 5 kg');
    expect(play(ctx, [...start, grant('anvil'), box]).state.inventory['flare']).toBe(1);
  });

  it('a purchase over the max is refused before any cash is spent; a debug grant may go over (logged)', () => {
    const buy = (qty: number): Command => ({ type: 'buy', key: 'flare', qty });
    const over = play(ctx, [grant('anvil'), buy(4)]);
    expect(over.log.at(-1)?.numbers['reason']).toBe('too heavy: 5.2 kg is over 5 kg');
    expect(over.state.meters.cash).toBe(play(ctx, [grant('anvil')]).state.meters.cash);
    expect(play(ctx, [grant('anvil'), buy(3)]).state.inventory['flare']).toBe(3);
    const granted = play(ctx, [grant('anvil'), grant('anvil')]);
    expect(granted.state.inventory['anvil']).toBe(2);
    expect(granted.log.some((e) => e.numbers['overMax'] === true)).toBe(true);
  });
});

describe('the camera slot (task 14)', () => {
  const drawer: Command = { type: 'search', id: 'drawer', at: at('shed', 500) };
  const toCamera = (from: string, fx: number): Command => ({ type: 'moveItem', item: 'cassette', from, fx, fy: 0, to: 'camera', tx: 0, ty: 0, rot: false });

  it('shows the cassette in the camcorder as its one placement', () => {
    const run = play(ctx, start);
    expect(cameraPlacement(run.state, ctx)).toEqual({ item: 'cassette', c: 'camera', x: 0, y: 0, rot: false });
    expect(run.state.activeCassette).not.toBeNull();
  });

  it('a found cassette moved in is loaded as a fresh blank; the old one stays a spare', () => {
    const before = play(ctx, [...start, drawer]).state;
    const run = play(ctx, [...start, drawer, toCamera('drawer', 0)]);
    expect(run.state.activeCassette).not.toBe(before.activeCassette);
    expect(run.state.cassettes).toHaveLength(before.cassettes.length + 1);
    expect(run.state.cassettes.find((c) => c.id === run.state.activeCassette)?.minutesLeft).toBe(ctx.data.game.start.cassetteMinutes);
    expect(run.state.cassettes.some((c) => c.id === before.activeCassette)).toBe(true);
    expect(run.state.explore.containers['drawer']?.map((p) => p.item)).toEqual(['flare']);
    expect(run.log.at(-1)?.numbers['loaded']).toBe(true);
  });

  it('from the bag too (it leaves the inventory); only a cassette goes in; the tape in it stays', () => {
    const take: Command = { type: 'moveItem', item: 'cassette', from: 'drawer', fx: 0, fy: 0, to: 'pocket', tx: 0, ty: 0, rot: false };
    const carried = play(ctx, [...start, drawer, take]);
    expect(carried.state.inventory['cassette']).toBe(1);
    const loaded = play(ctx, [...start, drawer, take, toCamera('pocket', 0)]);
    expect(loaded.state.inventory['cassette']).toBe(0);
    expect(loaded.state.bag.some((p) => p.item === 'cassette')).toBe(false);
    expect(reason([drawer, { type: 'moveItem', item: 'flare', from: 'drawer', fx: 1, fy: 0, to: 'camera', tx: 0, ty: 0, rot: false }])).toBe('only a cassette goes in the camera');
    expect(reason([{ type: 'moveItem', item: 'cassette', from: 'camera', fx: 0, fy: 0, to: 'pack', tx: 0, ty: 0, rot: false }])).toBe(
      'the tape stays in the camera: put another cassette in, or swap',
    );
  });

  it('replays to the same tapes', () => {
    const cmds = [...start, drawer, toCamera('drawer', 0)];
    expect(runAll(1, cmds, ctx).state).toEqual(play(ctx, cmds).state);
  });
});
