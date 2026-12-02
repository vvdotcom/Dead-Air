// Rectangles in data pixels. Allocation-free checks, so the recorder can call them every frame.
import type { Rect } from './types.ts';

/** True when the rectangles overlap with a positive area (touching edges don't count). */
export function intersects(a: Rect, b: Rect): boolean {
  return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3];
}

export function sameRect(a: Rect, b: Rect): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

/** A `[x, y, w, h]` of finite numbers with w, h ≥ 0. */
export function isRect(value: unknown): value is Rect {
  return (
    Array.isArray(value) &&
    value.length === 4 &&
    value.every((n) => typeof n === 'number' && Number.isFinite(n)) &&
    (value[2] as number) >= 0 &&
    (value[3] as number) >= 0
  );
}

/** The box around a circle `[cx, cy, r]`. */
export function circleBounds(circle: readonly number[]): Rect | null {
  const [cx, cy, r] = circle;
  if (circle.length !== 3 || cx === undefined || cy === undefined || r === undefined || !(r >= 0)) return null;
  return [cx - r, cy - r, 2 * r, 2 * r];
}

/** The smallest rectangle holding all of them, or null for none. */
export function union(rects: readonly Rect[]): Rect | null {
  const first = rects[0];
  if (!first) return null;
  let x0 = first[0];
  let y0 = first[1];
  let x1 = first[0] + first[2];
  let y1 = first[1] + first[3];
  for (const r of rects) {
    x0 = Math.min(x0, r[0]);
    y0 = Math.min(y0, r[1]);
    x1 = Math.max(x1, r[0] + r[2]);
    y1 = Math.max(y1, r[1] + r[3]);
  }
  return [x0, y0, x1 - x0, y1 - y0];
}
