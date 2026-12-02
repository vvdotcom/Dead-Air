// The van: idle to charge, swap pack or cassette, walk back into the area, or end the night and sell.
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { advance } from '../meters/time.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { liveTick } from './live-record.ts';
import { entityById, parkingSpot } from './lookup.ts';
import { openStandoffIn, tonightOf } from './standoff.ts';
import { minutesToSteps, walkParking } from './walk.ts';

export const vanHandlers: Handlers = {
  walkToArea(state, _cmd, ctx, log) {
    if (state.call === null || state.areas[state.call] !== 'open') return 'the area is finished for tonight';
    // The walk back from the van is area time (spec exploration Req 3.5).
    enterPhase(state, 'area', ctx, log);
    walkParking(state, 'walk back to the area', ctx, log);
    return null;
  },

  idle(state, cmd, ctx, log) {
    const steps = minutesToSteps(state, cmd.minutes, ctx);
    if (typeof steps === 'string') return steps;
    const g = ctx.data.game;
    advance(
      state,
      {
        steps,
        activity: 'idle',
        totals: { battery: tidy((g.van.idleChargePer10Min * cmd.minutes) / 10), gas: -tidy((g.meters.gas.idlePer10Min * cmd.minutes) / 10) },
        reason: `idle ${cmd.minutes} min`,
        src: [srcOf('game', 'van', 'idleChargePer10Min'), srcOf('game', 'meters', 'gas', 'idlePer10Min')],
      },
      ctx,
      log,
    );
    return null;
  },

  swapBattery(state, _cmd, _ctx, log) {
    let best = -1;
    state.packs.forEach((charge, i) => {
      if (i === state.activePack) return;
      if (best === -1 || charge > (state.packs[best] ?? 0)) best = i;
    });
    if (best === -1) return 'no other battery pack';
    const from = state.activePack;
    state.activePack = best;
    log('info', `battery pack ${best + 1} into the camera (${state.packs[best] ?? 0}%)`, { from, to: best, charge: state.packs[best] ?? 0 });
    return null;
  },

  swapCassette(state, _cmd, _ctx, log) {
    let best: { id: string; minutesLeft: number } | null = null;
    for (const c of state.cassettes) {
      if (c.id === state.activeCassette) continue;
      if (best === null || c.minutesLeft > best.minutesLeft) best = c;
    }
    if (best === null) return 'no other cassette';
    const from = state.activeCassette;
    state.activeCassette = best.id;
    log('info', `${best.id} into the camera (${best.minutesLeft} min left)`, { from, to: best.id, minutesLeft: best.minutesLeft });
    return null;
  },

  tick(state, cmd, ctx, log) {
    return liveTick(state, cmd, ctx, log);
  },

  vanVisit(state, _cmd, ctx, log) {
    const spot = parkingSpot(state, ctx.data);
    const entity = spot?.vanVisits ? entityById(ctx.data, spot.vanVisits) : undefined;
    if (!spot || !entity) return `nothing visits the van at this spot (${spot?.vanVisits ?? 'none'})`;
    if (state.lesser.tonight[entity.id]?.vanVisited) return `${entity.name} already came to the van tonight`;
    const reason = openStandoffIn(state, entity.id, 'van', 'van', ctx, log);
    if (reason !== null) return reason;
    tonightOf(state, entity.id).vanVisited = true;
    log('info', `van visit: ${entity.name} at the van`, { entity: entity.id, spot: spot.id });
    return null;
  },

  endNight(state, _cmd, ctx, log) {
    log('info', 'night ended from the van');
    enterPhase(state, 'sell', ctx, log);
    return null;
  },
};
