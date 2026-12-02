// Every tool against the fixture game (test/fixture, copied to a temp folder by fixture-repo.ts).
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseArgs, StartError } from '../src/args.ts';
import { callTool } from '../src/server.ts';
import { TOOLS } from '../src/tools.ts';
import { makeFixture, type Fixture } from './fixture-repo.ts';

let fx: Fixture;
beforeAll(async () => {
  fx = await makeFixture();
});

async function ok(name: string, args: Record<string, unknown> = {}): Promise<any> {
  const r = await callTool(fx.repo, name, args);
  if (r.isError) throw new Error(`${name} failed: ${r.text}`);
  return JSON.parse(r.text);
}

async function err(name: string, args: Record<string, unknown> = {}): Promise<string> {
  const r = await callTool(fx.repo, name, args);
  expect(r.isError).toBe(true);
  return r.text;
}

describe('start-up', () => {
  it('picks the only game, or the named one; refuses a root without games/ or the kit, and an unclear game', () => {
    expect(parseArgs(['--root', fx.root], '/').game).toBe('tiny');
    expect(() => parseArgs(['--root', join(fx.root, 'docs')], '/')).toThrow(StartError);
    expect(() => parseArgs(['--root', fx.root, '--game', 'nope'], '/')).toThrow(/no game "nope"/);
    mkdirSync(join(fx.root, 'games', 'second'), { recursive: true });
    expect(() => parseArgs(['--root', fx.root], '/')).toThrow(/several games in games\/ \(second, tiny\)/);
    expect(parseArgs(['--root', fx.root, '--game', 'tiny'], '/').game).toBe('tiny');
    expect(() => parseArgs(['--bogus'], fx.root)).toThrow(/unknown argument/);
  });

  it('every tool has a one-sentence description and an input shape', () => {
    expect(TOOLS.map((t) => t.name)).toEqual(['list_entities', 'get_entity', 'get_area', 'get_gdd_section', 'find_asset', 'list_anims', 'get_palette', 'load_plan', 'validate_data', 'asset_gaps', 'list_saves', 'read_save']);
    for (const t of TOOLS) {
      expect(t.description).toMatch(/^[A-Z].+\.$/);
      expect(t.description.split(/\.\s/).length).toBe(1);
      expect(typeof t.input).toBe('object');
    }
  });

  it('rejects unknown arguments to a tool', async () => {
    expect(await err('get_entity', { id: 'shade', extra: 1 })).toMatch(/bad arguments/);
  });
});

describe('content lookups', () => {
  it('list_entities: id, name, tier, areas, rule; filtered by tier', async () => {
    expect(await ok('list_entities')).toEqual([
      { id: 'shade', name: 'The Shade', tier: 'main', areas: ['house'], rule: 'Moves in the dark.' },
      { id: 'moth', name: 'Moth', tier: 'lesser', areas: ['house'], rule: 'drawn-to-light' },
    ]);
    expect((await ok('list_entities', { tier: 'lesser' })).map((e: { id: string }) => e.id)).toEqual(['moth']);
    expect(await err('list_entities', { tier: 'boss' })).toMatch(/closest: /);
  });

  it('get_entity resolves the sheet, anims with frame counts, the standoff image and sounds', async () => {
    const r = await ok('get_entity', { id: 'shade' });
    expect(r.entity.id).toBe('shade');
    expect(r.resolved.sheets).toEqual([{ key: 'shade', image: { name: 'shade.png', file: 'assets/sprites/sheets/shade.png', size: [16, 8] }, frameWidth: 8, frameHeight: 8, frames: 2, origin: { x: 0.5, y: 1 } }]);
    expect(r.resolved.anims).toEqual([{ key: 'shade-idle', sheet: 'shade', frames: 2, frameRate: 4, repeat: -1 }]);
    expect(r.resolved.images).toEqual([{ name: 'so_shade.png', file: 'assets/standoff/so_shade.png', size: [20, 10] }]);
    expect(r.resolved.sounds).toEqual([{ key: 'hiss', file: 'assets/audio/sfx/hiss.wav', seconds: 0.5, loop: false }]);
    const moth = await ok('get_entity', { id: 'moth' });
    expect(moth.resolved.missing).toEqual({ images: [], sheets: ['moth'], anims: ['moth-fly'], sounds: ['buzz'] });
  });

  it('get_entity names the three closest ids when not found', async () => {
    expect(await err('get_entity', { id: 'shad' })).toBe('no entity "shad"; closest: shade, moth');
  });

  it('get_area: backgrounds with files and sizes, signal spots, the puzzles that use it; one room', async () => {
    const r = await ok('get_area', { id: 'house' });
    expect(r.backgrounds).toEqual([
      { name: 'bg_room.png', file: 'assets/backgrounds/bg_room.png', size: [32, 18] },
      { name: 'bg_room_tape.png', file: null, size: null },
    ]);
    expect(r.signal).toHaveLength(2);
    expect(r.puzzles.map((p: { id: string }) => p.id)).toEqual(['house-chain']);
    const room = await ok('get_area', { id: 'house', room: 'cellar' });
    expect(room.room.id).toBe('cellar');
    expect(room.interactables.map((i: { id: string }) => i.id)).toEqual(['box']);
    expect(room.placements).toHaveLength(1);
    expect(room.signal.map((s: { where: string }) => s.where)).toEqual(['stairs']);
    expect(await err('get_area', { id: 'house', room: 'attic' })).toMatch(/no room in house "attic"/);
    expect(await err('get_area', { id: 'hose' })).toMatch(/closest: house/);
  });

  it('get_gdd_section by number, §, "2 A" and heading text; returns only that section; code fences are not headings', async () => {
    const two = await ok('get_gdd_section', { section: '2' });
    expect(two.heading).toBe('2. Nights');
    expect(two.markdown).toContain('Moths.');
    expect(two.markdown).not.toContain('Two slots.');
    expect((await ok('get_gdd_section', { section: '§2a' })).markdown).toBe('## 2a. Saving\n\nTwo slots.');
    const a = await ok('get_gdd_section', { section: '2 A' });
    expect(a.heading).toBe('Night A · The House');
    expect(a.markdown).not.toContain('Moths.');
    expect((await ok('get_gdd_section', { section: 'pitch' })).heading).toBe('1. The pitch');
    expect(await err('get_gdd_section', { section: '9' })).toMatch(/no GDD section "9"; closest: /);
  });
});

describe('asset lookups', () => {
  it('find_asset: files, sheets, anims and sounds with path, size or duration and the data files that use them', async () => {
    const r = await ok('find_asset', { query: 'ROOM' });
    const byKind = Object.fromEntries(r.hits.map((h: { kind: string; key: string }) => [`${h.kind}:${h.key}`, h]));
    expect(byKind['backgrounds:bg_room']).toEqual({ kind: 'backgrounds', key: 'bg_room', file: 'assets/backgrounds/bg_room.png', size: [32, 18], referencedBy: ['areas.json', 'game.json'] });
    expect(byKind['sound:amb_room']).toMatchObject({ seconds: 10, referencedBy: ['areas.json', 'game.json'] });
    const audioFiles = r.hits.filter((h: { kind: string }) => h.kind === 'audio').map((h: { file: string; seconds: number }) => [h.file, h.seconds]);
    expect(audioFiles).toEqual([
      ['assets/audio/ambience/amb_room.ogg', 10],
      ['assets/audio/ambience/amb_room.wav', 10],
    ]);
    expect((await ok('find_asset', { query: 'shade' })).hits.map((h: { kind: string }) => h.kind).sort()).toEqual(['anim', 'sheet', 'sprites', 'standoff']);
  });

  it('never returns file contents', async () => {
    const text = (await callTool(fx.repo, 'find_asset', { query: 'png' })).text;
    expect(text).not.toMatch(/IHDR|base64/);
  });

  it('list_anims: sheet frame size, origin and anims', async () => {
    expect(await ok('list_anims')).toEqual([
      { sheet: 'shade', image: 'assets/sprites/sheets/shade.png', imageSize: [16, 8], frameWidth: 8, frameHeight: 8, frames: 2, origin: { x: 0.5, y: 1 }, anims: [{ key: 'shade-idle', frames: [0, 1], frameRate: 4, repeat: -1 }] },
    ]);
    expect(await err('list_anims', { sheet: 'shad' })).toMatch(/closest: shade/);
  });

  it("get_palette: the game's theme by default, its colours with roles and its ramps", async () => {
    const r = await ok('get_palette');
    expect(r.theme).toBe('test-theme');
    expect(r.count).toBe(3);
    expect(r.colours[0]).toEqual({ key: 'K', hex: '#000000', role: 'void' });
    expect(r.ramps.LIGHT).toEqual({ K: 'G', G: 'W' });
    expect(await err('get_palette', { theme: 'vhs' })).toMatch(/no theme "vhs"/);
  });

  it('load_plan: textures at w×h×4 and audio at s×48000×4×channels, with the total', async () => {
    const r = await ok('load_plan', { area: 'house' });
    expect(r.textures.map((t: { file: string; bytes: number }) => [t.file, t.bytes])).toEqual([
      ['assets/backgrounds/bg_room.png', 32 * 18 * 4],
      ['assets/standoff/so_shade.png', 20 * 10 * 4],
      ['assets/sprites/sheets/shade.png', 16 * 8 * 4],
    ]);
    expect(r.sounds.map((s: { key: string; bytes: number }) => [s.key, s.bytes])).toEqual([
      ['amb_room', 10 * 48000 * 4],
      ['hiss', 0.5 * 48000 * 4],
    ]);
    expect(r.total.textureBytes).toBe((32 * 18 + 20 * 10 + 16 * 8) * 4);
    expect(r.missing.images).toEqual(['bg_room_tape.png']);
    expect((await ok('load_plan', { scene: 'dawn' })).textures.map((t: { name: string }) => t.name)).toEqual(['bg_room.png']);
    expect(await err('load_plan', {})).toMatch(/exactly one/);
    expect(await err('load_plan', { scene: 'dusk' })).toMatch(/closest: /);
  });
});

describe('checks', () => {
  it('validate_data: one file against its kit schema, with file, pointer and message', async () => {
    expect(await ok('validate_data', { file: 'entities.json' })).toEqual({ files: 1, role: 'entity', errors: [] });
    const path = join(fx.repo.dataDir, 'entities.json');
    const before = readFileSync(path, 'utf8');
    writeFileSync(path, JSON.stringify({ entities: [{ id: 'x' }] }));
    await new Promise((r) => setTimeout(r, 1100)); // past the one-second cache
    expect((await ok('validate_data', { file: 'entities.json' })).errors).toEqual([{ file: 'entities.json', pointer: '/entities/0', message: "must have required property 'name'" }]);
    writeFileSync(path, before);
    expect(await err('validate_data', { file: 'entity.json' })).toMatch(/closest: entities.json/);
  });

  it('validate_data on the whole set reports the roles the fixture leaves out', async () => {
    const r = await ok('validate_data');
    expect(r.files).toBe(4);
    expect(r.errors.some((e: { message: string }) => /no data file for role/.test(e.message))).toBe(true);
  });

  it('asset_gaps: missing references by kind, and files nothing uses (concept/ exempt, code counts as use)', async () => {
    await new Promise((r) => setTimeout(r, 1100));
    const r = await ok('asset_gaps');
    expect(r.missing).toEqual({
      images: [{ ref: 'bg_room_tape.png', in: ['areas.json'] }],
      sheets: [{ ref: 'moth', in: ['entities.json'] }],
      anims: [{ ref: 'moth-fly', in: ['entities.json'] }],
      sounds: [{ ref: 'buzz', in: ['entities.json'] }],
      files: [],
    });
    expect(r.unused).toEqual(['assets/backgrounds/bg_orphan.png']);
  });
});

describe('saves (read-only)', () => {
  const snapshot = (dir: string): string => readdirSync(dir).map((f) => `${f}:${statSync(join(dir, f)).mtimeMs}`).join('|');

  it('list_saves: label, versions, time and whether each slot passes the load checks', async () => {
    const before = snapshot(fx.saves);
    const r = await ok('list_saves');
    expect(r.map((s: { slot: string; valid: boolean }) => [s.slot, s.valid])).toEqual([
      ['auto', false],
      ['slot-1', true],
      ['slot-2', true],
    ]);
    expect(r[0].problem).toBe('the checksum does not match');
    expect(r[1]).toMatchObject({ label: { night: 1, place: 'house' }, stateVersion: 2, gameVersion: '1.0.0', savedAt: '2026-11-12T10:00:00.000Z', problem: null, backup: true });
    expect(r[2].problem).toMatch(/migrates it to 2/);
    expect(snapshot(fx.saves)).toBe(before);
    expect(await ok('list_saves', { dir: fx.saves })).toHaveLength(3);
  });

  it('read_save: the envelope with the thumbnail replaced by its size; only slot ids become file names', async () => {
    const r = await ok('read_save', { slot: 'slot-1' });
    expect(r.valid).toBe(true);
    expect(r.envelope.thumbnail).toEqual({ bytes: 'data:image/png;base64,AAAA'.length });
    expect(r.envelope.state).toEqual({ night: 1 });
    expect((await ok('read_save', { slot: 'slot-1', backup: true })).file).toMatch(/slot-1\.json\.bak$/);
    expect(await err('read_save', { slot: '../notes' })).toMatch(/no slot/);
    expect(await err('read_save', { slot: 'slot-3' })).toMatch(/no save in slot slot-3/);
  });
});
