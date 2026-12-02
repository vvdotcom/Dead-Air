import { describe, expect, it } from 'vitest';
import { containsPhrase, toWords } from './lib/words.ts';

describe('toWords', () => {
  it('splits kebab, snake, camel and Pascal case', () => {
    expect(toWords('hat-man')).toEqual(['hat', 'man']);
    expect(toWords('bg_farm_tape.png')).toEqual(['bg', 'farm', 'tape', 'png']);
    expect(toWords('hatManRule')).toEqual(['hat', 'man', 'rule']);
    expect(toWords('BlackEyedKids')).toEqual(['black', 'eyed', 'kids']);
    expect(toWords('KLSMNews')).toEqual(['klsm', 'news']);
  });

  it('splits letters from digits', () => {
    expect(toWords('highway9')).toEqual(['highway', '9']);
    expect(toWords('Highway 9')).toEqual(['highway', '9']);
  });
});

describe('containsPhrase', () => {
  it('matches whole words in a row', () => {
    expect(containsPhrase(toWords('const hatMan = 1'), ['hat', 'man'])).toBe(true);
    expect(containsPhrase(toWords('const hat = 1; const man = 2'), ['hat', 'man'])).toBe(false);
  });

  it('does not match inside a longer word', () => {
    expect(containsPhrase(toWords('escrows'), ['crows'])).toBe(false);
    expect(containsPhrase(toWords('deleteClip'), ['del'])).toBe(false);
  });

  it('never matches an empty phrase', () => {
    expect(containsPhrase(['a'], [])).toBe(false);
  });
});
