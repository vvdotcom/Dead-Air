// Preview: run a Command on a copy of the state to show its cost before it is pressed (Req 9.18).
import type { LogDraft } from '../core/log.ts';
import type { MeterId } from '../meters/bounds.ts';
import { RNG_COMMANDS, type Command } from './commands.ts';
import { reduce } from './reducer.ts';
import type { RunContext, RunState } from './state.ts';

export type Delta = Partial<Record<MeterId | 'clock', number>>;

export interface Preview {
  accepted: boolean;
  reason: string | null;
  /** True for Commands that draw from the RNG: only `accepted` and `reason` are given, never the outcome. */
  rng: boolean;
  delta: Delta;
  entries: LogDraft[];
}

/** Sum of `applied` per meter over `meter` entries, and game seconds over `time` entries. */
export function deltaOf(entries: readonly LogDraft[]): Delta {
  const delta: Delta = {};
  for (const e of entries) {
    if (e.kind === 'meter' && typeof e.numbers['meter'] === 'string' && typeof e.numbers['applied'] === 'number') {
      const m = e.numbers['meter'] as MeterId;
      delta[m] = (delta[m] ?? 0) + e.numbers['applied'];
    } else if (e.kind === 'time' && typeof e.numbers['gameSeconds'] === 'number') {
      delta.clock = (delta.clock ?? 0) + e.numbers['gameSeconds'];
    }
  }
  return delta;
}

export function preview(state: RunState, cmd: Command, ctx: RunContext): Preview {
  const result = reduce(state, cmd, ctx);
  const rng = RNG_COMMANDS.includes(cmd.type);
  if (rng || !result.accepted) return { accepted: result.accepted, reason: result.reason, rng, delta: {}, entries: [] };
  return { accepted: true, reason: null, rng: false, delta: deltaOf(result.entries), entries: result.entries };
}
