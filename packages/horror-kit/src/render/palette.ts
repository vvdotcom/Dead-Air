// Theme palettes: parse a theme file and look colours up by palette key (K, D1, C1, ...).
// The camcorder ramps (render/ramps.ts) and the colour table build on this.
import { parseRamps, type Ramps } from './ramps.ts';

export interface Theme {
  name: string;
  /** Palette keys in file order: the palette index of a colour is its position here. */
  palette: Readonly<Record<string, string>>;
  /** Camcorder ramps, or null when the theme has none. */
  ramps: Ramps | null;
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function fail(file: string, path: string, problem: string): never {
  throw new Error(`${file} ${path}: ${problem}`);
}

export function parseTheme(json: unknown, file = 'theme.json'): Theme {
  if (json === null || typeof json !== 'object' || Array.isArray(json)) fail(file, '/', 'expected an object');
  const obj = json as Record<string, unknown>;
  const name = obj['name'];
  if (typeof name !== 'string' || name.length === 0) fail(file, '/name', 'expected a non-empty string');
  const raw = obj['palette'];
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) fail(file, '/palette', 'expected an object');
  const palette: Record<string, string> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value !== 'string' || !HEX.test(value)) fail(file, `/palette/${key}`, 'expected a #rrggbb colour');
    palette[key] = value.toLowerCase();
  }
  if (Object.keys(palette).length === 0) fail(file, '/palette', 'expected at least one colour');
  const ramps = obj['ramps'] === undefined ? null : parseRamps(obj['ramps'], Object.keys(palette), file);
  return { name, palette, ramps };
}

export function themeColour(theme: Theme, key: string): number {
  const hex = theme.palette[key];
  if (hex === undefined) throw new Error(`unknown palette key "${key}" in theme ${theme.name}`);
  return Number.parseInt(hex.slice(1), 16);
}

/** Every colour of the theme as 0xRRGGBB. */
export function themeColours(theme: Theme): ReadonlySet<number> {
  return new Set(Object.keys(theme.palette).map((k) => themeColour(theme, k)));
}
