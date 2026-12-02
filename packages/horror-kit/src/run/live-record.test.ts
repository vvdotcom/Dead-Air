import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { meterValue } from '../meters/meters.ts';
import type { Command } from './commands.ts';
import { canRecord } from './live-record.ts';
import { runAll } from './run.ts';

const ctx = fixtureCtx();
const g = ctx.data.game;
const rate = g.clock.gameSecondsPerRealSecond;
const area: Command = { type: 'debugJump', phase: 'area' };
const rec: Command = { type: 'tick', steps: 1, record: true };
const idle: Command = { type: 'tick', steps: 1 };

describe('held recording on the live clock', () => {
  it('keeps one recording open across record ticks, then lists one clip on release', () => {
    const open = play(ctx, [area, rec, rec, rec]);
    expect(open.state.tape.recording).not.toBeNull();
    expect(open.state.clips).toHaveLength(0);
    const done = play(ctx, [area, rec, rec, rec, idle]);
    expect(done.state.tape.recording).toBeNull();
    expect(done.state.clips).toHaveLength(1);
    expect(done.state.tape.clips).toHaveLength(1);
    expect(done.state.tape.clips[0]?.seconds).toBe(3 * rate);
    expect(done.state.clips[0]?.tapeId).toBe(done.state.tape.clips[0]?.id);
  });

  it('charges a step the way the record Command does', () => {
    const live = play(ctx, [area, rec, rec, rec, idle]).state;
    const batch = play(ctx, [area, { type: 'record', minutes: (3 * rate) / 60, category: 'ordinary', entityId: null }, idle]).state;
    expect(meterValue(live, 'battery')).toBeCloseTo(meterValue(batch, 'battery'), 9);
    // Each step rounds its 4/60 min to the kit's 1e-9 (tidy); one Command of three steps rounds once.
    expect(meterValue(live, 'tape')).toBeCloseTo(meterValue(batch, 'tape'), 6);
    expect(live.clockSec).toBe(batch.clockSec);
    expect(meterValue(live, 'battery')).toBeCloseTo(g.meters.battery.max - 3 * g.meters.battery.drainPerSecond.recording, 9);
    expect(live.clips[0]?.minutes).toBe(batch.clips[0]?.minutes);
  });

  it('closes on any other Command, and on a phase change, but not on note or debugMeter', () => {
    const kept = play(ctx, [area, rec, { type: 'note', text: 'hi' }, { type: 'debugMeter', meter: 'static', amount: 1 }, rec]);
    expect(kept.state.tape.recording?.seconds).toBe(2 * rate);
    const walked = play(ctx, [area, rec, { type: 'explore', minutes: 1 }]);
    expect(walked.state.tape.recording).toBeNull();
    expect(walked.state.clips).toHaveLength(1);
    const jumped = play(ctx, [area, rec, { type: 'debugJump', phase: 'van' }]);
    expect(jumped.state.tape.recording).toBeNull();
    expect(jumped.state.clips).toHaveLength(1);
  });

  it('stops when the battery dies, and logs the refusal once', () => {
    const drain = g.meters.battery.drainPerSecond.recording;
    const run = play(ctx, [area, { type: 'debugMeter', meter: 'battery', amount: -(g.meters.battery.max - 2 * drain) }, rec, rec, rec, rec]);
    expect(meterValue(run.state, 'battery')).toBe(0);
    expect(run.state.tape.recording).toBeNull();
    expect(run.state.clips).toHaveLength(1);
    expect(run.log.filter((e) => e.text === 'record refused: the battery is dead')).toHaveLength(1);
    expect(canRecord(run.state, ctx)).toBe('the battery is dead');
  });

  it('stops when the cassette is full', () => {
    const left = (1.5 * rate) / 60; // one and a half steps of tape
    const run = play(ctx, [area, { type: 'debugMeter', meter: 'tape', amount: -(g.start.cassetteMinutes - left) }, rec, rec]);
    expect(run.state.tape.recording).toBeNull();
    expect(run.state.clips).toHaveLength(1);
    expect(run.log.some((e) => e.text === 'record refused: the cassette is full')).toBe(true);
  });

  it('refuses outside the area and runs a passive step', () => {
    const run = play(ctx, [{ type: 'debugJump', phase: 'van' }, rec, rec]);
    expect(run.state.clockSec).toBe(2 * rate);
    expect(run.state.clips).toHaveLength(0);
    expect(run.log.filter((e) => e.text.startsWith('record refused: the camera records in the area'))).toHaveLength(1);
  });

  it('replays to the same state, glitch rolls included', () => {
    const cmds: Command[] = [area, { type: 'debugMeter', meter: 'static', amount: 40 }, rec, rec, rec, rec, rec, idle];
    const a = runAll(1, cmds, ctx);
    const b = runAll(1, cmds, ctx);
    expect(a.state).toEqual(b.state);
    expect(a.state.tape.clips[0]?.stamps.length).toBeGreaterThan(0);
  });
});

describe('debugMeter', () => {
  it('changes a meter through the normal path: logged, clamped, thresholds fire', () => {
    const run = play(ctx, [area, { type: 'debugMeter', meter: 'static', amount: 35 }]);
    expect(run.state.meters.static).toBe(35);
    expect(run.log.some((e) => e.kind === 'threshold' && e.numbers['at'] === 30)).toBe(true);
    const clamped = play(ctx, [area, { type: 'debugMeter', meter: 'nerve', amount: 50 }]);
    expect(clamped.state.meters.nerve).toBe(g.meters.nerve.max);
  });

  it('rejects an unknown meter', () => {
    const run = play(ctx, [area, { type: 'debugMeter', meter: 'luck', amount: 1 } as unknown as Command]);
    expect(run.log.at(-1)?.kind).toBe('error');
  });
});
