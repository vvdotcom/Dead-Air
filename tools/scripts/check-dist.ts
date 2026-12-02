// After `vite build`: check games/dead-air/dist (game.json platforms.web.output) for forbidden files, absolute URLs,
// Ajv in the bundle and the first-download budget (game.json performance.maxFirstDownloadMB). Exit 1 on any problem.
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { absoluteUrls, firstDownload, forbiddenFiles, mb, missingBootFiles, type DistFile } from './lib/dist-check.ts';
import { repoRoot, walkFiles } from './lib/load-game-data.ts';
import { toRel } from './lib/asset-scope.ts';

interface GameJson {
  platforms: { web: { output: string } };
  performance: { maxFirstDownloadMB: number };
  boot: { backgrounds: string[]; sheets: string[] };
  sandbox: { ambience: string };
}
const gameDir = join(repoRoot, 'games', 'dead-air');
const game = JSON.parse(readFileSync(join(gameDir, 'data', 'game.json'), 'utf8')) as GameJson;
const anims = JSON.parse(readFileSync(join(gameDir, 'assets', 'sprites', 'anims.json'), 'utf8')) as { sheets: Record<string, { image: string }> };
const audio = JSON.parse(readFileSync(join(gameDir, 'assets', 'audio', 'audio.json'), 'utf8')) as { sounds: { key: string; file: string }[] };

const dist = join(repoRoot, game.platforms.web.output);
const problems: string[] = [];
if (!existsSync(join(dist, 'index.html'))) {
  console.log(`check-dist: ${toRel(dist)}/index.html is missing (run vite build first)`);
  process.exit(1);
}

const files: DistFile[] = walkFiles(dist, () => true).map((p) => ({ path: toRel(p, dist), size: statSync(p).size }));
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const code = files.filter((f) => /\.(js|css)$/.test(f.path)).map((f) => ({ path: f.path, text: readFileSync(join(dist, f.path), 'utf8') }));

for (const f of forbiddenFiles(files)) problems.push(`forbidden file: ${f}`);
for (const u of absoluteUrls(html, code)) problems.push(`absolute URL: ${u}`);
for (const f of code) if (/\bajv\b|strictRequired/i.test(f.text)) problems.push(`Ajv is in the bundle: ${f.path}`);

const ambience = audio.sounds.find((s) => s.key === game.sandbox.ambience);
const bootFiles = [
  ...game.boot.backgrounds,
  ...game.boot.sheets.map((k) => anims.sheets[k]?.image ?? `${k}.png`),
  'anims.json',
  'audio.json',
  ...(ambience ? [basename(ambience.file).replace(/\.wav$/i, '.ogg')] : []),
];
for (const b of missingBootFiles(files, bootFiles)) problems.push(`boot file not in dist: ${b}`);

const total = files.reduce((n, f) => n + f.size, 0);
const first = firstDownload(files, html, bootFiles);
const limit = game.performance.maxFirstDownloadMB;
console.log(`dist: ${files.length} files, ${mb(total)} MB total; first download ${mb(first.bytes)} MB (limit ${limit} MB)`);
console.log(`  first download: ${first.files.join(', ')}`);
if (first.bytes > limit * 1024 * 1024) problems.push(`first download ${mb(first.bytes)} MB is over ${limit} MB`);

for (const p of problems) console.log(`check-dist: ${p}`);
process.exit(problems.length > 0 ? 1 : 0);
