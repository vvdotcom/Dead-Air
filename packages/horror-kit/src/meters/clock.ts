// The night clock. Game time is kept as seconds since `clock.start`, so it crosses midnight cleanly.
import type { Buyer, ClockTime, GameConfig, KitData } from '../data/types.ts';
import { tidy } from './bounds.ts';

const DAY = 24 * 3600;

export function parseClockTime(time: ClockTime): number {
  const m = /^([01][0-9]|2[0-3]):([0-5][0-9])$/.exec(time);
  if (!m) throw new RangeError(`not an HH:MM time: ${time}`);
  return Number(m[1]) * 3600 + Number(m[2]) * 60;
}

/** Seconds from `clock.start` to the given time of day (wrapping at midnight). */
export function secondsSinceStart(game: GameConfig, time: ClockTime): number {
  return (parseClockTime(time) - parseClockTime(game.clock.start) + DAY) % DAY;
}

/** `HH:MM` for a number of seconds since `clock.start`. */
export function formatClock(game: GameConfig, sec: number): string {
  const total = (parseClockTime(game.clock.start) + Math.floor(sec)) % DAY;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Seconds since start at which the night ends (`clock.end`). */
export function nightEndSec(game: GameConfig): number {
  return secondsSinceStart(game, game.clock.end);
}

export function deadlineSec(buyer: Buyer, game: GameConfig): number {
  return secondsSinceStart(game, buyer.deadline);
}

/** The latest buyer deadline, in seconds since start; Sell ends there (Req 8.9). */
export function latestDeadlineSec(data: KitData): number {
  return Math.max(nightEndSec(data.game), ...data.economy.buyers.map((b) => deadlineSec(b, data.game)));
}

/**
 * Price multiplier of a buyer at a time (Req 4.13): 1 unless the buyer has `priceDrops`; then
 * `max(0, 1 - priceDropPerHour * floor(hours since priceDropFrom))`, 1 before `priceDropFrom`.
 */
export function priceMultiplier(buyer: Buyer, sec: number, game: GameConfig): number {
  if (buyer.priceDrops !== true) return 1;
  const from = secondsSinceStart(game, game.clock.priceDropFrom);
  if (sec < from) return 1;
  const hours = Math.floor((sec - from) / 3600);
  return Math.max(0, tidy(1 - game.clock.priceDropPerHour * hours));
}

/** Whole time steps for a cost in game minutes, or null when it isn't a whole number of steps. */
export function stepsForMinutes(game: GameConfig, minutes: number): number | null {
  const steps = tidy((minutes * 60) / game.clock.gameSecondsPerRealSecond);
  return Number.isInteger(steps) && steps >= 0 ? steps : null;
}
