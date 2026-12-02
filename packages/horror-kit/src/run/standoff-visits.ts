// Van visits (spec standoff, Req 6.3): which lesser horror comes to the van now, if any.
import type { KitData } from '../data/types.ts';
import { entityById, parkingSpot } from './lookup.ts';
import type { RunState } from './state.ts';

/**
 * The lesser horror due at the van: the parking spot's `vanVisits` names a lesser horror with a standoff block, its
 * standoff isn't over tonight (gone, inside), and it hasn't visited the van tonight. Once per night (DRAFT, Q6).
 */
export function vanVisitDue(state: RunState, data: KitData): string | null {
  if (state.phase !== 'van' || state.pendingStandoff !== null) return null;
  const id = parkingSpot(state, data)?.vanVisits;
  const entity = typeof id === 'string' ? entityById(data, id) : undefined;
  if (!entity || entity.kind !== 'lesser' || !entity.standoff) return null;
  const t = state.lesser.tonight[entity.id];
  if (t && (t.vanVisited || t.outcome === 'gone' || t.outcome === 'inside')) return null;
  return entity.id;
}
