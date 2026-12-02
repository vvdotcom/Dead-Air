// Fights in the run (spec combat): open, turns with the run's RNG and meters, the gate while open, leaving with the
// filmed turns as a clip, the outcome for tonight, replay.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { withFight } from '../__fixtures__/fight.ts';
import type { Command } from './commands.ts';
import { dispatch, runAll } from './run.ts';
import { closeFight } from './fight.ts';
import { inFightReach, useFromReach } from '../inventory/reach.ts';
import { closeStandoff, openStandoffIn } from './standoff.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx(withFight);
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'tick', steps: 1, at: { room: 'yard', x: 100, facing: 'right', gait: 'still' } }];
const open: Command = { type: 'startFight', entityId: 'drifter', where: 'door' };
const wait: Command = { type: 'fightTurn', move: 'none', main: 'none' };
const lastReason = (cmds: Command[]): unknown => play(ctx, [...start, ...cmds]).log.at(-1)?.numbers['reason'];

describe('a fight in the run', () => {
  it('opens at the band of where, logs it, and gates other Commands', () => {
    const run = play(ctx, [...start, open]);
    expect(run.state.fight).toMatchObject({ entityId: 'drifter', where: 'door', band: 1 });
    expect(run.log.at(-1)?.text).toBe('fight with The Drifter (door): NEAR; it shows ASK');
    expect(lastReason([open, { type: 'explore', minutes: 1 }])).toBe('a fight is open');
    expect(lastReason([wait])).toBe('no fight is open');
    expect(lastReason([{ type: 'startFight', entityId: 'nobody', where: 'x' }])).toBe('nobody is not a horror of this area');
  });

  it('a turn applies Nerve to the run with its log lines', () => {
    const before = play(ctx, [...start, open]).state.meters.nerve;
    const run = play(ctx, [...start, open, wait]);
    expect(run.state.meters.nerve).toBe(before - 1);
    expect(run.log.some((e) => e.text === 'it: "CAN I COME IN?" Nerve -1')).toBe(true);
    expect(run.state.fight?.turn).toBe(2);
  });

  it('leaving needs an outcome; then the filmed turns become a clip of it, time passes, the body is kept', () => {
    expect(lastReason([open, { type: 'leaveFight' }])).toBe('the fight is not over');
    const flee: Command[] = [open, { type: 'fightTurn', move: 'back', main: 'none' }, { type: 'fightTurn', move: 'flee', main: 'none' }, { type: 'leaveFight' }];
    const run = play(ctx, [...start, ...flee]);
    expect(run.state.fight).toBeNull();
    expect(run.state.lastFight).toMatchObject({ entityId: 'drifter', outcome: 'fled', turns: 2, filmedTurns: 2 });
    expect(run.state.lesser.tonight['drifter']?.outcome).toBe('following');
    expect(run.state.clips.at(-1)).toMatchObject({ category: 'entity-kept', entityId: 'drifter' });
    // The clip carries the fight's footage value (spec combat task 21: it raises the price).
    expect(run.state.clips.at(-1)?.footage).toBe(run.state.lastFight?.footage);
    expect(run.state.body).toMatchObject({ torso: 8 });
    expect(run.state.clockSec).toBeGreaterThan(play(ctx, [...start, open]).state.clockSec ?? 0);
  });

  it('the knock at the door opens a fight instead of a standoff', () => {
    const run = play(ctx, [...start, { type: 'triggerLesser', entityId: 'drifter', where: 'door' }]);
    expect(run.state.pendingStandoff).toBeNull();
    expect(run.state.fight?.entityId).toBe('drifter');
  });

  it('replays to the same fight', () => {
    const cmds = [...start, open, wait, { type: 'fightTurn', move: 'advance', main: 'attack', target: 'head' } as Command, wait];
    expect(runAll(1, cmds, ctx).state).toEqual(play(ctx, cmds).state);
  });
});

describe('a host freed or lost (spec combat host)', () => {
  const hostCtx = fixtureCtx((d) => {
    withFight(d);
    const drifter = d.entity.entities.find((e) => e.id === 'drifter')!;
    drifter.combat = { ...drifter.combat!, host: { name: 'Wren', rider: 'wren', enrage: { strike: 1.5 } } };
    d.riders.riders.push({ id: 'wren', name: 'Wren', role: 'Freed', skill: {}, leavesIf: 'sell-her-tape', line: 'Thank you.', recruitedFrom: 'drifter' });
  });
  const opened = (): Run => play(hostCtx, [...start, open]);
  const close = (outcome: 'captured' | 'won' | 'exorcised'): Run => {
    const run = opened();
    run.state.fight!.outcome = outcome;
    closeFight(run.state, hostCtx, () => undefined);
    return run;
  };

  it('a rider freed from a host is never picked: before, she is not with you; after, she is always along', () => {
    expect(play(hostCtx, [{ type: 'pickRider', id: 'wren' }]).log.at(-1)?.numbers['reason']).toBe("Wren isn't with you");
  });

  it('a capture frees her: she rides from then on, and the horror is gone for the run', () => {
    const run = close('captured');
    expect(run.state.recruited).toEqual(['wren']);
    expect(run.state.exorcised).toContain('drifter');
  });

  it('a finish or an exorcism loses her for good', () => {
    for (const outcome of ['won', 'exorcised'] as const) {
      const run = close(outcome);
      expect(run.state.recruited ?? []).toEqual([]);
      expect(run.state.ridersLeft).toContain('wren');
    }
  });

  it('on the road it stays a standoff; if it reaches you, the fight is out on the road', () => {
    const run = opened();
    run.state.fight = null;
    expect(openStandoffIn(run.state, 'drifter', 'van', 'road', hostCtx, () => undefined)).toBeNull();
    expect(run.state.pendingStandoff?.entityId).toBe('drifter');
    closeStandoff(run.state, 'got-want', hostCtx, () => undefined);
    expect(run.state.pendingStandoff).toBeNull();
    expect(run.state.fight).toMatchObject({ entityId: 'drifter', where: 'road', source: 'van' });
  });

  it('selling her tape: she leaves', () => {
    const run = close('captured');
    run.state.inventory['tape-drifter'] = 1;
    run.state.phase = 'van';
    const sold = dispatch(run, { type: 'sellTape', itemId: 'tape-drifter' }, hostCtx);
    expect(sold.state.ridersLeft).toContain('wren');
  });
});

describe('the bag in a fight (spec inventory-loot task 15)', () => {
  const grant = (itemId: string, qty = 1): Command => ({ type: 'debugGrantItem', itemId, qty });
  const move = (item: string, from: string, fx: number, to: string, tx = 0): Command => ({ type: 'moveItem', item, from, fx, fy: 0, to, tx, ty: 0, rot: false });
  const bandage: Command = { type: 'fightTurn', move: 'none', main: 'bandage' };

  it('uses only what is in the hands or on the belt: a bandage in the backpack is out of reach', () => {
    // Fill the belt (3 cells), then a bandage arrives in the pocket: moved to the pack, a fight can't reach it.
    const packed = [grant('coffee', 3), grant('bandage'), move('bandage', 'pocket', 0, 'pack')];
    const run = play(ctx, [...start, ...packed, open]);
    expect(run.state.inventory['bandage']).toBe(1);
    expect(play(ctx, [...start, ...packed, open, bandage]).log.at(-1)?.numbers['reason']).toBe('no bandage');
  });

  it('a unit used in a fight leaves the belt (the backpack one stays)', () => {
    const both = [grant('bandage'), grant('coffee', 2), grant('bandage'), move('bandage', 'pocket', 0, 'pack')];
    const state = play(ctx, [...start, ...both, open]).state;
    expect(state.bag.filter((p) => p.item === 'bandage').map((p) => p.c).sort()).toEqual(['belt', 'pack']);
    expect(inFightReach(state, ctx.data, 'bandage')).toBe(1);
    useFromReach(state, ctx.data, 'bandage', 1);
    expect(state.inventory['bandage']).toBe(1);
    expect(state.bag.filter((p) => p.item === 'bandage').map((p) => p.c)).toEqual(['pack']);
    expect(inFightReach(state, ctx.data, 'bandage')).toBe(0);
  });
});

describe('two hands in the bag (task 15)', () => {
  const grant = (itemId: string, qty = 1): Command => ({ type: 'debugGrantItem', itemId, qty });
  const toHand = (cmds: Command[], item: string, hand: string): Command => {
    const p = play(ctx, [...start, ...cmds]).state.bag.find((q) => q.item === item && !q.c.endsWith('hand'));
    if (!p) throw new Error(`no ${item} in the bag`);
    return { type: 'moveItem', item, from: p.c, fx: p.x, fy: p.y, to: hand, tx: 0, ty: 0, rot: false };
  };

  it('a two-handed item needs the other hand empty, and nothing joins it', () => {
    const crowbar: Command[] = [grant('crowbar')];
    const held = [...crowbar, toHand(crowbar, 'crowbar', 'right-hand')];
    expect(play(ctx, [...start, ...held]).state.bag.find((p) => p.item === 'crowbar')?.c).toBe('right-hand');
    const withKnife = [...held, grant('knife')];
    expect(lastReason([...withKnife, toHand(withKnife, 'knife', 'left-hand')])).toBe('both hands are on the Crowbar');
    const knife: Command[] = [grant('knife')];
    const knifeHeld = [...knife, toHand(knife, 'knife', 'left-hand'), grant('crowbar')];
    expect(lastReason([...knifeHeld, toHand(knifeHeld, 'crowbar', 'right-hand')])).toBe('Crowbar needs both hands: empty the other hand first');
  });
});

describe('cursed tapes in the van stash (task 17)', () => {
  const tape = 'tape-drifter';
  const inVan: Command[] = [{ type: 'debugJump', phase: 'van' }];
  const toStash: Command = { type: 'moveItem', item: tape, from: 'belt', fx: 0, fy: 0, to: 'van', tx: 0, ty: 0, rot: false };

  it('sells or burns the tape in the stash (not carried, so not in the counts)', () => {
    const stashed = [...start, { type: 'debugGrantItem', itemId: tape, qty: 1 } as Command, ...inVan, toStash];
    const s = play(ctx, stashed).state;
    expect(s.inventory[tape]).toBe(0);
    expect(s.stash.map((p) => p.item)).toEqual([tape]);
    const sold = play(ctx, [...stashed, { type: 'sellTape', itemId: tape }]).state;
    expect(sold.stash).toEqual([]);
    expect(sold.meters.cash).toBeGreaterThan(s.meters.cash);
    const burned = play(ctx, [...stashed, { type: 'burnTape', itemId: tape, from: 'van' }]).state;
    expect(burned.stash).toEqual([]);
    expect(burned.exorcised).toContain('drifter');
  });

  it('with one carried and one stashed, `from` picks which one goes', () => {
    const two = [...start, { type: 'debugGrantItem', itemId: tape, qty: 2 } as Command, ...inVan, toStash];
    const fromVan = play(ctx, [...two, { type: 'sellTape', itemId: tape, from: 'van' }]).state;
    expect([fromVan.stash.length, fromVan.inventory[tape]]).toEqual([0, 1]);
    const carried = play(ctx, [...two, { type: 'sellTape', itemId: tape }]).state;
    expect([carried.stash.length, carried.inventory[tape]]).toEqual([1, 0]);
    expect(play(ctx, [...start, ...inVan, { type: 'sellTape', itemId: tape, from: 'van' }]).log.at(-1)?.numbers['reason']).toBe(`no ${tape} in the van stash`);
  });
});
