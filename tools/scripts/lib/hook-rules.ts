// The hooks' rules in one place (.kiro/hooks/*.json call `node tools/scripts/hook-run.ts <hook>`): which file paths each
// check covers, and the npm script it runs. `agent-write` (the PostToolUse hook on the agent's write tools) runs every
// rule whose pattern matches a written file, so a check fires however the file was written.
import { isAbsolute, relative, sep } from 'node:path';

export interface HookRule {
  /** The hook name (= its file in .kiro/hooks). */
  name: string;
  /** Repo-relative path with forward slashes. */
  match: RegExp;
  script: string;
  /** Pass the matched files to the script (it checks only those). */
  passFiles: boolean;
}

export const HOOK_RULES: readonly HookRule[] = [
  { name: 'validate-data', match: /^games\/[^/]+\/data\/[^/]+\.json$/, script: 'validate:data', passFiles: false },
  { name: 'palette-check', match: /^games\/[^/]+\/assets\/(?!concept\/).+\.png$/i, script: 'check:palette', passFiles: true },
  { name: 'kit-boundary', match: /^(packages\/horror-kit|tools\/horror-kit-mcp)\/src\/.+\.ts$/, script: 'check:kit-boundary', passFiles: false },
  { name: 'test-related', match: /^(packages|games|tools)\/.+\.ts$/, script: 'test:related', passFiles: true },
  { name: 'save-format-guard', match: /(^|\/)(save\/.+\.ts|save-state(\.v\d+)?\.schema\.json|save-envelope\.schema\.json)$/, script: 'test:save', passFiles: false },
];

function collect(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) collect(v, out);
  else if (value !== null && typeof value === 'object') for (const v of Object.values(value)) collect(v, out);
}

/** Repo-relative forward-slash form of a path, or null when it is outside the repo. */
export function repoPath(p: string, root: string): string | null {
  const s = p.trim();
  if (s.length === 0 || s.length > 400 || /[\n\r]/.test(s)) return null;
  const rel = isAbsolute(s) ? relative(root, s) : s;
  if (rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel.split(sep).join('/').replace(/^\.\//, '');
}

/** Every string in the hook's stdin (JSON or plain text) and argv that looks like a repo path. */
export function pathsFrom(stdinText: string, args: readonly string[], root: string): string[] {
  const raw: string[] = [...args];
  const t = stdinText.trim();
  if (t.length > 0) {
    try {
      collect(JSON.parse(t), raw);
    } catch {
      raw.push(...t.split(/[\s"'`,]+/));
    }
  }
  const out = raw.map((r) => repoPath(r, root)).filter((r): r is string => r !== null && /\.[a-z0-9]+$/i.test(r));
  return [...new Set(out)];
}

/** The rules to run and the files each one covers. `hook` names one rule, or `agent-write` for all of them. */
export function plan(hook: string, files: readonly string[]): { rule: HookRule; files: string[] }[] {
  const rules = hook === 'agent-write' ? HOOK_RULES : HOOK_RULES.filter((r) => r.name === hook);
  const out: { rule: HookRule; files: string[] }[] = [];
  for (const rule of rules) {
    const hits = files.filter((f) => rule.match.test(f));
    // A named hook with no path in its input (a manual run): run the check on everything.
    if (hits.length > 0 || (hook !== 'agent-write' && files.length === 0)) out.push({ rule, files: hits });
  }
  return out;
}

export interface HookRun {
  at: string;
  hook: string;
  via: string;
  event: string | null;
  tool: string | null;
  files: string[];
  script: string;
  exit: number;
  ms: number;
  refused: boolean;
  out?: string[];
}

/** The same check on the same files ran less than `windowMs` ago (a save seen by two triggers). */
export function isDuplicate(recent: readonly HookRun[], hook: string, files: readonly string[], now: number, windowMs = 10_000): boolean {
  const key = [...files].sort().join('|');
  return recent.some((r) => r.hook === hook && [...r.files].sort().join('|') === key && now - Date.parse(r.at) < windowMs);
}
