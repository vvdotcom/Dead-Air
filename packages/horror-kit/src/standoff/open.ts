// Opening a standoff (spec standoff, Req 2.1, 2.2): Hold, Reach in steps, the first intent, the want known or not.
import type { EntityStandoff, StandoffRules } from '../data/standoff-types.ts';
import type { OpenStandoff, StandoffSource } from './types.ts';

export interface OpenOptions {
  where: string;
  source: StandoffSource;
  /** The player backed off from this entity before: it starts closer by the back-off action's `nextStartReach`. */
  following: boolean;
  wantKnown: boolean;
}

/** The `nextStartReach` of the action that ends a standoff as `following` (0 if none). */
export function followStart(rules: StandoffRules): number {
  for (const a of rules.actions) if (typeof a.effect === 'object' && a.effect.end === 'following') return a.effect.nextStartReach ?? 0;
  return 0;
}

/** Steps left at the start: from `startReach` (a label index), one closer when following, never at the want itself. */
export function startSteps(block: EntityStandoff, rules: StandoffRules, following: boolean): number {
  const max = block.reach.length - 1;
  const base = max - (block.startReach ?? 0);
  const steps = following ? base + followStart(rules) : base;
  return Math.min(max, Math.max(1, steps));
}

export function openStandoff(entityId: string, block: EntityStandoff, rules: StandoffRules, opts: OpenOptions): OpenStandoff {
  return {
    entityId,
    where: opts.where,
    source: opts.source,
    round: 1,
    hold: block.hold,
    holdMax: block.hold,
    reach: startSteps(block, rules, opts.following),
    reachMax: block.reach.length - 1,
    deckAt: 0,
    played: [],
    answered: false,
    filming: false,
    actsTwice: false,
    skipIntent: false,
    exposure: 0,
    wantKnown: opts.wantKnown,
    lines: [],
  };
}

/** The reach label for a number of steps left. */
export function reachLabel(block: EntityStandoff, steps: number): string {
  const max = block.reach.length - 1;
  return block.reach[Math.min(max, Math.max(0, max - steps))] ?? '';
}
