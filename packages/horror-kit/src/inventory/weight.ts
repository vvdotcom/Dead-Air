// Weight rules in the run (spec inventory-loot Req 3.2, 3.3, task 13): one max for every arrival, and no running
// while heavy. Pure reads of the run's bag; the handlers call them.
import type { KitData } from '../data/types.ts';
import type { RunState } from '../run/state.ts';
import { bagConfig, carriedKg, loadOf, overMax } from './grid.ts';

/** Whether `qty` more of an item can be carried now (the one max rule, `overMax`); null when it can, else why not. */
export function weightAllows(state: RunState, itemId: string, qty: number, data: KitData): string | null {
  const bag = bagConfig(data);
  const item = data.items.items.find((i) => i.id === itemId);
  if (!bag || !item || item.fixed === true) return null;
  return overMax(carriedKg(state.bag, data, bag), (item.weight ?? 0) * qty, bag);
}

/** Running is allowed only while the load is light: heavy or full, you walk. */
export function canRun(state: RunState, data: KitData): boolean {
  const bag = bagConfig(data);
  return !bag || loadOf(carriedKg(state.bag, data, bag), bag) === 'light';
}
