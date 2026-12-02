// Endings (spec standoff, Req 5): Hold 0 is `gone`; Reach 0 gives the want (`onGet`, a closed enum); clamps (Req 4.10).
import type { EntityStandoff, OnGet } from '../data/standoff-types.ts';
import type { OpenStandoff, StandoffOutcome } from './types.ts';

/** The outcome when the horror gets its want: `inside` is its own outcome, every other `onGet` is `got-want`. */
export function wantOutcome(onGet: OnGet): StandoffOutcome {
  return onGet === 'inside' ? 'inside' : 'got-want';
}

export function clampHold(s: OpenStandoff, hold: number): number {
  return Math.min(s.holdMax, Math.max(0, hold));
}

export function clampReach(s: OpenStandoff, steps: number): number {
  return Math.min(s.reachMax, Math.max(0, steps));
}

/** The ending at this Hold and Reach (Hold first), or null. */
export function endingAt(block: EntityStandoff, hold: number, reach: number): StandoffOutcome | null {
  if (hold <= 0) return 'gone';
  if (reach <= 0) return wantOutcome(block.want.onGet);
  return null;
}
