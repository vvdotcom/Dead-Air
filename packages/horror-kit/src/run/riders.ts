// Ride-alongs: one per night, patience per night, and whether one rider stayed every night.
import type { KitData } from '../data/types.ts';
import type { Log, RunState } from './state.ts';

/** True when the same rider rode on every night of the run and never left. */
export function riderStayedAllNights(state: RunState, data: KitData): boolean {
  const history = state.riderHistory;
  if (history.length < data.game.nights) return false;
  const first = history[0];
  if (first === null || first === undefined) return false;
  return history.slice(0, data.game.nights).every((id) => id === first) && !state.ridersLeft.includes(first);
}

/** The rider leaves for good (if riding now, the seat is empty for the rest of the night). */
export function riderLeaves(state: RunState, riderId: string, why: string, log: Log): void {
  if (!state.ridersLeft.includes(riderId)) state.ridersLeft.push(riderId);
  if (state.rider?.id === riderId) state.rider = null;
  log('info', `${riderId} leaves for good (${why})`, { rider: riderId, why });
}
