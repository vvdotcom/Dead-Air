// Property: after every Command, every meter, pack and cassette is within its bounds (Req 12.2).
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { meterBounds, type RunContext } from 'horror-kit';
import { realContext } from '../helpers.ts';
import { commandArb, seedArb } from './arbitraries.ts';
import { PROPERTY_RUNS, PROPERTY_TIMEOUT_MS, runSteps } from './harness.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

describe('property: meters stay in range', () => {
  it(
    'for random Command lists from random seeds',
    () => {
      const b = meterBounds(ctx.data);
      const within = (v: number, min: number, max: number | null) => v >= min && (max === null || v <= max);
      const reached = new Set<string>();
      let rolls = 0;
      fc.assert(
        fc.property(seedArb, fc.array(commandArb(ctx), { maxLength: 80, size: 'max' }), (seed, cmds) => {
          runSteps(ctx, seed, cmds, ({ after, cmd, entries }) => {
            const s = after.state;
            reached.add(s.phase);
            rolls += entries.filter((e) => e.kind === 'roll').length;
            const where = `${cmd.type} in ${s.phase}`;
            for (const m of ['nerve', 'gas', 'static', 'conscience', 'noise', 'cash'] as const) {
              expect(within(s.meters[m], b[m].min, b[m].max), `${m}=${s.meters[m]} after ${where}`).toBe(true);
            }
            expect(Number.isInteger(s.meters.cash), `cash is whole cents after ${where}`).toBe(true);
            for (const p of s.packs) expect(within(p, b.battery.min, b.battery.max), `pack ${p} after ${where}`).toBe(true);
            for (const c of s.cassettes) expect(within(c.minutesLeft, b.tape.min, b.tape.max), `cassette ${c.minutesLeft} after ${where}`).toBe(true);
            if (s.clockSec !== null) expect(s.clockSec).toBeGreaterThanOrEqual(0);
          });
        }),
        { numRuns: PROPERTY_RUNS },
      );
      // The runs must get deep into the loop, or the property proves little.
      for (const p of ['drive', 'park', 'area', 'van', 'confrontation', 'sell', 'dawn', 'ended']) expect(reached, `reached ${p}`).toContain(p);
      expect(rolls).toBeGreaterThan(50);
    },
    PROPERTY_TIMEOUT_MS,
  );
});
