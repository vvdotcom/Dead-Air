// Checks: validate_data (kit schemas through the game manifest, then kit cross-references) and asset_gaps.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkReferences } from '../../../packages/horror-kit/src/data/references.ts';
import type { DataError, Manifest } from '../../../packages/horror-kit/src/data/types.ts';
import { createValidator, fileOfRole, validateDataSet, type Validator } from '../../../packages/horror-kit/src/data/validate.ts';
import { notFound } from './closest.ts';
import { allStrings, audio, collectRefs, sprites } from './refs.ts';
import { rec, type Repo } from './repo.ts';

let validatorCache: { at: number; dir: string; v: Validator } | null = null;

function validator(repo: Repo): Validator {
  const dir = join(repo.kitDir, 'schemas');
  if (validatorCache && validatorCache.dir === dir && Date.now() - validatorCache.at < 1000) return validatorCache.v;
  const files: Record<string, unknown> = {};
  for (const f of existsSync(dir) ? readdirSync(dir).filter((x) => x.endsWith('.schema.json')).sort() : []) {
    files[f] = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  }
  const v = createValidator(files);
  validatorCache = { at: Date.now(), dir, v };
  return v;
}

export async function validateData(repo: Repo, args: { file?: string | undefined }): Promise<unknown> {
  const { files, parseErrors } = repo.dataFiles();
  const manifest = (await repo.manifest()) as Manifest;
  const v = validator(repo);
  const errors: DataError[] = parseErrors.map((e) => ({ file: e.file, pointer: '/', message: `invalid JSON: ${e.message}` }));
  if (args.file !== undefined) {
    if (!(args.file in files) && !parseErrors.some((e) => e.file === args.file)) throw notFound('data file', args.file, Object.keys(files));
    const role = manifest[args.file];
    const own = errors.filter((e) => e.file === args.file);
    if (own.length > 0) return { files: 1, errors: own };
    if (!role) return { files: 1, errors: [{ file: args.file, pointer: '/', message: 'no role for this file in the game manifest' }] };
    return { files: 1, role, errors: v.validate(role, files[args.file]).map((e) => ({ file: args.file, ...e })) };
  }
  const set = validateDataSet(files, manifest, v);
  errors.push(...set.errors);
  if (set.data && errors.length === 0) errors.push(...checkReferences(set.data, (role) => fileOfRole(manifest, role)));
  return { files: Object.keys(files).length, errors };
}

/** Folders whose files nobody is expected to reference from data. */
const EXEMPT = /(^|\/)(concept|previews|icon)\//;
const MEDIA = /\.(png|wav|ogg)$/i;

export function assetGaps(repo: Repo): unknown {
  const { files } = repo.dataFiles();
  const sm = sprites(repo);
  const am = audio(repo);
  const byName = repo.assetsByName();
  const assetFiles = repo.assetFiles();

  // Referenced from data.
  const where = new Map<string, Set<string>>();
  const note = (kind: string, key: string, file: string): void => {
    const k = `${kind}\u0000${key}`;
    where.set(k, (where.get(k) ?? new Set()).add(file));
  };
  for (const [file, json] of Object.entries(files)) {
    const r = collectRefs(json);
    for (const x of r.images) note('image', x, file);
    for (const x of r.sheets) note('sheet', x, file);
    for (const x of r.anims) note('anim', x, file);
    for (const x of r.sounds) note('sound', x, file);
  }
  const missing: Record<'images' | 'sheets' | 'anims' | 'sounds' | 'files', { ref: string; in: string[] }[]> = { images: [], sheets: [], anims: [], sounds: [], files: [] };
  for (const [k, inFiles] of [...where].sort(([a], [b]) => a.localeCompare(b))) {
    const [kind = '', key = ''] = k.split('\u0000');
    const exists = kind === 'image' ? byName.has(key) : kind === 'sheet' ? sm.sheets.has(key) || sm.anims.has(key) : kind === 'anim' ? sm.anims.has(key) : am.sounds.has(key);
    if (!exists) missing[`${kind}s` as 'images'].push({ ref: key, in: [...inFiles].sort() });
  }
  // Files the asset manifests name.
  for (const s of sm.sheets.values()) if (!byName.has(s.image)) missing.files.push({ ref: s.image, in: [`assets/sprites/anims.json (${s.key})`] });
  for (const a of sm.anims.values()) if (!sm.sheets.has(a.sheet)) missing.sheets.push({ ref: a.sheet, in: [`assets/sprites/anims.json (${a.key})`] });
  const assetSet = new Set(assetFiles);
  for (const s of am.sounds.values()) {
    const base = `audio/${s.file}`.replace(/\.(wav|ogg)$/i, '');
    if (!assetSet.has(`${base}.wav`) && !assetSet.has(`${base}.ogg`)) missing.files.push({ ref: `assets/audio/${s.file}`, in: [`assets/audio/audio.json (${s.key})`] });
  }

  // Used: named in data, in a JSON beside it under assets/ (by file name or as a key), or in the game's code.
  const used = new Set<string>();
  for (const json of Object.values(files)) for (const s of allStrings(json)) used.add(s.slice(s.lastIndexOf('/') + 1));
  for (const rel of assetFiles.filter((f) => f.endsWith('.json'))) {
    const j = repo.json(join(repo.assetsDir, ...rel.split('/')));
    for (const s of allStrings(j)) used.add(s.slice(s.lastIndexOf('/') + 1));
    const o = rec(j);
    if (o) for (const k of Object.keys(o)) used.add(`${k}.png`);
    const items = rec(o?.['items']);
    if (items) for (const k of Object.keys(items)) used.add(`${k}.png`);
  }
  for (const s of sm.sheets.values()) used.add(s.image);
  for (const s of am.sounds.values()) used.add(s.file.slice(s.file.lastIndexOf('/') + 1).replace(/\.(wav|ogg)$/i, ''));
  const code = repo.sourceText();
  const unused = assetFiles.filter((rel) => {
    if (!MEDIA.test(rel) || EXEMPT.test(rel)) return false;
    const name = rel.slice(rel.lastIndexOf('/') + 1);
    const stem = name.replace(/\.[^.]+$/, '');
    return !used.has(name) && !used.has(stem) && !code.includes(stem);
  });
  return { missing, unused: unused.map((f) => `assets/${f}`) };
}
