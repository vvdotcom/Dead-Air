// Pure palette check on an RGBA buffer (Req 8.3): opaque pixels must be palette colours, alpha must be 0 or 255.

export interface OffColour {
  rgb: number;
  count: number;
  x: number;
  y: number;
}

export interface PaletteReport {
  offCount: number;
  /** Up to five off-palette colours, most frequent first (ties: first seen). */
  top: OffColour[];
  partialCount: number;
  firstPartial: { x: number; y: number } | null;
}

export function checkPalette(rgba: Uint8Array, width: number, height: number, palette: ReadonlySet<number>): PaletteReport {
  const off = new Map<number, OffColour>();
  let offCount = 0;
  let partialCount = 0;
  let firstPartial: PaletteReport['firstPartial'] = null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const a = rgba[i + 3] ?? 0;
      if (a === 0) continue;
      if (a !== 255) {
        partialCount++;
        firstPartial ??= { x, y };
        continue;
      }
      const rgb = ((rgba[i] ?? 0) << 16) | ((rgba[i + 1] ?? 0) << 8) | (rgba[i + 2] ?? 0);
      if (palette.has(rgb)) continue;
      offCount++;
      const seen = off.get(rgb);
      if (seen) seen.count++;
      else off.set(rgb, { rgb, count: 1, x, y });
    }
  }
  const order = [...off.values()];
  const top = order.map((c, i) => ({ c, i })).sort((p, q) => q.c.count - p.c.count || p.i - q.i).slice(0, 5).map((p) => p.c);
  return { offCount, top, partialCount, firstPartial };
}

export function hex(rgb: number): string {
  return `#${rgb.toString(16).padStart(6, '0')}`;
}

export function failed(r: PaletteReport): boolean {
  return r.offCount > 0 || r.partialCount > 0;
}

/** One report line for a failing file. */
export function formatPaletteReport(rel: string, r: PaletteReport): string {
  const parts: string[] = [];
  if (r.offCount > 0) {
    const cols = r.top.map((c) => `${hex(c.rgb)} ×${c.count} at ${c.x},${c.y}`).join('; ');
    const more = r.top.length < r.offCount && r.top.reduce((n, c) => n + c.count, 0) < r.offCount ? '; …' : '';
    parts.push(`off-palette ${r.offCount} px: ${cols}${more}`);
  }
  if (r.partialCount > 0 && r.firstPartial) parts.push(`partial alpha ${r.partialCount} px, first at ${r.firstPartial.x},${r.firstPartial.y}`);
  return `${rel}  ${parts.join('  ')}`;
}
