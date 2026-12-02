// Exact odds: what the card shows is what the roll uses (Req 7.2–7.4).
import { srcOf } from '../core/log.ts';
import { intBelow, type RngAlgorithm } from '../core/rng.ts';
import type { KitData, RoadEvent } from '../data/types.ts';
import type { RunState } from '../run/state.ts';
import { requirementMet, type RequirementCheck } from './requirements.ts';

export interface OptionView {
  label: string;
  /** The integer from data; shown as `odds%`. */
  odds: number;
  requirement: RequirementCheck;
  src: string;
}

export function eventIndex(data: KitData, eventId: string): number {
  return data.events.roadEvents.findIndex((e) => e.id === eventId);
}

/** What the card shows for an option. The roll logs this `odds` as `oddsShown`. */
export function describeOption(event: RoadEvent, index: number, state: RunState, data: KitData): OptionView | null {
  const option = event.options[index];
  if (!option) return null;
  return {
    label: option.label,
    odds: option.odds,
    requirement: requirementMet(option.requires, state, data),
    src: srcOf('events', 'roadEvents', eventIndex(data, event.id), 'options', index, 'odds'),
  };
}

/** One integer r in [0, 100); success when r < odds, so 100 never fails and 0 never succeeds. */
export function roll(alg: RngAlgorithm, rngState: number, odds: number): { r: number; success: boolean; rngState: number } {
  const step = intBelow(alg, rngState, 100);
  return { r: step.value, success: step.value < odds, rngState: step.state };
}
