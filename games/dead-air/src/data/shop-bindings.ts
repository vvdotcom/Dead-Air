// What each `economy.json` shop key buys: the gas meter or an item from `items.json`.
// Prices stay in economy.json; this file only names the targets.
import type { ShopBindings } from 'horror-kit';

export const shopBindings: ShopBindings = {
  fuelPerGallon: { meter: 'gas' },
  cassette: { item: 'cassette', becomes: 'cassette' },
  batteryPack: { item: 'battery-pack', becomes: 'pack' },
  coffee: { item: 'coffee' },
  flare: { item: 'flare' },
  salt: { item: 'salt' },
};
