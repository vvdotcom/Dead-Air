import { describe, expect, it } from 'vitest';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { withBag } from '../__fixtures__/bag.ts';
import { mulberry32 } from '../core/rng.ts';
import { bagGrid, firstFit, fits, footprint, loadOf, placementAt, shapeOf, shapesOf, type Stowed } from './grid.ts';
import { rollLoot } from './loot.ts';

const ctx = fixtureCtx(withBag);
const bag = ctx.data.items.bag!;
const shapes = shapesOf(ctx.data);
const item = (id: string) => ctx.data.items.items.find((i) => i.id === id)!;
const pack = bagGrid(bag, 'pack')!;

describe('inventory/grid', () => {
  it('turns shapes and finds footprints', () => {
    expect(shapeOf(item('crowbar'), false)).toEqual([1, 3]);
    expect(shapeOf(item('crowbar'), true)).toEqual([3, 1]);
    expect(footprint({ item: 'knife', c: 'pack', x: 0, y: 0, rot: true }, shapes)).toEqual([2, 1]);
  });

  it('fits inside the grid and around other items; a crowbar fits the 3x2 pack only turned', () => {
    expect(fits([], pack, item('crowbar'), 0, 0, false, shapes)).toBe(false);
    expect(fits([], pack, item('crowbar'), 0, 0, true, shapes)).toBe(true);
    expect(firstFit([], pack, item('crowbar'), shapes)).toEqual({ x: 0, y: 0, rot: true });
    const list: Stowed[] = [{ item: 'crowbar', c: 'pack', x: 0, y: 0, rot: true }];
    expect(fits(list, pack, item('knife'), 0, 0, true, shapes)).toBe(false);
    expect(firstFit(list, pack, item('knife'), shapes)).toEqual({ x: 0, y: 1, rot: true });
    expect(placementAt(list, 'pack', 2, 0, shapes)?.item).toBe('crowbar');
    expect(placementAt(list, 'pack', 2, 1, shapes)).toBeNull();
    // Moving a unit within its own container ignores itself.
    expect(fits(list, pack, item('crowbar'), 0, 1, true, shapes, list[0]!)).toBe(true);
  });

  it('a hand holds any one item; a pocket only 1x1 items', () => {
    const hand = bagGrid(bag, 'left-hand')!;
    expect(fits([], hand, item('crowbar'), 0, 0, false, shapes)).toBe(true);
    expect(fits([{ item: 'flare', c: 'left-hand', x: 0, y: 0, rot: false }], hand, item('knife'), 0, 0, false, shapes)).toBe(false);
    const pocket = bagGrid(bag, 'pocket')!;
    expect(fits([], pocket, item('knife'), 0, 0, true, shapes)).toBe(false);
    expect(fits([], pocket, item('flare'), 1, 0, false, shapes)).toBe(true);
  });

  it('load: light, heavy over the limit, full at the max', () => {
    expect(loadOf(3, bag)).toBe('light');
    expect(loadOf(3.1, bag)).toBe('heavy');
    expect(loadOf(5, bag)).toBe('full');
  });
});

describe('inventory/loot', () => {
  it('drops the fixed items and rolls by weight, the same for the same RNG state, with the odds', () => {
    const table = ctx.data.items.loot!.tables['chest']!;
    const a = rollLoot(mulberry32, 7, table);
    expect(a).toEqual(rollLoot(mulberry32, 7, table));
    expect(a.items[0]).toBe('crowbar');
    expect(a.odds).toHaveLength(2);
    for (const o of a.odds) expect(o).toMatch(/^(flare|nothing) \(1 in 2\)$/);
    expect(a.rngState).not.toBe(7);
    // Over many seeds both entries come up.
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) for (const o of rollLoot(mulberry32, s, table).odds) seen.add(o.split(' ')[0]!);
    expect([...seen].sort()).toEqual(['flare', 'nothing']);
  });
});
