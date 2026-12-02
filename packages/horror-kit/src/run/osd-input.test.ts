import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { tapeConfig } from '../tape/config.ts';
import { stampText } from '../tape/stamp.ts';
import type { Recording } from '../tape/types.ts';
import { newOsdInput, osdInput, recordingStamp } from './osd-input.ts';

const ctx = fixtureCtx();
const cfg = tapeConfig(ctx.data.game);

function openRecording(stamps: Recording['stamps'], startSec = 0): Recording {
  return { id: 'r1', kind: 'footage', cassetteId: 'cassette-1', areaId: 'old-mill', night: 1, startSec, seconds: 2, samples: 20, spans: [], stamps, seen: [], glitchSeconds: 0, stampedSeconds: 2 };
}

describe('osdInput', () => {
  it('reads the meters, bounds, bars and the clock stamp from the run', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'area' }]);
    const out = osdInput(run.state, ctx, { kind: 'highway', spot: null }, 'live', false, newOsdInput());
    expect(out).toMatchObject({
      view: 'live',
      recording: false,
      battery: ctx.data.game.meters.battery.max,
      batteryMax: ctx.data.game.meters.battery.max,
      tapeLeft: ctx.data.game.start.cassetteMinutes,
      cassetteMinutes: ctx.data.game.start.cassetteMinutes,
      nerve: ctx.data.game.start.nerve,
      nerveMax: ctx.data.game.meters.nerve.max,
      bars: ctx.data.game.signal.bars.highway,
      stamp: stampText(cfg, 1, 0, false),
      stampGlitched: false,
      glitchYear: ctx.data.game.dateStamp.glitchYear,
    });
    expect(osdInput(run.state, ctx, { kind: 'area', spot: null }, 'tape', true, out)).toMatchObject({ view: 'tape', recording: true, bars: 0 });
  });

  it('shows the open recording as REC with its current stamp', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'area' }]);
    const glitched = stampText(cfg, 1, 1, true);
    run.state.tape.recording = openRecording([[0, stampText(cfg, 1, 0, false)], [cfg.samplesPerSecond, glitched]]);
    const out = osdInput(run.state, ctx, { kind: 'area', spot: null }, 'live', false, newOsdInput());
    expect(out).toMatchObject({ recording: true, stamp: glitched, stampGlitched: true });
  });
});

describe('recordingStamp', () => {
  it('is null before the first stamp, and not glitched for a plain stamp', () => {
    expect(recordingStamp(openRecording([]), cfg)).toBeNull();
    const plain = stampText(cfg, 1, 120, false);
    expect(recordingStamp(openRecording([[0, plain]], 120), cfg)).toEqual({ text: plain, glitched: false });
  });
});
