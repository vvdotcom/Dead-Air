import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { secondsSinceStart } from '../meters/clock.ts';
import type { Command } from './commands.ts';
import { deltaOf } from './preview.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx();
const record: Command = { type: 'record', minutes: 2, category: 'ordinary', entityId: null };
const withClipInVan: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }, record, { type: 'walkToVan' }];

function step(run: Run, cmd: Command) {
  const next = dispatch(run, cmd, ctx);
  return { next, entries: next.log.slice(run.log.length) };
}

describe('Dusk shopping', () => {
  it('buys from the shop and installs one upgrade', () => {
    const run = play(ctx, [
      { type: 'buy', key: 'coffee', qty: 2 },
      { type: 'buyUpgrade', id: 'belt' },
      { type: 'buyUpgrade', id: 'antenna' },
    ]);
    expect(run.state.inventory['coffee']).toBe(2);
    expect(run.state.upgrades).toEqual(['belt']);
    expect(run.state.meters.cash).toBe(10000 - 200 - 2000);
    expect(run.log.at(-1)?.kind).toBe('error');
  });

  it('the upgrade allowance resets at the next dusk', () => {
    const run = play(ctx, [
      { type: 'buyUpgrade', id: 'belt' },
      { type: 'pickCall', areaId: 'pier' },
      { type: 'arrive' },
      { type: 'park', spotId: 'mid' },
      { type: 'walkToVan' },
      { type: 'endNight' },
      { type: 'goToDawn' },
      { type: 'nextNight' },
      { type: 'buyUpgrade', id: 'antenna' },
    ]);
    expect(run.state.upgrades).toEqual(['belt', 'antenna']);
  });
});

describe('selling from the van', () => {
  it('is refused without signal, then works after driving to the highway', () => {
    const run = play(ctx, withClipInVan);
    const refused = step(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' });
    expect(refused.entries[0]?.kind).toBe('error');
    expect(refused.entries[0]?.text).toContain('no signal');
    const { next, entries } = step(run, { type: 'driveToHighway' });
    expect(deltaOf(entries)).toMatchObject({ clock: 1200, gas: -1 });
    expect(next.state.location.kind).toBe('highway');
    const sold = step(next, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' });
    expect(deltaOf(sold.entries)).toEqual({ clock: 300, cash: 4000 });
    expect(sold.next.state.tonight.sold).toHaveLength(1);
  });

  it('the antenna gives signal at the van', () => {
    let run = play(ctx, [{ type: 'buyUpgrade', id: 'antenna' }, ...withClipInVan]);
    run = dispatch(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' }, ctx);
    expect(run.state.clips).toEqual([]);
  });

  it('the highway lasts until you leave the van', () => {
    let run = play(ctx, [...withClipInVan, { type: 'driveToHighway' }, { type: 'walkToArea' }]);
    expect(run.state.location.kind).toBe('area');
    run = play(ctx, [...withClipInVan, { type: 'driveToHighway' }, { type: 'endNight' }]);
    expect(run.state.location.kind).toBe('highway');
  });

  it('a sale started at 05:58 runs past the 06:00 deadline and sells nothing', () => {
    const run = play(ctx, [...withClipInVan, { type: 'driveToHighway' }]);
    run.state.clockSec = secondsSinceStart(ctx.data.game, '05:58');
    const { next } = step(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' });
    expect(next.state.phase).toBe('sell');
    expect(next.state.clips).toHaveLength(1);
    expect(next.log.some((e) => e.text.includes('during the call'))).toBe(true);
  });

  it('Sell ends at the latest buyer deadline and goes to Dawn', () => {
    const run = play(ctx, [...withClipInVan, { type: 'driveToHighway' }, { type: 'endNight' }]);
    run.state.clockSec = secondsSinceStart(ctx.data.game, '08:58');
    const { next } = step(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' });
    expect(next.log.some((e) => e.kind === 'error')).toBe(true);
    const wire = play(ctx, [
      { type: 'pickCall', areaId: 'old-mill' },
      { type: 'arrive' },
      { type: 'park', spotId: 'near' },
      { type: 'record', minutes: 1, category: 'entity-kept', entityId: 'shade' },
      { type: 'walkToVan' },
      { type: 'driveToHighway' },
      { type: 'endNight' },
    ]);
    wire.state.clockSec = secondsSinceStart(ctx.data.game, '08:58');
    const late = step(wire, { type: 'sell', clipId: 'clip-1', buyerId: 'wire' });
    expect(late.next.state.phase).toBe('dawn');
    expect(late.next.state.tonight.lost.map((c) => c.id)).toEqual(['clip-1']);
    expect(late.next.log.some((e) => e.text === 'the last buyer deadline has passed')).toBe(true);
  });

  it('unsold clips are lost at dawn', () => {
    const run = play(ctx, [...withClipInVan, { type: 'endNight' }, { type: 'goToDawn' }]);
    expect(run.state.clips).toEqual([]);
    expect(run.state.tonight.lost.map((c) => c.id)).toEqual(['clip-1']);
    expect(run.state.history[0]?.lost).toHaveLength(1);
  });
});

describe('the mast', () => {
  it('sells each new clip live and disables trim and burn', () => {
    const rich = fixtureCtx((d) => {
      d.game.start.cash = 1000;
    });
    let run = play(rich, [{ type: 'buyUpgrade', id: 'mast' }, ...withClipInVan]);
    expect(run.state.clips).toEqual([]);
    expect(run.state.tonight.sold).toHaveLength(1);
    run = play(rich, [
      { type: 'buyUpgrade', id: 'mast' },
      { type: 'pickCall', areaId: 'old-mill' },
      { type: 'arrive' },
      { type: 'park', spotId: 'near' },
      { type: 'record', minutes: 1, category: 'entity-kept', entityId: 'drifter' },
      { type: 'walkToVan' },
    ]);
    // The live-feed buyer buys entity-kept too, so nothing is left to trim.
    const refused = dispatch(run, { type: 'trim', clipId: 'clip-1' }, rich);
    expect(refused.log.at(-1)?.kind).toBe('error');
  });
});

describe('trim and burn in the van', () => {
  it('trim and burn take their time and change the clip', () => {
    let run = play(ctx, [
      { type: 'pickCall', areaId: 'old-mill' },
      { type: 'arrive' },
      { type: 'park', spotId: 'near' },
      { type: 'record', minutes: 1, category: 'entity-kept', entityId: 'shade' },
      record,
      { type: 'walkToVan' },
    ]);
    run = dispatch(run, { type: 'trim', clipId: 'clip-1' }, ctx);
    expect(run.state.clips[0]?.category).toBe('entity-trimmed');
    run = dispatch(run, { type: 'burn', clipId: 'clip-2' }, ctx);
    expect(run.state.clips.map((c) => c.id)).toEqual(['clip-1']);
  });
});
