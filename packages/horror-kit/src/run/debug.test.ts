import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { dispatch } from './run.ts';
import { PHASES } from './state.ts';

const ctx = fixtureCtx();

describe('debugJump', () => {
  it('reaches every phase from Dusk and logs the jump', () => {
    for (const phase of PHASES) {
      const run = play(ctx, [{ type: 'debugJump', phase }]);
      expect(run.state.phase, phase).toBe(phase);
      expect(run.log.some((e) => e.kind === 'transition' && e.numbers['debug'] === true)).toBe(true);
    }
  });

  it('fills the missing context with the first open area and its first spot', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'van' }]);
    expect(run.state).toMatchObject({ call: 'old-mill', parking: 'near', clockSec: 0, location: { kind: 'van' } });
    expect(run.log.find((e) => e.text.startsWith('debug jump'))?.text).toBe('debug jump to van (call old-mill, clock started, parked near)');
  });

  it('a jump to Confrontation sets chain complete', () => {
    expect(play(ctx, [{ type: 'debugJump', phase: 'confrontation' }]).state.chainComplete).toBe(true);
  });

  it('charges no transition cost', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'area' }]);
    expect(run.log.filter((e) => e.kind === 'meter' || e.kind === 'time')).toEqual([]);
  });

  it('closes an open standoff', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'area' }, { type: 'triggerLesser', entityId: 'drifter' }, { type: 'debugJump', phase: 'van' }]);
    expect(run.state.pendingStandoff).toBeNull();
  });
});

describe('debugGrantItem', () => {
  it('grants items for free, packs and cassettes as gear', () => {
    const run = play(ctx, [
      { type: 'debugGrantItem', itemId: 'first-aid', qty: 2 },
      { type: 'debugGrantItem', itemId: 'battery-pack', qty: 1 },
    ]);
    expect(run.state.inventory['first-aid']).toBe(2);
    expect(run.state.packs).toEqual([100, 100]);
    expect(run.state.meters.cash).toBe(10000);
    expect(dispatch(run, { type: 'debugGrantItem', itemId: 'nothing', qty: 1 }, ctx).log.at(-1)?.kind).toBe('error');
  });
});

describe('debugRiderLeaves', () => {
  it('the riding rider leaves for good', () => {
    const run = play(ctx, [{ type: 'pickRider', id: 'pal' }, { type: 'debugRiderLeaves', riderId: 'pal' }]);
    expect(run.state.rider).toBeNull();
    expect(run.state.ridersLeft).toEqual(['pal']);
    expect(run.log.some((e) => e.text.includes('film-the-hurt'))).toBe(true);
  });

  it('is refused for a rider who is not riding', () => {
    expect(play(ctx, [{ type: 'debugRiderLeaves', riderId: 'pal' }]).log.at(-1)?.kind).toBe('error');
  });
});
