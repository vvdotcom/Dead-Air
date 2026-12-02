import { describe, expect, it } from 'vitest';
import { pickTsFiles } from './lib/read-stdin.ts';

const existing = new Set(['/repo/packages/horror-kit/src/core/rng.ts', '/repo/games/dead-air/src/data/manifest.ts']);
const exists = (p: string): boolean => existing.has(p.replaceAll('\\', '/').replace(/^[A-Za-z]:/, ''));

describe('pickTsFiles', () => {
  it('uses .ts arguments that exist', () => {
    expect(pickTsFiles(['/repo/packages/horror-kit/src/core/rng.ts', '/nope.ts', 'x.json'], '', '/repo', exists)).toEqual([
      '/repo/packages/horror-kit/src/core/rng.ts',
    ]);
  });

  it('falls back to any existing .ts path in the stdin JSON', () => {
    const payload = JSON.stringify({ hook: 'test-related', event: { file: { path: '/repo/games/dead-air/src/data/manifest.ts' } }, other: 'a.ts' });
    expect(pickTsFiles([], payload, '/repo', exists)).toEqual(['/repo/games/dead-air/src/data/manifest.ts']);
  });

  it('accepts plain text on stdin', () => {
    expect(pickTsFiles([], 'saved /repo/packages/horror-kit/src/core/rng.ts\n', '/repo', exists)).toEqual([
      '/repo/packages/horror-kit/src/core/rng.ts',
    ]);
  });

  it('returns nothing without arguments or stdin', () => {
    expect(pickTsFiles([], '', '/repo', exists)).toEqual([]);
    expect(pickTsFiles([], '{"file":"README.md"}', '/repo', exists)).toEqual([]);
  });
});
