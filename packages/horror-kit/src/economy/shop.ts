// The dusk shop (Req 6.12, 6.13): buy through the game's shop bindings; refuse without cash or tank room.
import { srcOf } from '../core/log.ts';
import type { ShopBinding } from '../data/types.ts';
import { meterBounds } from '../meters/bounds.ts';
import { changeMeter } from '../meters/meters.ts';
import { weightAllows } from '../inventory/weight.ts';
import type { Log, RunContext, RunState } from '../run/state.ts';

/** The binding that says what an item becomes (battery pack, cassette), if any. */
export function bindingForItem(ctx: RunContext, itemId: string): ShopBinding | undefined {
  return Object.values(ctx.shop).find((b) => 'item' in b && b.item === itemId);
}

/** Adds items to the run: packs and cassettes go to the camera gear, anything else to the inventory. */
export function addItem(state: RunState, itemId: string, qty: number, ctx: RunContext, log: Log, why: string): string | null {
  const index = ctx.data.items.items.findIndex((i) => i.id === itemId);
  const item = ctx.data.items.items[index];
  if (!item) return `unknown item "${itemId}"`;
  if (!Number.isInteger(qty) || qty < 1) return 'quantity must be a whole number of at least 1';
  const binding = bindingForItem(ctx, itemId);
  const becomes = binding && 'item' in binding ? binding.becomes : undefined;
  if (becomes === 'pack') {
    const use = typeof item.use === 'object' ? item.use['battery'] : undefined;
    const charge = typeof use === 'number' ? use : (meterBounds(ctx.data).battery.max ?? 0);
    for (let n = 0; n < qty; n++) state.packs.push(charge);
    if (state.activePack === null) state.activePack = state.packs.length - qty;
    log('info', `${why}: ${qty} battery pack(s) at ${charge}%`, { item: itemId, qty, charge }, typeof use === 'number' ? [srcOf('items', 'items', index, 'use', 'battery')] : []);
  } else if (becomes === 'cassette') {
    const minutes = ctx.data.game.start.cassetteMinutes;
    for (let n = 0; n < qty; n++) {
      const id = `cassette-${state.nextCassetteNo}`;
      state.nextCassetteNo += 1;
      state.cassettes.push({ id, minutesLeft: minutes });
      if (state.activeCassette === null) state.activeCassette = id;
    }
    log('info', `${why}: ${qty} blank cassette(s) of ${minutes} min`, { item: itemId, qty, minutes }, [srcOf('game', 'start', 'cassetteMinutes')]);
  } else {
    state.inventory[itemId] = (state.inventory[itemId] ?? 0) + qty;
    log('info', `${why}: ${qty} × ${item.name} (now ${state.inventory[itemId]})`, { item: itemId, qty, total: state.inventory[itemId] ?? 0 });
  }
  return null;
}

export function purchase(state: RunState, key: string, qty: number, ctx: RunContext, log: Log): string | null {
  const binding = ctx.shop[key];
  const price = ctx.data.economy.shop[key];
  if (!binding || price === undefined) return `the shop has no "${key}"`;
  if (!Number.isInteger(qty) || qty < 1) return 'quantity must be a whole number of at least 1';
  const cost = Math.round(price * qty * 100);
  if (state.meters.cash < cost) return `not enough cash: $${(state.meters.cash / 100).toFixed(2)} for $${(cost / 100).toFixed(2)}`;
  if ('meter' in binding) {
    const tank = meterBounds(ctx.data).gas.max ?? Number.POSITIVE_INFINITY;
    if (state.meters.gas + qty > tank) return `the tank holds ${tank} gal (${state.meters.gas} in it)`;
  }
  if ('item' in binding && binding.becomes === undefined) {
    const heavy = weightAllows(state, binding.item, qty, ctx.data);
    if (heavy !== null) return heavy;
  }
  const src = [srcOf('economy', 'shop', key)];
  changeMeter(state, 'cash', -cost, src, `buy ${qty} × ${key}`, ctx, log);
  if ('meter' in binding) {
    changeMeter(state, 'gas', qty, src, `buy ${qty} gal`, ctx, log);
    return null;
  }
  return addItem(state, binding.item, qty, ctx, log, `bought ${key}`);
}
