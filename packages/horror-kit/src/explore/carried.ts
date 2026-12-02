// The carried list (spec exploration D11): what the player has on them, one entry per item with a count, in the items
// file's order. The van grid (row 8) uses the same entries (they carry the item's slots).
import type { KitData } from '../data/types.ts';
import type { RunState } from '../run/state.ts';

export interface CarriedEntry {
  itemId: string;
  name: string;
  icon: string;
  slots: readonly [number, number];
  count: number;
  fixed: boolean;
}

/** Fills `out` (cleared first) with the carried items and returns it. */
export function carriedList(state: RunState, data: KitData, out: CarriedEntry[] = []): CarriedEntry[] {
  out.length = 0;
  for (const item of data.items.items) {
    const count = state.inventory[item.id] ?? 0;
    if (count <= 0) continue;
    out.push({ itemId: item.id, name: item.name, icon: item.icon, slots: item.slots, count, fixed: item.fixed === true });
  }
  return out;
}

/** Whether two carried lists show the same thing (the scene redraws its strip only on a change). */
export function sameCarried(a: readonly CarriedEntry[], b: readonly CarriedEntry[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const p = a[i] as CarriedEntry;
    const q = b[i] as CarriedEntry;
    if (p.itemId !== q.itemId || p.count !== q.count) return false;
  }
  return true;
}
