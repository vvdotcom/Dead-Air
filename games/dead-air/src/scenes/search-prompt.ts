// The prompt at a container (spec inventory-loot Req 4.2, task 11): before the first search it says what the search
// costs (`E SEARCH 2 MIN NOISE +1`, and `NERVE -1` for the body), from the container's own `search` numbers and the
// words in `explore.labels`; once searched it only opens (`E LOOK`). Pure, so the hook and the prompt agree.
import type { Hotspot } from 'horror-kit';

export function searchPrompt(h: Hotspot, searched: boolean, labels: Record<string, string>): string | null {
  if (h.kind !== 'search' || !h.search) return null;
  if (searched) return labels['look'] ?? null;
  const s = h.search;
  const fill = (text: string | undefined, v: number): string => (text ?? '').replace('{v}', String(v));
  const parts = [labels['search'] ?? '', fill(labels['searchMinutes'], s.minutes)];
  if (s.noise > 0) parts.push(fill(labels['searchNoise'], s.noise));
  if (s.nerve > 0) parts.push(fill(labels['searchNerve'], s.nerve));
  return parts.filter((p) => p !== '').join(' ');
}
