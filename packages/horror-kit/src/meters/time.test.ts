import { describe, expect, it } from 'vitest';
import type { LogDraft } from '../core/log.ts';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { deltaOf } from '../run/preview.ts';
import { initialState } from '../run/run.ts';
import { makeLog, type RunState } from '../run/state.ts';
import { advance } from './time.ts';

const ctx = fixtureCtx();

function areaState(clockSec = 0): { state: RunState; out: LogDraft[] } {
  const state = initialState(1, ctx);
  state.phase = 'area';
  state.clockSec = clockSec;
  return { state, out: [] };
}

describe('advance', () => {
  it('adds gameSecondsPerRealSecond per step and logs one time entry', () => {
    const { state, out } = areaState();
    const r = advance(state, { steps: 15, activity: 'passive', reason: 'wait', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r).toEqual({ stepsDone: 15, stoppedBy: null });
    expect(state.clockSec).toBe(60);
    const time = out.filter((e) => e.kind === 'time');
    expect(time).toHaveLength(1);
    expect(time[0]?.numbers).toMatchObject({ fromClock: '23:00', toClock: '23:01', gameSeconds: 60, steps: 15, stepsPlanned: 15 });
  });

  it('recording drains battery per step, spends exact tape and adds noise (net of decay)', () => {
    const { state, out } = areaState();
    advance(state, { steps: 15, activity: 'record', totals: { tape: -1 }, reason: 'record', src: ['x#/y'] }, ctx, makeLog(state, ctx, out));
    expect(state.packs[0]).toBe(100 - 15 * 0.5);
    expect(state.cassettes[0]?.minutesLeft).toBe(29);
    expect(state.meters.noise).toBe(7.5);
    expect(deltaOf(out)).toEqual({ battery: -7.5, tape: -1, noise: 7.5, clock: 60 });
    expect(out.filter((e) => e.kind === 'meter').map((e) => e.numbers['meter'])).toEqual(['battery', 'noise', 'tape']);
  });

  it('spreads totals so the sum equals the data exactly', () => {
    const { state, out } = areaState();
    state.packs[0] = 50;
    advance(state, { steps: 150, activity: 'idle', totals: { battery: 10, gas: -0.1 }, reason: 'idle', src: [] }, ctx, makeLog(state, ctx, out));
    expect(state.packs[0]).toBe(60);
    expect(state.meters.gas).toBe(4.9);
  });

  it('never takes noise below 0', () => {
    const { state, out } = areaState();
    state.meters.noise = 1;
    advance(state, { steps: 10, activity: 'passive', reason: 'wait', src: [] }, ctx, makeLog(state, ctx, out));
    expect(state.meters.noise).toBe(0);
    expect(deltaOf(out).noise).toBe(-1);
  });

  it('holds noise at its max and says so', () => {
    const { state, out } = areaState();
    advance(state, { steps: 60, activity: 'record', totals: { tape: -4 }, reason: 'record', src: [] }, ctx, makeLog(state, ctx, out));
    expect(state.meters.noise).toBeLessThanOrEqual(10);
    expect(out.find((e) => e.kind === 'meter' && e.numbers['meter'] === 'noise')?.numbers['clampedBy']).toBe('max');
  });

  it('stops at clock.end and raises the clock-end halt', () => {
    const { state, out } = areaState(25200 - 8);
    const r = advance(state, { steps: 10, activity: 'walk', reason: 'walk', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r).toEqual({ stepsDone: 2, stoppedBy: 'clock-end' });
    expect(state.clockSec).toBe(25200);
    expect(state.halt).toBe('clock-end');
    expect(out.find((e) => e.kind === 'time')?.numbers).toMatchObject({ steps: 2, stepsPlanned: 10, stoppedBy: 'clock-end' });
  });

  it('stops when it lands exactly on clock.end', () => {
    const { state, out } = areaState(25200 - 8);
    expect(advance(state, { steps: 2, activity: 'passive', reason: 'wait', src: [] }, ctx, makeLog(state, ctx, out)).stoppedBy).toBe('clock-end');
  });

  it('runs past clock.end in Sell, up to the latest deadline', () => {
    const { state, out } = areaState(36000 - 8);
    state.phase = 'sell';
    const r = advance(state, { steps: 5, activity: 'passive', reason: 'call', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r).toEqual({ stepsDone: 2, stoppedBy: 'deadline' });
    expect(state.halt).toBe('deadline');
  });

  it('stops recording when the battery runs out, and logs atMin once', () => {
    const { state, out } = areaState();
    state.packs[0] = 1.2;
    const r = advance(state, { steps: 15, activity: 'record', totals: { tape: -1 }, reason: 'record', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r).toEqual({ stepsDone: 3, stoppedBy: 'battery' });
    expect(state.packs[0]).toBe(0);
    expect(out.filter((e) => e.kind === 'threshold' && e.numbers['meter'] === 'battery')).toHaveLength(1);
  });

  it('stops recording when the tape runs out', () => {
    const { state, out } = areaState();
    state.cassettes[0]!.minutesLeft = 0.2;
    const r = advance(state, { steps: 15, activity: 'record', totals: { tape: -1 }, reason: 'record', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r.stoppedBy).toBe('tape');
    expect(state.cassettes[0]?.minutesLeft).toBe(0);
  });

  it('stops idling when the gas runs out, and the van is stranded', () => {
    const { state, out } = areaState();
    state.meters.gas = 0.01;
    const r = advance(state, { steps: 150, activity: 'idle', totals: { gas: -0.1 }, reason: 'idle', src: [] }, ctx, makeLog(state, ctx, out));
    expect(r.stoppedBy).toBe('gas');
    expect(state.meters.gas).toBe(0);
    expect(state.halt).toBe('stranded');
  });

  it('does nothing for 0 steps', () => {
    const { state, out } = areaState();
    expect(advance(state, { steps: 0, activity: 'walk', reason: 'none', src: [] }, ctx, makeLog(state, ctx, out))).toEqual({ stepsDone: 0, stoppedBy: null });
    expect(out).toEqual([]);
  });
});
