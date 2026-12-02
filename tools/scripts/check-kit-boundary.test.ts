import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forbiddenPhrases, scanText } from './lib/kit-boundary.ts';
import { listGames, readJsonFolder, readKitBoundaryConfig } from './lib/load-game-data.ts';

const fixtureDir = new URL('./__fixtures__/kit-boundary/', import.meta.url);
const fixture = (name: string): string => readFileSync(new URL(name, fixtureDir), 'utf8');

const game = listGames().find((g) => g.dataDir !== null);
if (!game || !game.dataDir) throw new Error('no game with a data folder');
const phrases = forbiddenPhrases(readJsonFolder(game.dataDir).files, readKitBoundaryConfig(game.dir));

const scan = (name: string) => scanText(name, fixture(name), phrases);

describe('forbiddenPhrases', () => {
  it('derives ids, names, buyers, riders, backgrounds and the title from data', () => {
    const texts = phrases.map((p) => p.text);
    for (const expected of ['hat man', 'vance farmhouse', 'klsm', 'national eye', 'rosa', 'bg farm tape', 'night stringer', 'vance']) {
      expect(texts).toContain(expected);
    }
  });

  it('drops a leading "The" from names', () => {
    expect(phrases.map((p) => p.text)).not.toContain('the hat man');
  });

  it('removes words in the allow list', () => {
    const files = { 'riders.json': { riders: [{ id: 'pal', name: 'Pal' }] } };
    expect(forbiddenPhrases(files, { forbid: [], allow: ['pal'] })).toEqual([]);
  });
});

describe('scanText on fixtures', () => {
  it('passes a clean file', () => {
    expect(scan('clean.ts.txt')).toEqual([]);
  });

  it('flags an import from games/', () => {
    const findings = scan('games-import.ts.txt');
    expect(findings.some((f) => f.phrase.startsWith('import from games/'))).toBe(true);
    expect(findings[0]?.line).toBe(1);
  });

  it('flags an entity id', () => {
    expect(scan('entity-id.ts.txt').map((f) => f.phrase)).toContain('hat man');
  });

  it('flags an area name', () => {
    expect(scan('area-name.ts.txt').map((f) => f.phrase)).toContain('vance farmhouse');
  });

  it('flags a buyer id', () => {
    expect(scan('buyer-id.ts.txt').map((f) => f.phrase)).toContain('klsm');
  });

  it('flags a camelCase variant', () => {
    expect(scan('camel-case.ts.txt').map((f) => f.phrase)).toContain('dark gnome');
  });

  it('flags a background file stem', () => {
    expect(scan('background.ts.txt').map((f) => f.phrase)).toContain('bg farm tape');
  });

  it('passes generic words (light, film, salt, near, mid, far)', () => {
    expect(scan('generic-words.ts.txt')).toEqual([]);
  });

  it('reports file and line', () => {
    const [finding] = scanText('x.ts', 'const a = 1;\nconst b = "rosa";', phrases);
    expect(finding).toMatchObject({ file: 'x.ts', line: 2, phrase: 'rosa' });
  });
});
