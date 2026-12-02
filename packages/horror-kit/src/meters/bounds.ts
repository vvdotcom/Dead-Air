// Bounds of every meter, from data (Req 4.1). A missing `min` means 0; cash has no upper bound.
import type { KitData } from '../data/types.ts';

export type MeterId = 'nerve' | 'battery' | 'tape' | 'gas' | 'static' | 'conscience' | 'cash' | 'noise' | 'power';

export const METER_IDS: readonly MeterId[] = ['nerve', 'battery', 'tape', 'gas', 'static', 'conscience', 'cash', 'noise', 'power'];

export interface Bounds {
  min: number;
  /** null = no upper bound. */
  max: number | null;
}

export function meterBounds(data: KitData): Record<MeterId, Bounds> {
  const g = data.game;
  return {
    nerve: { min: g.meters.nerve.min, max: g.meters.nerve.max },
    battery: { min: g.meters.battery.min, max: g.meters.battery.max },
    tape: { min: g.meters.tape.min ?? 0, max: g.start.cassetteMinutes },
    gas: { min: g.meters.gas.min ?? 0, max: g.van.tankGallons },
    static: { min: g.meters.static.min, max: g.meters.static.max },
    conscience: { min: g.meters.conscience.min, max: g.meters.conscience.max },
    cash: { min: 0, max: null },
    noise: { min: 0, max: g.noise.max },
    // House power (spec farmhouse-v2): a game without meters.power keeps it at 0.
    power: g.meters.power ? { min: g.meters.power.min, max: g.meters.power.max } : { min: 0, max: 0 },
  };
}

/** Data path of each bound, for log sources. */
export function boundsSrc(meter: MeterId): string[] {
  switch (meter) {
    case 'tape':
      return ['game#/start/cassetteMinutes'];
    case 'gas':
      return ['game#/van/tankGallons'];
    case 'noise':
      return ['game#/noise/max'];
    case 'cash':
      return [];
    default:
      return [`game#/meters/${meter}`];
  }
}

export function clamp(value: number, b: Bounds): { value: number; clampedBy: 'min' | 'max' | null } {
  if (value < b.min) return { value: b.min, clampedBy: 'min' };
  if (b.max !== null && value > b.max) return { value: b.max, clampedBy: 'max' };
  return { value, clampedBy: null };
}

/** Rounds away float noise so logs stay readable; deterministic. */
export function tidy(value: number): number {
  return Math.round(value * 1e9) / 1e9;
}
