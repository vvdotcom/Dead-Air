// Debug Commands (Req 10.5, 10.6): jump to a phase, grant an item, make a rider leave.
// They are Commands like any other, so they are logged, recorded and replayed.
import { addItem } from '../economy/shop.ts';
import { weightAllows } from '../inventory/weight.ts';
import { changeMeter } from '../meters/meters.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { openCalls } from './lookup.ts';
import { riderLeaves } from './riders.ts';
import { closeStandoff } from './standoff.ts';
import type { Phase } from './state.ts';

const NEEDS_CALL: readonly Phase[] = ['drive', 'park', 'area', 'van', 'confrontation', 'sell'];
const NEEDS_PARKING: readonly Phase[] = ['area', 'van', 'confrontation', 'sell'];

export const debugHandlers: Handlers = {
  debugJump(state, cmd, ctx, log) {
    const data = ctx.data;
    const filled: string[] = [];
    if (NEEDS_CALL.includes(cmd.phase) && state.call === null) {
      const area = openCalls(state, data)[0] ?? data.area.areas.find((a) => a.call !== undefined);
      if (!area) return 'no area with a call in the data';
      state.call = area.id;
      filled.push(`call ${area.id}`);
    }
    if (NEEDS_CALL.includes(cmd.phase) && state.clockSec === null) {
      state.clockSec = 0;
      filled.push('clock started');
    }
    if (NEEDS_PARKING.includes(cmd.phase) && state.parking === null) {
      const spot = data.area.areas.find((a) => a.id === state.call)?.parking?.[0];
      if (spot) {
        state.parking = spot.id;
        filled.push(`parked ${spot.id}`);
      }
    }
    if (cmd.phase === 'confrontation' && !state.chainComplete) {
      state.chainComplete = true;
      filled.push('chain complete');
    }
    if (state.pendingStandoff) {
      closeStandoff(state, null, ctx, log);
      filled.push('standoff closed');
    }
    log('info', `debug jump to ${cmd.phase}${filled.length > 0 ? ` (${filled.join(', ')})` : ''}`, { phase: cmd.phase, filled: filled.join(', ') });
    enterPhase(state, cmd.phase, ctx, log, { debug: true });
    return null;
  },

  debugGrantItem(state, cmd, ctx, log) {
    // A debug grant may go over the max (spec inventory-loot task 13); the log says so.
    const heavy = Number.isInteger(cmd.qty) && cmd.qty >= 1 ? weightAllows(state, cmd.itemId, cmd.qty, ctx.data) : null;
    const why = addItem(state, cmd.itemId, cmd.qty, ctx, log, 'granted (debug)');
    if (why === null && heavy !== null) log('info', `debug grant over the max (${heavy})`, { item: cmd.itemId, overMax: true });
    return why;
  },

  debugMeter(state, cmd, ctx, log) {
    // A normal meter change: clamped, logged, thresholds and halts fire (camcorder-view Req 8.4).
    changeMeter(state, cmd.meter, cmd.amount, ['debug'], 'debug', ctx, log);
    return null;
  },
  debugRiderLeaves(state, cmd, ctx, log) {
    const rider = ctx.data.riders.riders.find((r) => r.id === cmd.riderId);
    if (!rider) return `unknown rider "${cmd.riderId}"`;
    if (state.rider?.id !== rider.id) return `${rider.name} is not riding tonight`;
    riderLeaves(state, rider.id, `debug: ${rider.leavesIf}`, log);
    return null;
  },
};
