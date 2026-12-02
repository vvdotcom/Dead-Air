// Test helpers: a RunContext on the fixture game, and a few command shortcuts.
import { intBelow, mulberry32 } from '../core/rng.ts';
import type { KitData } from '../data/types.ts';
import type { Command } from '../run/commands.ts';
import { dispatch, newRun } from '../run/run.ts';
import type { Run, RunContext } from '../run/state.ts';
import { fixtureData, fixtureShop } from './kit-data.ts';

/** Turns road events on in the fixture (it draws none by default). */
export function roadEvents(n: number): (d: KitData) => void {
  return (d) => {
    const road = d.area.areas.find((a) => a.eventsPerDrive !== undefined);
    if (road) road.eventsPerDrive = n;
  };
}

/** An RNG state whose next roll on `odds` gives the wanted result (for forcing a road outcome in tests). */
export function rngStateFor(odds: number, success: boolean): number {
  for (let s = 0; s < 10000; s++) {
    const r = intBelow(mulberry32, s, 100);
    if (r.value < odds === success) return s;
  }
  throw new Error('no RNG state found');
}

export function fixtureCtx(mutate?: (d: KitData) => void): RunContext {
  const data = fixtureData();
  mutate?.(data);
  return { data, shop: fixtureShop, rng: mulberry32 };
}

export function play(ctx: RunContext, cmds: readonly Command[], seed = 1): Run {
  let run = newRun(seed, ctx);
  for (const c of cmds) run = dispatch(run, c, ctx);
  return run;
}

/** One quiet night at an area: call, arrive, park at the first spot, go back to the van, end, sell phase, dawn. */
export function quietNight(areaId: string, spotId: string): Command[] {
  return [
    { type: 'pickCall', areaId },
    { type: 'arrive' },
    { type: 'park', spotId },
    { type: 'walkToVan' },
    { type: 'endNight' },
    { type: 'goToDawn' },
  ];
}
