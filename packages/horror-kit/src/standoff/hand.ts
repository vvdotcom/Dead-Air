// The hand (spec standoff, Req 3.1): the standoff actions in data order; ITEM only while a standoff item is carried
// (one card, one item at a time, design D20), RIDE-ALONG only while a rider with patience and a standoff skill rides.
import type { StandoffAction } from '../data/standoff-types.ts';
import { planAction } from './plan.ts';
import type { OpenStandoff, Plan, StandoffEnv, Wallet } from './types.ts';

export interface Card {
  action: StandoffAction;
  /** The action's index in `standoff.json` actions. */
  index: number;
  /** The carried standoff items (per-item cards only), in items.json order. */
  items: string[];
  /** The item the card shows, or null. */
  item: string | null;
  plan: Plan;
}

/** Carried items with a standoff block, in items.json order. */
export function standoffItems(env: StandoffEnv, w: Wallet): string[] {
  return env.items.filter((i) => i.standoff !== undefined && (w.inventory[i.id] ?? 0) > 0).map((i) => i.id);
}

/** Is the rider able to help (present, patience left, a standoff skill)? */
export function riderCanHelp(env: StandoffEnv, w: Wallet): boolean {
  if (!w.rider || w.rider.patience <= 0) return false;
  const id = w.rider.id;
  return env.riders.some((r) => r.id === id && r.skill.standoff !== undefined);
}

/** The cards; `itemChoice` picks the item the ITEM card shows (the first carried one if absent or not carried). */
export function handOf(s: OpenStandoff, env: StandoffEnv, w: Wallet, itemChoice: string | null = null): Card[] {
  const cards: Card[] = [];
  const items = standoffItems(env, w);
  env.rules.actions.forEach((action, index) => {
    if (action.effect === 'per-item') {
      if (items.length === 0) return;
      const item = itemChoice !== null && items.includes(itemChoice) ? itemChoice : (items[0] ?? null);
      cards.push({ action, index, items, item, plan: planAction(s, env, w, action.id, item) });
      return;
    }
    if (action.effect === 'per-rider' && !riderCanHelp(env, w)) return;
    cards.push({ action, index, items: [], item: null, plan: planAction(s, env, w, action.id) });
  });
  return cards;
}
