// Time passes only in whole steps of one real second = gameSecondsPerRealSecond game seconds (Req 4.6–4.8, 4.12).
import { srcOf } from '../core/log.ts';
import { raiseHalt, type Log, type RunContext, type RunState } from '../run/state.ts';
import { tidy, type MeterId } from './bounds.ts';
import { formatClock, latestDeadlineSec, nightEndSec } from './clock.ts';
import { afterChange, applyRaw, logMeter, meterValue, type RawChange } from './meters.ts';
import { recordingCost, tapeConfig } from '../tape/config.ts';
import { powerDrainStep } from '../run/power-drain.ts';

/** What the player does during the steps: sets the per-second rates applied. */
export type Activity = 'passive' | 'walk' | 'record' | 'idle' | 'drive';

export type StopReason = 'clock-end' | 'deadline' | 'battery' | 'tape' | 'gas' | 'halt';

export interface AdvanceSpec {
  steps: number;
  activity: Activity;
  /** Totals spread exactly over the steps (signed): tape minutes, battery, gas. */
  totals?: Partial<Record<'tape' | 'battery' | 'gas', number>>;
  reason: string;
  /** Sources of the totals and of the cost itself. */
  src: string[];
  /** Extra rates added in every step on top of the activity's own (spec exploration D7: gait noise, the camera light). */
  perStep?: readonly PerStep[];
}

export interface PerStep {
  /** noise, battery (spec exploration); nerve and power (spec farmhouse-v2: hiding, lit rooms). */
  meter: 'noise' | 'battery' | 'nerve' | 'power';
  amount: number;
  src: string[];
}

export interface AdvanceResult {
  stepsDone: number;
  stoppedBy: StopReason | null;
}

interface Sum {
  requested: number;
  applied: number;
  before: number;
  clampedBy: 'min' | 'max' | null;
  src: string[];
}

function stopBefore(state: RunState, spec: AdvanceSpec, ctx: RunContext): StopReason | null {
  const clock = state.clockSec ?? 0;
  if (state.phase === 'sell') {
    if (clock >= latestDeadlineSec(ctx.data)) return 'deadline';
  } else if (clock >= nightEndSec(ctx.data.game)) {
    return 'clock-end';
  }
  if (spec.activity === 'record') {
    if (meterValue(state, 'battery') <= 0) return 'battery';
    if (meterValue(state, 'tape') <= 0) return 'tape';
  }
  if ((spec.activity === 'idle' || spec.activity === 'drive') && state.meters.gas <= 0) return 'gas';
  if (state.halt === 'static-max' || state.halt === 'stranded' || state.halt === 'nerve-zero') return 'halt';
  return null;
}

/**
 * Advances time step by step. Each step adds game seconds, applies the activity's per-second rates
 * and the spread totals, then decays noise. Logs one `meter` entry per changed meter and one `time`
 * entry at the end; thresholds are logged at the step where they happen.
 */
export function advance(state: RunState, spec: AdvanceSpec, ctx: RunContext, log: Log): AdvanceResult {
  const g = ctx.data.game;
  const rate = g.clock.gameSecondsPerRealSecond;
  if (state.clockSec === null) state.clockSec = 0;
  const fromSec = state.clockSec;
  const sums = new Map<MeterId, Sum>();
  const add = (meter: MeterId, requested: number, src: string[]): void => {
    if (requested === 0) return;
    const change: RawChange = applyRaw(state, meter, requested, ctx);
    const sum = sums.get(meter) ?? { requested: 0, applied: 0, before: change.before, clampedBy: null, src: [...src] };
    for (const s of src) if (!sum.src.includes(s)) sum.src.push(s);
    sum.requested = tidy(sum.requested + requested);
    sum.applied = tidy(sum.applied + change.applied);
    sum.clampedBy = change.clampedBy ?? sum.clampedBy;
    sums.set(meter, sum);
    afterChange(state, meter, change.before, change.after, ctx, log);
  };

  // One step of recording costs what the tape recorder charges for one step of game time (design D5).
  const stepCost = recordingCost(tapeConfig(g), rate);
  let stepsDone = 0;
  let stoppedBy: StopReason | null = null;
  for (let k = 1; k <= spec.steps; k++) {
    stoppedBy = stopBefore(state, spec, ctx);
    if (stoppedBy) break;
    state.clockSec = tidy(state.clockSec + rate);
    if (spec.activity === 'record') {
      add('battery', -stepCost.battery, [srcOf('game', 'meters', 'battery', 'drainPerSecond', 'recording')]);
      add('noise', stepCost.noise, [srcOf('game', 'noise', 'recordPerSecond'), srcOf('game', 'noise', 'decayPerSecond')]);
    } else if (spec.activity === 'walk') {
      add('noise', g.noise.walk, [srcOf('game', 'noise', 'walk'), srcOf('game', 'noise', 'decayPerSecond')]);
    }
    for (const extra of spec.perStep ?? []) add(extra.meter, extra.amount, extra.src);
    // Lit rooms drain the house power in every clock step, wherever the player is (spec farmhouse-v2 Req 6.2).
    const drain = powerDrainStep(state, ctx);
    if (drain) add('power', drain.amount, drain.src);
    for (const [meter, total] of Object.entries(spec.totals ?? {}) as ['tape' | 'battery' | 'gas', number][]) {
      // Differences of rounded cumulative targets: the steps add up to the total exactly.
      add(meter, tidy(tidy((total * k) / spec.steps) - tidy((total * (k - 1)) / spec.steps)), spec.src);
    }
    if (state.meters.noise > 0) add('noise', -Math.min(g.noise.decayPerSecond, state.meters.noise), [srcOf('game', 'noise', 'decayPerSecond')]);
    stepsDone = k;
  }
  // A clock that lands exactly on the end also stops the night (Req 4.12).
  if (stoppedBy === null && spec.steps > 0) {
    if (state.phase !== 'sell' && state.clockSec >= nightEndSec(g)) stoppedBy = 'clock-end';
    else if (state.phase === 'sell' && state.clockSec >= latestDeadlineSec(ctx.data)) stoppedBy = 'deadline';
  }

  for (const [meter, sum] of sums) {
    if (sum.applied === 0 && sum.clampedBy === null) continue;
    logMeter(log, meter, sum.requested, { before: sum.before, after: meterValue(state, meter), applied: sum.applied, clampedBy: sum.clampedBy }, sum.src, spec.reason);
  }
  const gameSeconds = tidy(state.clockSec - fromSec);
  if (spec.steps > 0) {
    log(
      'time',
      `${spec.reason}: ${formatClock(g, fromSec)} -> ${formatClock(g, state.clockSec)} (${stepsDone} of ${spec.steps} steps${stoppedBy ? `, stopped by ${stoppedBy}` : ''})`,
      { fromClock: formatClock(g, fromSec), toClock: formatClock(g, state.clockSec), gameSeconds, steps: stepsDone, stepsPlanned: spec.steps, stoppedBy },
      [srcOf('game', 'clock', 'gameSecondsPerRealSecond'), ...spec.src],
    );
  }
  if (stoppedBy === 'clock-end') raiseHalt(state, 'clock-end');
  if (stoppedBy === 'deadline') raiseHalt(state, 'deadline');
  return { stepsDone, stoppedBy };
}
