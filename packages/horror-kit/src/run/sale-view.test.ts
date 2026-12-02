import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import { dawnReport, saleOffers } from './sale-view.ts';

const ctx = fixtureCtx();
const inVan: Command[] = [
  { type: 'pickCall', areaId: 'old-mill' },
  { type: 'arrive' },
  { type: 'park', spotId: 'near' },
  { type: 'record', minutes: 2, category: 'ordinary', entityId: null },
  { type: 'walkToVan' },
];

describe('saleOffers', () => {
  it('lists every clip with each buyer: the price sell() pays, or the refusal; no signal at the van', () => {
    const run = play(ctx, inVan);
    const view = saleOffers(run.state, ctx.data);
    expect(view.canSell).toBe(false);
    expect(view.reason).toContain('no signal');
    expect(view.rows).toHaveLength(1);
    const offers = view.rows[0]?.offers ?? [];
    expect(offers.map((o) => o.buyerId)).toEqual(ctx.data.economy.buyers.map((b) => b.id));
    const paper = offers.find((o) => o.buyerId === 'paper');
    expect(paper).toMatchObject({ ok: true, cents: 4000, text: '' });
    const refused = offers.find((o) => !o.ok);
    expect(refused?.cents).toBe(0);
    expect(refused?.text.length).toBeGreaterThan(0);
  });

  it('on the highway selling works, and the sale pays the offer shown', () => {
    const run = play(ctx, [...inVan, { type: 'driveToHighway' }]);
    const view = saleOffers(run.state, ctx.data);
    expect(view).toMatchObject({ canSell: true, reason: null });
    const shown = view.rows[0]?.offers.find((o) => o.buyerId === 'paper');
    const sold = dispatch(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' }, ctx);
    expect(sold.state.meters.cash - run.state.meters.cash).toBe(shown?.cents);
    expect(saleOffers(sold.state, ctx.data).rows).toEqual([]);
  });
});

describe('dawnReport', () => {
  it('is null before the first dawn, then reports the night: sold, lost, cash, Static, last night or not', () => {
    const run = play(ctx, [...inVan, { type: 'driveToHighway' }, { type: 'endNight' }]);
    expect(dawnReport(run.state, ctx.data)).toBeNull();
    const sold = dispatch(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' }, ctx);
    const dawn = dispatch(sold, { type: 'goToDawn' }, ctx);
    expect(dawnReport(dawn.state, ctx.data)).toEqual({
      night: 1,
      nights: ctx.data.game.nights,
      last: ctx.data.game.nights === 1,
      sold: dawn.state.tonight.sold,
      lost: 0,
      cents: dawn.state.meters.cash,
      static: dawn.state.meters.static,
      rentPaid: dawn.state.history[0]?.rentPaid ?? null,
    });
    const unsold = play(ctx, [...inVan, { type: 'endNight' }, { type: 'goToDawn' }]);
    expect(dawnReport(unsold.state, ctx.data)).toMatchObject({ sold: [], lost: 1 });
  });
});
