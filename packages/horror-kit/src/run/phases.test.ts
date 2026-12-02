import { describe, expect, it } from 'vitest';
import { TRANSITIONS, canTransition } from './phases.ts';
import { PHASES } from './state.ts';

describe('canTransition', () => {
  it('allows every transition in the table', () => {
    for (const t of TRANSITIONS) {
      const froms = t.from === 'any' ? PHASES : [t.from];
      for (const from of froms) expect(canTransition(from, t.to), `${from} -> ${t.to}`).toBe(true);
    }
  });

  it('refuses transitions that are not in the table', () => {
    expect(canTransition('dusk', 'area')).toBe(false);
    expect(canTransition('park', 'van')).toBe(false);
    expect(canTransition('confrontation', 'area')).toBe(false);
    expect(canTransition('dawn', 'drive')).toBe(false);
    expect(canTransition('ended', 'dusk')).toBe(false);
  });

  it('lets any phase end the run (Static max)', () => {
    for (const p of PHASES) expect(canTransition(p, 'ended')).toBe(true);
  });
});
