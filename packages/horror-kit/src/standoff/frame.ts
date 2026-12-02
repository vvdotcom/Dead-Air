// The picture's frame (spec standoff, Req 8.3): frames advance one per round, and the last frame shows whenever the
// horror is one step (or less) from its want.
import type { OpenStandoff } from './types.ts';

export function standoffFrame(s: Pick<OpenStandoff, 'round' | 'reach'>, frames: number): number {
  const last = Math.max(0, frames - 1);
  if (s.reach <= 1) return last;
  return Math.min(last, Math.max(0, s.round - 1));
}
