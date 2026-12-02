import { describe, expect, it } from 'vitest';
import type { LogDraft } from '../core/log.ts';
import { mulberry32, type RngAlgorithm } from '../core/rng.ts';
import { fixtureCtx, roadEvents } from '../__fixtures__/ctx.ts';
import { deltaOf } from '../run/preview.ts';
import { initialState } from '../run/run.ts';
import { makeLog, type RunState } from '../run/state.ts';
import { drawEvents, eligibleEvents, roadEntry } from './deck.ts';
import { applyOutcome } from './effects.ts';
import { parseRequirement, requirementMet } from './requirements.ts';
import { describeOption, roll } from './roll.ts';

const ctx = fixtureCtx();

function driving(): { state: RunState; out: LogDraft[]; log: ReturnType<typeof makeLog> } {
  const state = initialState(1, ctx);
  state.phase = 'drive';
  state.call = 'old-mill';
  state.clockSec = 0;
  state.location = { kind: 'road', spot: null };
  state.drive = { eventIds: [], resolved: {}, driveMinutesCut: 0 };
  const out: LogDraft[] = [];
  return { state, out, log: makeLog(state, ctx, out) };
}

describe('requirements', () => {
  it('parses the three forms and nothing else', () => {
    expect(parseRequirement('rider:pal')).toEqual({ kind: 'rider', id: 'pal' });
    expect(parseRequirement('item:first-aid')).toEqual({ kind: 'item', id: 'first-aid' });
    expect(parseRequirement('signal>=1')).toEqual({ kind: 'signal', min: 1 });
    expect(parseRequirement('moon>=1')).toBeNull();
  });

  it('checks riders, items and signal against the run', () => {
    const { state } = driving();
    expect(requirementMet('rider:pal', state, ctx.data)).toEqual({ met: false, reason: 'needs Pal riding along' });
    state.rider = { id: 'pal', patience: 3 };
    expect(requirementMet('rider:pal', state, ctx.data).met).toBe(true);
    expect(requirementMet('item:first-aid', state, ctx.data).reason).toBe('needs a First aid');
    state.inventory['first-aid'] = 1;
    expect(requirementMet('item:first-aid', state, ctx.data).met).toBe(true);
    expect(requirementMet('signal>=1', state, ctx.data).met).toBe(true);
    state.location = { kind: 'van', spot: null };
    expect(requirementMet('signal>=1', state, ctx.data).reason).toBe('needs 1 bar(s) of signal (0 here)');
    expect(requirementMet(undefined, state, ctx.data).met).toBe(true);
  });
});

describe('deck', () => {
  it('finds the road entry and its events per drive', () => {
    expect(roadEntry(fixtureCtx(roadEvents(2)).data)).toEqual({ index: 3, eventsPerDrive: 2 });
  });

  it('an event is eligible when any option can be chosen', () => {
    const { state } = driving();
    expect(eligibleEvents(state, ctx.data).map((e) => e.id)).toEqual(['flat-tyre', 'stranger', 'shortcut']);
    const only = fixtureCtx((d) => {
      d.events.roadEvents = [{ id: 'gated', title: 't', text: 't', options: [{ label: 'x', odds: 50, requires: 'rider:pal', success: {} }] }];
    });
    expect(eligibleEvents(state, only.data)).toEqual([]);
  });

  it('draws without replacement, and every subset is reachable over seeds', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const seen = new Set<string>();
    for (let seed = 0; seed < 300; seed++) {
      const { ids: drawn } = drawEvents(mulberry32, mulberry32.seed(seed), ids, 2);
      expect(drawn).toHaveLength(2);
      expect(new Set(drawn).size).toBe(2);
      seen.add([...drawn].sort().join(''));
    }
    expect([...seen].sort()).toEqual(['ab', 'ac', 'ad', 'bc', 'bd', 'cd']);
  });

  it('draws all when the deck is smaller, and nothing from an empty deck', () => {
    expect(drawEvents(mulberry32, 1, ['a'], 2).ids).toEqual(['a']);
    expect(drawEvents(mulberry32, 1, [], 2).ids).toEqual([]);
  });

  it('is deterministic for a seed', () => {
    expect(drawEvents(mulberry32, 99, ['a', 'b', 'c'], 2)).toEqual(drawEvents(mulberry32, 99, ['a', 'b', 'c'], 2));
  });
});

describe('roll', () => {
  const fixed = (value: number): RngAlgorithm => ({ name: 'fixed', seed: (s) => s, next: (s) => ({ value, state: s + 1 }) });

  it('succeeds when r < odds', () => {
    expect(roll(fixed(59), 0, 60)).toMatchObject({ r: 59, success: true });
    expect(roll(fixed(60), 0, 60)).toMatchObject({ r: 60, success: false });
  });

  it('odds 100 never fail and odds 0 never succeed', () => {
    let s = 5;
    for (let i = 0; i < 1000; i++) {
      const a = roll(mulberry32, s, 100);
      expect(a.success).toBe(true);
      const b = roll(mulberry32, a.rngState, 0);
      expect(b.success).toBe(false);
      s = b.rngState;
    }
  });

  it('describeOption shows the odds from data and the requirement', () => {
    const { state } = driving();
    const event = ctx.data.events.roadEvents[1]!;
    expect(describeOption(event, 1, state, ctx.data)).toEqual({
      label: 'Ask Pal',
      odds: 100,
      requirement: { met: false, reason: 'needs Pal riding along' },
      src: 'events#/roadEvents/1/options/1/odds',
    });
  });
});

describe('applyOutcome', () => {
  it('applies each meter effect once with its source', () => {
    const { state, out, log } = driving();
    applyOutcome({ nerve: -2, cash: 40, conscience: -1, gas: 1, static: 5 }, ['roadEvents', 0, 'options', 0, 'success'], state, ctx, log);
    expect(deltaOf(out)).toEqual({ nerve: -2, cash: 4000, conscience: -1, gas: 1, static: 5 });
    expect(out[0]?.src).toEqual(['events#/roadEvents/0/options/0/success/nerve']);
  });

  it('exposure becomes Static at once', () => {
    const { state, out, log } = driving();
    applyOutcome({ exposure: 1 }, ['x'], state, ctx, log);
    expect(deltaOf(out)).toEqual({ static: 2 });
  });

  it('positive time advances the clock; negative time cuts the drive', () => {
    const { state, out, log } = driving();
    applyOutcome({ timeMinutes: 15 }, ['x'], state, ctx, log);
    expect(state.clockSec).toBe(900);
    applyOutcome({ timeMinutes: -10 }, ['x'], state, ctx, log);
    expect(state.clockSec).toBe(900);
    expect(state.drive?.driveMinutesCut).toBe(10);
    expect(deltaOf(out).clock).toBe(900);
  });

  it('footage makes an ordinary clip and spends tape; only what fits', () => {
    const { state, log } = driving();
    applyOutcome({ footageMinutes: 2 }, ['x'], state, ctx, log);
    expect(state.clips[0]).toMatchObject({ category: 'ordinary', minutes: 2 });
    expect(state.cassettes[0]?.minutesLeft).toBe(28);
    state.cassettes[0]!.minutesLeft = 1;
    applyOutcome({ footageMinutes: 2 }, ['x'], state, ctx, log);
    expect(state.clips[1]?.minutes).toBe(1);
  });

  it('confiscation takes the newest clip, else a blank cassette', () => {
    const { state, log } = driving();
    applyOutcome({ footageMinutes: 1 }, ['x'], state, ctx, log);
    applyOutcome({ tapeConfiscated: 1 }, ['x'], state, ctx, log);
    expect(state.clips).toEqual([]);
    expect(state.tonight.lost).toHaveLength(1);
    applyOutcome({ tapeConfiscated: 1 }, ['x'], state, ctx, log);
    expect(state.cassettes.map((c) => c.id)).toEqual(['cassette-1']);
  });

  it('multiplies tonight prices, logs notes, and returns standoffs and strandings', () => {
    const { state, out, log } = driving();
    applyOutcome({ priceMultiplierTonight: 0.8, note: 'He is gone.' }, ['x'], state, ctx, log);
    expect(state.priceMultiplierTonight).toBe(0.8);
    expect(out.map((e) => e.text)).toContain('He is gone.');
    expect(applyOutcome('standoff:drifter@van', ['x'], state, ctx, log)).toEqual({ open: { entityId: 'drifter', where: 'van' } });
    expect(applyOutcome('stranded', ['x'], state, ctx, log)).toEqual({ stranded: true });
  });
});
