// The palette keys in game.json `boot` exist in the active theme (Req 7.3).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseTheme } from 'horror-kit';
import { describe, expect, it } from 'vitest';
import { kitDir, repoRoot } from '../../../tools/scripts/lib/load-game-data.ts';

interface BootBlock {
  background: string;
  loadingBar: { border: string; track: string; fill: string };
}

const game = JSON.parse(readFileSync(join(repoRoot, 'games', 'dead-air', 'data', 'game.json'), 'utf8')) as { theme: string; boot: BootBlock };
const themeFile = join(kitDir, 'themes', `${game.theme}.json`);
const theme = parseTheme(JSON.parse(readFileSync(themeFile, 'utf8')), themeFile);

describe('stage.css letterbox', () => {
  const css = readFileSync(join(repoRoot, 'games', 'dead-air', 'src', 'stage', 'stage.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const variable = `var(--${game.boot.background.toLowerCase()})`;

  for (const selector of ['html,\\s*body', '#stage']) {
    it(`${selector.replace('\\s*', ' ')} is painted with ${variable}`, () => {
      const block = new RegExp(`(^|\\n)\\s*${selector}\\s*\\{([^}]*)\\}`).exec(css);
      expect(block?.[2]).toContain(`background: ${variable}`);
    });
  }
});

describe('boot palette keys', () => {
  const keys = { background: game.boot.background, ...game.boot.loadingBar };
  for (const [name, key] of Object.entries(keys)) {
    if (name === 'rect') continue;
    it(`boot ${name} (${String(key)}) is in theme ${game.theme}`, () => {
      expect(Object.keys(theme.palette)).toContain(key);
    });
  }
});
