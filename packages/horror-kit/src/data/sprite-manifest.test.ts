import { describe, expect, it } from 'vitest';
import { ManifestError } from './manifest-error.ts';
import { animOf, animSeconds, animsForSheet, parseSpriteManifest, sheetOf } from './sprite-manifest.ts';

interface FixSheet {
  image: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  columns: number;
  origin: { x: number; y: number };
  palette?: string;
  index?: Record<string, number>;
}
interface FixAnim {
  key: string;
  sheet: string;
  frames: number[];
  frameRate: number;
  repeat: number;
}
interface Fix {
  sheets: Record<string, FixSheet>;
  anims: FixAnim[];
}

function fixture(): Fix {
  return {
    sheets: {
      hero: { image: 'hero.png', frameWidth: 32, frameHeight: 48, frames: 6, columns: 3, origin: { x: 0.5, y: 1 }, palette: 'night' },
      door: { image: 'door.png', frameWidth: 64, frameHeight: 64, frames: 2, columns: 2, origin: { x: 0, y: 0 }, index: { shut: 0, open: 1 } },
    },
    anims: [
      { key: 'hero-idle', sheet: 'hero', frames: [0, 1], frameRate: 4, repeat: -1 },
      { key: 'door-open', sheet: 'door', frames: [0, 1], frameRate: 8, repeat: 0 },
      { key: 'hero-turn', sheet: 'hero', frames: [3, 4, 5], frameRate: 8, repeat: 0 },
    ],
  };
}

const loose = (j: Fix): Record<string, unknown> => j as unknown as Record<string, unknown>;
const hero = (j: Fix): FixSheet => j.sheets['hero']!;
const anim = (j: Fix, i: number): FixAnim => j.anims[i]!;

function problem(change: (j: Fix) => void): string {
  const j = fixture();
  change(j);
  try {
    parseSpriteManifest(j, 'sprites/anims.json');
  } catch (e) {
    expect(e).toBeInstanceOf(ManifestError);
    return (e as Error).message;
  }
  throw new Error('expected a ManifestError');
}

describe('parseSpriteManifest', () => {
  it('reads sheets and animations', () => {
    const m = parseSpriteManifest(fixture());
    expect(sheetOf(m, 'hero')).toEqual({
      key: 'hero',
      image: 'hero.png',
      frameWidth: 32,
      frameHeight: 48,
      frames: 6,
      columns: 3,
      origin: { x: 0.5, y: 1 },
      palette: 'night',
      index: null,
    });
    expect(sheetOf(m, 'door').index).toEqual({ shut: 0, open: 1 });
    expect(animOf(m, 'hero-turn')).toEqual({ key: 'hero-turn', sheet: 'hero', frames: [3, 4, 5], frameRate: 8, repeat: 0 });
  });

  it('names the file and the path in each shape error', () => {
    expect(problem((j) => (loose(j)['sheets'] = []))).toBe('sprites/anims.json /sheets: expected an object');
    expect(problem((j) => (hero(j).frameWidth = 0))).toBe('sprites/anims.json /sheets/hero/frameWidth: expected a whole number of at least 1');
    expect(problem((j) => (hero(j).origin = { x: 2, y: 1 }))).toContain('/sheets/hero/origin/x');
    expect(problem((j) => (j.sheets['door']!.index = { open: 9 }))).toContain('/sheets/door/index/open');
    expect(problem((j) => (loose(j)['anims'] = {}))).toContain('/anims: expected an array');
    expect(problem((j) => (anim(j, 0).frameRate = 0))).toContain('/anims/0/frameRate');
    expect(problem((j) => (anim(j, 0).repeat = -2))).toContain('/anims/0/repeat');
    expect(problem((j) => (anim(j, 1).frames = []))).toContain('/anims/1/frames: expected a non-empty array');
  });

  it('rejects an animation of an unknown sheet', () => {
    expect(problem((j) => (anim(j, 0).sheet = 'ghost'))).toBe('sprites/anims.json /anims/0/sheet: unknown sheet "ghost"');
  });

  it('rejects a frame outside the sheet', () => {
    expect(problem((j) => (anim(j, 2).frames = [3, 6]))).toBe('sprites/anims.json /anims/2/frames/1: expected a frame from 0 to 5 of sheet "hero"');
  });

  it('rejects a duplicate animation key', () => {
    expect(problem((j) => (anim(j, 1).key = 'hero-idle'))).toContain('duplicate animation "hero-idle"');
  });
});

describe('lookups', () => {
  const m = parseSpriteManifest(fixture(), 'anims.json');

  it('throw on unknown keys, naming the key', () => {
    expect(() => sheetOf(m, 'ghost')).toThrow('unknown sheet "ghost"');
    expect(() => animOf(m, 'ghost-walk')).toThrow('unknown animation "ghost-walk"');
  });

  it('animsForSheet lists a sheet in file order', () => {
    expect(animsForSheet(m, 'hero').map((a) => a.key)).toEqual(['hero-idle', 'hero-turn']);
    expect(animsForSheet(m, 'door').map((a) => a.key)).toEqual(['door-open']);
    expect(() => animsForSheet(m, 'ghost')).toThrow('unknown sheet');
  });

  it('animSeconds is frames / frameRate', () => {
    expect(animSeconds(animOf(m, 'hero-turn'))).toBe(0.375);
  });
});
