// Game-side cross-file checks: the shop bindings point at real items, and item prices agree with the shop.
// Type-only imports, so Node can run it as is.
import type { DataError, KitData, ShopBindings } from 'horror-kit';

export function crossCheck(data: KitData, bindings: ShopBindings, economyFile: string, itemsFile: string): DataError[] {
  const errors: DataError[] = [];
  const items = new Map(data.items.items.map((i) => [i.id, i]));

  for (const [key, price] of Object.entries(data.economy.shop)) {
    const binding = bindings[key];
    if (!binding) {
      errors.push({ file: economyFile, pointer: `/shop/${key}`, message: `shop key "${key}" has no binding in shop-bindings.ts` });
      continue;
    }
    if ('item' in binding) {
      const item = items.get(binding.item);
      if (!item) {
        errors.push({ file: economyFile, pointer: `/shop/${key}`, message: `shop key "${key}" is bound to unknown item "${binding.item}"` });
      } else if (item.price !== undefined && item.price !== price) {
        const index = data.items.items.indexOf(item);
        errors.push({
          file: itemsFile,
          pointer: `/items/${index}/price`,
          message: `price ${item.price} differs from ${economyFile} shop.${key} (${price})`,
        });
      }
    }
  }
  for (const key of Object.keys(bindings)) {
    if (!(key in data.economy.shop)) {
      errors.push({ file: economyFile, pointer: '/shop', message: `shop-bindings.ts binds "${key}", which is not in the shop` });
    }
  }
  return errors;
}
