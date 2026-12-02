// Asset lookups: find_asset, list_anims, get_palette. Paths and sizes only, never file contents.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { animsForSheet } from '../../../packages/horror-kit/src/data/sprite-manifest.ts';
import { notFound, ToolError } from './closest.ts';
import { allStrings, audio, resolveImage, sprites } from './refs.ts';
import { rec, str, type Repo } from './repo.ts';

const MAX_HITS = 60;

interface Hit {
  kind: string;
  key: string;
  file: string | null;
  size?: [number, number] | null;
  seconds?: number;
  referencedBy: string[];
}

/** Keys of a JSON object manifest under assets/ (e.g. items or UI parts), if the file is an object of objects. */
function keyedManifest(repo: Repo, rel: string, pick: (j: Record<string, unknown>) => unknown): string[] {
  const j = rec(repo.json(join(repo.assetsDir, ...rel.split('/'))));
  const o = j ? rec(pick(j)) : null;
  return o ? Object.keys(o).filter((k) => rec(o[k]) !== null) : [];
}

export const ITEMS_FILE = 'items/items.json';
export const UI_PARTS_FILE = 'ui/parts/parts.json';

export function findAsset(repo: Repo, args: { query: string }): unknown {
  const q = args.query.trim().toLowerCase();
  if (!q) throw new ToolError('query is empty');
  const { files } = repo.dataFiles();
  const mentions = Object.entries(files).map(([f, j]) => [f, allStrings(j)] as const);
  const refBy = (...names: string[]): string[] => mentions.filter(([, s]) => names.some((n) => s.has(n))).map(([f]) => f);
  const am = audio(repo);
  const sm = sprites(repo);
  const hits: Hit[] = [];

  for (const rel of repo.assetFiles()) {
    if (!rel.toLowerCase().includes(q)) continue;
    const name = rel.slice(rel.lastIndexOf('/') + 1);
    const stem = name.replace(/\.[^.]+$/, '');
    const hit: Hit = { kind: rel.includes('/') ? rel.slice(0, rel.indexOf('/')) : 'file', key: stem, file: `assets/${rel}`, referencedBy: refBy(name, stem) };
    if (name.toLowerCase().endsWith('.png')) hit.size = repo.pngSize(rel);
    const sound = [...am.sounds.values()].find((s) => `audio/${s.file}`.replace(/\.wav$/i, '') === rel.replace(/\.(wav|ogg)$/i, ''));
    if (sound) hit.seconds = sound.seconds;
    hits.push(hit);
  }
  for (const s of sm.sheets.values()) {
    if (s.key.toLowerCase().includes(q)) {
      const img = resolveImage(repo, s.image);
      hits.push({ kind: 'sheet', key: s.key, file: img.file, size: img.size, referencedBy: refBy(s.key) });
    }
  }
  for (const a of sm.anims.values()) {
    if (a.key.toLowerCase().includes(q)) hits.push({ kind: 'anim', key: a.key, file: null, referencedBy: refBy(a.key) });
  }
  for (const s of am.sounds.values()) {
    if (s.key.toLowerCase().includes(q)) hits.push({ kind: 'sound', key: s.key, file: `assets/audio/${s.file}`, seconds: s.seconds, referencedBy: refBy(s.key) });
  }
  for (const [kind, keys] of [
    ['item', keyedManifest(repo, ITEMS_FILE, (j) => j['items'])],
    ['ui-part', keyedManifest(repo, UI_PARTS_FILE, (j) => j)],
  ] as const) {
    for (const k of keys) if (k.toLowerCase().includes(q)) hits.push({ kind, key: k, file: null, referencedBy: refBy(k) });
  }
  return { query: args.query, total: hits.length, hits: hits.slice(0, MAX_HITS) };
}

export function listAnims(repo: Repo, args: { sheet?: string | undefined }): unknown {
  const sm = sprites(repo);
  if (args.sheet !== undefined && !sm.sheets.has(args.sheet)) throw notFound('sheet', args.sheet, [...sm.sheets.keys()]);
  const keys = args.sheet !== undefined ? [args.sheet] : [...sm.sheets.keys()].sort();
  return keys.flatMap((key) => {
    const s = sm.sheets.get(key);
    if (!s) return [];
    const img = resolveImage(repo, s.image);
    return [
      {
        sheet: key,
        image: img.file ?? s.image,
        imageSize: img.size,
        frameWidth: s.frameWidth,
        frameHeight: s.frameHeight,
        frames: s.frames,
        origin: s.origin,
        anims: animsForSheet(sm, key).map((a) => ({ key: a.key, frames: a.frames, frameRate: a.frameRate, repeat: a.repeat })),
      },
    ];
  });
}

export function getPalette(repo: Repo, args: { theme?: string | undefined }): unknown {
  const themesDir = join(repo.kitDir, 'themes');
  const themes = existsSync(themesDir) ? readdirSync(themesDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort() : [];
  const fromGame = (): string | null => {
    for (const j of Object.values(repo.dataFiles().files)) {
      const t = str(rec(j)?.['theme']);
      if (t) return t;
    }
    return null;
  };
  const id = args.theme ?? fromGame();
  if (id === null) throw new ToolError(`no theme given and no data file names one; themes: ${themes.join(', ')}`);
  if (!themes.includes(id)) throw notFound('theme', id, themes);
  const theme = rec(repo.json(join(themesDir, `${id}.json`))) ?? {};
  const palette = rec(theme['palette']) ?? {};
  const roles = rec(theme['roles']) ?? {};
  const colours = Object.entries(palette).map(([key, hex]) => ({ key, hex, role: str(roles[key]) }));
  return { theme: id, name: str(theme['name']), count: colours.length, colours, ramps: theme['ramps'] ?? {} };
}
