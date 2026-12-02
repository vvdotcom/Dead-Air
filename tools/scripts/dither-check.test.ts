import { describe, expect, it } from 'vitest';
import { DITHER_LIMIT_PX, largestChecker } from './lib/dither-check.ts';

const A = 0x251f1b;
const B = 0x473a30;

function image(w: number, h: number, paint: (x: number, y: number) => { rgb: number; a?: number }): Uint8Array {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const { rgb, a = 255 } = paint(x, y);
      const i = (y * w + x) * 4;
      data[i] = (rgb >> 16) & 255;
      data[i + 1] = (rgb >> 8) & 255;
      data[i + 2] = rgb & 255;
      data[i + 3] = a;
    }
  }
  return data;
}

/** A checkerboard of `side` px at (ox, oy) on a solid A background. */
function patch(w: number, h: number, ox: number, oy: number, sideW: number, sideH = sideW): Uint8Array {
  return image(w, h, (x, y) => {
    const inside = x >= ox && x < ox + sideW && y >= oy && y < oy + sideH;
    return { rgb: inside && (x + y) % 2 === 1 ? B : A };
  });
}

describe('largestChecker', () => {
  it('does not report a 16×16 px checkerboard', () => {
    const p = largestChecker(patch(40, 40, 5, 5, 16), 40, 40);
    expect(p?.size).toBe(16);
    expect((p?.size ?? 0) > DITHER_LIMIT_PX).toBe(false);
  });

  it('reports a 17×17 px checkerboard with its position', () => {
    const p = largestChecker(patch(40, 40, 7, 3, 17), 40, 40);
    expect(p).toEqual({ x: 7, y: 3, size: 17 });
    expect(p!.size > DITHER_LIMIT_PX).toBe(true);
  });

  it('does not report a strip 4 px wide and 100 px long', () => {
    const p = largestChecker(patch(120, 20, 10, 8, 100, 4), 120, 20);
    expect(p?.size).toBe(4);
  });

  it('finds nothing in a solid area or in two-colour stripes', () => {
    expect(largestChecker(image(30, 30, () => ({ rgb: A })), 30, 30)).toBeNull();
    expect(largestChecker(image(30, 30, (x) => ({ rgb: x % 2 ? A : B })), 30, 30)).toBeNull();
    expect(largestChecker(image(30, 30, (_x, y) => ({ rgb: y % 2 ? A : B })), 30, 30)).toBeNull();
  });

  it('does not count windows with a transparent pixel', () => {
    const img = image(30, 30, (x, y) => ((x + y) % 2 ? { rgb: B } : { rgb: A, a: 0 }));
    expect(largestChecker(img, 30, 30)).toBeNull();
  });

  it('handles images smaller than one window', () => {
    expect(largestChecker(new Uint8Array(4), 1, 1)).toBeNull();
  });
});
