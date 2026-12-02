// Log entries: every cost, roll and threshold crossing of a run, with its numbers and their data source.

export type LogKind = 'meter' | 'time' | 'roll' | 'threshold' | 'transition' | 'input' | 'info' | 'error';

export const LOG_KINDS: readonly LogKind[] = ['meter', 'time', 'roll', 'threshold', 'transition', 'input', 'info', 'error'];

export type LogValue = number | string | boolean | null;

export interface LogEntry {
  seq: number;
  night: number;
  /** `HH:MM`, or null before the clock starts. */
  clock: string | null;
  phase: string;
  kind: LogKind;
  text: string;
  numbers: Record<string, LogValue>;
  /** Data paths of the numbers, as `<role>#<JSON pointer>`, for example `economy#/shop/cassette`. */
  src: string[];
}

export type LogDraft = Omit<LogEntry, 'seq'>;

export type Emit = (entry: LogDraft) => void;

/** Kinds whose entries must name the data their numbers came from. */
export const SOURCED_KINDS: readonly LogKind[] = ['meter', 'time', 'roll', 'threshold'];

/** Numbers the entries of a sequence, starting after `lastSeq`. */
export function withSeq(drafts: readonly LogDraft[], lastSeq: number): LogEntry[] {
  return drafts.map((d, i) => ({ seq: lastSeq + i + 1, ...d }));
}

/** A JSON pointer path inside a role's file, for `src`. */
export function srcOf(role: string, ...path: (string | number)[]): string {
  const pointer = path.map((p) => String(p).replaceAll('~', '~0').replaceAll('/', '~1')).join('/');
  return `${role}#/${pointer}`;
}
