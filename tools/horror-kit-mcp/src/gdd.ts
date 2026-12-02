// get_gdd_section: one section of docs/GDD.md, by number ("5", "§3a", "8 A") or by a heading fragment.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { notFound, ToolError } from './closest.ts';
import type { Repo } from './repo.ts';

interface Heading {
  level: number;
  title: string;
  start: number;
  end: number;
}

function headings(lines: readonly string[]): Heading[] {
  const out: Heading[] = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const m = fenced ? null : /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
    if (m) out.push({ level: (m[1] ?? '').length, title: m[2] ?? '', start: i, end: lines.length });
  });
  for (const [i, h] of out.entries()) {
    const next = out.slice(i + 1).find((n) => n.level <= h.level);
    if (next) h.end = next.start;
  }
  return out;
}

/** The number a heading starts with, lower-cased ("3a. Saving" → "3a"). */
const numberOf = (title: string): string | null => /^(\d+[a-z]?)\.?\s/i.exec(title)?.[1]?.toLowerCase() ?? null;

export function getGddSection(repo: Repo, args: { section: string }): unknown {
  const path = join(repo.root, 'docs', 'GDD.md');
  if (!existsSync(path)) throw new ToolError('docs/GDD.md is missing');
  const lines = readFileSync(path, 'utf8').split(/\r?\n/);
  const all = headings(lines);
  const q = args.section.replace(/§/g, '').trim();
  let hit: Heading | undefined;

  const m = /^(\d+)(\s*)([a-z])?$/i.exec(q);
  if (m) {
    const n = m[1] ?? '';
    const letter = m[3];
    const numbered = (): Heading | undefined => all.find((h) => numberOf(h.title) === (letter ? `${n}${letter.toLowerCase()}` : n));
    // "8 A" (with a space): a sub-heading of section 8 with "A" as a word of its own ("Night A · ...").
    const lettered = (): Heading | undefined => {
      const parent = all.find((h) => numberOf(h.title) === n);
      return parent && letter ? all.find((h) => h.start > parent.start && h.start < parent.end && h.title.split(/\s+/).includes(letter.toUpperCase())) : undefined;
    };
    hit = m[2] && letter ? (lettered() ?? numbered()) : (numbered() ?? lettered());
  } else if (q) {
    const lq = q.toLowerCase();
    hit = all.find((h) => h.title.toLowerCase().includes(lq));
  }
  if (!hit) throw notFound('GDD section', args.section, all.filter((h) => h.level > 1).map((h) => h.title));
  return { heading: hit.title, level: hit.level, line: hit.start + 1, markdown: lines.slice(hit.start, hit.end).join('\n').trimEnd() };
}
