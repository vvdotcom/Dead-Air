// The sprite manifest (a game's anims.json): fixed-grid sheets and the animations played from them.
import { isObject, isPositiveInt, ManifestError, type Json } from './manifest-error.ts';

export interface SheetSpec {
  key: string;
  image: string;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  columns: number;
  origin: { x: number; y: number };
  palette: string | null;
  index: Readonly<Record<string, number>> | null;
}

export interface AnimSpec {
  key: string;
  sheet: string;
  frames: readonly number[];
  frameRate: number;
  repeat: number;
}

export interface SpriteManifest {
  readonly file: string;
  readonly sheets: ReadonlyMap<string, SheetSpec>;
  readonly anims: ReadonlyMap<string, AnimSpec>;
}

function parseSheet(file: string, key: string, raw: unknown): SheetSpec {
  const at = `/sheets/${key}`;
  if (!isObject(raw)) throw new ManifestError(file, at, 'expected an object');
  const image = raw['image'];
  if (typeof image !== 'string' || image.length === 0) throw new ManifestError(file, `${at}/image`, 'expected a file name');
  const ints: Record<'frameWidth' | 'frameHeight' | 'frames' | 'columns', number> = { frameWidth: 0, frameHeight: 0, frames: 0, columns: 0 };
  for (const name of Object.keys(ints) as (keyof typeof ints)[]) {
    const v = raw[name];
    if (!isPositiveInt(v)) throw new ManifestError(file, `${at}/${name}`, 'expected a whole number of at least 1');
    ints[name] = v;
  }
  const origin = raw['origin'];
  if (!isObject(origin)) throw new ManifestError(file, `${at}/origin`, 'expected { x, y }');
  const ox = origin['x'];
  const oy = origin['y'];
  for (const [name, v] of [['x', ox], ['y', oy]] as const) {
    if (typeof v !== 'number' || v < 0 || v > 1) throw new ManifestError(file, `${at}/origin/${name}`, 'expected a number from 0 to 1');
  }
  const palette = raw['palette'];
  if (palette !== undefined && typeof palette !== 'string') throw new ManifestError(file, `${at}/palette`, 'expected a string');
  const index = raw['index'];
  let parsedIndex: Record<string, number> | null = null;
  if (index !== undefined) {
    if (!isObject(index)) throw new ManifestError(file, `${at}/index`, 'expected an object');
    parsedIndex = {};
    for (const [name, v] of Object.entries(index)) {
      if (typeof v !== 'number' || !Number.isInteger(v) || v < 0 || v >= ints.frames) {
        throw new ManifestError(file, `${at}/index/${name}`, `expected a frame from 0 to ${ints.frames - 1}`);
      }
      parsedIndex[name] = v;
    }
  }
  return {
    key,
    image,
    ...ints,
    origin: { x: ox as number, y: oy as number },
    palette: typeof palette === 'string' ? palette : null,
    index: parsedIndex,
  };
}

function parseAnim(file: string, i: number, raw: unknown, sheets: ReadonlyMap<string, SheetSpec>): AnimSpec {
  const at = `/anims/${i}`;
  if (!isObject(raw)) throw new ManifestError(file, at, 'expected an object');
  const key = raw['key'];
  if (typeof key !== 'string' || key.length === 0) throw new ManifestError(file, `${at}/key`, 'expected a key');
  const sheetKey = raw['sheet'];
  if (typeof sheetKey !== 'string') throw new ManifestError(file, `${at}/sheet`, 'expected a sheet key');
  const sheet = sheets.get(sheetKey);
  if (!sheet) throw new ManifestError(file, `${at}/sheet`, `unknown sheet "${sheetKey}"`);
  const frames = raw['frames'];
  if (!Array.isArray(frames) || frames.length === 0) throw new ManifestError(file, `${at}/frames`, 'expected a non-empty array');
  frames.forEach((f: unknown, j) => {
    if (typeof f !== 'number' || !Number.isInteger(f) || f < 0 || f >= sheet.frames) {
      throw new ManifestError(file, `${at}/frames/${j}`, `expected a frame from 0 to ${sheet.frames - 1} of sheet "${sheetKey}"`);
    }
  });
  const frameRate = raw['frameRate'];
  if (typeof frameRate !== 'number' || !(frameRate > 0)) throw new ManifestError(file, `${at}/frameRate`, 'expected a number above 0');
  const repeat = raw['repeat'];
  if (typeof repeat !== 'number' || !Number.isInteger(repeat) || repeat < -1) {
    throw new ManifestError(file, `${at}/repeat`, 'expected a whole number of at least -1');
  }
  return { key, sheet: sheetKey, frames: [...(frames as number[])], frameRate, repeat };
}

export function parseSpriteManifest(json: unknown, file = 'anims.json'): SpriteManifest {
  if (!isObject(json)) throw new ManifestError(file, '/', 'expected an object');
  const rawSheets = json['sheets'];
  if (!isObject(rawSheets)) throw new ManifestError(file, '/sheets', 'expected an object');
  const sheets = new Map<string, SheetSpec>();
  for (const [key, raw] of Object.entries(rawSheets as Json)) sheets.set(key, parseSheet(file, key, raw));

  const rawAnims = json['anims'];
  if (!Array.isArray(rawAnims)) throw new ManifestError(file, '/anims', 'expected an array');
  const anims = new Map<string, AnimSpec>();
  rawAnims.forEach((raw: unknown, i) => {
    const anim = parseAnim(file, i, raw, sheets);
    if (anims.has(anim.key)) throw new ManifestError(file, `/anims/${i}/key`, `duplicate animation "${anim.key}"`);
    anims.set(anim.key, anim);
  });
  return { file, sheets, anims };
}

export function sheetOf(m: SpriteManifest, key: string): SheetSpec {
  const s = m.sheets.get(key);
  if (!s) throw new ManifestError(m.file, '/sheets', `unknown sheet "${key}"`);
  return s;
}

export function animOf(m: SpriteManifest, key: string): AnimSpec {
  const a = m.anims.get(key);
  if (!a) throw new ManifestError(m.file, '/anims', `unknown animation "${key}"`);
  return a;
}

/** The animations of one sheet, in file order. */
export function animsForSheet(m: SpriteManifest, sheetKey: string): AnimSpec[] {
  sheetOf(m, sheetKey);
  return [...m.anims.values()].filter((a) => a.sheet === sheetKey);
}

/** How long one pass of the animation lasts, in seconds. */
export function animSeconds(a: AnimSpec): number {
  return a.frames.length / a.frameRate;
}
