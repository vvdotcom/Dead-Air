// Which PNGs under games/*/assets the art checks look at, and each game's theme palette (tech.md hook contract).
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { parseTheme, themeColours } from '../../../packages/horror-kit/src/render/palette.ts';
import { kitDir, listGames, repoRoot, walkFiles } from './load-game-data.ts';

/** Repo-relative path with forward slashes. */
export function toRel(path: string, root: string = repoRoot): string {
  return relative(root, path).replaceAll('\\', '/');
}

/** Every PNG under games/<game>/assets, repo-relative, sorted. */
export function listAssetPngs(): string[] {
  return listGames()
    .flatMap((g) => walkFiles(join(g.dir, 'assets'), (f) => f.toLowerCase().endsWith('.png')))
    .map((p) => toRel(p))
    .sort();
}

function parts(rel: string): { inAssets: boolean; folders: string[]; base: string } {
  const segs = rel.replaceAll('\\', '/').split('/');
  const i = segs.indexOf('assets');
  const inAssets = segs[0] === 'games' && i === 2;
  return { inAssets, folders: inAssets ? segs.slice(i + 1, -1) : [], base: segs.at(-1) ?? '' };
}

/** check:palette: every assets PNG except concept/, fonts/ and fx-* sheets. */
export function inPaletteScope(rel: string): boolean {
  const p = parts(rel);
  return p.inAssets && p.base.toLowerCase().endsWith('.png') && p.folders[0] !== 'concept' && p.folders[0] !== 'fonts' && !p.base.startsWith('fx-');
}

/** check:dither: every assets PNG except concept/ and fx-* sheets. */
export function inDitherScope(rel: string): boolean {
  const p = parts(rel);
  return p.inAssets && p.base.toLowerCase().endsWith('.png') && p.folders[0] !== 'concept' && !p.base.startsWith('fx-');
}

/** The game folder name of a repo-relative asset path. */
export function gameOf(rel: string): string {
  return rel.replaceAll('\\', '/').split('/')[1] ?? '';
}

const palettes = new Map<string, ReadonlySet<number>>();

/** The 16 colours of a game's active theme (game.json `theme` → packages/horror-kit/themes/<theme>.json), as 0xRRGGBB. */
export function paletteOf(game: string): ReadonlySet<number> {
  const cached = palettes.get(game);
  if (cached) return cached;
  const gameJson = join(repoRoot, 'games', game, 'data', 'game.json');
  if (!existsSync(gameJson)) throw new Error(`games/${game}/data/game.json not found: no theme for its assets`);
  const theme = (JSON.parse(readFileSync(gameJson, 'utf8')) as { theme?: unknown }).theme;
  if (typeof theme !== 'string') throw new Error(`games/${game}/data/game.json has no theme`);
  const file = join(kitDir, 'themes', `${theme}.json`);
  const colours = themeColours(parseTheme(JSON.parse(readFileSync(file, 'utf8')), toRel(file)));
  palettes.set(game, colours);
  return colours;
}

/** Repo-relative paths to check: the picked files in scope (with the skipped ones), or everything in scope. */
export function selectPngs(picked: readonly string[], inScope: (rel: string) => boolean, cwd: string): { files: string[]; skipped: string[] } {
  if (picked.length === 0) return { files: listAssetPngs().filter(inScope), skipped: [] };
  const rels = picked.map((p) => toRel(isAbsolute(p) ? p : resolve(cwd, p)));
  return { files: [...new Set(rels.filter(inScope))].sort(), skipped: rels.filter((r) => !inScope(r)) };
}
