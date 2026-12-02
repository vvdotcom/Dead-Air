// One run against the real game in this repo (whatever game the data describes; ids come from its data).
import { describe, expect, it } from 'vitest';
import { parseArgs } from '../src/args.ts';
import { openRepo } from '../src/repo.ts';
import { callTool } from '../src/server.ts';
import { realRoot } from './fixture-repo.ts';

const GAME = 'dead-air';
const repo = openRepo(parseArgs(['--root', realRoot, '--game', GAME], realRoot));

async function ok(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const r = await callTool(repo, name, args);
  if (r.isError) throw new Error(`${name} failed: ${r.text}`);
  return JSON.parse(r.text);
}

describe(`the real game (${GAME})`, () => {
  it('answers every lookup from its own data', async () => {
    const entities = await ok('list_entities');
    expect(entities.length).toBeGreaterThan(0);
    const first = await ok('get_entity', { id: entities[0].id });
    expect(first.resolved.missing).toEqual({ images: [], sheets: [], anims: [], sounds: [] });
    const area = (await ok('get_area', { id: first.entity.areas[0] })).area;
    const plan = await ok('load_plan', { area: area.id });
    expect(plan.total.textureBytes).toBeGreaterThan(0);
    expect((await ok('get_gdd_section', { section: '5' })).heading).toMatch(/^5\. /);
    expect((await ok('get_palette')).count).toBeGreaterThan(0);
    expect((await ok('list_anims')).length).toBeGreaterThan(0);
  });

  it('validate_data agrees with validate:data (no errors), and asset_gaps finds no missing reference', async () => {
    expect(await ok('validate_data')).toMatchObject({ errors: [] });
    expect((await ok('asset_gaps')).missing).toEqual({ images: [], sheets: [], anims: [], sounds: [], files: [] });
  });
});
