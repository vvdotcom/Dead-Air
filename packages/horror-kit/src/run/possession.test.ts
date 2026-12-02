// Possession (spec finishers, the human's design of 10 Nov 2026): POSSESS with a cursed tape lets its spirit in for
// 2-5 turns (longer each use); its powers replace yours; every turn costs Nerve and Static; the camera sees only
// static (no footage); its weakness hurts you; when it leaves you lose a turn.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { withFight } from '../__fixtures__/fight.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx(withFight);
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'tick', steps: 1, at: { room: 'yard', x: 100, facing: 'right', gait: 'still' } }];
const grantTape: Command = { type: 'debugGrantItem', itemId: 'tape-drifter', qty: 1 };
const shadeFight: Command = { type: 'startFight', entityId: 'shade', where: 'dark-end' };
const possess: Command = { type: 'fightTurn', move: 'none', main: 'possess', item: 'tape-drifter' };
const turn = (main: string, move = 'none', extra: Partial<{ target: string; item: string }> = {}): Command => ({ type: 'fightTurn', move, main, ...extra });
const send = (run: Run, ...cmds: Command[]): Run => cmds.reduce((r, c) => dispatch(r, c, ctx), run);
const reason = (run: Run): unknown => run.log.at(-1)?.numbers['reason'];

describe('possess', () => {
  it('needs a cursed tape; the spirit stays 2-5 turns; the tape is kept and counted', () => {
    expect(reason(play(ctx, [...start, shadeFight, possess]))).toBe('no Cursed tape: the Drifter');
    const run = play(ctx, [...start, grantTape, shadeFight, possess]);
    const p = run.state.fight?.possessed;
    expect(p?.entityId).toBe('drifter');
    expect(p?.powers).toEqual(['askIn', 'blackEyes', 'littleHands']);
    expect(p!.turns + 1).toBeGreaterThanOrEqual(2);
    expect(p!.turns + 1).toBeLessThanOrEqual(5);
    expect(run.state.inventory['tape-drifter']).toBe(1);
    expect(run.state.possessions).toEqual({ 'tape-drifter': 1 });
  });

  it('powers only while possessed; each possessed turn costs Nerve and Static, and films nothing', () => {
    expect(reason(play(ctx, [...start, grantTape, shadeFight, turn('askIn')]))).toBe('askIn is not yours to use');
    const before = play(ctx, [...start, grantTape, shadeFight]).state;
    const run = play(ctx, [...start, grantTape, shadeFight, possess, turn('askIn')]);
    expect(run.state.meters.static).toBeGreaterThanOrEqual(before.meters.static + 6);
    expect(run.state.fight?.filmedTurns).toBe(0);
    expect(run.state.fight?.lines.some((l) => l.text === '"CAN I COME IN?" it has to answer')).toBe(true);
    expect(run.state.fight?.lines.some((l) => l.text.endsWith(': paused'))).toBe(true);
  });

  it('LITTLE HANDS pulls it closer and pins it', () => {
    const run = play(ctx, [...start, grantTape, shadeFight, possess, turn('littleHands')]);
    expect(run.state.fight?.band).toBe(1);
  });

  it("the Kid's weakness: the light burns you while it is in you", () => {
    const run = play(ctx, [...start, grantTape, shadeFight, possess, turn('light')]);
    expect(run.state.fight?.lines.some((l) => l.text.startsWith('the light burns what is in you'))).toBe(true);
  });

  it('when it leaves you lose a turn; the next use of the tape lasts longer', () => {
    let run = play(ctx, [...start, grantTape, shadeFight, possess]);
    for (let i = 0; i < 6 && run.state.fight?.possessed; i++) run = send(run, turn('none'));
    expect(run.state.fight?.comingBack).toBe(true);
    expect(reason(send(run, turn('attack', 'advance')))).toBe('you are still coming back to yourself');
    run = send(run, turn('none'));
    expect(run.state.fight?.comingBack).toBe(false);
    const again = send(run, possess);
    expect(again.state.fight!.possessed!.turns + 1).toBeGreaterThanOrEqual(3);
    expect(again.state.possessions['tape-drifter']).toBe(2);
  });

  it("HAT'S SHADOW hits the Shade with the camera down, where nothing else can", () => {
    const run = play(ctx, [...start, { type: 'debugGrantItem', itemId: 'tape-shade', qty: 1 }, shadeFight, { type: 'fightTurn', move: 'stance', main: 'possess', item: 'tape-shade' }, turn('hatShadow', 'none', { target: 'torso' })]);
    expect(run.state.fight?.parts['torso']?.hp).toBe(7);
    const unseen = send(run, turn('unseen'));
    expect(unseen.state.fight?.lines.at(-1)?.text ?? '').toBeTruthy();
  });
});
