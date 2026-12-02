import { describe, expect, it } from 'vitest';
import { heldEnough, newLiveClock, newLiveStep, stepLiveClock } from './live-clock.ts';

describe('stepLiveClock', () => {
  it('gives one step per real second over uneven frames', () => {
    const c = newLiveClock();
    const out = newLiveStep();
    let steps = 0;
    for (const dt of [0.3, 0.3, 0.3, 0.1, 0.5, 0.25, 0.25, 0.016]) if (stepLiveClock(c, dt, false, 0.5, out).step) steps++;
    expect(steps).toBe(2);
  });

  it('gives at most one step per frame, dropping the rest of a long frame', () => {
    const c = newLiveClock();
    const out = newLiveStep();
    expect(stepLiveClock(c, 5, false, 0.5, out).step).toBe(true);
    expect(c.acc).toBe(0);
    expect(stepLiveClock(c, 0.5, false, 0.5, out).step).toBe(false);
  });

  it('records a step held for at least the fraction of it', () => {
    const c = newLiveClock();
    const out = newLiveStep();
    stepLiveClock(c, 0.51, false, 0.5, out);
    stepLiveClock(c, 0.49, true, 0.5, out);
    expect(out).toEqual({ step: true, record: false });
    stepLiveClock(c, 0.5, false, 0.5, out);
    expect(heldEnough(c, 0.5)).toBe(false);
    stepLiveClock(c, 0.5, true, 0.5, out);
    expect(out).toEqual({ step: true, record: true });
  });

  it('ignores NaN and negative frames, and reuses out', () => {
    const c = newLiveClock();
    const out = newLiveStep();
    expect(stepLiveClock(c, Number.NaN, true, 0.5, out)).toBe(out);
    stepLiveClock(c, -1, true, 0.5, out);
    expect(c).toEqual({ acc: 0, held: 0 });
  });
});
