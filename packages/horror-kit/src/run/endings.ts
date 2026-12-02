// Picking the ending (Req 8.13–8.14): first match in data order, else the fallback; plus the modifier.
import type { Ending, EndingWhen, KitData } from '../data/types.ts';
import { riderStayedAllNights } from './riders.ts';
import type { RunState } from './state.ts';

export function whenHolds(when: EndingWhen, state: RunState, data: KitData): boolean {
  const s = state.meters.static;
  if (when.rentPaid !== undefined && (state.rentPaid ?? false) !== when.rentPaid) return false;
  if (when.staticAtLeast !== undefined && !(s >= when.staticAtLeast)) return false;
  if (when.staticBelow !== undefined && !(s < when.staticBelow)) return false;
  if (when.banishesAtLeast !== undefined && !(state.banishes >= when.banishesAtLeast)) return false;
  if (when.riderStayedAllNights !== undefined && riderStayedAllNights(state, data) !== when.riderStayedAllNights) return false;
  return true;
}

export function modifierFor(state: RunState, data: KitData): string | null {
  return data.endings.endings.find((e) => e.modifier === true && whenHolds(e.when, state, data))?.id ?? null;
}

export function evaluateEnding(state: RunState, data: KitData): { id: string; modifier: string | null } {
  const main = data.endings.endings.find((e) => e.modifier !== true && e.fallback !== true && whenHolds(e.when, state, data));
  const fallback = data.endings.endings.find((e) => e.fallback === true);
  const id = main?.id ?? fallback?.id ?? 'none';
  return { id, modifier: modifierFor(state, data) };
}

export function endingById(data: KitData, id: string): Ending | undefined {
  return data.endings.endings.find((e) => e.id === id);
}
