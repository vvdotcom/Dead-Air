// `pnpm test:related [files…]`: run `vitest related --run` on the saved file(s).
// Hooks call it with no arguments and send their JSON on stdin; any existing .ts path in it is used.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pickTsFiles, readStdin } from './lib/read-stdin.ts';
import { repoRoot } from './lib/load-game-data.ts';

const args = process.argv.slice(2);
const stdinText = args.some((a) => a.endsWith('.ts')) ? '' : await readStdin(1500);
const files = pickTsFiles(args, stdinText, process.cwd());

if (files.length === 0) {
  console.log('test:related: no file given');
  process.exit(0);
}

const vitestBin = join(repoRoot, 'node_modules', 'vitest', 'vitest.mjs');
if (!existsSync(vitestBin)) {
  console.error(`test:related: vitest not found at ${vitestBin} (run pnpm install)`);
  process.exit(1);
}
const result = spawnSync(process.execPath, [vitestBin, 'related', '--run', ...files], { stdio: 'inherit', cwd: repoRoot });
process.exit(result.status ?? 1);
