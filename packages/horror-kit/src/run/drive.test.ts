import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, roadEvents, rngStateFor } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { deltaOf } from './preview.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx(roadEvents(2));

/** A run on the road with exactly these events drawn and the next roll forced. */
function onRoad(eventIds: string[], next?: { odds: number; success: boolean }, before: Command[] = []): Run {
  const run = play(ctx, [...before, { type: 'pickCall', areaId: 'old-mill' }]);
  run.state.drive = { eventIds, resolved: {}, driveMinutesCut: 0 };
  if (next) run.state.rngState = rngStateFor(next.odds, next.success);
  return run;
}

function step(run: Run, cmd: Command) {
  const next = dispatch(run, cmd, ctx);
  return { next, entries: next.log.slice(run.log.length) };
}

describe('drawing', () => {
  it('draws eventsPerDrive events when the call is chosen', () => {
    const run = play(ctx, [{ type: 'pickCall', areaId: 'old-mill' }]);
    expect(run.state.drive?.eventIds).toHaveLength(2);
    expect(new Set(run.state.drive?.eventIds).size).toBe(2);
    expect(run.log.some((e) => e.text.startsWith('road events drawn'))).toBe(true);
  });

  it('records the omen of a drawn event', () => {
    for (let seed = 1; seed < 50; seed++) {
      const run = play(ctx, [{ type: 'pickCall', areaId: 'old-mill' }], seed);
      if (run.state.drive?.eventIds.includes('stranger')) {
        expect(run.state.flags.omen).toBe('gull');
        return;
      }
    }
    throw new Error('no seed drew the event with an omen');
  });

  it('the same seed draws the same events', () => {
    const a = play(ctx, [{ type: 'pickCall', areaId: 'quarry' }], 7);
    const b = play(ctx, [{ type: 'pickCall', areaId: 'quarry' }], 7);
    expect(a.state.drive?.eventIds).toEqual(b.state.drive?.eventIds);
  });
});

describe('choosing an option', () => {
  it('logs r, the odds shown and the odds used, then applies the outcome', () => {
    const { next, entries } = step(onRoad(['flat-tyre'], { odds: 70, success: true }), { type: 'chooseOption', eventId: 'flat-tyre', index: 0 });
    const r = entries.find((e) => e.kind === 'roll');
    expect(r?.numbers).toMatchObject({ event: 'flat-tyre', oddsShown: 70, oddsUsed: 70, success: true });
    expect(r?.src).toEqual(['events#/roadEvents/0/options/0/odds']);
    expect(deltaOf(entries).clock).toBe(900);
    expect(next.state.drive?.resolved['flat-tyre']).toEqual({ index: 0, success: true });
  });

  it('applies the fail outcome on a failed roll', () => {
    const { entries } = step(onRoad(['flat-tyre'], { odds: 70, success: false }), { type: 'chooseOption', eventId: 'flat-tyre', index: 0 });
    expect(deltaOf(entries)).toMatchObject({ nerve: -1, clock: 1800 });
  });

  it('a requirement that holds lets the option run (rider riding)', () => {
    const { entries } = step(onRoad(['stranger'], { odds: 100, success: true }, [{ type: 'pickRider', id: 'pal' }]), { type: 'chooseOption', eventId: 'stranger', index: 1 });
    expect(deltaOf(entries)).toEqual({ gas: 1 });
  });

  it('a failed roll with no fail outcome applies nothing (odds 0 never succeed)', () => {
    const run = onRoad(['shortcut']);
    run.state.inventory['first-aid'] = 1;
    const { entries } = step(run, { type: 'chooseOption', eventId: 'shortcut', index: 2 });
    expect(entries.find((e) => e.kind === 'roll')?.numbers['success']).toBe(false);
    expect(deltaOf(entries)).toEqual({});
    expect(entries.at(-1)?.text).toBe('nothing happens');
  });

  it('refuses an option whose requirement is not met, and a resolved or undrawn event', () => {
    expect(step(onRoad(['stranger']), { type: 'chooseOption', eventId: 'stranger', index: 1 }).entries[0]?.text).toContain('needs Pal riding along');
    const done = dispatch(onRoad(['shortcut']), { type: 'chooseOption', eventId: 'shortcut', index: 0 }, ctx);
    expect(step(done, { type: 'chooseOption', eventId: 'shortcut', index: 0 }).entries[0]?.text).toContain('already resolved');
    expect(step(onRoad(['shortcut']), { type: 'chooseOption', eventId: 'flat-tyre', index: 0 }).entries[0]?.text).toContain('not on the road');
  });

  it('a rider with a reaction leaves whatever the roll', () => {
    for (const success of [true, false]) {
      const { next } = step(onRoad(['stranger'], { odds: 60, success }, [{ type: 'pickRider', id: 'ace' }]), { type: 'chooseOption', eventId: 'stranger', index: 2 });
      expect(next.state.rider).toBeNull();
      expect(next.state.ridersLeft).toEqual(['ace']);
    }
  });

  it('a standoff outcome opens a standoff and blocks the road until it is resolved', () => {
    const { next } = step(onRoad(['stranger'], { odds: 60, success: true }), { type: 'chooseOption', eventId: 'stranger', index: 0 });
    expect(next.state.pendingStandoff).toMatchObject({ entityId: 'drifter', where: 'van', source: 'road' });
    expect(step(next, { type: 'arrive' }).entries[0]?.text).toContain('a standoff is open');
    const resolved = dispatch(next, { type: 'standoffOutcome', outcome: 'inside' }, ctx);
    expect(resolved.state.pendingStandoff).toBeNull();
    expect(resolved.state.flags.inside).toEqual(['drifter']);
    expect(dispatch(next, { type: 'standoffOutcome', outcome: 'following' }, ctx).state.flags.following).toEqual(['drifter']);
    const got = dispatch(next, { type: 'standoffOutcome', outcome: 'got-want' }, ctx);
    expect(got.log.at(-1)?.text).toContain('onGet: inside');
    expect(step(next, { type: 'standoffOutcome', outcome: 'cry' }).entries[0]?.kind).toBe('error');
  });

  it('stranded ends the night at Dawn', () => {
    const { next } = step(onRoad(['flat-tyre'], { odds: 50, success: false }), { type: 'chooseOption', eventId: 'flat-tyre', index: 1 });
    expect(next.state.phase).toBe('dawn');
  });
});

describe('arriving', () => {
  it('is refused while an event is open', () => {
    expect(step(onRoad(['shortcut']), { type: 'arrive' }).entries[0]?.text).toContain('resolve the road events first');
  });

  it('charges the drive time and gas', () => {
    const { entries } = step(onRoad([]), { type: 'arrive' });
    expect(deltaOf(entries)).toEqual({ clock: 600, gas: -0.8 });
  });

  it('a negative time cut shortens the drive, never below 0, and the gas is still paid', () => {
    let run = onRoad(['shortcut']);
    run = dispatch(run, { type: 'chooseOption', eventId: 'shortcut', index: 0 }, ctx);
    expect(deltaOf(step(run, { type: 'arrive' }).entries)).toEqual({ clock: 300, gas: -0.8 });
    run.state.drive!.driveMinutesCut = 99;
    expect(deltaOf(step(run, { type: 'arrive' }).entries)).toEqual({ gas: -0.8 });
  });

  it('running out of gas on the drive strands the van', () => {
    const run = onRoad([]);
    run.state.meters.gas = 0.2;
    expect(step(run, { type: 'arrive' }).next.state.phase).toBe('dawn');
  });
});
