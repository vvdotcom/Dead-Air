// Changing a meter: clamp to its bounds, log exactly one `meter` entry, then thresholds, atMin and halts.
import { srcOf } from '../core/log.ts';
import { raiseHalt, type Log, type RunContext, type RunState } from '../run/state.ts';
import { boundsSrc, clamp, meterBounds, tidy, type MeterId } from './bounds.ts';

/** Current value of a meter (battery and tape read the camera's pack and cassette; 0 without one). */
export function meterValue(state: RunState, meter: MeterId): number {
  switch (meter) {
    case 'battery':
      return state.activePack === null ? 0 : (state.packs[state.activePack] ?? 0);
    case 'tape': {
      const c = state.cassettes.find((x) => x.id === state.activeCassette);
      return c ? c.minutesLeft : 0;
    }
    default:
      return state.meters[meter];
  }
}

function setMeter(state: RunState, meter: MeterId, value: number): void {
  switch (meter) {
    case 'battery':
      if (state.activePack !== null) state.packs[state.activePack] = value;
      return;
    case 'tape': {
      const c = state.cassettes.find((x) => x.id === state.activeCassette);
      if (c) c.minutesLeft = value;
      return;
    }
    default:
      state.meters[meter] = value;
  }
}

export function hasHolder(state: RunState, meter: MeterId): boolean {
  if (meter === 'battery') return state.activePack !== null;
  if (meter === 'tape') return state.cassettes.some((x) => x.id === state.activeCassette);
  return true;
}

export interface RawChange {
  before: number;
  after: number;
  applied: number;
  clampedBy: 'min' | 'max' | null;
}

/** Applies a change with clamping and no logging (time steps use it and log a sum at the end). */
export function applyRaw(state: RunState, meter: MeterId, requested: number, ctx: RunContext): RawChange {
  const before = meterValue(state, meter);
  if (requested === 0 || !hasHolder(state, meter)) return { before, after: before, applied: 0, clampedBy: null };
  const { value, clampedBy } = clamp(tidy(before + requested), meterBounds(ctx.data)[meter]);
  setMeter(state, meter, value);
  return { before, after: value, applied: tidy(value - before), clampedBy };
}

const AT_MIN: readonly MeterId[] = ['nerve', 'battery', 'tape', 'gas', 'power'];

/** Static thresholds crossed upward, `atMin` on reaching a minimum, and the halts they raise (Req 4.9, 4.10). */
export function afterChange(state: RunState, meter: MeterId, before: number, after: number, ctx: RunContext, log: Log): void {
  const g = ctx.data.game;
  if (meter === 'static' && after > before) {
    g.meters.static.thresholds.forEach((t, i) => {
      if (before < t.at && t.at <= after) {
        log('threshold', `Static crossed ${t.at}: ${t.effect}`, { meter, at: t.at, effect: t.effect, before, after }, [
          srcOf('game', 'meters', 'static', 'thresholds', i),
        ]);
      }
    });
    if (after >= g.meters.static.max) raiseHalt(state, 'static-max');
  }
  if (AT_MIN.includes(meter) && after < before) {
    const min = meterBounds(ctx.data)[meter].min;
    if (before > min && after <= min) {
      const atMin = g.meters[meter as 'nerve' | 'battery' | 'tape' | 'gas' | 'power']?.atMin ?? '';
      log('threshold', `${meter} at ${min}: ${atMin}`, { meter, at: min, effect: atMin, before, after }, [srcOf('game', 'meters', meter, 'atMin')]);
      if (meter === 'gas') raiseHalt(state, 'stranded');
      if (meter === 'nerve') raiseHalt(state, 'nerve-zero');
      // The house power is gone: every room goes dark for the night (spec farmhouse-v2 Req 6.3).
      if (meter === 'power' && state.explore.power.lit.length > 0) {
        const rooms = state.explore.power.lit.join(', ');
        state.explore.power.lit = [];
        log('info', `the house power is gone: the lights go out (${rooms})`, { lightsOut: true, power: after }, [srcOf('game', 'meters', 'power', 'atMin')]);
      }
    }
  }
}

export function unitText(meter: MeterId, amount: number): string {
  if (meter === 'cash') return `$${(amount / 100).toFixed(2)}`;
  return String(tidy(amount));
}

/** Logs one `meter` entry for a change already applied (possibly summed over several steps). */
export function logMeter(log: Log, meter: MeterId, requested: number, change: RawChange, src: string[], reason: string): void {
  const sign = change.applied >= 0 ? '+' : '-';
  const clampText = change.clampedBy ? ` (asked ${unitText(meter, requested)}, held at ${change.clampedBy})` : '';
  log(
    'meter',
    `${reason}: ${meter} ${sign}${unitText(meter, Math.abs(change.applied))}${clampText}`,
    { meter, requested: tidy(requested), applied: change.applied, before: tidy(change.before), after: change.after, clampedBy: change.clampedBy },
    change.clampedBy ? [...src, ...boundsSrc(meter)] : src,
  );
}

/**
 * Applies `requested` to a meter (cash in cents), clamped to its bounds, and logs one `meter` entry.
 * Returns the amount actually applied. A request of 0 logs nothing.
 */
export function changeMeter(
  state: RunState,
  meter: MeterId,
  requested: number,
  src: string[],
  reason: string,
  ctx: RunContext,
  log: Log,
): number {
  if (requested === 0) return 0;
  if (!hasHolder(state, meter)) {
    log('meter', `${reason}: no ${meter === 'battery' ? 'battery pack' : 'cassette'} in the camera, ${meter} unchanged`, {
      meter,
      requested: tidy(requested),
      applied: 0,
      before: 0,
      after: 0,
      clampedBy: null,
    }, src);
    return 0;
  }
  const change = applyRaw(state, meter, requested, ctx);
  logMeter(log, meter, requested, change, src, reason);
  afterChange(state, meter, change.before, change.after, ctx, log);
  return change.applied;
}
