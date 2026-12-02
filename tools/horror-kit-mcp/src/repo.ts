// One game's files on disk, read on demand. Nothing is cached for longer than a second, so edits show up at once.
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Options } from './args.ts';
import { ToolError } from './closest.ts';

export type Json = null | boolean | number | string | Json[] | { [k: string]: Json };
export type Obj = { [k: string]: Json };
export const rec = (v: unknown): Obj | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null);
export const arr = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);
export const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
export const num = (v: unknown): number | null => (typeof v === 'number' ? v : null);

const TTL_MS = 1000;

export interface Repo {
  readonly root: string;
  readonly game: string;
  readonly saves: string | null;
  readonly gameDir: string;
  readonly dataDir: string;
  readonly assetsDir: string;
  readonly kitDir: string;
  /** Parsed JSON at an absolute path (null when the file is missing); throws on a parse error. */
  json(path: string): unknown;
  /** Data files of the game, parsed, keyed by file name. */
  dataFiles(): { files: Record<string, Json>; parseErrors: { file: string; message: string }[] };
  /** Every file under the game's assets/, as a path relative to assets/ with forward slashes. */
  assetFiles(): string[];
  /** Asset paths by file name (`bg_x.png` → [`backgrounds/bg_x.png`]). */
  assetsByName(): Map<string, string[]>;
  /** [width, height] of a PNG under assets/, read from its header. */
  pngSize(rel: string): [number, number] | null;
  /** The game's data manifest (file name → kit role), from src/data/manifest.ts. */
  manifest(): Promise<Record<string, string>>;
  /** All text of the game's src/ TypeScript, for "is this key used in code". */
  sourceText(): string;
}

function walk(dir: string, prefix: string, out: string[]): void {
  if (!existsSync(dir)) return;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules') continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) walk(join(dir, e.name), rel, out);
    else out.push(rel);
  }
}

function readPngSize(path: string): [number, number] | null {
  if (!existsSync(path)) return null;
  const fd = openSync(path, 'r');
  try {
    const head = Buffer.alloc(24);
    if (readSync(fd, head, 0, 24, 0) < 24 || head.readUInt32BE(12) !== 0x49484452) return null;
    return [head.readUInt32BE(16), head.readUInt32BE(20)];
  } finally {
    closeSync(fd);
  }
}

export function openRepo(opts: Options): Repo {
  const gameDir = join(opts.root, 'games', opts.game);
  const dataDir = join(gameDir, 'data');
  const assetsDir = join(gameDir, 'assets');
  const cache = new Map<string, { at: number; value: unknown }>();
  const cached = <T>(key: string, make: () => T): T => {
    const hit = cache.get(key);
    const now = Date.now();
    if (hit && now - hit.at < TTL_MS) return hit.value as T;
    const value = make();
    cache.set(key, { at: now, value });
    return value;
  };

  const repo: Repo = {
    root: opts.root,
    game: opts.game,
    saves: opts.saves,
    gameDir,
    dataDir,
    assetsDir,
    kitDir: join(opts.root, 'packages', 'horror-kit'),
    json: (path) =>
      cached(`json:${path}`, () => {
        if (!existsSync(path)) return null;
        try {
          return JSON.parse(readFileSync(path, 'utf8')) as unknown;
        } catch (e) {
          throw new ToolError(`${basename(path)} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
        }
      }),
    dataFiles: () =>
      cached('data', () => {
        const files: Record<string, Json> = {};
        const parseErrors: { file: string; message: string }[] = [];
        if (!existsSync(dataDir)) return { files, parseErrors };
        for (const file of readdirSync(dataDir).filter((f) => f.endsWith('.json')).sort()) {
          try {
            files[file] = JSON.parse(readFileSync(join(dataDir, file), 'utf8')) as Json;
          } catch (e) {
            parseErrors.push({ file, message: e instanceof Error ? e.message : String(e) });
          }
        }
        return { files, parseErrors };
      }),
    assetFiles: () =>
      cached('assets', () => {
        const out: string[] = [];
        walk(assetsDir, '', out);
        return out.sort();
      }),
    assetsByName: () =>
      cached('byName', () => {
        const map = new Map<string, string[]>();
        for (const rel of repo.assetFiles()) {
          const name = rel.slice(rel.lastIndexOf('/') + 1);
          map.set(name, [...(map.get(name) ?? []), rel]);
        }
        return map;
      }),
    pngSize: (rel) => cached(`png:${rel}`, () => readPngSize(join(assetsDir, rel))),
    manifest: async () => {
      const path = join(gameDir, 'src', 'data', 'manifest.ts');
      if (!existsSync(path)) throw new ToolError(`games/${opts.game}/src/data/manifest.ts is missing (it maps data files to kit schemas)`);
      // The query string makes Node re-read the file at most once a second.
      const mod = (await import(`${pathToFileURL(path).href}?t=${Math.floor(Date.now() / TTL_MS)}`)) as { manifest?: unknown };
      const m = rec(mod.manifest);
      if (!m) throw new ToolError(`games/${opts.game}/src/data/manifest.ts exports no manifest`);
      return Object.fromEntries(Object.entries(m).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : [])));
    },
    sourceText: () =>
      cached('src', () => {
        const files: string[] = [];
        walk(join(gameDir, 'src'), '', files);
        return files
          .filter((f) => f.endsWith('.ts'))
          .map((f) => readFileSync(join(gameDir, 'src', f), 'utf8'))
          .join('\n');
      }),
  };
  return repo;
}

/** A data file's parsed JSON by kit role (e.g. `entity` → entities.json), through the game manifest. */
export async function dataOfRole(repo: Repo, role: string): Promise<{ file: string; json: Obj }> {
  const manifest = await repo.manifest();
  const file = Object.keys(manifest).find((f) => manifest[f] === role);
  if (!file) throw new ToolError(`the game manifest gives no file the role "${role}"`);
  const json = rec(repo.dataFiles().files[file]);
  if (!json) throw new ToolError(`${file} is missing or not a JSON object`);
  return { file, json };
}
