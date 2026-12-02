import { describe, expect, it } from 'vitest';
import { KEYS, MONO, themeJson } from '../__fixtures__/theme.ts';
import { parseTheme } from './palette.ts';
import { RAMP_IDS, parseRamps } from './ramps.ts';

function ramps(): Record<string, unknown> {
  return structuredClone(themeJson()['ramps']) as Record<string, unknown>;
}

describe('parseRamps', () => {
  it('reads mono and every map', () => {
    const r = parseRamps(ramps(), KEYS, 'themes/t.json');
    expect(r.mono).toEqual([...MONO]);
    for (const id of RAMP_IDS) expect(Object.keys(r.maps[id])).toEqual([...KEYS]);
    expect(r.maps.LIGHT['K']).toBe('D1');
  });

  it('parseTheme reads the ramps of a theme', () => {
    expect(parseTheme(themeJson()).ramps?.maps.DARK['D1']).toBe('K');
  });

  it('rejects a map that misses a key, with the file and path', () => {
    const r = ramps();
    delete (r['LIGHT'] as Record<string, string>)['A1'];
    expect(() => parseRamps(r, KEYS, 'themes/t.json')).toThrow('themes/t.json /ramps/LIGHT: missing palette key "A1"');
  });

  it('rejects an unknown key on either side', () => {
    const a = ramps();
    (a['DARK'] as Record<string, string>)['Z9'] = 'K';
    expect(() => parseRamps(a, KEYS)).toThrow('/ramps/DARK/Z9: unknown palette key');
    const b = ramps();
    (b['HEAD'] as Record<string, string>)['K'] = 'Z9';
    expect(() => parseRamps(b, KEYS)).toThrow('/ramps/HEAD/K: unknown palette key "Z9"');
  });

  it('rejects a live map outside mono', () => {
    const r = ramps();
    (r['live'] as Record<string, string>)['K'] = 'R2';
    expect(() => parseRamps(r, KEYS)).toThrow('/ramps/live/K: "R2" is not in mono');
  });

  it('rejects a bad mono list and a missing map', () => {
    expect(() => parseRamps({ ...ramps(), mono: ['K'] }, KEYS)).toThrow('/ramps/mono');
    expect(() => parseRamps({ ...ramps(), mono: ['K', 'K'] }, KEYS)).toThrow('/ramps/mono/1: duplicate key "K"');
    const r = ramps();
    delete r['RED'];
    expect(() => parseRamps(r, KEYS)).toThrow('/ramps/RED: expected an object');
  });
});
