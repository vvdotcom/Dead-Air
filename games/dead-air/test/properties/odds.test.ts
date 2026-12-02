// Property: odds shown equal odds rolled (Req 12.2, horror-feel "odds are honest").
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { mulberry32, roll, type RunContext } from 'horror-kit';
import { realContext } from '../helpers.ts';
import { commandArb, seedArb } from './arbitraries.ts';
import { PROPERTY_RUNS, PROPERTY_TIMEOUT_MS, runSteps } from './harness.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

describe('property: odds shown equal odds rolled', () => {
  it(
    'every roll uses the odds in events.json, shows them, and succeeds exactly when r < odds',
    () => {
      let rolls = 0;
      fc.assert(
        fc.property(seedArb, fc.array(commandArb(ctx), { maxLength: 80, size: 'max' }), (seed, cmds) => {
          runSteps(ctx, seed, cmds, ({ entries }) => {
            for (const e of entries.filter((x) => x.kind === 'roll')) {
              rolls += 1;
              const event = ctx.data.events.roadEvents.find((x) => x.id === e.numbers['event']);
              const option = event?.options[e.numbers['option'] as number];
              expect(option, `option of ${String(e.numbers['event'])}`).toBeDefined();
              const odds = option?.odds;
              expect(e.numbers['oddsShown']).toBe(odds);
              expect(e.numbers['oddsUsed']).toBe(odds);
              const r = e.numbers['r'] as number;
              expect(Number.isInteger(r) && r >= 0 && r < 100).toBe(true);
              expect(e.numbers['success']).toBe(r < (odds ?? -1));
            }
          });
        }),
        { numRuns: PROPERTY_RUNS },
      );
      expect(rolls).toBeGreaterThan(50);
    },
    PROPERTY_TIMEOUT_MS,
  );

  it('odds 100 never fail and odds 0 never succeed, from any RNG state', () => {
    fc.assert(
      fc.property(seedArb, (s) => {
        expect(roll(mulberry32, s, 100).success).toBe(true);
        expect(roll(mulberry32, s, 0).success).toBe(false);
      }),
      { numRuns: 1000 },
    );
  });
});
