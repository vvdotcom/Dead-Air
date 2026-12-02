// Recording: hold Record to capture the tape state of what is in the viewfinder, 10 samples per game second (Req 2, 5.1, 5.2).
// recordTick is called every frame by the scene; while the frame doesn't change it allocates nothing (design D7).
import { intBelow, type RngAlgorithm } from '../core/rng.ts';
import { tidy } from '../meters/bounds.ts';
import { recordingCost, recordLimitSeconds, type RecordingCost, type TapeConfig } from './config.ts';
import { deepFreeze } from './deck.ts';
import { intersects, sameRect } from './geometry.ts';
import { presentAt, tapeState } from './objects.ts';
import { stampText } from './stamp.ts';
import type { AudioCue, ClipKind, CloseReason, Json, ObjectState, Recording, Rect, SceneObject, SeenObject, Span, TapeClip, TapeDeck, TapeEvent } from './types.ts';

export interface RecordInput {
  /** Game seconds since the last tick. */
  dt: number;
  /** Game clock at the start of the tick. */
  clockSec: number;
  night: number;
  areaId: string | null;
  /** The record input is held. */
  held: boolean;
  /** Read when a clip opens; default `footage`. */
  kind?: ClipKind;
  /** Charge of the camera's pack before the tick. */
  battery: number;
  cassette: { id: string; minutesLeft: number } | null;
  viewfinder: Rect;
  objects: readonly SceneObject[];
  audio: readonly AudioCue[];
  static: number;
  rng: RngAlgorithm;
  rngState: number;
}

export interface RecordResult {
  recording: boolean;
  /** Game seconds recorded this tick. */
  seconds: number;
  /** What this tick cost; the caller applies it to the meters. */
  cost: RecordingCost;
  rngState: number;
  /** A clip closed during this tick. */
  closed: TapeClip | null;
  events: TapeEvent[];
}

export function newRecordResult(): RecordResult {
  return { recording: false, seconds: 0, cost: { battery: 0, tapeMinutes: 0, noise: 0 }, rngState: 0, closed: null, events: [] };
}

function sameJson(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ao = a as Record<string, Json>;
  const bo = b as Record<string, Json>;
  let count = 0;
  for (const key in ao) {
    if (!sameJson(ao[key], bo[key])) return false;
    count++;
  }
  for (const _key in bo) count--;
  return count === 0;
}

function inFrame(obj: SceneObject, input: RecordInput): boolean {
  return obj.bounds !== null && tapeState(obj) !== null && presentAt(obj, input.clockSec) && intersects(obj.bounds, input.viewfinder);
}

/** Does this tick's frame equal the span? Allocation-free. */
function frameMatches(span: Span, input: RecordInput): boolean {
  let k = 0;
  for (const obj of input.objects) {
    if (!inFrame(obj, input)) continue;
    const s = span.seen[k];
    if (!s || s.id !== obj.id || s.of !== obj.of || s.entity !== obj.entity || !sameRect(s.bounds, obj.bounds as Rect)) return false;
    if (!sameJson(s.state as Json, tapeState(obj) as Json)) return false;
    k++;
  }
  if (k !== span.seen.length || span.audio.length !== input.audio.length) return false;
  for (let i = 0; i < span.audio.length; i++) {
    const a = span.audio[i] as AudioCue;
    const b = input.audio[i] as AudioCue;
    if (a.id !== b.id || a.source !== b.source) return false;
  }
  return true;
}

function buildSpan(from: number, count: number, input: RecordInput): Span {
  const seen: SeenObject[] = [];
  for (const obj of input.objects) {
    if (!inFrame(obj, input)) continue;
    const b = obj.bounds as Rect;
    seen.push({ id: obj.id, of: obj.of, entity: obj.entity, state: JSON.parse(JSON.stringify(tapeState(obj))) as ObjectState, bounds: [b[0], b[1], b[2], b[3]] });
  }
  return { from, count, seen, audio: input.audio.map((a) => ({ id: a.id, source: a.source })) };
}

function open(deck: TapeDeck, input: RecordInput, cassetteId: string): Recording {
  const rec: Recording = {
    id: `tape-${deck.nextNo}`,
    kind: input.kind ?? 'footage',
    cassetteId,
    areaId: input.areaId,
    night: input.night,
    startSec: input.clockSec,
    seconds: 0,
    samples: 0,
    spans: [],
    stamps: [],
    seen: [],
    glitchSeconds: 0,
    stampedSeconds: 0,
  };
  deck.nextNo += 1;
  deck.recording = rec;
  return rec;
}

function close(deck: TapeDeck, reason: CloseReason, out: RecordResult | null): TapeClip | null {
  const rec = deck.recording;
  if (!rec) return null;
  deck.recording = null;
  if (rec.samples === 0) return null;
  const clip: TapeClip = deepFreeze({
    id: rec.id,
    kind: rec.kind,
    cassetteId: rec.cassetteId,
    areaId: rec.areaId,
    night: rec.night,
    startSec: rec.startSec,
    endSec: tidy(rec.startSec + rec.seconds),
    seconds: rec.seconds,
    samples: rec.samples,
    spans: rec.spans,
    stamps: rec.stamps,
    seen: rec.seen,
    glitchSeconds: rec.glitchSeconds,
    closedBy: reason,
  });
  deck.clips.push(clip);
  if (out) {
    out.closed = clip;
    out.events.push({ type: 'clipClosed', clipId: clip.id, closedBy: reason });
  }
  return clip;
}

function capture(rec: Recording, input: RecordInput, cfg: TapeConfig, seconds: number, out: RecordResult): void {
  const first = rec.samples;
  rec.seconds = tidy(rec.seconds + seconds);
  const target = Math.ceil(tidy(rec.seconds * cfg.samplesPerSecond));
  if (target > first) {
    const last = rec.spans[rec.spans.length - 1];
    if (last && frameMatches(last, input)) {
      last.count += target - first;
    } else {
      const span = buildSpan(first, target - first, input);
      rec.spans.push(span);
      for (const s of span.seen) {
        if (rec.seen.includes(s.of)) continue;
        rec.seen.push(s.of);
        if (s.entity) out.events.push({ type: 'firstSeen', clipId: rec.id, of: s.of, sample: first });
      }
    }
    rec.samples = target;
  }
  // One stamp per game second of footage; from glitchFromStatic on, each second rolls for the glitch year (design D3).
  const secondsTouched = Math.ceil(tidy(rec.samples / cfg.samplesPerSecond));
  while (rec.stampedSeconds < secondsTouched) {
    const sec = rec.stampedSeconds;
    let glitch = false;
    if (input.static >= cfg.stamp.glitchFromStatic && cfg.stamp.glitchPercent > 0) {
      const roll = intBelow(input.rng, out.rngState, 100);
      out.rngState = roll.state;
      glitch = roll.value < cfg.stamp.glitchPercent;
    }
    if (glitch) rec.glitchSeconds += 1;
    const text = stampText(cfg, rec.night, rec.startSec + sec, glitch);
    const lastStamp = rec.stamps[rec.stamps.length - 1];
    if (!lastStamp || lastStamp[1] !== text) rec.stamps.push([Math.ceil(tidy(sec * cfg.samplesPerSecond)), text]);
    rec.stampedSeconds += 1;
  }
}

/**
 * One tick of the camcorder. Records while `held`, the battery is above 0 and the cassette has minutes left (Req 2.1);
 * closes the clip on release, on battery or tape 0 (Req 2.5) and on a cassette change (Req 5.1).
 */
export function recordTick(deck: TapeDeck, input: RecordInput, cfg: TapeConfig, out: RecordResult = newRecordResult()): RecordResult {
  out.recording = false;
  out.seconds = 0;
  out.cost.battery = 0;
  out.cost.tapeMinutes = 0;
  out.cost.noise = 0;
  out.rngState = input.rngState;
  out.closed = null;
  out.events.length = 0;

  const cassette = input.cassette;
  if (!input.held) {
    close(deck, 'released', out);
    return out;
  }
  if (cassette === null || cassette.minutesLeft <= 0) {
    close(deck, 'tape', out);
    return out;
  }
  if (input.battery <= 0) {
    close(deck, 'battery', out);
    return out;
  }
  if (deck.recording && deck.recording.cassetteId !== cassette.id) close(deck, 'cassette-changed', out);
  const rec = deck.recording ?? open(deck, input, cassette.id);

  const byTape = tidy(cassette.minutesLeft * 60);
  const seconds = Math.max(0, Math.min(input.dt, recordLimitSeconds(cfg, input.battery, cassette.minutesLeft)));
  if (seconds > 0) capture(rec, input, cfg, seconds, out);
  const cost = recordingCost(cfg, seconds);
  out.seconds = seconds;
  out.cost.battery = cost.battery;
  out.cost.tapeMinutes = cost.tapeMinutes;
  out.cost.noise = cost.noise;
  out.recording = true;
  if (seconds < input.dt) {
    close(deck, seconds >= byTape ? 'tape' : 'battery', out);
    out.recording = false;
  }
  return out;
}

/** Closes the open clip (scene change, nerve 0, phase change). */
export function stopRecording(deck: TapeDeck, reason: CloseReason = 'stopped'): TapeClip | null {
  return close(deck, reason, null);
}
