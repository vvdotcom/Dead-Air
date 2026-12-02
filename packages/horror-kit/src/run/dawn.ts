// Sell -> Dawn -> next Dusk (or the ending after the last night).
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';

export const dawnHandlers: Handlers = {
  goToDawn(state, _cmd, ctx, log) {
    enterPhase(state, 'dawn', ctx, log);
    return null;
  },

  nextNight(state, _cmd, ctx, log) {
    if (state.night >= ctx.data.game.nights) {
      enterPhase(state, 'ended', ctx, log);
      return null;
    }
    state.night += 1;
    enterPhase(state, 'dusk', ctx, log);
    return null;
  },
};
