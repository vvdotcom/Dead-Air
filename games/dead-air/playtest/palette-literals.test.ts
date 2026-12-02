// Every colour on the playtest page comes from dead-air-16.css custom properties (Req 2.2).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cssColourProblems, FUNC, HEX, NAMED_RE } from '../test/colour-patterns.ts';

const root = fileURLToPath(new URL('.', import.meta.url));
const self = fileURLToPath(import.meta.url);

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'screenshots' || e.name === 'node_modules' ? [] : files(full);
    return /\.(css|ts)$/.test(e.name) && full !== self ? [full] : [];
  });
}

describe('playtest colours', () => {
  const all = files(root);

  it('finds the playtest CSS and TS', () => {
    expect(all.some((f) => f.endsWith('styles.css'))).toBe(true);
    expect(all.some((f) => f.endsWith('shell.ts'))).toBe(true);
  });

  for (const file of all) {
    it(`${file.slice(root.length).replaceAll('\\', '/')} uses palette variables only`, () => {
      const text = readFileSync(file, 'utf8');
      const problems: string[] = [];
      if (file.endsWith('.css')) {
        problems.push(...cssColourProblems(text));
      } else {
        text.split(/\r?\n/).forEach((line, i) => {
          if (HEX.test(line) || FUNC.test(line)) problems.push(`${i + 1}: ${line.trim()}`);
          if (/style/i.test(line) && NAMED_RE.test(line)) problems.push(`${i + 1}: ${line.trim()}`);
        });
      }
      expect(problems).toEqual([]);
    });
  }
});
