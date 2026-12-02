import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isDuplicate, pathsFrom, plan, repoPath, type HookRun } from './lib/hook-rules.ts';

// A fake repo root: paths outside it are ignored.
const root = join('C:', 'repo');

describe('hook rules', () => {
  it('reads repo paths from a PostToolUse input, a PostFileSave input, plain text and argv', () => {
    const tool = JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'fs_write', tool_input: { path: join(root, 'games', 'g', 'assets', 'ui', 'a.png'), text: 'x' } });
    expect(pathsFrom(tool, [], root)).toEqual(['games/g/assets/ui/a.png']);
    expect(pathsFrom('games/g/data/game.json', [], root)).toEqual(['games/g/data/game.json']);
    expect(pathsFrom('', ['packages/horror-kit/src/a.ts'], root)).toEqual(['packages/horror-kit/src/a.ts']);
    expect(repoPath(join('C:', 'elsewhere', 'a.ts'), root)).toBeNull();
  });

  it('a named hook runs its check on its files; agent-write runs every matching check; concept art is not checked', () => {
    expect(plan('palette-check', ['games/g/assets/bg/a.png']).map((p) => [p.rule.name, p.files])).toEqual([['palette-check', ['games/g/assets/bg/a.png']]]);
    expect(plan('palette-check', ['games/g/assets/concept/a.png'])).toEqual([]);
    expect(plan('validate-data', []).map((p) => p.rule.script)).toEqual(['validate:data']);
    expect(plan('agent-write', ['packages/horror-kit/src/save/x.ts']).map((p) => p.rule.name)).toEqual(['kit-boundary', 'test-related', 'save-format-guard']);
    expect(plan('agent-write', ['docs/GDD.md'])).toEqual([]);
  });

  it('a save seen by two triggers runs once', () => {
    const run: HookRun = { at: new Date(1000).toISOString(), hook: 'validate-data', via: 'validate-data', event: null, tool: null, files: [], script: 'validate:data', exit: 0, ms: 1, refused: false };
    expect(isDuplicate([run], 'validate-data', [], 5000)).toBe(true);
    expect(isDuplicate([run], 'validate-data', [], 20_000)).toBe(false);
    expect(isDuplicate([run], 'palette-check', [], 5000)).toBe(false);
  });
});
