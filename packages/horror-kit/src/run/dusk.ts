// Dusk at the motel: pick a ride-along, pick tonight's call (shop and upgrades arrive with the economy).
import { srcOf } from '../core/log.ts';
import { purchase } from '../economy/shop.ts';
import { buyUpgrade } from '../economy/upgrades.ts';
import { leaveHome } from '../home/home.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { areaById, areaIndex, openCalls } from './lookup.ts';

export const duskHandlers: Handlers = {
  pickRider(state, cmd, ctx, log) {
    if (cmd.id === null) {
      state.rider = null;
      log('info', 'no ride-along tonight');
      return null;
    }
    const rider = ctx.data.riders.riders.find((r) => r.id === cmd.id);
    if (!rider) return `unknown rider "${cmd.id}"`;
    if (state.ridersLeft.includes(rider.id)) return `${rider.name} left and won't ride again`;
    // A rider freed from a host is in the party for good (the human, 11 Nov 2026): never picked, always along.
    if (rider.recruitedFrom !== undefined) return (state.recruited ?? []).includes(rider.id) ? `${rider.name} is already with you` : `${rider.name} isn't with you`;
    state.rider = { id: rider.id, patience: ctx.data.riders.patience };
    log('info', `${rider.name} rides along tonight (patience ${ctx.data.riders.patience})`, { rider: rider.id, patience: ctx.data.riders.patience }, [
      srcOf('riders', 'patience'),
    ]);
    return null;
  },

  pickCall(state, cmd, ctx, log) {
    const area = areaById(ctx.data, cmd.areaId);
    if (!area?.call) return `"${cmd.areaId}" is not a call`;
    if (state.areas[area.id] !== 'open') return `${area.name} is ${state.areas[area.id] ?? 'not open'}`;
    leaveHome(state, ctx, log);
    state.call = area.id;
    state.riderHistory[state.night - 1] = state.rider?.id ?? null;
    state.clockSec = 0;
    log('info', `call ${area.call.code}: ${area.call.text}; the clock starts at ${ctx.data.game.clock.start}`, { area: area.id, code: area.call.code }, [
      srcOf('area', 'areas', areaIndex(ctx.data, area.id), 'call'),
      srcOf('game', 'clock', 'start'),
    ]);
    enterPhase(state, 'drive', ctx, log);
    return null;
  },

  buy: (state, cmd, ctx, log) => purchase(state, cmd.key, cmd.qty, ctx, log),
  buyUpgrade: (state, cmd, ctx, log) => buyUpgrade(state, cmd.id, ctx, log),

  skipNight(state, _cmd, ctx, log) {
    if (openCalls(state, ctx.data).length > 0) return 'there are calls left tonight';
    state.riderHistory[state.night - 1] = null;
    log('info', 'no calls left: the night is skipped');
    enterPhase(state, 'dawn', ctx, log);
    return null;
  },
};
