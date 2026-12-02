// Reads games, their data files and the kit schemas from disk (Node only).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const kitDir = join(repoRoot, 'packages', 'horror-kit');
export const schemasDir = join(kitDir, 'schemas');

export interface GameDir {
  name: string;
  dir: string;
  dataDir: string | null;
}

export interface JsonFiles {
  files: Record<string, unknown>;
  parseErrors: { file: string; message: string }[];
}

export function listGames(): GameDir[] {
  const gamesDir = join(repoRoot, 'games');
  return readdirSync(gamesDir)
    .filter((name) => statSync(join(gamesDir, name)).isDirectory())
    .sort()
    .map((name) => {
      const dir = join(gamesDir, name);
      const dataDir = join(dir, 'data');
      return { name, dir, dataDir: existsSync(dataDir) ? dataDir : null };
    });
}

/** Every `*.json` in a folder, parsed, keyed by file name (sorted). */
export function readJsonFolder(dir: string, suffix = '.json'): JsonFiles {
  const files: Record<string, unknown> = {};
  const parseErrors: JsonFiles['parseErrors'] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(suffix)).sort()) {
    try {
      files[file] = JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (err) {
      parseErrors.push({ file, message: err instanceof Error ? err.message : String(err) });
    }
  }
  return { files, parseErrors };
}

export function readSchemas(): JsonFiles {
  return readJsonFolder(schemasDir, '.schema.json');
}

export interface KitBoundaryConfig {
  forbid: string[];
  allow: string[];
}

export function readKitBoundaryConfig(gameDir: string): KitBoundaryConfig {
  const path = join(gameDir, 'kit-boundary.json');
  if (!existsSync(path)) return { forbid: [], allow: [] };
  const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<KitBoundaryConfig>;
  return { forbid: raw.forbid ?? [], allow: raw.allow ?? [] };
}

/** All files under `dir` (recursive) whose name passes `keep`, sorted. */
export function walkFiles(dir: string, keep: (file: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules') continue;
      out.push(...walkFiles(full, keep));
    } else if (keep(entry.name)) {
      out.push(full);
    }
  }
  return out.sort();
}
