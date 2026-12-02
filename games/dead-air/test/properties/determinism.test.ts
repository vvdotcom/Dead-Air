// Property: the same seed and inputs give the same log; a different seed changes the rolls (Req 11.3, 12.2).
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { describeOption, dispatch, newRun, replay, type RunContext } from 'horror-kit';
import { realContext } from '../helpers.ts';
import { commandArb, seedArb } from './arbitraries.ts';
import { PROPERTY_RUNS, PROPERTY_TIMEOUT_MS, runSteps } from './harness.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

describe('property: determinism', () => {
  it(
    'replaying the same seed and inputs gives an identical log',
    () => {
      fc.assert(
        fc.property(seedArb, fc.array(commandArb(ctx), { maxLength: 80, size: 'max' }), (seed, cmds) => {
          const run = runSteps(ctx, seed, cmds, () => undefined);
          const again = replay(ctx, seed, run.inputs);
          expect(JSON.stringify(again.log)).toBe(JSON.stringify(run.log));
          expect(JSON.stringify(again.state)).toBe(JSON.stringify(run.state));
        }),
        { numRuns: PROPERTY_RUNS },
      );
    },
    PROPERTY_TIMEOUT_MS,
  );

  it('over 20 seeds, the first road roll is not always the same', () => {
    const values = new Set<number>();
    for (let seed = 1; seed <= 20; seed++) {
      let run = dispatch(newRun(seed, ctx), { type: 'pickCall', areaId: 'vance-farmhouse' }, ctx);
      const id = run.state.drive?.eventIds[0];
      const event = ctx.data.events.roadEvents.find((e) => e.id === id);
      if (!event) continue;
      const index = event.options.findIndex((_, i) => describeOption(event, i, run.state, ctx.data)?.requirement.met);
      run = dispatch(run, { type: 'chooseOption', eventId: event.id, index }, ctx);
      const r = run.log.find((e) => e.kind === 'roll')?.numbers['r'];
      if (typeof r === 'number') values.add(r);
    }
    expect(values.size).toBeGreaterThanOrEqual(2);
  });
});
