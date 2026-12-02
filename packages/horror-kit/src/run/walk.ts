// Shared time costs: walking a number of real seconds, and spending game minutes.
import { srcOf } from '../core/log.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { advance, type Activity, type AdvanceResult } from '../meters/time.ts';
import { areaIndex, callArea, parkingSpot } from './lookup.ts';
import type { Log, RunContext, RunState } from './state.ts';

/** Walks `seconds` real seconds (one step each) with walking noise. */
export function walkSeconds(state: RunState, seconds: number, reason: string, src: string[], ctx: RunContext, log: Log): AdvanceResult {
  return advance(state, { steps: seconds, activity: 'walk', reason, src }, ctx, log);
}

/** Source of the current parking spot's walkSeconds. */
export function parkingSrc(state: RunState, ctx: RunContext): string[] {
  const area = callArea(state, ctx.data);
  const i = area?.parking?.findIndex((p) => p.id === state.parking) ?? -1;
  return area && i >= 0 ? [srcOf('area', 'areas', areaIndex(ctx.data, area.id), 'parking', i, 'walkSeconds')] : [];
}

/** Walks between the van and the area (the parking spot's walkSeconds). */
export function walkParking(state: RunState, reason: string, ctx: RunContext, log: Log): AdvanceResult {
  const spot = parkingSpot(state, ctx.data);
  return walkSeconds(state, spot?.walkSeconds ?? 0, reason, parkingSrc(state, ctx), ctx, log);
}

/** Steps for a cost in game minutes, or the refusal reason. */
export function minutesToSteps(state: RunState, minutes: number, ctx: RunContext, allowZero = false): number | string {
  const steps = stepsForMinutes(ctx.data.game, minutes);
  const rate = ctx.data.game.clock.gameSecondsPerRealSecond;
  if (steps === null) return `minutes must be a whole number of steps (1 step = ${rate} game seconds)`;
  if (steps === 0 && !allowZero) return 'minutes must be more than 0';
  return steps;
}

/** Spends game minutes with an activity. */
export function spendMinutes(
  state: RunState,
  steps: number,
  activity: Activity,
  reason: string,
  src: string[],
  ctx: RunContext,
  log: Log,
  totals?: Partial<Record<'tape' | 'battery' | 'gas', number>>,
): AdvanceResult {
  return advance(state, totals ? { steps, activity, reason, src, totals } : { steps, activity, reason, src }, ctx, log);
}
