// Full data check for one game: parse, schema validation through the manifest, kit references, game cross-checks.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createValidator, fileOfRole, validateDataSet } from '../../../packages/horror-kit/src/data/validate.ts';
import { checkReferences } from '../../../packages/horror-kit/src/data/references.ts';
import type { DataError, KitData, Manifest, ShopBindings } from '../../../packages/horror-kit/src/data/types.ts';
import { readJsonFolder, readSchemas, type GameDir } from './load-game-data.ts';

export interface GameCheck {
  game: string;
  files: Record<string, unknown>;
  data: KitData | null;
  errors: DataError[];
}

async function importIfExists<T>(path: string): Promise<T | null> {
  return existsSync(path) ? ((await import(pathToFileURL(path).href)) as T) : null;
}

export async function checkGameData(game: GameDir): Promise<GameCheck> {
  if (!game.dataDir) return { game: game.name, files: {}, data: null, errors: [] };
  const { files, parseErrors } = readJsonFolder(game.dataDir);
  const schemas = readSchemas();
  const errors: DataError[] = [
    ...parseErrors.map((e) => ({ file: e.file, pointer: '/', message: `invalid JSON: ${e.message}` })),
    ...schemas.parseErrors.map((e) => ({ file: e.file, pointer: '/', message: `invalid JSON: ${e.message}` })),
  ];

  const manifestModule = await importIfExists<{ manifest: Manifest }>(join(game.dir, 'src', 'data', 'manifest.ts'));
  if (!manifestModule) {
    errors.push({ file: '(game)', pointer: '/', message: `games/${game.name}/src/data/manifest.ts is missing` });
    return { game: game.name, files, data: null, errors };
  }
  const { manifest } = manifestModule;

  const result = validateDataSet(files, manifest, createValidator(schemas.files));
  errors.push(...result.errors);
  if (!result.data || errors.length > 0) return { game: game.name, files, data: null, errors };

  errors.push(...checkReferences(result.data, (role) => fileOfRole(manifest, role)));
  const bindings = await importIfExists<{ shopBindings: ShopBindings }>(join(game.dir, 'src', 'data', 'shop-bindings.ts'));
  const cross = await importIfExists<{ crossCheck: (d: KitData, b: ShopBindings, e: string, i: string) => DataError[] }>(
    join(game.dir, 'src', 'data', 'cross-checks.ts'),
  );
  if (bindings && cross) {
    errors.push(...cross.crossCheck(result.data, bindings.shopBindings, fileOfRole(manifest, 'economy'), fileOfRole(manifest, 'items')));
  }
  return { game: game.name, files, data: errors.length === 0 ? result.data : null, errors };
}
