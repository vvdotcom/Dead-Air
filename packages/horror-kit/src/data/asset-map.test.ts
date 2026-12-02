import { describe, expect, it } from 'vitest';
import { createAssetMap, fileStem } from './asset-map.ts';

describe('createAssetMap', () => {
  const map = createAssetMap(
    {
      '../../assets/backgrounds/bg_road.png': '/assets/bg_road-1a2b.png',
      '..\\..\\assets\\sprites\\sheets\\hero.png': '/assets/hero-3c4d.png',
    },
    '../../assets/',
  );

  it('strips the prefix and normalises backslashes', () => {
    expect(map.url('backgrounds/bg_road.png')).toBe('/assets/bg_road-1a2b.png');
    expect(map.url('sprites/sheets/hero.png')).toBe('/assets/hero-3c4d.png');
    expect(map.url('sprites\\sheets\\hero.png')).toBe('/assets/hero-3c4d.png');
    expect(map.paths()).toEqual(['backgrounds/bg_road.png', 'sprites/sheets/hero.png']);
  });

  it('throws on a missing path, naming it', () => {
    expect(map.has('backgrounds/bg_sea.png')).toBe(false);
    expect(() => map.url('backgrounds/bg_sea.png')).toThrow('asset not found: backgrounds/bg_sea.png');
  });
});

describe('fileStem', () => {
  it('drops the folders and the extension', () => {
    expect(fileStem('backgrounds/bg_road.png')).toBe('bg_road');
    expect(fileStem('a\\b\\door-open.json')).toBe('door-open');
    expect(fileStem('noext')).toBe('noext');
  });
});
