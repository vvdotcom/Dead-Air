import { describe, expect, it } from 'vitest';
import { parseTheme, themeColour, themeColours } from './palette.ts';

const sample = { name: 'night-test', palette: { K: '#120E0C', C1: '#e9dcbf', R2: '#c63b2c' } };

describe('parseTheme', () => {
  it('reads the name and the palette, lower-casing the hex', () => {
    expect(parseTheme(sample)).toEqual({ name: 'night-test', palette: { K: '#120e0c', C1: '#e9dcbf', R2: '#c63b2c' }, ramps: null });
  });

  it('rejects a bad colour with the file and path', () => {
    expect(() => parseTheme({ name: 'x', palette: { K: '#12' } }, 'themes/x.json')).toThrow('themes/x.json /palette/K: expected a #rrggbb colour');
  });

  it('rejects a missing name, a missing palette and an empty palette', () => {
    expect(() => parseTheme({ palette: { K: '#000000' } })).toThrow('/name');
    expect(() => parseTheme({ name: 'x' })).toThrow('/palette');
    expect(() => parseTheme({ name: 'x', palette: {} })).toThrow('at least one colour');
    expect(() => parseTheme([])).toThrow('expected an object');
  });
});

describe('themeColour', () => {
  const theme = parseTheme(sample);

  it('returns 0xRRGGBB for a key', () => {
    expect(themeColour(theme, 'K')).toBe(0x120e0c);
    expect(themeColour(theme, 'C1')).toBe(0xe9dcbf);
  });

  it('throws on an unknown key', () => {
    expect(() => themeColour(theme, 'Z9')).toThrow('unknown palette key "Z9" in theme night-test');
  });

  it('lists every colour once', () => {
    expect([...themeColours(theme)].sort()).toEqual([0x120e0c, 0xc63b2c, 0xe9dcbf].sort());
  });
});
