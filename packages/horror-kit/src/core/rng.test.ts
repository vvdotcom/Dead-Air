import { describe, expect, it } from 'vitest';
import { intBelow, mulberry32, parseSeed, type RngAlgorithm } from './rng.ts';

function sequence(seed: number, count: number): number[] {
  let state = mulberry32.seed(seed);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const step = mulberry32.next(state);
    out.push(step.value);
    state = step.state;
  }
  return out;
}

describe('mulberry32', () => {
  it('gives the same sequence for the same seed', () => {
    expect(sequence(1996, 20)).toEqual(sequence(1996, 20));
  });

  it('gives different sequences for different seeds', () => {
    expect(sequence(1, 5)).not.toEqual(sequence(2, 5));
  });

  it('returns uint32 values', () => {
    for (const v of sequence(7, 1000)) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(2 ** 32);
    }
  });

  it('normalises the seed to uint32', () => {
    expect(mulberry32.seed(-1)).toBe(0xffffffff);
    expect(mulberry32.seed(5)).toBe(5);
  });
});

describe('intBelow', () => {
  it('stays in [0, n)', () => {
    let state = mulberry32.seed(42);
    for (let i = 0; i < 2000; i++) {
      const step = intBelow(mulberry32, state, 100);
      expect(step.value).toBeGreaterThanOrEqual(0);
      expect(step.value).toBeLessThan(100);
      state = step.state;
    }
  });

  it('hits every value of a small range', () => {
    let state = mulberry32.seed(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const step = intBelow(mulberry32, state, 6);
      seen.add(step.value);
      state = step.state;
    }
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('rejects values in the biased tail (exact uniformity)', () => {
    // A fake algorithm whose first value is in the tail for n = 3 (2^32 - 1 >= floor(2^32/3)*3).
    const values = [2 ** 32 - 1, 7];
    const fake: RngAlgorithm = {
      name: 'fake',
      seed: (s) => s,
      next: (state) => ({ value: values[state] ?? 0, state: state + 1 }),
    };
    expect(intBelow(fake, 0, 3)).toEqual({ value: 7 % 3, state: 2 });
  });

  it('rejects a bad n', () => {
    expect(() => intBelow(mulberry32, 0, 0)).toThrow(RangeError);
    expect(() => intBelow(mulberry32, 0, 1.5)).toThrow(RangeError);
  });
});

describe('parseSeed', () => {
  it('accepts decimal uint32 seeds', () => {
    expect(parseSeed('1996')).toBe(1996);
    expect(parseSeed(' 0 ')).toBe(0);
    expect(parseSeed('4294967295')).toBe(4294967295);
  });

  it('rejects anything else', () => {
    expect(parseSeed('4294967296')).toBeNull();
    expect(parseSeed('-1')).toBeNull();
    expect(parseSeed('abc')).toBeNull();
    expect(parseSeed('')).toBeNull();
  });
});
