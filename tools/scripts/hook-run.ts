// `node tools/scripts/hook-run.ts <hook>`: what every hook in .kiro/hooks runs. Reads the hook's JSON on stdin (the
// saved file, or the agent tool's input), runs the matching check (lib/hook-rules.ts) on those files through pnpm (the
// repo's package manager; on this machine `npm run` picks up an alpha Node that breaks the PNG decoder), and appends one
// line per run to .kiro/hook-runs.jsonl, so the journal can count what fired and what was refused. A failing check
// prints its output on stderr and exits 1 (Kiro shows it; the agent is told the hook failed).
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDuplicate, pathsFrom, plan, type HookRun } from './lib/hook-rules.ts';
import { repoRoot } from './lib/load-game-data.ts';
import { readStdin } from './lib/read-stdin.ts';

const [hook = '', ...args] = process.argv.slice(2);
const LOG = join(repoRoot, '.kiro', 'hook-runs.jsonl');
const stdinText = await readStdin(1500);
let input: Record<string, unknown> = {};
try {
  const v: unknown = JSON.parse(stdinText);
  if (v !== null && typeof v === 'object') input = v as Record<string, unknown>;
} catch {
  // Plain text or nothing: paths are still picked from it.
}
const str = (k: string): string | null => (typeof input[k] === 'string' ? (input[k] as string) : null);
const files = pathsFrom(stdinText, args, repoRoot).filter((f) => existsSync(join(repoRoot, f)));
const recent: HookRun[] = existsSync(LOG)
  ? readFileSync(LOG, 'utf8').trim().split('\n').slice(-50).flatMap((l) => {
      try {
        return [JSON.parse(l) as HookRun];
      } catch {
        return [];
      }
    })
  : [];

let failedAny = false;
for (const { rule, files: hits } of plan(hook, files)) {
  if (isDuplicate(recent, rule.name, hits, Date.now())) continue;
  const t0 = Date.now();
  const extra = rule.passFiles ? ['--', ...hits] : [];
  const r = spawnSync('pnpm', ['run', '--silent', '--if-present', rule.script, ...extra], { cwd: repoRoot, encoding: 'utf8', shell: process.platform === 'win32', input: '' });
  const exit = r.status ?? 1;
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.split(/\r?\n/).filter((l) => l.trim() && !/^>|^\$ /.test(l));
  const run: HookRun = { at: new Date(t0).toISOString(), hook: rule.name, via: hook, event: str('hook_event_name'), tool: str('tool_name'), files: hits, script: rule.script, exit, ms: Date.now() - t0, refused: exit !== 0 };
  if (exit !== 0) run.out = out.slice(-8);
  appendFileSync(LOG, `${JSON.stringify(run)}\n`);
  recent.push(run);
  if (exit !== 0) {
    failedAny = true;
    process.stderr.write(`hook ${rule.name} (${rule.script}${hits.length ? ` on ${hits.join(', ')}` : ''}) failed:\n${out.slice(-20).join('\n')}\n`);
  } else process.stdout.write(`hook ${rule.name}: ${rule.script} ok${hits.length ? ` (${hits.join(', ')})` : ''}\n`);
}
process.exit(failedAny ? 1 : 0);
