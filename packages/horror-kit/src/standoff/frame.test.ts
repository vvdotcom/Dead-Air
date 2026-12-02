import { describe, expect, it } from 'vitest';
import { standoffFrame } from './frame.ts';

describe('standoffFrame (Req 8.3)', () => {
  it('advances one frame per round and stays on the last', () => {
    expect([1, 2, 3, 4, 9].map((round) => standoffFrame({ round, reach: 3 }, 4))).toEqual([0, 1, 2, 3, 3]);
  });

  it('shows the last frame whenever the horror is one step from its want', () => {
    expect(standoffFrame({ round: 1, reach: 1 }, 4)).toBe(3);
    expect(standoffFrame({ round: 2, reach: 0 }, 4)).toBe(3);
  });

  it('works with any frame count', () => {
    expect(standoffFrame({ round: 5, reach: 2 }, 2)).toBe(1);
    expect(standoffFrame({ round: 5, reach: 2 }, 1)).toBe(0);
  });
});
