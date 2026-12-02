// `pnpm check:kit-boundary`: fail if kit code or schemas import from games/ or name game content.
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { forbiddenPhrases, scanText, type Finding, type Phrase } from './lib/kit-boundary.ts';
import { kitDir, listGames, readJsonFolder, readKitBoundaryConfig, repoRoot, schemasDir, walkFiles } from './lib/load-game-data.ts';

const phrases: Phrase[] = [];
for (const game of listGames()) {
  if (!game.dataDir) continue;
  const { files } = readJsonFolder(game.dataDir);
  phrases.push(...forbiddenPhrases(files, readKitBoundaryConfig(game.dir)));
}
// The game folder names are game content too (for example `dead-air`).
for (const game of listGames()) phrases.push(...forbiddenPhrases({}, { forbid: [game.name], allow: [] }));

const targets = [
  ...walkFiles(join(kitDir, 'src'), (f) => f.endsWith('.ts')),
  ...walkFiles(schemasDir, (f) => f.endsWith('.json')),
  ...walkFiles(join(repoRoot, 'tools', 'horror-kit-mcp', 'src'), (f) => f.endsWith('.ts')),
];

const findings: Finding[] = [];
for (const path of targets) {
  findings.push(...scanText(relative(repoRoot, path).replaceAll('\\', '/'), readFileSync(path, 'utf8'), phrases));
}

if (findings.length > 0) {
  for (const f of findings) console.log(`${f.file}:${f.line}  ${f.phrase}  ${f.text}`);
  console.log(`check:kit-boundary: ${findings.length} problem(s) in ${targets.length} file(s)`);
  process.exit(1);
}
console.log(`check:kit-boundary: ok (${targets.length} files, ${phrases.length} forbidden names)`);
