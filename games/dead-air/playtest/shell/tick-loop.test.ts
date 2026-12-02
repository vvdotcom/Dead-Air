import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RunState } from 'horror-kit';
import { TickLoop } from './tick-loop.ts';

function host(phase: string, standoff = false) {
  const ticks: number[] = [];
  const state = { phase, pendingStandoff: standoff ? { entityId: 'x', where: 'van', source: 'road' } : null } as unknown as RunState;
  return { ticks, state, loop: new TickLoop({ state: () => state, tick: (n) => ticks.push(n) }) };
}

describe('TickLoop', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is paused by default', () => {
    const { ticks, loop } = host('area');
    vi.advanceTimersByTime(2000);
    expect(loop.speed).toBe(0);
    expect(ticks).toEqual([]);
  });

  it('×1 sends one step per real second, batched into whole steps', () => {
    const { ticks, loop } = host('area');
    loop.setSpeed(1);
    vi.advanceTimersByTime(2000);
    expect(ticks).toEqual([1, 1]);
  });

  it('×4 and ×16 send speed steps per real second', () => {
    const four = host('van');
    four.loop.setSpeed(4);
    vi.advanceTimersByTime(1000);
    expect(four.ticks.reduce((a, b) => a + b, 0)).toBe(4);
    four.loop.setSpeed(0);
    const sixteen = host('area');
    sixteen.loop.setSpeed(16);
    vi.advanceTimersByTime(1000);
    expect(sixteen.ticks).toEqual([4, 4, 4, 4]);
    sixteen.loop.setSpeed(0);
  });

  it('sends nothing outside Area and Van, or while a standoff is open', () => {
    for (const h of [host('drive'), host('area', true)]) {
      h.loop.setSpeed(16);
      vi.advanceTimersByTime(1000);
      expect(h.ticks).toEqual([]);
      h.loop.setSpeed(0);
    }
  });

  it('passes REC held, the light and the pose; the light and the pose only in the Area (exploration Req 13.1)', () => {
    for (const phase of ['area', 'van']) {
      const seen: unknown[][] = [];
      const state = { phase, pendingStandoff: null } as unknown as RunState;
      const loop = new TickLoop({ state: () => state, tick: (...args) => seen.push(args) });
      loop.recordHeld = true;
      loop.lightOn = true;
      loop.pose = { room: 'hall', x: 10, facing: 'left', gait: 'walk' };
      loop.setSpeed(1);
      vi.advanceTimersByTime(1000);
      loop.setSpeed(0);
      expect(seen).toEqual([phase === 'area' ? [1, true, true, { room: 'hall', x: 10, facing: 'left', gait: 'walk' }] : [1, true, false, null]]);
    }
  });

  it('a phase change pauses the clock', () => {
    const { loop } = host('area');
    loop.observe({ phase: 'area' } as RunState);
    loop.setSpeed(4);
    loop.observe({ phase: 'van' } as RunState);
    expect(loop.speed).toBe(0);
  });
});
