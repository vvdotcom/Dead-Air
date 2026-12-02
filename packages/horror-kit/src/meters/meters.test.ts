import { describe, expect, it } from 'vitest';
import type { LogDraft } from '../core/log.ts';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { initialState } from '../run/run.ts';
import { makeLog } from '../run/state.ts';
import { clamp, meterBounds, tidy } from './bounds.ts';
import { formatClock, latestDeadlineSec, nightEndSec, priceMultiplier, secondsSinceStart, stepsForMinutes } from './clock.ts';
import { changeMeter, meterValue } from './meters.ts';

const ctx = fixtureCtx();

function setup() {
  const state = initialState(1, ctx);
  const out: LogDraft[] = [];
  return { state, out, log: makeLog(state, ctx, out) };
}

describe('meterBounds', () => {
  it('reads every bound from data', () => {
    const b = meterBounds(ctx.data);
    expect(b.nerve).toEqual({ min: 0, max: 10 });
    expect(b.tape).toEqual({ min: 0, max: 30 });
    expect(b.gas).toEqual({ min: 0, max: 10 });
    expect(b.cash).toEqual({ min: 0, max: null });
    expect(b.noise).toEqual({ min: 0, max: 10 });
  });
});

describe('clamp and tidy', () => {
  it('clamps to the bounds and says which one', () => {
    expect(clamp(-1, { min: 0, max: 5 })).toEqual({ value: 0, clampedBy: 'min' });
    expect(clamp(9, { min: 0, max: 5 })).toEqual({ value: 5, clampedBy: 'max' });
    expect(clamp(9, { min: 0, max: null })).toEqual({ value: 9, clampedBy: null });
  });

  it('removes float noise', () => {
    expect(tidy(0.1 + 0.2)).toBe(0.3);
  });
});

describe('changeMeter', () => {
  it('applies, logs one meter entry with its source, and returns the applied amount', () => {
    const { state, out, log } = setup();
    expect(changeMeter(state, 'nerve', -2, ['game#/x'], 'test', ctx, log)).toBe(-2);
    expect(state.meters.nerve).toBe(8);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: 'meter', numbers: { meter: 'nerve', requested: -2, applied: -2, before: 10, after: 8, clampedBy: null }, src: ['game#/x'] });
  });

  it('clamps and logs requested, applied and the bound', () => {
    const { state, out, log } = setup();
    expect(changeMeter(state, 'nerve', 5, ['game#/x'], 'coffee', ctx, log)).toBe(0);
    expect(out[0]?.numbers).toMatchObject({ requested: 5, applied: 0, clampedBy: 'max' });
    expect(out[0]?.src).toContain('game#/meters/nerve');
  });

  it('logs nothing for a change of 0', () => {
    const { state, out, log } = setup();
    expect(changeMeter(state, 'gas', 0, [], 'none', ctx, log)).toBe(0);
    expect(out).toEqual([]);
  });

  it('acts on the camera pack and cassette', () => {
    const { state, log } = setup();
    changeMeter(state, 'battery', -10, ['game#/x'], 'rec', ctx, log);
    changeMeter(state, 'tape', -3, ['game#/x'], 'rec', ctx, log);
    expect(state.packs).toEqual([90]);
    expect(state.cassettes[0]?.minutesLeft).toBe(27);
    expect(meterValue(state, 'battery')).toBe(90);
    expect(meterValue(state, 'tape')).toBe(27);
  });

  it('changes nothing without a pack in the camera', () => {
    const { state, out, log } = setup();
    state.activePack = null;
    expect(changeMeter(state, 'battery', -10, ['game#/x'], 'rec', ctx, log)).toBe(0);
    expect(out[0]?.numbers['applied']).toBe(0);
  });

  it('keeps cash in whole cents with no upper bound', () => {
    const { state, out, log } = setup();
    changeMeter(state, 'cash', 123, ['economy#/shop/fuelPerGallon'], 'fuel', ctx, log);
    expect(state.meters.cash).toBe(10123);
    expect(out[0]?.text).toContain('$1.23');
  });
});

describe('clock', () => {
  it('counts seconds from clock.start across midnight', () => {
    expect(secondsSinceStart(ctx.data.game, '23:00')).toBe(0);
    expect(secondsSinceStart(ctx.data.game, '04:00')).toBe(18000);
    expect(nightEndSec(ctx.data.game)).toBe(25200);
  });

  it('formats HH:MM', () => {
    expect(formatClock(ctx.data.game, 0)).toBe('23:00');
    expect(formatClock(ctx.data.game, 3600 + 40)).toBe('00:00');
    expect(formatClock(ctx.data.game, 36000)).toBe('09:00');
  });
});

describe('static thresholds', () => {
  it('logs a crossing upward once, and again after going below', () => {
    const { state, out, log } = setup();
    changeMeter(state, 'static', 25, ['x#/a'], 'sale', ctx, log);
    changeMeter(state, 'static', 10, ['x#/a'], 'sale', ctx, log);
    changeMeter(state, 'static', 1, ['x#/a'], 'sale', ctx, log);
    expect(out.filter((e) => e.kind === 'threshold').map((e) => e.numbers['at'])).toEqual([30]);
    changeMeter(state, 'static', -20, ['x#/a'], 'burn', ctx, log);
    changeMeter(state, 'static', 20, ['x#/a'], 'sale', ctx, log);
    expect(out.filter((e) => e.kind === 'threshold').map((e) => e.numbers['at'])).toEqual([30, 30]);
    const t = out.find((e) => e.kind === 'threshold');
    expect(t?.numbers).toMatchObject({ meter: 'static', effect: 'first-sign', before: 25, after: 35 });
    expect(t?.src).toEqual(['game#/meters/static/thresholds/0']);
  });

  it('logs every threshold one change jumps over', () => {
    const { state, out, log } = setup();
    changeMeter(state, 'static', 65, ['x#/a'], 'sale', ctx, log);
    expect(out.filter((e) => e.kind === 'threshold').map((e) => e.numbers['at'])).toEqual([30, 60]);
  });

  it('raises the static-max halt at the maximum', () => {
    const { state, log } = setup();
    changeMeter(state, 'static', 120, ['x#/a'], 'sale', ctx, log);
    expect(state.meters.static).toBe(100);
    expect(state.halt).toBe('static-max');
  });
});

describe('atMin', () => {
  it('logs the meter atMin once when it reaches its minimum', () => {
    const { state, out, log } = setup();
    changeMeter(state, 'nerve', -10, ['x#/a'], 'scare', ctx, log);
    changeMeter(state, 'nerve', -1, ['x#/a'], 'scare', ctx, log);
    const t = out.filter((e) => e.kind === 'threshold');
    expect(t).toHaveLength(1);
    expect(t[0]?.numbers).toMatchObject({ meter: 'nerve', effect: 'drop-camera' });
    expect(state.halt).toBe('nerve-zero');
  });

  it('gas at 0 strands the van', () => {
    const { state, log } = setup();
    changeMeter(state, 'gas', -9, ['x#/a'], 'drive', ctx, log);
    expect(state.halt).toBe('stranded');
  });

  it('a stronger halt wins', () => {
    const { state, log } = setup();
    changeMeter(state, 'gas', -9, ['x#/a'], 'drive', ctx, log);
    changeMeter(state, 'static', 100, ['x#/a'], 'sale', ctx, log);
    expect(state.halt).toBe('static-max');
    changeMeter(state, 'nerve', -10, ['x#/a'], 'scare', ctx, log);
    expect(state.halt).toBe('static-max');
  });
});

describe('price multiplier', () => {
  const [paper, wire] = ctx.data.economy.buyers;
  const at = (hhmm: string) => secondsSinceStart(ctx.data.game, hhmm);

  it('is 1 before priceDropFrom and drops per whole hour after it', () => {
    expect(priceMultiplier(paper!, at('03:59'), ctx.data.game)).toBe(1);
    expect(priceMultiplier(paper!, at('04:00'), ctx.data.game)).toBe(1);
    expect(priceMultiplier(paper!, at('04:59'), ctx.data.game)).toBe(1);
    expect(priceMultiplier(paper!, at('05:00'), ctx.data.game)).toBe(0.75);
    expect(priceMultiplier(paper!, at('05:59'), ctx.data.game)).toBe(0.75);
    expect(priceMultiplier(paper!, at('06:00'), ctx.data.game)).toBe(0.5);
  });

  it('never goes below 0, and is 1 for a buyer without priceDrops', () => {
    expect(priceMultiplier(paper!, at('04:00') + 10 * 3600, ctx.data.game)).toBe(0);
    expect(priceMultiplier(wire!, at('08:00'), ctx.data.game)).toBe(1);
  });
});

describe('deadlines and steps', () => {
  it('the latest deadline is the latest buyer deadline', () => {
    expect(latestDeadlineSec(ctx.data)).toBe(36000);
  });

  it('turns game minutes into whole steps', () => {
    expect(stepsForMinutes(ctx.data.game, 10)).toBe(150);
    expect(stepsForMinutes(ctx.data.game, 0.2)).toBe(3);
    expect(stepsForMinutes(ctx.data.game, 0.1)).toBeNull();
    expect(stepsForMinutes(ctx.data.game, -1)).toBeNull();
  });
});
