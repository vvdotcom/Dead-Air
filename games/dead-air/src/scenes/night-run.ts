// The run every night scene shares (spec van-hq D1, night-loop Req 1.1): one kit run on the live clock, handed from
// Dusk to Drive to the Area and the Sale in `init` data. The Area's quick start builds one with its setup Commands; a
// loaded tape (spec save-load) resumes one from its saved state.
import type { Command, RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { gameContext } from '../data/game-data.ts';
import { LiveRun } from './live-run.ts';
import { camcorderConfig } from './sandbox-data.ts';

/** What a night scene is started with. */
export interface NightInit {
  run?: LiveRun | null;
  /** Dusk only: the run was just loaded from a tape (no autosave over it). */
  loaded?: boolean;
}

const config = (setup: readonly Command[]) => ({
  seed: gameData.explore.start.seed,
  heldFraction: camcorderConfig.recordHeldFraction,
  lightFraction: gameData.explore.cameraLight.heldFraction,
  setup,
});

/** A new run from `explore.start.seed` (phase dusk), after the setup Commands. */
export function newNightRun(setup: readonly Command[] = []): LiveRun {
  return new LiveRun(gameContext(), config(setup));
}

/** A run resumed from a saved state (spec save-load). */
export function resumedRun(state: RunState, playSeconds: number): LiveRun {
  return new LiveRun(gameContext(), config([]), { state, playSeconds });
}
