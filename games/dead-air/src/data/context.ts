// Builds the kit RunContext for NIGHT STRINGER from validated data.
import { mulberry32, type KitData, type RunContext } from 'horror-kit';
import { shopBindings } from './shop-bindings.ts';

export function buildContext(data: KitData): RunContext {
  return { data, shop: shopBindings, rng: mulberry32 };
}
