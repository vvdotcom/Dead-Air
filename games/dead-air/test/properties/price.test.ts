// Property: a price is never negative, and neither is the Static a sale adds (Req 6.6, 12.2).
import * as fc from 'fast-check';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIP_CATEGORIES, latestDeadlineSec, offer, type Clip, type RunContext } from 'horror-kit';
import { realContext } from '../helpers.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

describe('property: price never negative', () => {
  it('for every category, length, exposure, buyer, time and multiplier', () => {
    const maxMinutes = ctx.data.game.start.cassetteMinutes;
    const lastSec = latestDeadlineSec(ctx.data) + 3 * 3600;
    fc.assert(
      fc.property(
        fc.constantFrom(...CLIP_CATEGORIES),
        fc.double({ min: 0, max: maxMinutes, noNaN: true }),
        fc.double({ min: 0, max: 60, noNaN: true }),
        fc.nat(ctx.data.economy.buyers.length - 1),
        fc.integer({ min: 0, max: lastSec }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (category, minutes, exposure, b, clockSec, multiplier, live) => {
          const clip: Clip = { id: 'c', category, minutes, entityId: null, exposure, cassetteId: null, areaId: null, night: 1 };
          const buyer = ctx.data.economy.buyers[b];
          if (!buyer) throw new Error('buyer');
          const o = offer(clip, buyer, { clockSec, priceMultiplierTonight: multiplier, live }, ctx.data);
          if (o.ok) {
            expect(o.cents).toBeGreaterThanOrEqual(0);
            expect(Number.isInteger(o.cents / 100)).toBe(true);
            expect(o.staticAdded).toBeGreaterThanOrEqual(0);
          } else {
            expect(['category', 'deadline', 'no-price']).toContain(o.reason);
          }
        },
      ),
      { numRuns: 5000 },
    );
  });
});
