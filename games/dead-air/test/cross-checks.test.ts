import { beforeAll, describe, expect, it } from 'vitest';
import type { KitData } from 'horror-kit';
import { crossCheck } from '../src/data/cross-checks.ts';
import { shopBindings } from '../src/data/shop-bindings.ts';
import { realContext } from './helpers.ts';

let data: KitData;
beforeAll(async () => {
  data = (await realContext()).data;
});

const copy = (): KitData => JSON.parse(JSON.stringify(data)) as KitData;

describe('crossCheck (shop bindings and prices)', () => {
  it('passes the real data', () => {
    expect(crossCheck(data, shopBindings, 'economy.json', 'items.json')).toEqual([]);
  });

  it('flags an item price that differs from the shop price', () => {
    const d = copy();
    const coffee = d.items.items.find((i) => i.id === 'coffee');
    if (coffee) coffee.price = 2;
    const errors = crossCheck(d, shopBindings, 'economy.json', 'items.json');
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ file: 'items.json', message: 'price 2 differs from economy.json shop.coffee (1)' });
  });

  it('flags a shop key with no binding, and a binding with no shop key', () => {
    const d = copy();
    d.economy.shop['batteries'] = 9;
    const { salt: _salt, ...rest } = shopBindings;
    const errors = crossCheck(d, rest, 'economy.json', 'items.json').map((e) => e.message);
    expect(errors).toContain('shop key "batteries" has no binding in shop-bindings.ts');
    expect(errors).toContain('shop key "salt" has no binding in shop-bindings.ts');
    expect(crossCheck(data, { ...shopBindings, caviar: { item: 'caviar' } }, 'economy.json', 'items.json').map((e) => e.message)).toContain(
      'shop-bindings.ts binds "caviar", which is not in the shop',
    );
  });

  it('flags a binding to an unknown item', () => {
    const errors = crossCheck(data, { ...shopBindings, coffee: { item: 'espresso' } }, 'economy.json', 'items.json');
    expect(errors[0]?.message).toBe('shop key "coffee" is bound to unknown item "espresso"');
  });
});
