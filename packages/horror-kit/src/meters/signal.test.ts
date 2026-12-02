import { describe, expect, it } from 'vitest';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { initialState } from '../run/run.ts';
import type { Area } from '../data/types.ts';
import { barsAt, canDo, noSignalReason, spotAt, spotInRoom } from './signal.ts';

const ctx = fixtureCtx();

describe('barsAt', () => {
  const state = initialState(1, ctx);
  state.call = 'old-mill';

  it('reads each location kind from data', () => {
    expect(barsAt({ kind: 'road', spot: null }, state, ctx.data)).toEqual({ bars: 3, src: ['game#/signal/bars/highway'] });
    expect(barsAt({ kind: 'highway', spot: null }, state, ctx.data).bars).toBe(3);
    expect(barsAt({ kind: 'van', spot: null }, state, ctx.data)).toEqual({ bars: 0, src: ['game#/signal/bars/vanWithout'] });
    expect(barsAt({ kind: 'area', spot: null }, state, ctx.data)).toEqual({ bars: 0, src: ['game#/signal/bars/areaDefault'] });
    expect(barsAt({ kind: 'spot', spot: 'tower' }, state, ctx.data)).toEqual({ bars: 2, src: ['area#/areas/0/signal/1/bars'] });
  });

  it('uses the signalAtVan upgrade at the van', () => {
    const s = initialState(1, ctx);
    s.upgrades.push('antenna');
    expect(barsAt({ kind: 'van', spot: null }, s, ctx.data)).toEqual({ bars: 2, src: ['upgrades#/upgrades/0/effect/signalAtVan'] });
  });

  it('an unknown spot gets the area default', () => {
    expect(barsAt({ kind: 'spot', spot: 'nowhere' }, state, ctx.data).bars).toBe(0);
  });
});

describe('canDo', () => {
  it('compares bars to signal.neededFor', () => {
    expect(canDo('sellByPhone', 1, ctx.data.game)).toBe(true);
    expect(canDo('sellByPhone', 0, ctx.data.game)).toBe(false);
    expect(canDo('teleport', 9, ctx.data.game)).toBe(false);
  });

  it('names the bars, the need and the sound when refusing', () => {
    expect(noSignalReason('sellByPhone', 0, ctx.data.game)).toBe('no signal: 0 bar(s) here, 1 needed for sellByPhone (plays no_service)');
  });
});

describe('spotAt', () => {
  const area: Area = {
    id: 'mill',
    name: 'Mill',
    background: { live: 'mill.png' },
    signal: [
      { where: 'roof', bars: 1 },
      { where: 'porch', bars: 1, rect: [100, 50, 20, 10] },
      { where: 'yard', bars: 2, rect: [110, 55, 50, 50] },
    ],
  };

  it('finds the first spot whose rect holds the pixel', () => {
    expect(spotAt(area, 100, 50)).toBe('porch');
    expect(spotAt(area, 115, 57)).toBe('porch');
    expect(spotAt(area, 150, 70)).toBe('yard');
  });

  it('treats the right and bottom edges as outside, and skips spots without a rect', () => {
    expect(spotAt(area, 120, 50)).toBeNull();
    expect(spotAt(area, 100, 60)).toBeNull();
    expect(spotAt({ ...area, signal: [{ where: 'roof', bars: 1 }] }, 0, 0)).toBeNull();
    const { signal: _none, ...noSignal } = area;
    expect(spotAt(noSignal, 0, 0)).toBeNull();
  });
});

describe('spotInRoom', () => {
  const area: Area = {
    id: 'mill',
    name: 'Mill',
    background: { live: 'mill.png' },
    signal: [
      { where: 'roof', bars: 1 },
      { where: 'porch', bars: 1, rect: [100, 50, 20, 10] },
      { where: 'loft window', room: 'loft', bars: 1, rect: [300, 0, 40, 40] },
    ],
  };

  it('matches a spot by its room (room, else where) and the x span of its rect; y is ignored', () => {
    expect(spotInRoom(area, 'porch', 100)).toBe('porch');
    expect(spotInRoom(area, 'porch', 119)).toBe('porch');
    expect(spotInRoom(area, 'porch', 120)).toBeNull();
    expect(spotInRoom(area, 'loft', 320)).toBe('loft window');
    expect(spotInRoom(area, 'yard', 110)).toBeNull();
    expect(spotInRoom(area, 'roof', 0)).toBeNull();
  });
});
