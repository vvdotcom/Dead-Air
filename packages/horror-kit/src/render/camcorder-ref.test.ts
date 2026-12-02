import { describe, expect, it } from 'vitest';
import { KEYS, MONO, themeJson } from '../__fixtures__/theme.ts';
import { nearestIndex, remapIndex, remapReference, type RemapOptions } from './camcorder-ref.ts';
import type { LightPool } from './light.ts';
import { parseTheme } from './palette.ts';
import { colourTable } from './ramps.ts';

const table = colourTable(parseTheme(themeJson()));
const idx = (k: string): number => KEYS.indexOf(k as (typeof KEYS)[number]);
const monoIdx = new Set(MONO.map(idx));
const live: RemapOptions = { view: 'live', scanlinePeriod: 2, scrollX: 0, scrollY: 0 };
const tape: RemapOptions = { ...live, view: 'tape' };

/** A w × h buffer filled with palette colour `p`. */
function fill(w: number, h: number, p: number): Uint8Array {
  const buf = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 4; c++) buf[i * 4 + c] = table.pixels[p * 4 + c] as number;
  }
  return buf;
}

describe('colourTable', () => {
  it('has the palette in row 0 and one row of indices per ramp', () => {
    expect(table.rows).toBe(7);
    expect(table.pixels.length).toBe(16 * 7 * 4);
    expect([...table.pixels.slice(idx('D1') * 4, idx('D1') * 4 + 4)]).toEqual([16, 16, 16, 255]);
    expect(table.pixels[(table.row.LIGHT * 16 + idx('K')) * 4]).toBe(idx('D1'));
    expect(table.index.DARK[idx('D1')]).toBe(idx('K'));
    expect(table.palette[idx('R3') * 3]).toBeCloseTo(1);
  });

  it('refuses a theme without ramps or without 16 colours', () => {
    const t = themeJson();
    delete t['ramps'];
    expect(() => colourTable(parseTheme(t))).toThrow('theme "fixture-tv" has no ramps');
    expect(() => colourTable({ name: 'x', palette: { K: '#000000' }, ramps: parseTheme(themeJson()).ramps })).toThrow('has 1 colours');
  });
});

describe('nearestIndex', () => {
  it('finds palette colours and snaps off-palette colours, first index on a tie', () => {
    expect(nearestIndex(table, 0x90, 0x90, 0xa0)).toBe(idx('C2'));
    expect(nearestIndex(table, 15, 15, 15)).toBe(idx('D1'));
    expect(nearestIndex(table, 8, 8, 8)).toBe(idx('K')); // 8 from K and from D1
  });
});

describe('remapReference', () => {
  it('tape keeps colours and darkens every scanline row one DARK step', () => {
    const out = new Uint8Array(2 * 4 * 4);
    remapReference(fill(2, 4, idx('T1')), 2, 4, table, [], tape, out);
    for (let y = 0; y < 4; y++) {
      const expected = y % 2 === 1 ? idx('D5') : idx('T1');
      expect(out[y * 2 * 4], `row ${y}`).toBe(table.pixels[expected * 4]);
    }
  });

  it('live maps every colour onto mono, scanline rows included', () => {
    for (let p = 0; p < 16; p++) {
      for (const y of [0, 1]) expect(monoIdx.has(remapIndex(p, 0, y, table, [], live)), `${KEYS[p]} row ${y}`).toBe(true);
    }
    expect(remapIndex(idx('R3'), 0, 0, table, [], live)).toBe(idx('T1'));
    expect(remapIndex(idx('C2'), 0, 1, table, [], live)).toBe(idx('T1')); // C2 → C1, DARK → T2, live → T1
  });

  it('live with mono off keeps the palette colours: only the pools and the scanline DARK step remain', () => {
    const colour: RemapOptions = { ...live, mono: false };
    expect(remapIndex(idx('R3'), 0, 0, table, [], colour)).toBe(idx('R3'));
    expect(remapIndex(idx('C2'), 0, 1, table, [], colour)).toBe(idx('C1'));
    const one: LightPool = { ramp: 'LIGHT', rect: [0, 0, 1, 1] };
    expect(remapIndex(idx('R1'), 0, 0, table, [one], colour)).toBe(idx('R2'));
  });

  it('applies pools before the live map, in order: two pools give two steps', () => {
    const one: LightPool = { ramp: 'LIGHT', rect: [0, 0, 1, 1] };
    expect(remapIndex(idx('K'), 0, 0, table, [one], tape)).toBe(idx('D1'));
    expect(remapIndex(idx('K'), 0, 0, table, [one, one], tape)).toBe(idx('D2'));
    expect(remapIndex(idx('K'), 0, 0, table, [one, one], live)).toBe(idx('D2'));
    expect(remapIndex(idx('K'), 1, 0, table, [one, one], tape)).toBe(idx('K'));
  });

  it('places pools in background pixels: the camera scroll shifts them on screen', () => {
    const pool: LightPool = { ramp: 'RED', rect: [10, 0, 1, 1] };
    const scrolled = { ...tape, scrollX: 10 };
    expect(remapIndex(idx('D3'), 0, 0, table, [pool], scrolled)).toBe(table.index.RED[idx('D3')]);
    expect(remapIndex(idx('D3'), 0, 0, table, [pool], tape)).toBe(idx('D3'));
  });

  it('writes opaque palette colours', () => {
    const src = new Uint8Array([3, 200, 7, 0]);
    const out = new Uint8Array(4);
    remapReference(src, 1, 1, table, [], tape, out);
    expect(out[3]).toBe(255);
    expect([...out.slice(0, 3)]).toEqual([...table.pixels.slice(nearestIndex(table, 3, 200, 7) * 4, nearestIndex(table, 3, 200, 7) * 4 + 3)]);
  });
});
