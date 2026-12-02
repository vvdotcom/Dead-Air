// Installed upgrades and the effects the kit reads from them.
import { srcOf } from '../core/log.ts';
import type { KitData, Upgrade } from '../data/types.ts';
import { homeDiscount, homeEffects } from '../home/home.ts';
import { changeMeter } from '../meters/meters.ts';
import type { Log, RunContext, RunState } from '../run/state.ts';

export function installedUpgrades(state: RunState, data: KitData): Upgrade[] {
  return data.upgrades.upgrades.filter((u) => state.upgrades.includes(u.id));
}

/** True when any installed upgrade has this effect key set to a truthy value. */
export function hasEffect(state: RunState, data: KitData, key: string): boolean {
  return installedUpgrades(state, data).some((u) => Boolean(u.effect[key]));
}

/** The largest numeric value of an effect key among installed upgrades, or null. */
export function effectValue(state: RunState, data: KitData, key: string): { value: number; upgradeId: string } | null {
  let best: { value: number; upgradeId: string } | null = null;
  for (const u of installedUpgrades(state, data)) {
    const v = u.effect[key];
    if (typeof v === 'number' && (best === null || v > best.value)) best = { value: v, upgradeId: u.id };
  }
  return best;
}

export function upgradeIndex(data: KitData, id: string): number {
  return data.upgrades.upgrades.findIndex((u) => u.id === id);
}

/** Effect keys the kit acts on; the rest are stored and shown only (Req 6.14). */
export const READ_EFFECTS: readonly string[] = ['signalAtVan', 'disablesTrimAndBurn', 'sellLiveFullPrice'];

export function buyUpgrade(state: RunState, id: string, ctx: RunContext, log: Log): string | null {
  const i = upgradeIndex(ctx.data, id);
  const up = ctx.data.upgrades.upgrades[i];
  if (!up) return `unknown upgrade "${id}"`;
  if (state.upgrades.includes(id)) return `${up.name} is already installed`;
  if (state.upgradesBoughtTonight >= ctx.data.upgrades.perDusk) return `only ${ctx.data.upgrades.perDusk} upgrade per dusk`;
  // The house's workbench takes a share off (spec home-base, effect upgradeDiscount).
  const off = homeDiscount(state, ctx.data);
  const cost = Math.round(up.price * 100 * (1 - off / 100));
  if (state.meters.cash < cost) return `not enough cash: $${(state.meters.cash / 100).toFixed(2)} for $${(cost / 100).toFixed(2)}`;
  changeMeter(state, 'cash', -cost, [srcOf('upgrades', 'upgrades', i, 'price'), ...(off > 0 ? homeEffects(state, ctx.data).sources.upgradeDiscount : [])], `install ${up.id}${off > 0 ? ` (${off}% off)` : ''}`, ctx, log);
  state.upgrades.push(id);
  state.upgradesBoughtTonight += 1;
  const shown = Object.keys(up.effect).filter((k) => !READ_EFFECTS.includes(k));
  log('info', `${up.name} installed${shown.length > 0 ? ` (shown only: ${shown.join(', ')})` : ''}`, { upgrade: id }, [srcOf('upgrades', 'perDusk')]);
  return null;
}
