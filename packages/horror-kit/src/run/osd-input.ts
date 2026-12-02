// What the camcorder OSD shows, read from a run (spec camcorder-view, design 5.2).
import { meterBounds } from '../meters/bounds.ts';
import { meterValue } from '../meters/meters.ts';
import { barsAt } from '../meters/signal.ts';
import type { View } from '../render/camcorder-ref.ts';
import type { OsdInput } from '../render/osd.ts';
import { tapeConfig, type TapeConfig } from '../tape/config.ts';
import { stampText } from '../tape/stamp.ts';
import type { Recording } from '../tape/types.ts';
import type { Location, RunContext, RunState } from './state.ts';

export function newOsdInput(): OsdInput {
  return {
    view: 'live',
    recording: false,
    battery: 0,
    batteryMax: 0,
    tapeLeft: 0,
    cassetteMinutes: 0,
    nerve: 0,
    nerveMax: 0,
    bars: 0,
    stamp: '',
    stampGlitched: false,
    glitchYear: '',
  };
}

/** The open recording's current stamp, and whether it carries the glitch year (Req 5.3). */
export function recordingStamp(rec: Recording, cfg: TapeConfig): { text: string; glitched: boolean } | null {
  const last = rec.stamps[rec.stamps.length - 1];
  if (!last) return null;
  const sec = rec.startSec + Math.round(last[0] / cfg.samplesPerSecond);
  return { text: last[1], glitched: last[1] !== stampText(cfg, rec.night, sec, false) };
}

/**
 * Fills `out` from the run. `location` decides the signal bars (the Sandbox passes the spot under the player without
 * moving the run); `pending` is "Record is down and this step will record", shown as REC at once (review answer 2).
 */
export function osdInput(state: RunState, ctx: RunContext, location: Location, view: View, pending: boolean, out: OsdInput): OsdInput {
  const data = ctx.data;
  const bounds = meterBounds(data);
  const cfg = tapeConfig(data.game);
  const rec = state.tape.recording;
  out.view = view;
  out.recording = rec !== null || pending;
  out.battery = meterValue(state, 'battery');
  out.batteryMax = bounds.battery.max ?? 0;
  out.tapeLeft = meterValue(state, 'tape');
  out.cassetteMinutes = bounds.tape.max ?? 0;
  out.nerve = meterValue(state, 'nerve');
  out.nerveMax = bounds.nerve.max ?? 0;
  out.bars = barsAt(location, state, data).bars;
  out.glitchYear = cfg.stamp.glitchYear;
  const stamp = rec ? recordingStamp(rec, cfg) : null;
  out.stamp = stamp ? stamp.text : stampText(cfg, state.night, state.clockSec ?? 0, false);
  out.stampGlitched = stamp?.glitched ?? false;
  return out;
}
