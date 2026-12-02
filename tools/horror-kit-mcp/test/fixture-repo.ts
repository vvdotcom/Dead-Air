// Builds a throwaway copy of test/fixture/ with the binary files the fixture needs (tiny PNGs, stand-in audio,
// save files built by the kit), so the repo holds no binaries for the tests.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';
import { buildEnvelope } from '../../../packages/horror-kit/src/save/envelope.ts';
import { parseArgs } from '../src/args.ts';
import { openRepo, type Repo } from '../src/repo.ts';

const here = dirname(fileURLToPath(import.meta.url));
export const realRoot = join(here, '..', '..', '..');

function png(path: string, w: number, h: number): void {
  mkdirSync(dirname(path), { recursive: true });
  const img = new PNG({ width: w, height: h });
  img.data.fill(255);
  writeFileSync(path, PNG.sync.write(img));
}

function file(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

export interface Fixture {
  root: string;
  saves: string;
  repo: Repo;
}

export async function makeFixture(): Promise<Fixture> {
  const root = mkdtempSync(join(tmpdir(), 'hk-mcp-'));
  cpSync(join(here, 'fixture'), root, { recursive: true });
  cpSync(join(realRoot, 'packages', 'horror-kit', 'schemas', 'save-envelope.schema.json'), join(root, 'packages', 'horror-kit', 'schemas', 'save-envelope.schema.json'));
  const assets = join(root, 'games', 'tiny', 'assets');
  png(join(assets, 'backgrounds', 'bg_room.png'), 32, 18);
  png(join(assets, 'backgrounds', 'bg_orphan.png'), 4, 4);
  png(join(assets, 'sprites', 'sheets', 'shade.png'), 16, 8);
  png(join(assets, 'standoff', 'so_shade.png'), 20, 10);
  png(join(assets, 'ui', 'logo.png'), 6, 2);
  png(join(assets, 'concept', 'sketch.png'), 2, 2);
  file(join(assets, 'audio', 'ambience', 'amb_room.wav'), 'RIFF');
  file(join(assets, 'audio', 'ambience', 'amb_room.ogg'), 'OggS');
  file(join(assets, 'audio', 'sfx', 'hiss.wav'), 'RIFF');

  const saves = join(root, 'saves');
  mkdirSync(saves);
  const meta = { game: 'tiny', gameVersion: '1.0.0', stateVersion: 2, label: { night: 1, place: 'house', playSeconds: 60, finished: false }, savedAt: '2026-11-12T10:00:00.000Z' };
  const good = await buildEnvelope({ night: 1 }, { ...meta, slot: 'slot-1', thumbnail: 'data:image/png;base64,AAAA' });
  file(join(saves, 'slot-1.json'), JSON.stringify(good));
  file(join(saves, 'slot-1.json.bak'), JSON.stringify(good));
  const old = await buildEnvelope({ night: 1 }, { ...meta, slot: 'slot-2', stateVersion: 1 });
  file(join(saves, 'slot-2.json'), JSON.stringify(old));
  const tampered = { ...(await buildEnvelope({ night: 2 }, { ...meta, slot: 'auto' })), state: { night: 3 } };
  file(join(saves, 'auto.json'), JSON.stringify(tampered));
  file(join(saves, 'notes.txt'), 'not a slot');

  return { root, saves, repo: openRepo(parseArgs(['--root', root, '--saves', saves], root)) };
}

export const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
