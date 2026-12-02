import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng.ts';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { tapeConfig } from './config.ts';
import { clipById, newDeck, spanAt, spanIndexAt, stampAt } from './deck.ts';
import { objectsFromArea } from './objects.ts';
import { newRecordResult, recordTick, stopRecording, type RecordInput } from './recorder.ts';
import type { SceneObject, TapeDeck } from './types.ts';

const data = fixtureData();
const cfg = tapeConfig(data.game);
const mill = data.area.areas[0]!;
const ghost: SceneObject = { id: 'shade-1', of: 'shade', entity: true, bounds: [120, 110, 10, 20], live: null, tape: { facingLens: true } };
const objects = [...objectsFromArea(mill), ghost];

function input(over: Partial<RecordInput> = {}): RecordInput {
  return {
    dt: 4,
    clockSec: 0,
    night: 1,
    areaId: 'old-mill',
    held: true,
    battery: 100,
    cassette: { id: 'cassette-1', minutesLeft: 30 },
    viewfinder: [90, 90, 60, 60],
    objects,
    audio: [],
    static: 0,
    rng: mulberry32,
    rngState: 7,
    ...over,
  };
}

/** Ticks with the given dts, advancing the clock, then releases. */
function film(deck: TapeDeck, dts: number[], over: Partial<RecordInput> = {}): void {
  let clock = over.clockSec ?? 0;
  for (const dt of dts) {
    recordTick(deck, input({ ...over, dt, clockSec: clock }), cfg);
    clock += dt;
  }
  recordTick(deck, input({ ...over, held: false, clockSec: clock }), cfg);
}

describe('recordTick', () => {
  it('takes 10 samples per game second over uneven ticks (Req 2.3)', () => {
    const deck = newDeck();
    film(deck, [0.05, 0.07, 1.33]);
    const clip = deck.clips[0]!;
    expect(clip.seconds).toBeCloseTo(1.45, 9);
    expect(clip.samples).toBe(15);
    expect(clip.spans.reduce((n, s) => n + s.count, 0)).toBe(15);
  });

  it('captures the tape state of objects inside the viewfinder only (Req 2.3)', () => {
    const deck = newDeck();
    film(deck, [4]);
    const seen = deck.clips[0]!.spans[0]!.seen;
    expect(seen.map((s) => [s.id, s.state])).toEqual([
      ['crate', { text: 'a hand inside the crate' }],
      ['shade-1', { facingLens: true }],
    ]);
  });

  it('captures the audio cues of the moment', () => {
    const deck = newDeck();
    film(deck, [4], { audio: [{ id: 'radio_hiss', source: 'radio' }] });
    expect(deck.clips[0]!.spans[0]!.audio).toEqual([{ id: 'radio_hiss', source: 'radio' }]);
  });

  it('merges identical samples into one span and starts a new one when the frame changes (design D6)', () => {
    const deck = newDeck();
    recordTick(deck, input({ dt: 1 }), cfg);
    recordTick(deck, input({ dt: 1, clockSec: 1 }), cfg);
    recordTick(deck, input({ dt: 1, clockSec: 2, viewfinder: [360, 160, 80, 80] }), cfg);
    stopRecording(deck);
    const spans = deck.clips[0]!.spans;
    expect(spans.map((s) => [s.from, s.count, s.seen.map((x) => x.id)])).toEqual([
      [0, 20, ['crate', 'shade-1']],
      [20, 10, ['wheel']],
    ]);
    expect(spanIndexAt(spans, 19)).toBe(0);
    expect(spanIndexAt(spans, 20)).toBe(1);
    expect(spanIndexAt(spans, 30)).toBe(-1);
    expect(spanAt(deck.clips[0]!, 25)?.seen[0]?.id).toBe('wheel');
  });

  it('closes the clip on release with start, end, area and the objects seen (Req 2.4)', () => {
    const deck = newDeck();
    recordTick(deck, input({ clockSec: 100 }), cfg);
    const out = recordTick(deck, input({ held: false, clockSec: 104 }), cfg);
    const clip = deck.clips[0]!;
    expect(out.closed).toBe(clip);
    expect(out.events).toEqual([{ type: 'clipClosed', clipId: 'tape-1', closedBy: 'released' }]);
    expect(clip).toMatchObject({ id: 'tape-1', kind: 'footage', cassetteId: 'cassette-1', areaId: 'old-mill', night: 1, startSec: 100, endSec: 104, closedBy: 'released' });
    expect(clip.seen).toEqual(['crate', 'shade']);
    expect(deck.recording).toBeNull();
  });

  it('returns the cost of the tick for the caller to apply (Req 2.2)', () => {
    const out = recordTick(newDeck(), input({ dt: 8 }), cfg);
    expect(out).toMatchObject({ recording: true, seconds: 8, cost: { battery: 1, noise: 4 } });
    expect(out.cost.tapeMinutes).toBeCloseTo(8 / 60, 9);
  });

  it('stops when the battery runs out in the middle of a tick (Req 2.5)', () => {
    const deck = newDeck();
    const out = recordTick(deck, input({ dt: 20, battery: 1 }), cfg);
    expect(out).toMatchObject({ recording: false, seconds: 8, cost: { battery: 1 } });
    expect(deck.clips[0]).toMatchObject({ samples: 80, closedBy: 'battery' });
  });

  it('stops when the tape runs out (Req 2.5)', () => {
    const deck = newDeck();
    const out = recordTick(deck, input({ dt: 20, cassette: { id: 'cassette-1', minutesLeft: 0.1 } }), cfg);
    expect(out.seconds).toBe(6);
    expect(deck.clips[0]!.closedBy).toBe('tape');
  });

  it('does not record without a cassette, with a full one, or with a dead battery (Req 2.1)', () => {
    for (const over of [{ cassette: null }, { cassette: { id: 'c', minutesLeft: 0 } }, { battery: 0 }]) {
      const deck = newDeck();
      const out = recordTick(deck, input(over), cfg);
      expect(out.recording).toBe(false);
      expect(deck.clips).toEqual([]);
      expect(deck.recording).toBeNull();
    }
  });

  it('never lets a clip span two cassettes (Req 5.1)', () => {
    const deck = newDeck();
    recordTick(deck, input(), cfg);
    const out = recordTick(deck, input({ clockSec: 4, cassette: { id: 'cassette-2', minutesLeft: 30 } }), cfg);
    expect(out.closed?.closedBy).toBe('cassette-changed');
    expect(deck.clips.map((c) => c.cassetteId)).toEqual(['cassette-1']);
    expect(deck.recording?.cassetteId).toBe('cassette-2');
    expect(stopRecording(deck)?.cassetteId).toBe('cassette-2');
  });

  it('reports an entity the first time it is seen in a clip, once', () => {
    const deck = newDeck();
    const events: string[] = [];
    const out = newRecordResult();
    let clock = 0;
    for (const vf of [[90, 90, 60, 60], [360, 160, 80, 80], [90, 90, 60, 60]] as const) {
      recordTick(deck, input({ clockSec: clock, viewfinder: vf }), cfg, out);
      events.push(...out.events.map((e) => e.type + (e.type === 'firstSeen' ? `:${e.of}@${e.sample}` : '')));
      clock += 4;
    }
    expect(events).toEqual(['firstSeen:shade@0']);
  });

  it('skips objects outside their time window', () => {
    const deck = newDeck();
    const late: SceneObject = { ...ghost, window: [50, 60] };
    film(deck, [4], { objects: [late] });
    expect(deck.clips[0]!.spans[0]!.seen).toEqual([]);
  });

  it('drops a clip with no samples', () => {
    const deck = newDeck();
    film(deck, [0, 0]);
    expect(deck.clips).toEqual([]);
  });

  it('freezes closed clips (Req 2.6)', () => {
    const deck = newDeck();
    film(deck, [4]);
    const clip = deck.clips[0]!;
    expect(Object.isFrozen(clip)).toBe(true);
    expect(Object.isFrozen(clip.spans[0]!.seen[0]!.state)).toBe(true);
    expect(clipById(deck, 'tape-1')).toBe(clip);
  });

  it('records the kind given when the clip opens', () => {
    const deck = newDeck();
    film(deck, [4], { kind: 'main' });
    expect(deck.clips[0]!.kind).toBe('main');
  });
});

describe('date stamp on samples (Req 5.2)', () => {
  it('stamps every second of footage with the game clock', () => {
    const deck = newDeck();
    film(deck, [70], { clockSec: 30 });
    const clip = deck.clips[0]!;
    expect(stampAt(clip.stamps, 0)).toBe('DEC.31 1990 / 11:00 PM');
    expect(stampAt(clip.stamps, 299)).toBe('DEC.31 1990 / 11:00 PM');
    expect(stampAt(clip.stamps, 300)).toBe('DEC.31 1990 / 11:01 PM');
    expect(clip.stamps).toHaveLength(2);
    expect(clip.glitchSeconds).toBe(0);
  });

  it('does not roll below glitchFromStatic', () => {
    const out = recordTick(newDeck(), input({ dt: 100, static: 29 }), cfg);
    expect(out.rngState).toBe(7);
  });

  it('rolls once per second from glitchFromStatic, reproducibly from the RNG state', () => {
    const run = (): TapeDeck => {
      const deck = newDeck();
      const out = recordTick(deck, input({ dt: 100, static: 30 }), cfg);
      expect(out.rngState).not.toBe(7);
      stopRecording(deck);
      return deck;
    };
    const a = run();
    const b = run();
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const clip = a.clips[0]!;
    // 50% odds in the fixture: over 100 seconds both years show up.
    expect(clip.glitchSeconds).toBeGreaterThan(0);
    expect(clip.glitchSeconds).toBeLessThan(100);
    expect(clip.stamps.some(([, t]) => t.includes('1900'))).toBe(true);
    expect(clip.stamps.some(([, t]) => t.includes('1990'))).toBe(true);
    for (const [from] of clip.stamps) expect(from % 10).toBe(0);
  });
});
