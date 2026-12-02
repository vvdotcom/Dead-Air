// Tape-core data shapes. Everything here is plain JSON, so a deck can be cloned, snapshotted, saved and replayed.

/** `[x, y, w, h]` in pixels, as in the data files. */
export type Rect = readonly [x: number, y: number, w: number, h: number];

export type Json = null | boolean | number | string | readonly Json[] | { readonly [key: string]: Json };

/** What an object looks like in one reality. `text` is a description; `facingLens` marks an entity looking at the camera. */
export interface ObjectState {
  readonly text?: string;
  readonly facingLens?: boolean;
  readonly [key: string]: Json | undefined;
}

/** An object in the scene right now. The scene (exploration) builds these; `objectsFromArea` gives the data defaults. */
export interface SceneObject {
  /** Instance id, unique in the scene. */
  id: string;
  /** Data id (interactable or entity id). Clues and trims match on it. */
  of: string;
  entity: boolean;
  /** null: never inside the viewfinder. */
  bounds: Rect | null;
  /** null: invisible and not interactive in live view (Req 1.3). */
  live: ObjectState | null;
  /** null: tape shows the live state (Req 1.2). */
  tape: ObjectState | null;
  /** Game seconds `[from, to)` in which the object exists; absent = always. */
  window?: readonly [from: number, to: number];
}

/** One object as a view or a sample shows it. */
export interface ViewObject {
  id: string;
  of: string;
  entity: boolean;
  state: ObjectState;
  bounds: Rect | null;
}

/** An object captured in a sample (always has bounds: it was in the viewfinder). */
export interface SeenObject {
  readonly id: string;
  readonly of: string;
  readonly entity: boolean;
  readonly state: ObjectState;
  readonly bounds: Rect;
}

/** A sound playing while recording. `id` is the sound key; `source` the `of` of the object making it, if any. */
export interface AudioCue {
  readonly id: string;
  readonly source: string | null;
}

/** `count` identical samples from sample index `from`. */
export interface Span {
  from: number;
  count: number;
  seen: SeenObject[];
  audio: AudioCue[];
}

/** The stamp text from sample `from` on. */
export type StampRun = [from: number, text: string];

export type ClipKind = 'footage' | 'main' | 'banish';

export type CloseReason = 'released' | 'battery' | 'tape' | 'cassette-changed' | 'stopped';

/** A closed clip. Never changes after it is closed (Req 2.6); edits live in `TapeDeck.edits`. */
export interface TapeClip {
  readonly id: string;
  readonly kind: ClipKind;
  readonly cassetteId: string;
  readonly areaId: string | null;
  readonly night: number;
  /** Game clock (seconds since `clock.start`) of sample 0. */
  readonly startSec: number;
  /** Game clock after the last sample's second: `startSec + seconds`. */
  readonly endSec: number;
  /** Game seconds recorded. */
  readonly seconds: number;
  readonly samples: number;
  readonly spans: readonly Span[];
  readonly stamps: readonly StampRun[];
  /** `of` ids seen, in capture order. */
  readonly seen: readonly string[];
  /** Seconds of footage whose stamp shows the glitch year. */
  readonly glitchSeconds: number;
  readonly closedBy: CloseReason;
}

/** The clip being recorded. */
export interface Recording {
  id: string;
  kind: ClipKind;
  cassetteId: string;
  areaId: string | null;
  night: number;
  startSec: number;
  seconds: number;
  samples: number;
  spans: Span[];
  stamps: StampRun[];
  seen: string[];
  glitchSeconds: number;
  /** Game seconds of footage already stamped. */
  stampedSeconds: number;
}

/** A trim: hide entities (by `of`) or cut raw samples `[from, to)`. */
export type TapeEdit = { hide: string[] } | { cut: readonly [from: number, to: number] };

export interface ClueMark {
  clipId: string;
  stepId: string;
  /** Raw sample index. */
  sample: number;
}

export interface TapeDeck {
  clips: TapeClip[];
  /** Trims per clip id, in the order they were made. */
  edits: Record<string, TapeEdit[]>;
  /** Clip ids that were sold: no more trims, no burn (Req 5.4). */
  sold: string[];
  recording: Recording | null;
  /** Puzzle step ids found in playback. */
  found: string[];
  marks: ClueMark[];
  nextNo: number;
}

export type TapeEvent =
  | { type: 'clipClosed'; clipId: string; closedBy: CloseReason }
  | { type: 'firstSeen'; clipId: string; of: string; sample: number }
  | { type: 'clueFound'; stepId: string; clipId: string; sample: number };
