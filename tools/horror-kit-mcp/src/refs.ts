// Asset references inside data JSON, and what they resolve to. Images are named by file (`*.png`); sheets, anims
// and sounds by key, in the fields the kit schemas give them (sprite/sheet, anims/anim, ambience/music/sfx/sound).
import { join } from 'node:path';
import { parseAudioManifest, type AudioManifest } from '../../../packages/horror-kit/src/data/audio-manifest.ts';
import { animsForSheet, parseSpriteManifest, type SpriteManifest } from '../../../packages/horror-kit/src/data/sprite-manifest.ts';
import { ToolError } from './closest.ts';
import { rec, str, type Repo } from './repo.ts';

export interface Refs {
  images: Set<string>;
  sheets: Set<string>;
  anims: Set<string>;
  sounds: Set<string>;
}

export const emptyRefs = (): Refs => ({ images: new Set(), sheets: new Set(), anims: new Set(), sounds: new Set() });

const SHEET_FIELDS = new Set(['sprite', 'sheet']);
const ANIM_FIELDS = new Set(['anims', 'anim']);
const SOUND_FIELDS = new Set(['ambience', 'music', 'sfx', 'sound', 'audio']);
/** Keys are single tokens; anything with spaces or braces is display text (e.g. an options label). */
const KEY_SHAPE = /^[A-Za-z0-9_.:-]+$/;
/** Prose fields: never references. */
const TEXT_FIELDS = new Set(['note', 'description', 'text', 'title', 'name', 'label', 'origin', 'creditNote', '$schema']);

type Mode = 'none' | 'sheet' | 'anim' | 'sound';

function walk(v: unknown, mode: Mode, into: Refs): void {
  if (typeof v === 'string') {
    if (v.toLowerCase().endsWith('.png')) into.images.add(v.slice(v.lastIndexOf('/') + 1));
    else if (!KEY_SHAPE.test(v)) return;
    else if (mode === 'sheet') into.sheets.add(v);
    else if (mode === 'anim') into.anims.add(v);
    else if (mode === 'sound') into.sounds.add(v);
    return;
  }
  if (Array.isArray(v)) {
    for (const x of v) walk(x, mode, into);
    return;
  }
  const o = rec(v);
  if (!o) return;
  for (const [k, x] of Object.entries(o)) {
    if (TEXT_FIELDS.has(k)) continue;
    const next: Mode = ANIM_FIELDS.has(k) ? 'anim' : SOUND_FIELDS.has(k) ? 'sound' : SHEET_FIELDS.has(k) && typeof x === 'string' ? 'sheet' : mode === 'sheet' ? 'none' : mode;
    walk(x, next, into);
  }
}

export function collectRefs(value: unknown, into: Refs = emptyRefs()): Refs {
  walk(value, 'none', into);
  return into;
}

/** Every string value in a JSON tree (for "which data files mention this"). */
export function allStrings(value: unknown, into: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') into.add(value);
  else if (Array.isArray(value)) for (const x of value) allStrings(x, into);
  else {
    const o = rec(value);
    if (o) for (const x of Object.values(o)) allStrings(x, into);
  }
  return into;
}

export const SPRITES_FILE = 'sprites/anims.json';
export const AUDIO_FILE = 'audio/audio.json';

export function sprites(repo: Repo): SpriteManifest {
  const raw = repo.json(join(repo.assetsDir, ...SPRITES_FILE.split('/')));
  if (raw === null) return { file: SPRITES_FILE, sheets: new Map(), anims: new Map() };
  try {
    return parseSpriteManifest(raw, SPRITES_FILE);
  } catch (e) {
    throw new ToolError(`assets/${SPRITES_FILE}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

export function audio(repo: Repo): AudioManifest {
  const raw = repo.json(join(repo.assetsDir, ...AUDIO_FILE.split('/')));
  if (raw === null) return { file: AUDIO_FILE, sounds: new Map() };
  try {
    return parseAudioManifest(raw, AUDIO_FILE);
  } catch (e) {
    throw new ToolError(`assets/${AUDIO_FILE}: ${e instanceof Error ? e.message : String(e)}`);
  }
}

/** Channels of the sound files, from the audio manifest's `format` text ("... mono" → 1, else 2). */
export function audioChannels(repo: Repo): number {
  const format = str(rec(repo.json(join(repo.assetsDir, ...AUDIO_FILE.split('/'))))?.['format']) ?? '';
  return /\bmono\b/i.test(format) ? 1 : 2;
}

export interface ImageRef {
  name: string;
  file: string | null;
  size: [number, number] | null;
}

export function resolveImage(repo: Repo, name: string): ImageRef {
  const file = repo.assetsByName().get(name)?.[0] ?? null;
  return { name, file: file ? `assets/${file}` : null, size: file ? repo.pngSize(file) : null };
}

export interface Resolved {
  images: ImageRef[];
  sheets: { key: string; image: ImageRef | null; frameWidth: number; frameHeight: number; frames: number; origin: { x: number; y: number } }[];
  anims: { key: string; sheet: string; frames: number; frameRate: number; repeat: number }[];
  sounds: { key: string; file: string; seconds: number; loop: boolean }[];
  missing: { images: string[]; sheets: string[]; anims: string[]; sounds: string[] };
}

/** Resolves references; an anim's sheet and every anim of a referenced sheet are added. */
export function resolveRefs(repo: Repo, refs: Refs): Resolved {
  const sm = sprites(repo);
  const am = audio(repo);
  // A sprite field may name one anim of a shared sheet instead of a sheet.
  const sheetKeys = new Set([...refs.sheets].filter((k) => sm.sheets.has(k) || !sm.anims.has(k)));
  const animKeys = new Set([...refs.anims, ...[...refs.sheets].filter((k) => !sm.sheets.has(k) && sm.anims.has(k))]);
  for (const k of refs.anims) {
    const a = sm.anims.get(k);
    if (a) sheetKeys.add(a.sheet);
  }
  for (const k of sheetKeys) for (const a of sm.sheets.has(k) ? animsForSheet(sm, k) : []) animKeys.add(a.key);
  const out: Resolved = { images: [], sheets: [], anims: [], sounds: [], missing: { images: [], sheets: [], anims: [], sounds: [] } };
  for (const name of [...refs.images].sort()) {
    const img = resolveImage(repo, name);
    if (img.file) out.images.push(img);
    else out.missing.images.push(name);
  }
  for (const key of [...sheetKeys].sort()) {
    const s = sm.sheets.get(key);
    if (!s) out.missing.sheets.push(key);
    else out.sheets.push({ key, image: resolveImage(repo, s.image), frameWidth: s.frameWidth, frameHeight: s.frameHeight, frames: s.frames, origin: s.origin });
  }
  for (const key of [...animKeys].sort()) {
    const a = sm.anims.get(key);
    if (!a) out.missing.anims.push(key);
    else out.anims.push({ key, sheet: a.sheet, frames: a.frames.length, frameRate: a.frameRate, repeat: a.repeat });
  }
  for (const key of [...refs.sounds].sort()) {
    const s = am.sounds.get(key);
    if (!s) out.missing.sounds.push(key);
    else out.sounds.push({ key, file: `assets/audio/${s.file}`, seconds: s.seconds, loop: s.loop });
  }
  return out;
}
