// Runs fuzzed Command lists through the kit and hands each step to a property check.
import { dispatch, newRun, type Command, type LogEntry, type Run, type RunContext } from 'horror-kit';
import { nextCommand } from '../driver.ts';
import type { FuzzCommand } from './arbitraries.ts';

export interface Step {
  before: Run;
  cmd: Command;
  after: Run;
  entries: LogEntry[];
  accepted: boolean;
}

export function resolveFuzz(run: Run, ctx: RunContext, c: FuzzCommand): Command {
  if (c.type !== 'auto') return c;
  return nextCommand(run.state, ctx, c.pick) ?? { type: 'note', text: 'the run has ended' };
}

/** Plays the list from a new run; calls `check` after every Command. Returns the final run. */
export function runSteps(ctx: RunContext, seed: number, cmds: readonly FuzzCommand[], check: (step: Step) => void): Run {
  let run = newRun(seed, ctx);
  for (const c of cmds) {
    const cmd = resolveFuzz(run, ctx, c);
    const before = run;
    const after = dispatch(run, cmd, ctx);
    const entries = after.log.slice(before.log.length);
    check({ before, cmd, after, entries, accepted: entries[0]?.kind === 'input' });
    run = after;
  }
  return run;
}

/** The resolved Command list of a fuzz run (so a run can be replayed from plain Commands). */
export function resolvedInputs(ctx: RunContext, seed: number, cmds: readonly FuzzCommand[]): Command[] {
  return runSteps(ctx, seed, cmds, () => undefined).inputs;
}

/** Sum of `applied` over the meter entries for one meter, and of game seconds over time entries. */
export function appliedSum(entries: readonly LogEntry[], meter: string): number {
  return entries.reduce((sum, e) => (e.kind === 'meter' && e.numbers['meter'] === meter && typeof e.numbers['applied'] === 'number' ? sum + e.numbers['applied'] : sum), 0);
}

export function timeSum(entries: readonly LogEntry[]): number {
  return entries.reduce((sum, e) => (e.kind === 'time' && typeof e.numbers['gameSeconds'] === 'number' ? sum + e.numbers['gameSeconds'] : sum), 0);
}

export const PROPERTY_RUNS = 200;
export const PROPERTY_TIMEOUT_MS = 180_000;
