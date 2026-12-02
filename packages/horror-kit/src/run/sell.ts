// Van and Sell: trim, burn, sell by phone, and the drive to the highway when there is no signal.
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { advance } from '../meters/time.ts';
import { burnClip, trimClip } from '../economy/clips.ts';
import { sell } from '../economy/sales.ts';
import type { Handlers } from './handler.ts';
import { minutesToSteps } from './walk.ts';

export const sellHandlers: Handlers = {
  trim: (state, cmd, ctx, log) => trimClip(state, cmd.clipId, ctx, log),
  burn: (state, cmd, ctx, log) => burnClip(state, cmd.clipId, ctx, log),
  sell: (state, cmd, ctx, log) => sell(state, cmd.clipId, cmd.buyerId, ctx, log),

  driveToHighway(state, _cmd, ctx, log) {
    if (state.location.kind === 'highway') return 'already at the highway';
    const g = ctx.data.game;
    const steps = minutesToSteps(state, g.signal.highwayDetour.minutes, ctx, true);
    if (typeof steps === 'string') return steps;
    advance(
      state,
      {
        steps,
        activity: 'drive',
        totals: { gas: -tidy(g.signal.highwayDetour.miles * g.meters.gas.drivePerMile) },
        reason: 'drive to the highway and back',
        src: [srcOf('game', 'signal', 'highwayDetour'), srcOf('game', 'meters', 'gas', 'drivePerMile')],
      },
      ctx,
      log,
    );
    if (state.halt === null || state.halt === 'deadline') {
      state.location = { kind: 'highway', spot: null };
      log('info', 'at the highway: selling from here until you leave the van', { bars: g.signal.bars.highway }, [srcOf('game', 'signal', 'bars', 'highway')]);
    }
    return null;
  },
};
