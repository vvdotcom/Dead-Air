// Saves, read-only: list_saves and read_save. The same checks as loading a save (envelope schema, checksum, state
// version, state schema), without migrating or writing anything. Files are `<dir>/<slot>.json` (+ `.bak`).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalJson, sha256HexSync } from '../../../packages/horror-kit/src/save/checksum.ts';
import { isSlotId, SLOT_IDS } from '../../../packages/horror-kit/src/save/slots.ts';
import { createValidator, type Validator } from '../../../packages/horror-kit/src/data/validate.ts';
import { ToolError } from './closest.ts';
import { dataOfRole, num, rec, type Repo } from './repo.ts';

interface SaveRules {
  stateVersion: number | null;
  maxBytes: number | null;
  check: Validator;
}

async function rules(repo: Repo): Promise<SaveRules> {
  const { json } = await dataOfRole(repo, 'game');
  const save = rec(json['save']);
  const schemas: Record<string, unknown> = {};
  const env = join(repo.kitDir, 'schemas', 'save-envelope.schema.json');
  const state = join(repo.gameDir, 'schemas', 'save-state.schema.json');
  if (existsSync(env)) schemas['save-envelope.schema.json'] = repo.json(env);
  if (existsSync(state)) schemas['save-state.schema.json'] = repo.json(state);
  return { stateVersion: num(save?.['stateVersion']), maxBytes: num(save?.['maxBytes']), check: createValidator(schemas) };
}

function saveDir(repo: Repo, dir: string | undefined): string {
  const d = dir ?? repo.saves;
  if (d === null) {
    throw new ToolError('no save folder: pass dir, or start the server with --saves <dir>. The desktop save folder is <user data>/saves; web saves live in the browser and cannot be read from here.');
  }
  if (!existsSync(d)) throw new ToolError(`save folder ${d} does not exist`);
  return d;
}

interface Verdict {
  valid: boolean;
  problem: string | null;
}

function judge(raw: string, r: SaveRules): { verdict: Verdict; env: Record<string, unknown> | null } {
  const bad = (problem: string, env: Record<string, unknown> | null = null) => ({ verdict: { valid: false, problem }, env });
  if (r.maxBytes !== null && raw.length > r.maxBytes) return bad(`over ${r.maxBytes} bytes`);
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return bad('not JSON');
  }
  const env = rec(v);
  if (!env) return bad('not a JSON object');
  const envErr = r.check.roles.includes('save-envelope') ? r.check.validate('save-envelope', env)[0] : undefined;
  if (envErr) return bad(`envelope ${envErr.pointer}: ${envErr.message}`, env);
  if (sha256HexSync(canonicalJson(env['state'])) !== env['checksum']) return bad('the checksum does not match', env);
  const version = num(env['stateVersion']);
  if (r.stateVersion !== null && version !== null && version > r.stateVersion) return bad(`state version ${version} is newer than the game's ${r.stateVersion}`, env);
  if (r.stateVersion !== null && version !== null && version < r.stateVersion) {
    return { verdict: { valid: true, problem: `state version ${version}: the game migrates it to ${r.stateVersion} on load` }, env };
  }
  const stateErr = r.check.roles.includes('save-state') ? r.check.validate('save-state', env['state'])[0] : undefined;
  if (stateErr) return bad(`state ${stateErr.pointer}: ${stateErr.message}`, env);
  return { verdict: { valid: true, problem: null }, env };
}

export async function listSaves(repo: Repo, args: { dir?: string | undefined }): Promise<unknown> {
  const dir = saveDir(repo, args.dir);
  const r = await rules(repo);
  return SLOT_IDS.flatMap((slot) => {
    const path = join(dir, `${slot}.json`);
    if (!existsSync(path)) return [];
    const { verdict, env } = judge(readFileSync(path, 'utf8'), r);
    return [
      {
        slot,
        file: path,
        bytes: statSync(path).size,
        label: env?.['label'] ?? null,
        stateVersion: env?.['stateVersion'] ?? null,
        gameVersion: env?.['gameVersion'] ?? null,
        savedAt: env?.['savedAt'] ?? null,
        ...verdict,
        backup: existsSync(`${path}.bak`),
      },
    ];
  });
}

export async function readSave(repo: Repo, args: { slot: string; dir?: string | undefined; backup?: boolean | undefined }): Promise<unknown> {
  // Only the four slot ids ever become a file name.
  if (!isSlotId(args.slot)) throw new ToolError(`no slot "${args.slot}"; slots: ${SLOT_IDS.join(', ')}`);
  const path = join(saveDir(repo, args.dir), `${args.slot}.json${args.backup ? '.bak' : ''}`);
  if (!existsSync(path)) throw new ToolError(`no save in slot ${args.slot}${args.backup ? ' (backup)' : ''}`);
  const { verdict, env } = judge(readFileSync(path, 'utf8'), await rules(repo));
  if (!env) return { file: path, ...verdict, envelope: null };
  const thumb = env['thumbnail'];
  const envelope = { ...env, ...(typeof thumb === 'string' ? { thumbnail: { bytes: thumb.length } } : {}) };
  return { file: path, ...verdict, envelope };
}
