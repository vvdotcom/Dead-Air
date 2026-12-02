import { describe, expect, it } from 'vitest';
import { outcomeText } from './outcome-text.ts';

describe('outcomeText', () => {
  it('says what an outcome does: meters with their sign, a note in quotes, a standoff, stranded, nothing', () => {
    expect(outcomeText(undefined)).toBe('nothing');
    expect(outcomeText({})).toBe('nothing');
    expect(outcomeText({ nerve: -2, cash: 40 })).toBe('nerve -2, cash +40');
    expect(outcomeText({ note: 'she is gone' })).toBe('"she is gone"');
    expect(outcomeText('standoff:drifter@van')).toBe('standoff with drifter (van)');
    expect(outcomeText('stranded')).toBe('stranded');
  });
});
