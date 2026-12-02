// The camcorder OSD as data (spec camcorder-view, design 5.1): what each widget shows, built from plain numbers.
// The game draws it; this module decides the text, the fill widths and the flags. Called on change, not per frame.
import type { OsdConfig } from '../data/types.ts';
import type { View } from './camcorder-ref.ts';

export interface OsdInput {
  view: View;
  /** The deck is recording, or Record is down and the step will record (shown at once, review answer 2). */
  recording: boolean;
  battery: number;
  batteryMax: number;
  tapeLeft: number;
  cassetteMinutes: number;
  nerve: number;
  nerveMax: number;
  bars: number;
  /** The stamp text (`dateStamp.format`). */
  stamp: string;
  stampGlitched: boolean;
  glitchYear: string;
}

export interface OsdModel {
  view: View;
  rec: boolean;
  counter: string;
  tapeText: string;
  batteryPx: number;
  batteryLow: boolean;
  nerveCells: number;
  nerveMax: number;
  bars: number;
  barsMax: number;
  signalText: string;
  noService: boolean;
  stampTime: string;
  stampDate: string;
  /** Index of the glitch year in `stampDate`, or -1. */
  yearAt: number;
}

export function newOsdModel(): OsdModel {
  return {
    view: 'live',
    rec: false,
    counter: '',
    tapeText: '',
    batteryPx: 0,
    batteryLow: false,
    nerveCells: 0,
    nerveMax: 0,
    bars: 0,
    barsMax: 0,
    signalText: '',
    noService: false,
    stampTime: '',
    stampDate: '',
    yearAt: -1,
  };
}

/** Rounding slack for meter values that are sums of float steps (30 − 15 × 4/60 is 28.999…). */
const EPS = 1e-6;
const pad2 = (n: number): string => String(n).padStart(2, '0');

/** Tape counter `h:mm:ss` (concept 10a: `0:02:14`). */
export function tapeCounter(secondsUsed: number): string {
  const s = Math.max(0, Math.floor(secondsUsed + EPS));
  return `${Math.floor(s / 3600)}:${pad2(Math.floor((s % 3600) / 60))}:${pad2(s % 60)}`;
}

/** Splits a stamp on the format's separator: the format puts the date first, the OSD draws the time above it. */
export function splitStamp(stamp: string, separator: string): [date: string, time: string] {
  const i = stamp.indexOf(separator);
  if (i < 0) return [stamp, ''];
  return [stamp.slice(0, i), stamp.slice(i + separator.length)];
}

const clampInt = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, Math.floor(v + EPS)));

/** Writes the model for `input` into `out`; returns true when anything changed (Req 5.1–5.3, 5.5, 5.7). */
export function buildOsd(input: OsdInput, cfg: OsdConfig, out: OsdModel): boolean {
  let changed = false;
  const set = <K extends keyof OsdModel>(key: K, value: OsdModel[K]): void => {
    if (out[key] !== value) {
      out[key] = value;
      changed = true;
    }
  };
  const max = input.batteryMax > 0 ? input.batteryMax : 1;
  const inner = (cfg.battery.rect[2] ?? 0) - 2 * cfg.battery.inset;
  const [date, time] = splitStamp(input.stamp, cfg.stamp.separator);
  const bars = clampInt(input.bars, 0, cfg.signal.bars);
  set('view', input.view);
  set('rec', input.recording);
  set('counter', tapeCounter((input.cassetteMinutes - input.tapeLeft) * 60));
  set('tapeText', `${Math.max(0, Math.floor(input.tapeLeft + EPS))} ${cfg.labels.min}`);
  set('batteryPx', clampInt((inner * input.battery) / max, 0, inner));
  set('batteryLow', input.battery < cfg.battery.lowFraction * max);
  set('nerveMax', input.nerveMax);
  set('nerveCells', clampInt(input.nerve, 0, input.nerveMax));
  set('barsMax', cfg.signal.bars);
  set('bars', bars);
  set('noService', bars === 0);
  set('signalText', bars === 0 ? cfg.labels.noService : `${bars} ${cfg.labels.bars}`);
  set('stampDate', date);
  set('stampTime', time);
  set('yearAt', input.stampGlitched ? date.lastIndexOf(input.glitchYear) : -1);
  return changed;
}

/** Whether the low-battery icon is in its visible half of the blink at `tSec` (on first, then off). */
export function blinkOn(tSec: number, blinkSeconds: number): boolean {
  return Math.floor(tSec / blinkSeconds) % 2 === 0;
}
