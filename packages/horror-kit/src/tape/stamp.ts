// The camcorder date stamp burned into every sample (Req 5.2, GDD §4b). Pure: the date comes from the
// night number and the game clock, never from the computer's clock.
import { parseClockTime } from '../meters/clock.ts';
import type { TapeConfig } from './config.ts';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'] as const;
const DAY = 24 * 3600;
const TOKENS = /MMM|YYYY|DD|hh|h|mm|AM/g;

export interface StampDate {
  year: number;
  /** 0–11. */
  month: number;
  day: number;
}

/** Parses `MMM.DD YYYY`. */
export function parseStampDate(text: string): StampDate {
  const m = /^([A-Z]{3})\.([0-9]{2}) ([0-9]{4})$/.exec(text);
  const month = m ? MONTHS.indexOf(m[1] as (typeof MONTHS)[number]) : -1;
  if (!m || month < 0) throw new RangeError(`not an MMM.DD YYYY date: ${text}`);
  return { year: Number(m[3]), month, day: Number(m[2]) };
}

/** The camcorder date on a night: the start date plus (night - 1) days; it does not roll over at midnight (design D4). */
export function nightDate(cfg: TapeConfig, night: number): StampDate {
  const start = parseStampDate(cfg.stamp.start);
  const d = new Date(Date.UTC(start.year, start.month, start.day + night - 1));
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate() };
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** The stamp text at a game clock second on a night; `glitch` prints the glitch year. */
export function stampText(cfg: TapeConfig, night: number, clockSec: number, glitch: boolean): string {
  const date = nightDate(cfg, night);
  const ofDay = (((parseClockTime(cfg.clockStart) + Math.floor(clockSec)) % DAY) + DAY) % DAY;
  const hour = Math.floor(ofDay / 3600);
  const minute = Math.floor((ofDay % 3600) / 60);
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return cfg.stamp.format.replace(TOKENS, (token) => {
    switch (token) {
      case 'MMM':
        return MONTHS[date.month] ?? '';
      case 'YYYY':
        return glitch ? cfg.stamp.glitchYear : String(date.year);
      case 'DD':
        return pad2(date.day);
      case 'hh':
        return pad2(hour12);
      case 'h':
        return String(hour12);
      case 'mm':
        return pad2(minute);
      default:
        return hour < 12 ? 'AM' : 'PM';
    }
  });
}
