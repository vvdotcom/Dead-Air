// Trims are edits on top of a clip: hidden entities and cut ranges. The captured samples never change (Req 5.3, 5.4).
import { clipById } from './deck.ts';
import type { SeenObject, Span, TapeClip, TapeDeck, TapeEdit } from './types.ts';

export function editsOf(deck: TapeDeck, clipId: string): readonly TapeEdit[] {
  return deck.edits[clipId] ?? [];
}

export function isSold(deck: TapeDeck, clipId: string): boolean {
  return deck.sold.includes(clipId);
}

function editable(deck: TapeDeck, clipId: string): TapeClip | string {
  const clip = clipById(deck, clipId);
  if (!clip) return `no tape clip "${clipId}"`;
  if (isSold(deck, clipId)) return `${clipId} was sold: the buyer has a copy`;
  return clip;
}

/** Adds a trim: `{ hide: [of...] }` hides objects seen in the clip, `{ cut: [from, to) }` removes raw samples. */
export function trim(deck: TapeDeck, clipId: string, edit: TapeEdit): string | null {
  const clip = editable(deck, clipId);
  if (typeof clip === 'string') return clip;
  let made: TapeEdit;
  if ('hide' in edit) {
    if (edit.hide.length === 0) return 'nothing to hide';
    const unknown = edit.hide.find((of) => !clip.seen.includes(of));
    if (unknown !== undefined) return `"${unknown}" is not in ${clipId}`;
    made = { hide: [...edit.hide] };
  } else {
    const from = Math.max(0, Math.floor(edit.cut[0]));
    const to = Math.min(clip.samples, Math.ceil(edit.cut[1]));
    if (!(from < to)) return 'the cut is empty';
    made = { cut: [from, to] };
  }
  (deck.edits[clipId] ??= []).push(made);
  return null;
}

/** Removes the last trim of a clip (Req 5.3). */
export function undoTrim(deck: TapeDeck, clipId: string): string | null {
  const clip = editable(deck, clipId);
  if (typeof clip === 'string') return clip;
  const list = deck.edits[clipId];
  if (!list || list.length === 0) return `${clipId} has no trim to undo`;
  list.pop();
  if (list.length === 0) delete deck.edits[clipId];
  return null;
}

/** Deletes a clip with its edits and clue marks; steps already found stay found (Req 5.3). */
export function burn(deck: TapeDeck, clipId: string): string | null {
  const clip = editable(deck, clipId);
  if (typeof clip === 'string') return clip;
  deck.clips = deck.clips.filter((c) => c.id !== clipId);
  delete deck.edits[clipId];
  deck.marks = deck.marks.filter((m) => m.clipId !== clipId);
  return null;
}

/** Locks a clip after a sale (Req 5.4). */
export function markSold(deck: TapeDeck, clipId: string): string | null {
  if (!clipById(deck, clipId)) return `no tape clip "${clipId}"`;
  if (!isSold(deck, clipId)) deck.sold.push(clipId);
  return null;
}

export interface Timeline {
  /** Kept raw ranges `[from, to)`, in order. */
  ranges: [number, number][];
  length: number;
}

/** The raw samples that survive the cuts. */
export function timeline(clip: TapeClip, edits: readonly TapeEdit[]): Timeline {
  let ranges: [number, number][] = clip.samples > 0 ? [[0, clip.samples]] : [];
  for (const e of edits) {
    if (!('cut' in e)) continue;
    const [cf, ct] = e.cut;
    const next: [number, number][] = [];
    for (const [a, b] of ranges) {
      if (ct <= a || cf >= b) next.push([a, b]);
      else {
        if (a < cf) next.push([a, cf]);
        if (ct < b) next.push([ct, b]);
      }
    }
    ranges = next;
  }
  return { ranges, length: ranges.reduce((n, [a, b]) => n + b - a, 0) };
}

/** Raw sample index of edited position `pos`, or -1 outside the timeline. */
export function rawIndex(tl: Timeline, pos: number): number {
  if (!(pos >= 0) || pos >= tl.length) return -1;
  let left = Math.floor(pos);
  for (const [a, b] of tl.ranges) {
    if (left < b - a) return a + left;
    left -= b - a;
  }
  return -1;
}

/** Edited position of a raw sample, or -1 when it was cut. */
export function editedPos(tl: Timeline, raw: number): number {
  let before = 0;
  for (const [a, b] of tl.ranges) {
    if (raw < a) return -1;
    if (raw < b) return before + raw - a;
    before += b - a;
  }
  return -1;
}

/** Raw samples of a span that survive the cuts. */
export function keptIn(span: Span, tl: Timeline): number {
  let n = 0;
  const s = span.from;
  const e = span.from + span.count;
  for (const [a, b] of tl.ranges) n += Math.max(0, Math.min(b, e) - Math.max(a, s));
  return n;
}

export function hiddenOf(edits: readonly TapeEdit[]): Set<string> {
  const out = new Set<string>();
  for (const e of edits) if ('hide' in e) for (const of of e.hide) out.add(of);
  return out;
}

/** What a span shows after the hides. */
export function visibleSeen(span: Span, hidden: ReadonlySet<string>): SeenObject[] {
  return hidden.size === 0 ? [...span.seen] : span.seen.filter((s) => !hidden.has(s.of));
}
