// The shell knows no panels: every panel arrives through registerPanel (Req 14.2–14.3).
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const shellDir = fileURLToPath(new URL('./shell/', import.meta.url));

describe('the shell', () => {
  it('imports no panel module', () => {
    for (const f of readdirSync(shellDir).filter((x) => x.endsWith('.ts'))) {
      expect(readFileSync(shellDir + f, 'utf8'), f).not.toMatch(/from ['"]\.\.\/panels\//);
    }
  });

  it('registers the default panels from one place, for every slot', () => {
    const index = readFileSync(fileURLToPath(new URL('./panels/index.ts', import.meta.url)), 'utf8');
    expect(index).toContain('shell.register(panel)');
    // The area slot's default is the exploration panel (spec exploration), which keeps the stub's sections.
    const ids = ['duskPanel', 'drivePanel', 'parkPanel', 'areaExplorePanel', 'standoffPanel', 'confrontationPanel', 'vanPanel', 'sellPanel', 'dawnPanel', 'endedPanel'];
    for (const id of ids) expect(index).toContain(id);
  });
});
