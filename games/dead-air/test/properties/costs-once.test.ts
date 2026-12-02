// Property: costs are paid exactly once (Req 12.2, 13.2). Each meter's change equals the sum of its logged
// `meter` entries; the clock's change equals the `time` entries; a refused Command changes nothing;
// the Preview of a Command equals what it logs; every numeric entry names its data source.
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { preview, RNG_COMMANDS, SOURCED_KINDS, meterValue, type RunContext } from 'horror-kit';
import { realContext } from '../helpers.ts';
import { commandArb, seedArb } from './arbitraries.ts';
import { PROPERTY_RUNS, PROPERTY_TIMEOUT_MS, appliedSum, runSteps, timeSum } from './harness.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

describe('property: costs are paid exactly once', () => {
  it(
    'for random Command lists from random seeds',
    () => {
      fc.assert(
        fc.property(seedArb, fc.array(commandArb(ctx), { maxLength: 80, size: 'max' }), (seed, cmds) => {
          runSteps(ctx, seed, cmds, ({ before, cmd, after, entries, accepted }) => {
            const b = before.state;
            const a = after.state;
            const where = `${cmd.type} in ${b.phase}`;

            if (!accepted) {
              expect(a, `a refused ${where} changes nothing`).toBe(b);
              expect(entries.map((e) => e.kind), `a refused ${where} logs one error`).toEqual(['error']);
              return;
            }

            for (const m of ['nerve', 'gas', 'static', 'conscience', 'cash', 'noise'] as const) {
              const diff = a.meters[m] - b.meters[m];
              const sum = appliedSum(entries, m);
              expect(close(diff, sum), `${m}: changed ${diff}, logged ${sum} (${where})`).toBe(true);
            }
            const samePack = a.activePack === b.activePack && a.packs.length === b.packs.length;
            if (samePack) {
              const diff = meterValue(a, 'battery') - meterValue(b, 'battery');
              expect(close(diff, appliedSum(entries, 'battery')), `battery: changed ${diff} (${where})`).toBe(true);
            }
            const sameTape = a.activeCassette === b.activeCassette && a.cassettes.map((c) => c.id).join() === b.cassettes.map((c) => c.id).join();
            if (sameTape) {
              const diff = meterValue(a, 'tape') - meterValue(b, 'tape');
              expect(close(diff, appliedSum(entries, 'tape')), `tape: changed ${diff} (${where})`).toBe(true);
            }
            if (b.clockSec !== null && a.clockSec !== null && a.night === b.night) {
              expect(close(a.clockSec - b.clockSec, timeSum(entries)), `clock (${where})`).toBe(true);
            }

            for (const e of entries) {
              if (SOURCED_KINDS.includes(e.kind)) expect(e.src.length, `${e.kind} "${e.text}" has a source`).toBeGreaterThan(0);
            }

            if (!RNG_COMMANDS.includes(cmd.type)) {
              const p = preview(b, cmd, ctx);
              expect(p.accepted, `preview of ${where}`).toBe(true);
              expect(p.entries, `preview of ${where} equals what it logged`).toEqual(entries.map(({ seq: _seq, ...rest }) => rest));
            }
          });
        }),
        { numRuns: PROPERTY_RUNS },
      );
    },
    PROPERTY_TIMEOUT_MS,
  );
});
