// Exported run logs and replay (Req 11.3–11.7): the same data, seed and inputs give the same log.
import type { LogEntry } from '../core/log.ts';
import type { Command } from './commands.ts';
import { runAll } from './run.ts';
import type { Run, RunContext, RunState, Snapshot } from './state.ts';

export interface RunFile {
  format: 1;
  seed: number;
  /** Hash of the data files the run was played on (see core/hash.ts dataHash). */
  dataHash: string;
  inputs: Command[];
  snapshots: Snapshot[];
  log: LogEntry[];
}

export interface Replayed {
  state: RunState;
  log: LogEntry[];
  snapshots: Snapshot[];
}

export function exportRun(run: Run, dataHash: string): RunFile {
  return JSON.parse(JSON.stringify({ format: 1, seed: run.seed, dataHash, inputs: run.inputs, snapshots: run.snapshots, log: run.log })) as RunFile;
}

export function replay(ctx: RunContext, seed: number, inputs: readonly Command[]): Replayed {
  const run = runAll(seed, inputs, ctx);
  return { state: run.state, log: run.log, snapshots: run.snapshots };
}

/** Checks the shape of an exported file; null when it is fine, else the problem. */
export function runFileProblem(file: unknown): string | null {
  if (file === null || typeof file !== 'object') return 'not a JSON object';
  const f = file as Partial<RunFile>;
  if (f.format !== 1) return `unknown format ${JSON.stringify(f.format)}`;
  if (typeof f.seed !== 'number' || !Number.isInteger(f.seed)) return 'seed must be an integer';
  if (!Array.isArray(f.inputs)) return 'inputs must be a list';
  if (typeof f.dataHash !== 'string') return 'dataHash must be a string';
  return null;
}

/** Replays an exported file; warns `data-changed` when it was made with other data, and still runs. */
export function replayFile(ctx: RunContext, file: unknown, currentHash: string): (Replayed & { warnings: string[] }) | { error: string } {
  const problem = runFileProblem(file);
  if (problem) return { error: problem };
  const f = file as RunFile;
  const warnings = f.dataHash === currentHash ? [] : ['data-changed'];
  return { ...replay(ctx, f.seed, f.inputs), warnings };
}
