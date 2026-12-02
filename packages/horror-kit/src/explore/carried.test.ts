import { describe, expect, it } from 'vitest';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { initialState } from '../run/run.ts';
import { carriedList, sameCarried } from './carried.ts';

const ctx = fixtureCtx();

describe('carriedList', () => {
  it('lists items with a count above 0 in items order, with their slots and icon', () => {
    const s = initialState(1, ctx);
    s.inventory = { flare: 2, coffee: 1, cassette: 0 };
    expect(carriedList(s, ctx.data)).toEqual([
      { itemId: 'coffee', name: 'Coffee', icon: 'cup', slots: [1, 1], count: 1, fixed: false },
      { itemId: 'flare', name: 'Flare', icon: 'flare', slots: [1, 1], count: 2, fixed: false },
    ]);
  });

  it('reuses the output array, and compares lists by item and count', () => {
    const s = initialState(1, ctx);
    s.inventory = { flare: 1 };
    const out = carriedList(s, ctx.data);
    const again = carriedList(s, ctx.data, out);
    expect(again).toBe(out);
    expect(sameCarried(out, carriedList(s, ctx.data))).toBe(true);
    s.inventory = { flare: 2 };
    expect(sameCarried(out, carriedList(s, ctx.data))).toBe(false);
    expect(sameCarried([], out)).toBe(false);
  });
});
