// What a fight can reach (spec inventory-loot Req 1.5, 1.6, task 15): the hands and the containers flagged `quick` (the
// belt); the backpack and the pockets need the bag opened, so a fight can't use what is in them. A game without the grid
// inventory reaches every carried unit. Pure reads, and one write: using up units from the reach.
import type { KitData } from '../data/types.ts';
import type { RunState } from '../run/state.ts';
import { bagConfig } from './grid.ts';

/** The container ids a fight reaches: the hands, then the quick ones, in data order. */
export function fightContainers(data: KitData): string[] | null {
  const bag = bagConfig(data);
  if (!bag) return null;
  return [...bag.containers.filter((c) => c.hand === true), ...bag.containers.filter((c) => c.quick === true && c.hand !== true)].map((c) => c.id);
}

/** How many of an item a fight can use now. */
export function inFightReach(state: RunState, data: KitData, itemId: string): number {
  const reach = fightContainers(data);
  if (!reach) return state.inventory[itemId] ?? 0;
  return state.bag.filter((p) => p.item === itemId && reach.includes(p.c)).length;
}

/**
 * Uses up `n` units of an item from the fight's reach: their placements leave the hands and the belt (so the bag does
 * not lose a backpack unit instead) and the count drops.
 */
export function useFromReach(state: RunState, data: KitData, itemId: string, n: number): void {
  const reach = fightContainers(data);
  let left = n;
  if (reach) {
    for (const c of reach) {
      for (let i = state.bag.length - 1; i >= 0 && left > 0; i--) {
        const p = state.bag[i];
        if (p && p.item === itemId && p.c === c) {
          state.bag.splice(i, 1);
          left--;
        }
      }
    }
  }
  state.inventory[itemId] = Math.max(0, (state.inventory[itemId] ?? 0) - n);
}
