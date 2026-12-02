import { describe, expect, it } from 'vitest';
import { LOG_KINDS, SOURCED_KINDS, srcOf, withSeq, type LogDraft } from './log.ts';

const draft: LogDraft = { night: 1, clock: null, phase: 'dusk', kind: 'info', text: 'hello', numbers: {}, src: [] };

describe('withSeq', () => {
  it('numbers entries after the last seq', () => {
    expect(withSeq([draft, draft], 4).map((e) => e.seq)).toEqual([5, 6]);
  });

  it('keeps every field of the draft', () => {
    expect(withSeq([draft], 0)[0]).toEqual({ seq: 1, ...draft });
  });
});

describe('srcOf', () => {
  it('builds a role-relative JSON pointer', () => {
    expect(srcOf('economy', 'shop', 'cassette')).toBe('economy#/shop/cassette');
    expect(srcOf('events', 'roadEvents', 0, 'options', 2, 'odds')).toBe('events#/roadEvents/0/options/2/odds');
  });

  it('escapes ~ and / in keys', () => {
    expect(srcOf('x', 'a/b', 'c~d')).toBe('x#/a~1b/c~0d');
  });
});

describe('kinds', () => {
  it('sources are required for the numeric kinds only', () => {
    expect(SOURCED_KINDS.every((k) => LOG_KINDS.includes(k))).toBe(true);
    expect(SOURCED_KINDS).not.toContain('info');
  });
});
