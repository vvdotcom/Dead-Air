// `pnpm check:palette [files…]`: fail if a PNG in games/*/assets (except concept/, fonts/, fx-*) uses a colour outside its
// game's theme palette or partial alpha (tech.md hook contract). The PNG-save hook sends its JSON on stdin; any .png path in
// it is checked alone. Then prints the dither warnings for the same files (they don't change the exit code).
import { join } from 'node:path';
import { gameOf, inPaletteScope, paletteOf, selectPngs } from './lib/asset-scope.ts';
import { ditherWarnings } from './lib/dither-report.ts';
import { repoRoot } from './lib/load-game-data.ts';
import { checkPalette, failed, formatPaletteReport } from './lib/palette-check.ts';
import { readPng } from './lib/png.ts';
import { pickFiles, readStdin } from './lib/read-stdin.ts';

const args = process.argv.slice(2);
const stdinText = args.some((a) => a.toLowerCase().endsWith('.png')) ? '' : await readStdin(1500);
const picked = pickFiles(args, stdinText, process.cwd(), '.png');
const { files, skipped } = selectPngs(picked, inPaletteScope, process.cwd());
for (const s of skipped) console.log(`check:palette: ${s} is out of scope (concept/, fonts/ or fx-*), skipped`);

let bad = 0;
for (const rel of files) {
  try {
    const img = readPng(join(repoRoot, rel));
    const report = checkPalette(img.data, img.width, img.height, paletteOf(gameOf(rel)));
    if (failed(report)) {
      bad++;
      console.log(formatPaletteReport(rel, report));
    }
  } catch (e) {
    bad++;
    console.log(`${rel}  could not be checked: ${e instanceof Error ? e.message : String(e)}`);
  }
}
console.log(`check:palette: ${files.length} files, ${bad} failed`);

// The dither check on the same files: warnings only, the exit code is the palette result (Req 8.6).
const { warnings } = ditherWarnings(files);
if (warnings.length > 0) {
  console.log(`check:dither (warnings, ${warnings.length} of ${files.length} files)`);
  for (const w of warnings) console.log(w);
}
process.exit(bad > 0 ? 1 : 0);
