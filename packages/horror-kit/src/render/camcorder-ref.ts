// The camcorder filter's rules on RGBA pixel buffers (spec camcorder-view, design 4.4). The GPU filter does the same
// per pixel; tests define the rules through this function. Not for per-frame use.
import { poolHit, type LightPool } from './light.ts';
import { litOnlyIndex, type LitOnlyPatch } from './lit-only.ts';
import type { ColourTable } from './ramps.ts';

export type View = 'live' | 'tape';

export interface RemapOptions {
  view: View;
  scanlinePeriod: number;
  /** Camera scroll: pools are in background pixels, the buffer in screen pixels. */
  scrollX: number;
  scrollY: number;
  /** The B/W setting: live maps onto the mono ramp. Absent counts as true (the kit's original rule). */
  mono?: boolean;
  /** Lit-only patches (spec farmhouse-v2), background pixels; live view only. */
  litOnly?: readonly LitOnlyPatch[];
}

/** Palette index with the smallest squared RGB distance (first index on a tie). */
export function nearestIndex(table: ColourTable, r: number, g: number, b: number): number {
  let best = Number.POSITIVE_INFINITY;
  let p = 0;
  for (let i = 0; i < table.width; i++) {
    const dr = r - (table.pixels[i * 4] as number);
    const dg = g - (table.pixels[i * 4 + 1] as number);
    const db = b - (table.pixels[i * 4 + 2] as number);
    const e = dr * dr + dg * dg + db * db;
    if (e < best) {
      best = e;
      p = i;
    }
  }
  return p;
}

/** The palette index the filter draws at (x, y) for source index `p`. */
export function remapIndex(p: number, x: number, y: number, table: ColourTable, pools: readonly LightPool[], opts: RemapOptions): number {
  let q = p;
  // Lit-only patches first, on the source index, in live view only (spec farmhouse-v2 D7).
  if (opts.view === 'live' && opts.litOnly) q = litOnlyIndex(q, x + opts.scrollX, y + opts.scrollY, opts.litOnly, pools);
  for (const pool of pools) if (poolHit(pool, x + opts.scrollX, y + opts.scrollY)) q = table.index[pool.ramp][q] as number;
  const mono = opts.view === 'live' && opts.mono !== false;
  if (mono) q = table.index.live[q] as number;
  if (y % opts.scanlinePeriod === opts.scanlinePeriod - 1) {
    q = table.index.DARK[q] as number;
    if (mono) q = table.index.live[q] as number;
  }
  return q;
}

/** Applies the colour table, the pools, the live map and the scanlines to `src` (w × h RGBA) into `out`. */
export function remapReference(
  src: Uint8Array,
  w: number,
  h: number,
  table: ColourTable,
  pools: readonly LightPool[],
  opts: RemapOptions,
  out: Uint8Array,
): void {
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      const p = nearestIndex(table, src[o] as number, src[o + 1] as number, src[o + 2] as number);
      const q = remapIndex(p, x, y, table, pools, opts);
      out[o] = table.pixels[q * 4] as number;
      out[o + 1] = table.pixels[q * 4 + 1] as number;
      out[o + 2] = table.pixels[q * 4 + 2] as number;
      out[o + 3] = 255;
    }
  }
}
