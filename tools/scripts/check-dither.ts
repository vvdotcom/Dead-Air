// `pnpm check:dither [files…]`: warn (always exit 0) about PNGs in games/*/assets (except concept/ and fx-*) with a
// checkerboard dither patch larger than 16×16 px (tech.md hook contract, art-rules.md). Paths from argv or hook stdin.
import { inDitherScope, selectPngs } from './lib/asset-scope.ts';
import { ditherWarnings } from './lib/dither-report.ts';
import { pickFiles, readStdin } from './lib/read-stdin.ts';

const args = process.argv.slice(2);
const stdinText = args.some((a) => a.toLowerCase().endsWith('.png')) ? '' : await readStdin(1500);
const { files, skipped } = selectPngs(pickFiles(args, stdinText, process.cwd(), '.png'), inDitherScope, process.cwd());
for (const s of skipped) console.log(`check:dither: ${s} is out of scope (concept/ or fx-*), skipped`);

const { warnings } = ditherWarnings(files);
for (const w of warnings) console.log(w);
console.log(`check:dither: ${files.length} files, ${warnings.length} with large dither`);
process.exit(0);
