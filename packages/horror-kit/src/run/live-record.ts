// Held recording on the live clock (spec camcorder-view, design 6.3). A `tick` with `record: true` charges each step
// the way the `record` Command does and adds it to the deck's open recording, so consecutive recording steps make one
// tape clip. Anything else closes the recording and lists the clip the way `record` lists one.
import { srcOf } from '../core/log.ts';
import { canRun } from '../inventory/weight.ts';
import { tidy } from '../meters/bounds.ts';
import { meterValue } from '../meters/meters.ts';
import { advance, type PerStep } from '../meters/time.ts';
import { applyPose, hideCheck, hideStep, poseCheck, poseFrame, tickExtras, type PoseFrame } from './live-pose.ts';
import { tapeConfig } from '../tape/config.ts';
import { recordTick, stopRecording } from '../tape/recorder.ts';
import type { CloseReason } from '../tape/types.ts';
import type { CommandOf } from './commands.ts';
import type { Log, RunContext, RunState } from './state.ts';
import { FULL_FRAME, listTape } from './tape-bridge.ts';

/** Why the camera can't record a step now, or null (the `record` handler's checks, run/area.ts). */
export function canRecord(state: RunState, ctx: RunContext): string | null {
  if (state.phase !== 'area') return `the camera records in the area, not in ${state.phase}`;
  if (state.activeCassette === null) return 'no cassette in the camera';
  if (meterValue(state, 'battery') <= 0) return 'the battery is dead';
  const rate = ctx.data.game.clock.gameSecondsPerRealSecond;
  if (Math.floor(tidy((meterValue(state, 'tape') * 60) / rate)) < 1) return 'the cassette is full';
  return null;
}

/** Closes the open recording, if any, and lists its clip. */
export function closeLiveRecording(state: RunState, reason: CloseReason, ctx: RunContext, log: Log): void {
  if (state.tape.recording === null) return;
  const tape = stopRecording(state.tape, reason);
  if (tape) listTape(state, tape, ctx, log);
}

/**
 * Records `steps` steps (call only when `canRecord` is null). `perStep` adds the gait and light costs; `frame` is the
 * viewfinder and the scene objects of the pose (spec exploration), else the whole frame with nothing in it.
 */
export function liveRecordStep(state: RunState, steps: number, ctx: RunContext, log: Log, perStep: readonly PerStep[] = [], frame: PoseFrame | null = null): void {
  const g = ctx.data.game;
  const rate = g.clock.gameSecondsPerRealSecond;
  const tapeSteps = Math.floor(tidy((meterValue(state, 'tape') * 60) / rate));
  const planned = Math.min(steps, tapeSteps);
  const startSec = state.clockSec ?? 0;
  const cassette = { id: state.activeCassette as string, minutesLeft: meterValue(state, 'tape') };
  const r = advance(
    state,
    { steps: planned, activity: 'record', totals: { tape: -tidy((planned * rate) / 60) }, reason: 'live record', src: [srcOf('game', 'meters', 'tape')], perStep },
    ctx,
    log,
  );
  const seconds = tidy(r.stepsDone * rate);
  if (seconds > 0) {
    // The meters are paid by `advance`: the recorder gets an unlimited battery and the cassette as it was (as recordClip).
    const out = recordTick(
      state.tape,
      {
        dt: seconds,
        clockSec: startSec,
        night: state.night,
        areaId: state.call,
        held: true,
        battery: Number.POSITIVE_INFINITY,
        cassette,
        viewfinder: frame?.viewfinder ?? FULL_FRAME,
        objects: frame?.objects ?? [],
        audio: [],
        static: state.meters.static,
        rng: ctx.rng,
        rngState: state.rngState,
      },
      tapeConfig(g),
    );
    state.rngState = out.rngState;
    for (const e of out.events) {
      if (e.type === 'firstSeen') log('info', `seen ${e.of} on ${e.clipId} at sample ${e.sample}`, { entity: e.of, tape: e.clipId, sample: e.sample, firstSeen: true });
    }
    if (out.closed) listTape(state, out.closed, ctx, log);
  }
  if (meterValue(state, 'tape') <= 0 || r.stoppedBy === 'tape' || planned < steps) closeLiveRecording(state, 'tape', ctx, log);
  else if (meterValue(state, 'battery') <= 0 || r.stoppedBy === 'battery') closeLiveRecording(state, 'battery', ctx, log);
}

/** The `tick` Command: a recording step when asked and allowed, else a passive step that closes any open recording. */
export function liveTick(state: RunState, cmd: CommandOf<'tick'>, ctx: RunContext, log: Log): string | null {
  if (cmd.steps < 1) return 'steps must be at least 1';
  // Too heavy to run (spec inventory-loot Req 3.2, task 13): a run step is taken and charged as a walk step.
  let at = cmd.at;
  if (at !== undefined && at.gait === 'run' && !canRun(state, ctx.data)) {
    if (state.explore.at?.gait !== 'walk') log('info', 'too heavy to run: walking', { heavyWalk: true });
    at = { ...at, gait: 'walk' };
  }
  if (at !== undefined) {
    const why = poseCheck(state, at, ctx);
    if (why !== null) return why;
    applyPose(state, at, ctx, log);
  }
  const hid = hideCheck(state, cmd, ctx);
  if (hid !== null) return hid;
  const perStep = tickExtras(state, cmd.light === true, at, ctx, log);
  hideStep(state, cmd.hide ?? null, perStep, ctx, log);
  if (cmd.record === true) {
    const why = canRecord(state, ctx);
    if (why === null) {
      state.recRefused = null;
      liveRecordStep(state, cmd.steps, ctx, log, perStep, at !== undefined ? poseFrame(state, ctx) : null);
      return null;
    }
    if (state.recRefused !== why) {
      log('info', `record refused: ${why}`, { reason: why });
      state.recRefused = why;
    }
  } else {
    state.recRefused = null;
  }
  closeLiveRecording(state, 'released', ctx, log);
  advance(state, { steps: cmd.steps, activity: 'passive', reason: 'live clock', src: [], perStep }, ctx, log);
  return null;
}

/** Commands that leave an open recording open (design D6); every other accepted Command closes it first. */
export function keepsRecording(cmd: { type: string; record?: boolean }): boolean {
  return (cmd.type === 'tick' && cmd.record === true) || cmd.type === 'note' || cmd.type === 'debugMeter';
}
