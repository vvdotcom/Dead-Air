// Tool errors and the "did you mean" list that comes with a lookup that found nothing.

/** A tool call that can't be answered; the server returns it as an isError result. */
export class ToolError extends Error {}

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row.push(Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = row;
  }
  return prev[b.length] ?? 0;
}

/** The `n` candidates nearest to `query` (substring hits first, then edit distance). */
export function closest(query: string, candidates: readonly string[], n = 3): string[] {
  const q = query.toLowerCase();
  return [...new Set(candidates)]
    .map((c) => {
      const lc = c.toLowerCase();
      return { c, score: lc.includes(q) || q.includes(lc) ? -1 : distance(q, lc) };
    })
    .sort((a, b) => a.score - b.score || a.c.localeCompare(b.c))
    .slice(0, n)
    .map((x) => x.c);
}

export function notFound(kind: string, query: string, candidates: readonly string[]): ToolError {
  const near = closest(query, candidates);
  return new ToolError(`no ${kind} "${query}"${near.length ? `; closest: ${near.join(', ')}` : ''}`);
}
