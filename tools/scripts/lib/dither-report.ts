// Dither warnings for a list of repo-relative PNG paths (shared by check:dither and check:palette).
import { join } from 'node:path';
import { DITHER_LIMIT_PX, largestChecker } from './dither-check.ts';
import { repoRoot } from './load-game-data.ts';
import { readPng } from './png.ts';

export interface DitherResult {
  warnings: string[];
  checked: number;
}

export function ditherWarnings(files: readonly string[]): DitherResult {
  const warnings: string[] = [];
  for (const rel of files) {
    try {
      const img = readPng(join(repoRoot, rel));
      const patch = largestChecker(img.data, img.width, img.height);
      if (patch && patch.size > DITHER_LIMIT_PX) {
        warnings.push(`${rel}  checkerboard dither ${patch.size}×${patch.size} px at ${patch.x},${patch.y} (limit ${DITHER_LIMIT_PX}×${DITHER_LIMIT_PX})`);
      }
    } catch (e) {
      warnings.push(`${rel}  could not be checked: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return { warnings, checked: files.length };
}
