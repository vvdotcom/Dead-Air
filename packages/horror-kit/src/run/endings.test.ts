import { describe, expect, it } from 'vitest';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { evaluateEnding, whenHolds } from './endings.ts';
import { riderStayedAllNights } from './riders.ts';
import { initialState } from './run.ts';
import type { RunState } from './state.ts';

const ctx = fixtureCtx();

function stateWith(patch: Partial<RunState>, staticValue = 0): RunState {
  const s = { ...initialState(1, ctx), ...patch };
  s.meters = { ...s.meters, static: staticValue };
  return s;
}

describe('evaluateEnding', () => {
  it('rent paid and Static below 70', () => {
    expect(evaluateEnding(stateWith({ rentPaid: true }, 69), ctx.data).id).toBe('made-it');
  });

  it('rent paid and Static at least 70', () => {
    expect(evaluateEnding(stateWith({ rentPaid: true }, 70), ctx.data).id).toBe('famous');
  });

  it('rent not paid with two Banishes', () => {
    expect(evaluateEnding(stateWith({ rentPaid: false, banishes: 2 }), ctx.data).id).toBe('quiet');
  });

  it('falls back when nothing matches (rent unpaid, one Banish; unset rent counts as unpaid)', () => {
    expect(evaluateEnding(stateWith({ rentPaid: false, banishes: 1 }), ctx.data).id).toBe('broke');
    expect(evaluateEnding(stateWith({ rentPaid: null, banishes: 0 }), ctx.data).id).toBe('broke');
  });

  it('adds the modifier when the same rider stayed every night', () => {
    const s = stateWith({ rentPaid: true, riderHistory: ['pal', 'pal', 'pal'] });
    expect(evaluateEnding(s, ctx.data)).toEqual({ id: 'made-it', modifier: 'buddy' });
  });
});

describe('whenHolds', () => {
  it('an empty when always holds', () => {
    expect(whenHolds({}, stateWith({}), ctx.data)).toBe(true);
  });
});

describe('riderStayedAllNights', () => {
  it('needs the same rider on every night and never leaving', () => {
    expect(riderStayedAllNights(stateWith({ riderHistory: ['pal', 'pal', 'pal'] }), ctx.data)).toBe(true);
    expect(riderStayedAllNights(stateWith({ riderHistory: ['pal', 'pal'] }), ctx.data)).toBe(false);
    expect(riderStayedAllNights(stateWith({ riderHistory: ['pal', 'ace', 'pal'] }), ctx.data)).toBe(false);
    expect(riderStayedAllNights(stateWith({ riderHistory: [null, null, null] }), ctx.data)).toBe(false);
    expect(riderStayedAllNights(stateWith({ riderHistory: ['pal', 'pal', 'pal'], ridersLeft: ['pal'] }), ctx.data)).toBe(false);
  });
});
