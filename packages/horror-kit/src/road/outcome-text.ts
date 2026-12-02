// A road outcome from data as text: what a success or a failure does (shared by the playtest panel and the game's
// event card, so both say the same thing).
import type { Outcome } from '../data/types.ts';

export function outcomeText(outcome: Outcome | undefined): string {
  if (outcome === undefined) return 'nothing';
  if (typeof outcome === 'string') {
    const m = /^standoff:([a-z0-9-]+)@([a-z0-9-]+)$/.exec(outcome);
    if (m) return `standoff with ${m[1]} (${m[2]})`;
    return outcome;
  }
  const parts = Object.entries(outcome).map(([k, v]) => {
    if (k === 'note') return `"${String(v)}"`;
    if (typeof v === 'number') return `${k} ${v > 0 ? '+' : ''}${v}`;
    return `${k} ${String(v)}`;
  });
  return parts.length === 0 ? 'nothing' : parts.join(', ');
}
