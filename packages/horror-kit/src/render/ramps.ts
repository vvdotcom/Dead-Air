// Camcorder ramps from a theme (spec camcorder-view, design 4.2): the live map onto the mono viewfinder colours and
// the light ramps that light pools step along. Every map names every palette key.
import type { Theme } from './palette.ts';

export const RAMP_IDS = ['live', 'LIGHT', 'DARK', 'HEAD', 'SODIUM', 'RED'] as const;
export type RampId = (typeof RAMP_IDS)[number];
export type LightRampId = Exclude<RampId, 'live'>;
export const LIGHT_RAMP_IDS: readonly LightRampId[] = ['LIGHT', 'DARK', 'HEAD', 'SODIUM', 'RED'];

export interface Ramps {
  mono: readonly string[];
  maps: Readonly<Record<RampId, Readonly<Record<string, string>>>>;
}

function fail(file: string, path: string, problem: string): never {
  throw new Error(`${file} ${path}: ${problem}`);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Parses a theme's `ramps` object against its palette keys (Req 1.1, 1.2). */
export function parseRamps(json: unknown, paletteKeys: readonly string[], file = 'theme.json'): Ramps {
  if (!isObject(json)) fail(file, '/ramps', 'expected an object');
  const keys = new Set(paletteKeys);
  const monoRaw = json['mono'];
  if (!Array.isArray(monoRaw) || monoRaw.length < 2) fail(file, '/ramps/mono', 'expected a list of at least two palette keys');
  const mono: string[] = [];
  monoRaw.forEach((k, i) => {
    if (typeof k !== 'string' || !keys.has(k)) fail(file, `/ramps/mono/${i}`, `unknown palette key ${JSON.stringify(k)}`);
    if (mono.includes(k)) fail(file, `/ramps/mono/${i}`, `duplicate key "${k}"`);
    mono.push(k);
  });
  const maps = {} as Record<RampId, Record<string, string>>;
  for (const id of RAMP_IDS) {
    const raw = json[id];
    if (!isObject(raw)) fail(file, `/ramps/${id}`, 'expected an object');
    const map: Record<string, string> = {};
    for (const [from, to] of Object.entries(raw)) {
      if (!keys.has(from)) fail(file, `/ramps/${id}/${from}`, 'unknown palette key');
      if (typeof to !== 'string' || !keys.has(to)) fail(file, `/ramps/${id}/${from}`, `unknown palette key ${JSON.stringify(to)}`);
      if (id === 'live' && !mono.includes(to)) fail(file, `/ramps/live/${from}`, `"${to}" is not in mono`);
      map[from] = to;
    }
    for (const k of paletteKeys) if (map[k] === undefined) fail(file, `/ramps/${id}`, `missing palette key "${k}"`);
    maps[id] = map;
  }
  return { mono, maps };
}

/**
 * The camcorder colour table (design 4.2): one column per palette colour (16 to MAX_PALETTE; the theme's 16 plus any
 * extras, e.g. one more ramp for a single costume); row 0 the palette colours, row 1 + k the target index of RAMP_IDS[k].
 */
export interface ColourTable {
  width: number;
  rows: number;
  /** RGBA bytes, row-major, `width × rows × 4`. */
  pixels: Uint8Array;
  /** Table row of each ramp. */
  row: Readonly<Record<RampId, number>>;
  /** The palette colours as floats 0..1 (width × RGB), for the shader's palette uniform. */
  palette: Float32Array;
  /** Target palette index per ramp, per source index (the same data as the table rows). */
  index: Readonly<Record<RampId, Uint8Array>>;
}

/** The fewest colours a camcorder theme has (Req 1.3). */
export const TABLE_WIDTH = 16;
/** The most colours the camcorder filter holds (the shader's palette uniform size). */
export const MAX_PALETTE = 32;

/** Builds the colour table of a theme with ramps and 16 to MAX_PALETTE palette colours (Req 1.3). */
export function colourTable(theme: Theme): ColourTable {
  const ramps = theme.ramps;
  if (ramps === null) throw new Error(`theme "${theme.name}" has no ramps`);
  const keys = Object.keys(theme.palette);
  if (keys.length < TABLE_WIDTH || keys.length > MAX_PALETTE) throw new Error(`theme "${theme.name}" has ${keys.length} colours, the camcorder needs ${TABLE_WIDTH} to ${MAX_PALETTE}`);
  const width = keys.length;
  const rows = 1 + RAMP_IDS.length;
  const pixels = new Uint8Array(width * rows * 4);
  const palette = new Float32Array(width * 3);
  keys.forEach((k, i) => {
    const hex = Number.parseInt((theme.palette[k] as string).slice(1), 16);
    const rgb = [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255] as const;
    for (let c = 0; c < 3; c++) {
      pixels[i * 4 + c] = rgb[c] as number;
      palette[i * 3 + c] = (rgb[c] as number) / 255;
    }
    pixels[i * 4 + 3] = 255;
  });
  const row = {} as Record<RampId, number>;
  const index = {} as Record<RampId, Uint8Array>;
  RAMP_IDS.forEach((id, k) => {
    const r = 1 + k;
    row[id] = r;
    const targets = new Uint8Array(width);
    keys.forEach((from, i) => {
      const to = keys.indexOf(ramps.maps[id][from] as string);
      targets[i] = to;
      const o = (r * width + i) * 4;
      pixels[o] = to;
      pixels[o + 3] = 255;
    });
    index[id] = targets;
  });
  return { width, rows, pixels, row, palette, index };
}
