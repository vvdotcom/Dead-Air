// Hard-edged light pools (spec camcorder-view, design 4.3). A pool steps every pixel inside it one step along its ramp.
// Edges are hard; inside a transition strip only the checkerboard pixels ((x + y) even) are stepped (art-rules: dither
// only in strips up to 4 px). `poolHit` is the rule; the camcorder shader computes the same distance.
import type { ColourTable, LightRampId } from './ramps.ts';

export interface ConeShape {
  x: number;
  y: number;
  /** Direction of the cone's axis: 0 points right, 90 points down (screen y grows downwards). */
  angleDeg: number;
  halfAngleDeg: number;
  length: number;
}

export type PoolShape =
  | { circle: readonly number[]; rect?: undefined; cone?: undefined }
  | { rect: readonly number[]; circle?: undefined; cone?: undefined }
  | { cone: ConeShape; circle?: undefined; rect?: undefined };

/** `clip` ([x, y, w, h]): the pool steps only pixels inside it too (spec exploration D6). */
export type LightPool = PoolShape & { ramp: LightRampId; strip?: number; note?: string; clip?: readonly number[] };

/** Floats per pool in the packed uniform data (three vec4: shape, shape and ramp, clip). */
export const POOL_FLOATS = 12;
export const SHAPE_CIRCLE = 0;
export const SHAPE_RECT = 1;
export const SHAPE_CONE = 2;
const DEG = Math.PI / 180;

/** Distance from the point to the pool's edge, positive inside (pixels; for a cone the angular part is an arc length). */
export function poolDistance(pool: LightPool, px: number, py: number): number {
  if (pool.circle) {
    const [cx = 0, cy = 0, r = 0] = pool.circle;
    return r - Math.hypot(px - cx, py - cy);
  }
  if (pool.rect) {
    const [x = 0, y = 0, w = 0, h = 0] = pool.rect;
    return Math.min(px - x, x + w - px, py - y, y + h - py);
  }
  const c = pool.cone;
  const dx = px - c.x;
  const dy = py - c.y;
  const dist = Math.hypot(dx, dy);
  let diff = Math.atan2(dy, dx) - c.angleDeg * DEG;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.min(c.length - dist, dist * (c.halfAngleDeg * DEG - Math.abs(diff)));
}

/** Whether the pixel centre is inside the pool's clip rect (always, without a clip). The clip edge is hard. */
export function inClip(pool: LightPool, px: number, py: number): boolean {
  const c = pool.clip;
  if (!c || c.length < 4) return true;
  const [x = 0, y = 0, w = 0, h = 0] = c;
  return px >= x && px < x + w && py >= y && py < y + h;
}

/** Whether pixel (x, y) is stepped by the pool: its centre is inside (and inside the clip), and inside the strip only on even (x + y). */
export function poolHit(pool: LightPool, x: number, y: number): boolean {
  if (!inClip(pool, x + 0.5, y + 0.5)) return false;
  const d = poolDistance(pool, x + 0.5, y + 0.5);
  if (d < 0) return false;
  const strip = pool.strip ?? 0;
  return d >= strip || (x + y) % 2 === 0;
}

/**
 * Packs up to `max` pools into `out` (POOL_FLOATS per pool): A = (shape, x, y, r | w | length),
 * B = (h | angle rad, half angle rad, table row of the ramp, strip), C = clip (x, y, w, h; w = -1: no clip).
 * Returns the count. Allocates nothing.
 */
export function packPools(pools: readonly LightPool[], table: ColourTable, max: number, out: Float32Array): number {
  const n = Math.min(pools.length, max, Math.floor(out.length / POOL_FLOATS));
  for (let i = 0; i < n; i++) {
    const p = pools[i] as LightPool;
    const o = i * POOL_FLOATS;
    if (p.circle) {
      out[o] = SHAPE_CIRCLE;
      out[o + 1] = p.circle[0] ?? 0;
      out[o + 2] = p.circle[1] ?? 0;
      out[o + 3] = p.circle[2] ?? 0;
      out[o + 4] = 0;
      out[o + 5] = 0;
    } else if (p.rect) {
      out[o] = SHAPE_RECT;
      out[o + 1] = p.rect[0] ?? 0;
      out[o + 2] = p.rect[1] ?? 0;
      out[o + 3] = p.rect[2] ?? 0;
      out[o + 4] = p.rect[3] ?? 0;
      out[o + 5] = 0;
    } else {
      out[o] = SHAPE_CONE;
      out[o + 1] = p.cone.x;
      out[o + 2] = p.cone.y;
      out[o + 3] = p.cone.length;
      out[o + 4] = p.cone.angleDeg * DEG;
      out[o + 5] = p.cone.halfAngleDeg * DEG;
    }
    out[o + 6] = table.row[p.ramp];
    out[o + 7] = p.strip ?? 0;
    const c = p.clip;
    const clipped = c !== undefined && c.length >= 4;
    out[o + 8] = clipped ? (c[0] ?? 0) : 0;
    out[o + 9] = clipped ? (c[1] ?? 0) : 0;
    out[o + 10] = clipped ? (c[2] ?? 0) : -1;
    out[o + 11] = clipped ? (c[3] ?? 0) : -1;
  }
  return n;
}
