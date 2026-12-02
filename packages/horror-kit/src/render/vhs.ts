// Tape FX schedule (spec camcorder-view, design 5.3): the steady static by Static level, the static burst at a
// threshold, the rolling tracking band, and what "reduce flashing" turns off. Pure and allocation-free.
import type { View } from './camcorder-ref.ts';

export interface TapeFxConfig {
  trackingPxPerSecond: number;
  trackingAlpha: number;
  staticAlphaByLevel: readonly number[];
  burstAlpha: number;
  burstSeconds: number;
}

export interface TapeFx {
  staticAlpha: number;
  trackingVisible: boolean;
  /** Top of the tracking band in screen pixels (whole pixels). */
  trackingY: number;
  burst: boolean;
}

export function newTapeFx(): TapeFx {
  return { staticAlpha: 0, trackingVisible: false, trackingY: 0, burst: false };
}

/** Number of thresholds at or below `value` (Req 7.2). */
export function staticLevel(value: number, thresholds: readonly { at: number }[]): number {
  let n = 0;
  for (const t of thresholds) if (t.at <= value) n++;
  return n;
}

/** The FX at time `tSec` (Req 3.2, 7.1–7.3). */
export function tapeFx(
  tSec: number,
  view: View,
  level: number,
  burstLeft: number,
  reduceFlashing: boolean,
  bandHeight: number,
  screenHeight: number,
  cfg: TapeFxConfig,
  out: TapeFx,
): TapeFx {
  const tape = view === 'tape';
  out.burst = burstLeft > 0 && !reduceFlashing;
  const levels = cfg.staticAlphaByLevel;
  const steady = tape && levels.length > 0 ? (levels[Math.min(Math.max(0, level), levels.length - 1)] as number) : 0;
  out.staticAlpha = out.burst ? cfg.burstAlpha : steady;
  out.trackingVisible = tape && !reduceFlashing;
  const span = screenHeight + bandHeight;
  const t = Number.isFinite(tSec) && tSec > 0 ? tSec : 0;
  out.trackingY = Math.floor((t * cfg.trackingPxPerSecond) % span) - bandHeight;
  return out;
}
