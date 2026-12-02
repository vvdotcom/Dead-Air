import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Kit systems get randomness and time only through injected inputs (Req 11.1).
const srcDir = fileURLToPath(new URL('../', import.meta.url));
const self = fileURLToPath(import.meta.url);
const banned = [/\bMath\.random\b/, /\bDate\.now\b/, /\bperformance\.now\b/, /\bcrypto\b/];

function tsFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.isDirectory()) return tsFiles(full);
    return e.name.endsWith('.ts') ? [full] : [];
  });
}

describe('kit source', () => {
  it('never uses ambient randomness or time', () => {
    const problems: string[] = [];
    for (const file of tsFiles(srcDir)) {
      if (file === self) continue;
      readFileSync(file, 'utf8')
        .split(/\r?\n/)
        .forEach((line, i) => {
          if (banned.some((re) => re.test(line))) problems.push(`${file}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(problems).toEqual([]);
  });
});
