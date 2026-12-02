// The deck: every clip of a run, their edits, the open recording and the clues found.
import type { Span, StampRun, TapeClip, TapeDeck } from './types.ts';

export function newDeck(): TapeDeck {
  return { clips: [], edits: {}, sold: [], recording: null, found: [], marks: [], nextNo: 1 };
}

export function clipById(deck: TapeDeck, clipId: string): TapeClip | undefined {
  return deck.clips.find((c) => c.id === clipId);
}

/** Index of the span holding raw sample `raw` (binary search), or -1. */
export function spanIndexAt(spans: readonly Span[], raw: number): number {
  let lo = 0;
  let hi = spans.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = spans[mid] as Span;
    if (raw < s.from) hi = mid - 1;
    else if (raw >= s.from + s.count) lo = mid + 1;
    else return mid;
  }
  return -1;
}

export function spanAt(clip: TapeClip, raw: number): Span | undefined {
  return clip.spans[spanIndexAt(clip.spans, raw)];
}

/** The stamp text burned into raw sample `raw`. */
export function stampAt(stamps: readonly StampRun[], raw: number): string {
  let lo = 0;
  let hi = stamps.length - 1;
  let found = '';
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const run = stamps[mid] as StampRun;
    if (run[0] <= raw) {
      found = run[1];
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** Freezes a value and everything in it (closed clips, Req 2.6). */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze((value as Record<string, unknown>)[key]);
  }
  return value;
}
