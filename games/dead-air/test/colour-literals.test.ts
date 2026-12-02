// No colour literals in the game page or its code: colours come from the theme, the page from palette variables (Req 7.4).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../../../tools/scripts/lib/load-game-data.ts';
import { cssColourProblems, FUNC, HEX, HEX_NUMBER, NAMED_RE } from './colour-patterns.ts';

const gameDir = join(repoRoot, 'games', 'dead-air');

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return files(full);
    return /\.(css|ts)$/.test(e.name) ? [full] : [];
  });
}

describe('game colours', () => {
  const all = [...files(join(gameDir, 'src')), join(gameDir, 'index.html')];

  it('finds the game code, the stage CSS and the page', () => {
    expect(all.some((f) => f.endsWith('main.ts'))).toBe(true);
    expect(all.some((f) => f.endsWith('stage.css'))).toBe(true);
  });

  for (const file of all) {
    it(`${file.slice(gameDir.length + 1).replaceAll('\\', '/')} has no colour literal`, () => {
      const text = readFileSync(file, 'utf8');
      const problems: string[] = [];
      if (file.endsWith('.css')) {
        problems.push(...cssColourProblems(text));
      } else {
        text.split(/\r?\n/).forEach((line, i) => {
          if (HEX.test(line) || FUNC.test(line) || HEX_NUMBER.test(line)) problems.push(`${i + 1}: ${line.trim()}`);
          if (/style|color|colour|fill|tint/i.test(line) && NAMED_RE.test(line.replace(/\/\/.*$/, ''))) problems.push(`${i + 1}: ${line.trim()}`);
        });
      }
      expect(problems).toEqual([]);
    });
  }
});
