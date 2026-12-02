// The kit data for the game page: every data file by its role (manifest.ts). The files are validated against the kit
// schemas at build time (`pnpm validate:data`, part of `build:web`) and in the tests, so the page skips Ajv.
import type { KitData, Role } from 'horror-kit';
import { buildContext } from './context.ts';
import { manifest } from './manifest.ts';

const modules = import.meta.glob<unknown>('../../data/*.json', { eager: true, import: 'default' });

export function gameKitData(): KitData {
  const data: Partial<Record<Role, unknown>> = {};
  for (const [path, json] of Object.entries(modules)) {
    const role = manifest[path.split('/').pop() ?? path];
    if (role) data[role] = structuredClone(json);
  }
  return data as unknown as KitData;
}

export const gameContext = (): ReturnType<typeof buildContext> => buildContext(gameKitData());
