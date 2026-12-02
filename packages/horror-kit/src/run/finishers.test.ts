// Finishers (spec finishers, docs/COMBAT_AND_LOOT_DESIGN.md C): a broken horror can be exorcised (salt or fire; gone
// for the run, Static down) or captured (3 filmed turns onto the blank cassette in the camera: a cursed tape). A
// cursed tape leaks Static each night, sells to the tabloid, or burns (an exorcism).
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { withFight } from '../__fixtures__/fight.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx(withFight);
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'tick', steps: 1, at: { room: 'yard', x: 100, facing: 'right', gait: 'still' } }];
const open: Command = { type: 'startFight', entityId: 'drifter', where: 'door' };
const capture: Command = { type: 'fightTurn', move: 'none', main: 'capture' };

/** A fight with the Drifter broken (torso 2). */
function broken(extra: Command[] = []): Run {
  let run = play(ctx, [...start, ...extra, open]);
  const f = run.state.fight!;
  run = { ...run, state: { ...run.state, fight: { ...f, parts: { ...f.parts, torso: { hp: 2, max: 6 } }, broken: true } } };
  return run;
}
const send = (run: Run, ...cmds: Command[]): Run => cmds.reduce((r, c) => dispatch(r, c, ctx), run);
const reason = (run: Run): unknown => run.log.at(-1)?.numbers['reason'];

describe('exorcise', () => {
  it('needs it broken and salt or fire', () => {
    expect(reason(send(play(ctx, [...start, open]), { type: 'fightTurn', move: 'none', main: 'exorcise' }))).toBe('it is not broken yet');
    expect(reason(send(broken(), { type: 'fightTurn', move: 'none', main: 'exorcise' }))).toBe('exorcise needs salt or fire');
  });

  it('with a flare: gone for the run, Static down, the flare used; it never opens again', () => {
    const run0 = broken([{ type: 'debugGrantItem', itemId: 'flare', qty: 1 }, { type: 'debugMeter', meter: 'static', amount: 20 }]);
    const run = send(run0, { type: 'fightTurn', move: 'none', main: 'exorcise' }, { type: 'leaveFight' });
    expect(run.state.exorcised).toEqual(['drifter']);
    expect(run.state.meters.static).toBe(run0.state.meters.static - 10);
    expect(run.state.inventory['flare']).toBe(0);
    expect(run.state.lastFight?.outcome).toBe('exorcised');
    expect(reason(send(run, open))).toBe('The Drifter was exorcised');
  });
});

describe('capture', () => {
  it('three filmed turns in a row put it on the blank cassette: a cursed tape', () => {
    const run = send(broken(), capture, capture, capture);
    expect(run.state.fight?.outcome).toBe('captured');
    expect(run.state.inventory['tape-drifter']).toBe(1);
    expect(run.state.activeCassette).toBeNull();
    expect(run.state.cassettes.map((c) => c.id)).toEqual(['cassette-2']);
  });

  it('breaks if a turn is not a capture; needs the camera up and a blank cassette', () => {
    const run = send(broken(), capture, { type: 'fightTurn', move: 'none', main: 'none' });
    expect(run.state.fight?.capture).toBe(0);
    expect(run.state.fight?.lines.some((l) => l.text === 'the capture breaks')).toBe(true);
    expect(reason(send(broken(), { type: 'fightTurn', move: 'stance', main: 'capture' }))).toBe('capture needs the camera up (REC)');
    const filmed = broken([{ type: 'record', minutes: 1, category: 'ordinary', entityId: null }]);
    expect(reason(send(filmed, capture))).toBe('capture needs a blank cassette in the camera');
  });
});

describe('the cursed tape', () => {
  const withTape: Command[] = [...start, { type: 'debugGrantItem', itemId: 'tape-drifter', qty: 1 }];

  it('sells to the tabloid in the van', () => {
    const before = play(ctx, withTape).state.meters.cash;
    const run = play(ctx, [...withTape, { type: 'walkToVan' }, { type: 'sellTape', itemId: 'tape-drifter' }]);
    expect(run.state.meters.cash).toBe(before + 40000);
    expect(run.state.inventory['tape-drifter']).toBe(0);
  });

  it('burns: the horror on it is exorcised', () => {
    const run = play(ctx, [...withTape, { type: 'walkToVan' }, { type: 'burnTape', itemId: 'tape-drifter' }]);
    expect(run.state.exorcised).toEqual(['drifter']);
    expect(play(ctx, [...withTape, { type: 'walkToVan' }, { type: 'sellTape', itemId: 'flare' }]).log.at(-1)?.numbers['reason']).toBe('flare is not a cursed tape');
  });

  it('leaks Static at dusk', () => {
    const run = play(ctx, [...withTape, { type: 'debugJump', phase: 'dawn' }, { type: 'nextNight' }]);
    expect(run.log.some((e) => e.text.includes('1 cursed tape(s) leak'))).toBe(true);
  });
});
