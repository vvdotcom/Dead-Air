// Logic for `check:kit-boundary`: which names are forbidden in kit code, and where they appear.
import { containsPhrase, toWords } from './words.ts';
import type { KitBoundaryConfig } from './load-game-data.ts';

export interface Phrase {
  text: string;
  words: string[];
  from: string;
}

export interface Finding {
  file: string;
  line: number;
  phrase: string;
  text: string;
}

type Json = unknown;

function asRecord(value: Json): Record<string, Json> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, Json>) : null;
}

function asArray(value: Json): Json[] {
  return Array.isArray(value) ? value : [];
}

function str(value: Json): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function dropThe(name: string): string {
  return name.replace(/^the\s+/i, '');
}

function fileStem(path: string): string {
  const base = path.split(/[\\/]/).pop() ?? path;
  return base.replace(/\.[A-Za-z0-9]+$/, '');
}

function collectStrings(value: Json, out: string[]): void {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else {
    const rec = asRecord(value);
    if (rec) Object.values(rec).forEach((v) => collectStrings(v, out));
  }
}

/** Forbidden phrases for one game, from its data files (keyed by file name) and its config. */
export function forbiddenPhrases(files: Record<string, Json>, config: KitBoundaryConfig): Phrase[] {
  const raw: { text: string; from: string }[] = [];
  const addIdName = (entries: Json[], from: string): void => {
    for (const entry of entries) {
      const rec = asRecord(entry);
      if (!rec) continue;
      const id = str(rec['id']);
      const name = str(rec['name']);
      if (id) raw.push({ text: id, from: `${from} id` });
      if (name) raw.push({ text: dropThe(name), from: `${from} name` });
    }
  };

  addIdName(asArray(asRecord(files['entities.json'])?.['entities']), 'entities.json');
  const areas = asArray(asRecord(files['areas.json'])?.['areas']);
  addIdName(areas, 'areas.json');
  for (const area of areas) {
    const backgrounds: string[] = [];
    collectStrings(asRecord(area)?.['background'], backgrounds);
    for (const bg of backgrounds) raw.push({ text: fileStem(bg), from: 'areas.json background' });
  }
  addIdName(asArray(asRecord(files['riders.json'])?.['riders']), 'riders.json');
  addIdName(asArray(asRecord(files['economy.json'])?.['buyers']), 'economy.json buyer');
  const title = str(asRecord(files['game.json'])?.['title']);
  if (title) raw.push({ text: title, from: 'game.json title' });
  for (const f of config.forbid) raw.push({ text: f, from: 'kit-boundary.json forbid' });

  const allow = new Set(config.allow.map((a) => toWords(a).join(' ')));
  const seen = new Map<string, Phrase>();
  for (const { text, from } of raw) {
    const words = toWords(text);
    const key = words.join(' ');
    if (words.length === 0 || allow.has(key) || seen.has(key)) continue;
    seen.set(key, { text: key, words, from });
  }
  return [...seen.values()].sort((a, b) => a.text.localeCompare(b.text));
}

const IMPORT_SPEC = /(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|^\s*import\s+)(['"`])([^'"`]+)\1/g;

function importsFromGames(line: string): string | null {
  for (const m of line.matchAll(IMPORT_SPEC)) {
    const spec = m[2] ?? '';
    if (/(^|[\\/])games[\\/]/.test(spec)) return spec;
  }
  return null;
}

/** Findings in one file's text. */
export function scanText(file: string, text: string, phrases: readonly Phrase[]): Finding[] {
  const findings: Finding[] = [];
  text.split(/\r?\n/).forEach((lineText, index) => {
    const spec = importsFromGames(lineText);
    if (spec) findings.push({ file, line: index + 1, phrase: `import from games/ (${spec})`, text: lineText.trim() });
    const words = toWords(lineText);
    for (const phrase of phrases) {
      if (containsPhrase(words, phrase.words)) {
        findings.push({ file, line: index + 1, phrase: phrase.text, text: lineText.trim() });
      }
    }
  });
  return findings;
}
