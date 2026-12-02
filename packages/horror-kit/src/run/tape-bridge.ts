// The run and the tape deck (tape-core design §9): the `record` Command films a real tape clip, trims are tape
// edits, burns and sales go through the deck, and footage the run no longer holds leaves the deck.
import { srcOf } from '../core/log.ts';
import type { ClipCategory } from '../data/types.ts';
import { addClip, type Clip } from '../economy/clips.ts';
import { tapeConfig } from '../tape/config.ts';
import { clipById } from '../tape/deck.ts';
import { burn, editsOf, isSold, markSold, trim } from '../tape/edit.ts';
import { entitiesOf } from '../tape/exposure.ts';
import { clipForSale } from '../tape/price.ts';
import { recordTick, stopRecording } from '../tape/recorder.ts';
import type { Rect, SceneObject, TapeClip } from '../tape/types.ts';
import type { Log, RunContext, RunState } from './state.ts';

/** The playtest has no viewfinder: the whole frame is filmed. */
export const FULL_FRAME: Rect = [0, 0, 1, 1];

export interface RecordClipSpec {
  category: Extract<ClipCategory, 'ordinary' | 'entity-kept'>;
  entityId: string | null;
  /** Game seconds already paid by `advance`. */
  seconds: number;
  /** Game clock when the recording started. */
  startSec: number;
  areaId: string;
  /** The camera's cassette before the recording. */
  cassette: { id: string; minutesLeft: number };
}

/**
 * Films `seconds` of one still frame into the deck and lists it as an economy clip. The frame holds the chosen entity,
 * facing the lens as entities are on tape, or nothing. The meters were already paid by `advance`, so the recorder
 * is given an unlimited battery and the cassette as it was; it uses the run's RNG state for the stamp glitch.
 */
export function recordClip(state: RunState, spec: RecordClipSpec, ctx: RunContext, log: Log): Clip | null {
  const cfg = tapeConfig(ctx.data.game);
  const objects: SceneObject[] =
    spec.category === 'entity-kept' && spec.entityId !== null
      ? [{ id: spec.entityId, of: spec.entityId, entity: true, bounds: FULL_FRAME, live: null, tape: { facingLens: true } }]
      : [];
  const out = recordTick(
    state.tape,
    {
      dt: spec.seconds,
      clockSec: spec.startSec,
      night: state.night,
      areaId: spec.areaId,
      held: true,
      battery: Number.POSITIVE_INFINITY,
      cassette: spec.cassette,
      viewfinder: FULL_FRAME,
      objects,
      audio: [],
      static: state.meters.static,
      rng: ctx.rng,
      rngState: state.rngState,
    },
    cfg,
  );
  state.rngState = out.rngState;
  const tape = out.closed ?? stopRecording(state.tape, 'released');
  if (!tape) return null;
  return listTape(state, tape, ctx, log);
}

/** Lists a closed tape clip as an economy clip (category, minutes, entity, exposure from the sale view) and logs it. */
export function listTape(state: RunState, tape: TapeClip, ctx: RunContext, log: Log): Clip {
  const view = clipForSale(tape, [], ctx.data);
  const clip = addClip(state, {
    category: view.category,
    minutes: view.minutes,
    entityId: view.entityId,
    exposure: view.exposure,
    cassetteId: tape.cassetteId,
    areaId: tape.areaId,
    night: tape.night,
    tapeId: tape.id,
  });
  const src = [srcOf('game', 'meters', 'tape', 'samplesPerSecond')];
  if (tape.glitchSeconds > 0) src.push(srcOf('game', 'dateStamp', 'glitchPercent'));
  log(
    'info',
    `${clip.id} on tape ${tape.id}: ${tape.samples} samples${tape.glitchSeconds > 0 ? `, ${tape.glitchSeconds} s with the year glitched` : ''}`,
    { clip: clip.id, tape: tape.id, samples: tape.samples, glitchSeconds: tape.glitchSeconds },
    src,
  );
  return clip;
}

/** Copies the edited view of the tape clip onto the economy clip (category, minutes, entity, exposure). */
export function syncClip(state: RunState, clip: Clip, ctx: RunContext): void {
  const tape = clip.tapeId === undefined ? undefined : clipById(state.tape, clip.tapeId);
  if (!tape) return;
  const view = clipForSale(tape, editsOf(state.tape, tape.id), ctx.data);
  clip.category = view.category;
  clip.minutes = view.minutes;
  clip.entityId = view.entityId;
  clip.exposure = view.exposure;
}

/**
 * Trims every entity out of a tape clip (the playtest `trim`). Returns a reason when the deck refuses, or null;
 * an economy clip without a tape is left to the caller.
 */
export function trimTapeEntities(state: RunState, clip: Clip, ctx: RunContext): string | null {
  const tape = clip.tapeId === undefined ? undefined : clipById(state.tape, clip.tapeId);
  if (!tape) return null;
  const { visible } = entitiesOf(tape, editsOf(state.tape, tape.id));
  if (visible.length === 0) return `${clip.id} shows no entity to trim`;
  const reason = trim(state.tape, tape.id, { hide: visible });
  if (reason !== null) return reason;
  syncClip(state, clip, ctx);
  return null;
}

/** Burns the tape behind an economy clip, if any. */
export function burnTape(state: RunState, clip: Clip): string | null {
  return clip.tapeId === undefined || !clipById(state.tape, clip.tapeId) ? null : burn(state.tape, clip.tapeId);
}

/** Locks the tape behind a sold clip (the buyer has a copy, Req 5.4). */
export function sellTape(state: RunState, clip: Clip): void {
  if (clip.tapeId !== undefined && clipById(state.tape, clip.tapeId)) markSold(state.tape, clip.tapeId);
}

/** Drops deck clips that are neither sold nor listed in `state.clips` (lost at dawn, confiscated, dropped). */
export function pruneDeck(state: RunState): void {
  const listed = new Set(state.clips.map((c) => c.tapeId).filter((id): id is string => id !== undefined));
  const keep = state.tape.clips.filter((c) => listed.has(c.id) || isSold(state.tape, c.id));
  if (keep.length === state.tape.clips.length) return;
  const gone = new Set(state.tape.clips.filter((c) => !keep.includes(c)).map((c) => c.id));
  state.tape.clips = keep;
  for (const id of gone) delete state.tape.edits[id];
  state.tape.marks = state.tape.marks.filter((m) => !gone.has(m.clipId));
}
