// Pure checkerboard-dither detector on an RGBA buffer (Req 9.2, art-rules.md).
// A checker window is a 2x2 block of opaque pixels whose diagonals each hold one colour, the two colours differing.
// Adjacent checker windows share pixels, so a square of them always alternates the same two colours.

export interface Patch {
  /** Top-left pixel. */
  x: number;
  y: number;
  /** Side in pixels. */
  size: number;
}

/** art-rules.md: no checkerboard dither patch larger than 16×16 px. */
export const DITHER_LIMIT_PX = 16;

export function largestChecker(rgba: Uint8Array, width: number, height: number): Patch | null {
  const ww = width - 1;
  const wh = height - 1;
  if (ww < 1 || wh < 1) return null;
  const px = (x: number, y: number): number => {
    const i = (y * width + x) * 4;
    return (rgba[i + 3] ?? 0) === 255 ? (((rgba[i] ?? 0) << 16) | ((rgba[i + 1] ?? 0) << 8) | (rgba[i + 2] ?? 0)) : -1;
  };
  let prev = new Uint16Array(ww);
  let cur = new Uint16Array(ww);
  let best = 0;
  let bestX = 0;
  let bestY = 0;
  for (let y = 0; y < wh; y++) {
    for (let x = 0; x < ww; x++) {
      const a = px(x, y);
      const b = px(x + 1, y);
      const c = px(x, y + 1);
      const d = px(x + 1, y + 1);
      const checker = a >= 0 && b >= 0 && c >= 0 && d >= 0 && a === d && b === c && a !== b;
      if (!checker) {
        cur[x] = 0;
        continue;
      }
      const up = prev[x] ?? 0;
      const left = x > 0 ? (cur[x - 1] ?? 0) : 0;
      const diag = x > 0 ? (prev[x - 1] ?? 0) : 0;
      const k = Math.min(up, left, diag) + 1;
      cur[x] = k;
      if (k > best) {
        best = k;
        bestX = x - k + 1;
        bestY = y - k + 1;
      }
    }
    [prev, cur] = [cur, prev];
  }
  return best > 0 ? { x: bestX, y: bestY, size: best + 1 } : null;
}
