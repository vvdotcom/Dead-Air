// The active theme (game.json `theme`), read from packages/horror-kit/themes at build time.
import { parseTheme, type Theme } from 'horror-kit';

const themes = import.meta.glob<unknown>('../../../../packages/horror-kit/themes/*.json', { eager: true, import: 'default' });
const parsed = new Map<string, Theme>();

export function loadTheme(name: string): Theme {
  const cached = parsed.get(name);
  if (cached) return cached;
  const entry = Object.entries(themes).find(([path]) => path.endsWith(`/${name}.json`));
  if (!entry) throw new Error(`theme "${name}" not found in packages/horror-kit/themes`);
  const theme = parseTheme(entry[1], `packages/horror-kit/themes/${name}.json`);
  parsed.set(name, theme);
  return theme;
}
