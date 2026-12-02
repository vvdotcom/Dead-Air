import { describe, expect, it } from 'vitest';
import { themeJson } from '../__fixtures__/theme.ts';
import { parseTheme } from './palette.ts';
import { inClip, POOL_FLOATS, packPools, poolHit, type LightPool } from './light.ts';
import { colourTable } from './ramps.ts';

const table = colourTable(parseTheme(themeJson()));

describe('poolHit', () => {
  const circle: LightPool = { ramp: 'LIGHT', circle: [10, 10, 5] };

  it('tests the pixel centre against a circle', () => {
    expect(poolHit(circle, 10, 10)).toBe(true);
    expect(poolHit(circle, 14, 10)).toBe(true);
    expect(poolHit(circle, 15, 10)).toBe(false);
    expect(poolHit(circle, 0, 0)).toBe(false);
  });

  it('steps only even (x + y) pixels inside the strip', () => {
    const p: LightPool = { ...circle, strip: 2 };
    expect(poolHit(p, 12, 10)).toBe(true); // 2.45 px inside: past the strip
    expect(poolHit(p, 13, 10)).toBe(false); // in the strip, odd
    expect(poolHit(p, 14, 10)).toBe(true); // in the strip, even
    expect(poolHit(p, 14, 11)).toBe(false); // in the strip, odd
  });

  it('tests a rect with a hard edge', () => {
    const r: LightPool = { ramp: 'DARK', rect: [0, 0, 4, 2] };
    expect(poolHit(r, 0, 0)).toBe(true);
    expect(poolHit(r, 3, 1)).toBe(true);
    expect(poolHit(r, 4, 0)).toBe(false);
    expect(poolHit(r, 0, 2)).toBe(false);
  });

  it('tests a cone by length and angle', () => {
    const right: LightPool = { ramp: 'HEAD', cone: { x: 0, y: 0, angleDeg: 0, halfAngleDeg: 45, length: 10 } };
    expect(poolHit(right, 5, 0)).toBe(true);
    expect(poolHit(right, 5, 4)).toBe(true);
    expect(poolHit(right, 0, 5)).toBe(false);
    expect(poolHit(right, 10, 0)).toBe(false);
    expect(poolHit(right, -5, 0)).toBe(false);
    const down: LightPool = { ramp: 'HEAD', cone: { x: 0, y: 0, angleDeg: 90, halfAngleDeg: 30, length: 10 } };
    expect(poolHit(down, 0, 5)).toBe(true);
    expect(poolHit(down, 5, 0)).toBe(false);
  });

  it('handles a cone pointing left across the ±180° seam', () => {
    const left: LightPool = { ramp: 'LIGHT', cone: { x: 20, y: 10, angleDeg: 180, halfAngleDeg: 20, length: 15 } };
    expect(poolHit(left, 10, 10)).toBe(true);
    expect(poolHit(left, 10, 9)).toBe(true);
    expect(poolHit(left, 25, 10)).toBe(false);
  });
});

describe('pool clip (spec exploration D6)', () => {
  const cone: LightPool = { ramp: 'LIGHT', strip: 0, cone: { x: 0, y: 10, angleDeg: 0, halfAngleDeg: 45, length: 20 }, clip: [0, 5, 30, 10] };

  it('steps only pixels inside both the shape and the clip, with a hard clip edge', () => {
    expect(poolHit(cone, 10, 10)).toBe(true);
    expect(poolHit(cone, 10, 4)).toBe(false);
    const { clip: _clip, ...unclipped } = cone;
    expect(poolHit(unclipped as LightPool, 10, 4)).toBe(true);
    expect(poolHit(cone, 10, 14)).toBe(true);
    expect(poolHit(cone, 10, 15)).toBe(false);
    expect(inClip(cone, 29.5, 5.5)).toBe(true);
    expect(inClip(cone, 30.5, 5.5)).toBe(false);
  });

  it('packs the clip in the third vec4', () => {
    const out = new Float32Array(POOL_FLOATS);
    packPools([cone], table, 1, out);
    expect([...out.slice(8, 12)]).toEqual([0, 5, 30, 10]);
  });
});

describe('packPools', () => {
  it('writes three vec4 per pool and returns the count', () => {
    const out = new Float32Array(4 * POOL_FLOATS);
    const n = packPools(
      [
        { ramp: 'LIGHT', circle: [1, 2, 3], strip: 1 },
        { ramp: 'DARK', rect: [4, 5, 6, 7] },
        { ramp: 'RED', cone: { x: 8, y: 9, angleDeg: 180, halfAngleDeg: 90, length: 11 } },
      ],
      table,
      4,
      out,
    );
    expect(n).toBe(3);
    expect([...out.slice(0, 12)]).toEqual([0, 1, 2, 3, 0, 0, table.row.LIGHT, 1, 0, 0, -1, -1]);
    expect([...out.slice(12, 24)]).toEqual([1, 4, 5, 6, 7, 0, table.row.DARK, 0, 0, 0, -1, -1]);
    expect(out[24]).toBe(2);
    expect(out[27]).toBe(11);
    expect(out[28]).toBeCloseTo(Math.PI);
    expect(out[29]).toBeCloseTo(Math.PI / 2);
    expect(out[30]).toBe(table.row.RED);
  });

  it('caps the count at max and at the size of out, and reuses out', () => {
    const out = new Float32Array(2 * POOL_FLOATS);
    const pools: LightPool[] = [0, 1, 2].map((i) => ({ ramp: 'LIGHT', circle: [i, i, 1] }));
    expect(packPools(pools, table, 8, out)).toBe(2);
    expect(packPools(pools, table, 1, out)).toBe(1);
    const same = out;
    packPools(pools, table, 2, out);
    expect(out).toBe(same);
  });
});
