// Properties of the tape state (Req 6.1, 6.2): fast-check over random sequences of recording, edits, sales and playback.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng.ts';
import { entity, millObjects, tapeCfg, tapeData } from '../__fixtures__/tape.ts';
import { clueSteps } from './clues.ts';
import { newDeck } from './deck.ts';
import { burn, editsOf, markSold, trim, undoTrim } from './edit.ts';
import { exposureOf } from './exposure.ts';
import { openPlayer, usePlayer, type Player, type PlayerAction } from './player.ts';
import { tapeOffers } from './price.ts';
import { recordTick } from './recorder.ts';
import type { Rect, SceneObject, TapeDeck } from './types.ts';

type Op =
  | { op: 'tick'; dt: number; held: boolean; vf: number; static: number; cassette: string | null; battery: number; audio: boolean }
  | { op: 'hide'; clip: number; of: string }
  | { op: 'cut'; clip: number; from: number; len: number }
  | { op: 'undo'; clip: number }
  | { op: 'burn'; clip: number }
  | { op: 'sell'; clip: number }
  | { op: 'player'; clip: number; action: PlayerAction };

const VIEWFINDERS: readonly Rect[] = [
  [90, 90, 60, 60],
  [195, 95, 120, 30],
  [360, 160, 80, 80],
  [490, 290, 40, 30],
  [0, 0, 640, 360],
];
const note: SceneObject = { id: 'note-1', of: 'note', entity: false, bounds: [500, 300, 20, 10], live: null, tape: { text: 'GET OUT' } };
const OBJECTS: SceneObject[] = [...millObjects, entity('shade-1', 'shade', [120, 110, 10, 20]), entity('lurker-1', 'lurker', [380, 170, 10, 10], false), note];
const steps = clueSteps(tapeData.puzzle);

const actionArb: fc.Arbitrary<PlayerAction> = fc.oneof(
  fc.constant({ type: 'play' as const }),
  fc.constant({ type: 'pause' as const }),
  fc.constant({ type: 'reverse' as const }),
  fc.record({ type: fc.constant('slow' as const), speed: fc.constantFrom(0.5 as const, 0.25 as const) }),
  fc.record({ type: fc.constant('step' as const), by: fc.constantFrom(1 as const, -1 as const) }),
  fc.record({ type: fc.constant('audioOnly' as const), on: fc.boolean() }),
  fc.record({ type: fc.constant('zoom' as const), factor: fc.constantFrom(1 as const, 2 as const) }),
  fc.record({ type: fc.constant('seek' as const), pos: fc.integer({ min: -5, max: 1500 }) }),
  fc.record({ type: fc.constant('advance' as const), seconds: fc.integer({ min: 0, max: 600 }).map((n) => n / 10) }),
);

const clipN = fc.nat(5);
const baseOps: fc.Arbitrary<Op>[] = [
  fc.record({
    op: fc.constant('tick' as const),
    // Tenths of a second: fast-check doubles cluster near 0, which records nothing.
    dt: fc.integer({ min: 0, max: 300 }).map((n) => n / 10),
    held: fc.constantFrom(true, true, true, false),
    vf: fc.nat(VIEWFINDERS.length - 1),
    static: fc.constantFrom(0, 29, 30, 80),
    cassette: fc.constantFrom('cassette-1', 'cassette-1', 'cassette-1', 'cassette-2', null),
    battery: fc.constantFrom(0, 2, 100, 100, 100),
    audio: fc.boolean(),
  }),
  fc.record({ op: fc.constant('hide' as const), clip: clipN, of: fc.constantFrom('shade', 'lurker', 'crate', 'wheel', 'nobody') }),
  fc.record({ op: fc.constant('cut' as const), clip: clipN, from: fc.integer({ min: -10, max: 1500 }), len: fc.integer({ min: -5, max: 1500 }) }),
  fc.record({ op: fc.constant('undo' as const), clip: clipN }),
  fc.record({ op: fc.constant('burn' as const), clip: clipN }),
  fc.record({ op: fc.constant('sell' as const), clip: clipN }),
];
// Ticks and playback weigh more, so runs make clips and play them.
const weighted = (arbs: fc.Arbitrary<Op>[]) => arbs.map((arbitrary, i) => ({ arbitrary, weight: i === 0 ? 8 : 1 }));
const playerOp: fc.Arbitrary<Op> = fc.record({ op: fc.constant('player' as const), clip: clipN, action: actionArb });
const withPlayer = fc.oneof(...weighted(baseOps), { arbitrary: playerOp, weight: 6 });
const withoutPlayer = fc.oneof(...weighted(baseOps));

interface World {
  deck: TapeDeck;
  rngState: number;
  clock: number;
  players: Record<string, Player>;
}

function idOf(w: World, n: number): string {
  return w.deck.clips.length === 0 ? 'tape-none' : (w.deck.clips[n % w.deck.clips.length]?.id ?? 'tape-none');
}

/** Applies one op; returns the exposure before and after when it was an accepted trim. */
function apply(w: World, op: Op): { trimmed: string; before: number; after: number } | null {
  switch (op.op) {
    case 'tick': {
      const out = recordTick(
        w.deck,
        {
          dt: op.dt,
          clockSec: w.clock,
          night: 1,
          areaId: 'old-mill',
          held: op.held,
          battery: op.battery,
          cassette: op.cassette === null ? null : { id: op.cassette, minutesLeft: 30 },
          viewfinder: VIEWFINDERS[op.vf] as Rect,
          objects: OBJECTS,
          audio: op.audio ? [{ id: 'radio_hiss', source: 'radio' }] : [],
          static: op.static,
          rng: mulberry32,
          rngState: w.rngState,
        },
        tapeCfg,
      );
      w.rngState = out.rngState;
      w.clock += op.dt;
      return null;
    }
    case 'hide':
    case 'cut': {
      const id = idOf(w, op.clip);
      const clip = w.deck.clips.find((c) => c.id === id);
      const before = clip ? exposureOf(clip, editsOf(w.deck, id), tapeCfg) : 0;
      const reason = op.op === 'hide' ? trim(w.deck, id, { hide: [op.of] }) : trim(w.deck, id, { cut: [op.from, op.from + op.len] });
      if (reason !== null || !clip) return null;
      return { trimmed: id, before, after: exposureOf(clip, editsOf(w.deck, id), tapeCfg) };
    }
    case 'undo':
      undoTrim(w.deck, idOf(w, op.clip));
      return null;
    case 'burn':
      burn(w.deck, idOf(w, op.clip));
      return null;
    case 'sell':
      markSold(w.deck, idOf(w, op.clip));
      return null;
    case 'player': {
      const id = idOf(w, op.clip);
      const player = w.players[id] ?? openPlayer(w.deck, id);
      if (typeof player === 'string') return null;
      w.players[id] = player;
      usePlayer(w.deck, player, op.action, { cfg: tapeCfg, steps });
      return null;
    }
  }
}

const world = (): World => ({ deck: newDeck(), rngState: 1996, clock: 0, players: {} });
const RUNS = { numRuns: 200 };

describe('tape properties', () => {
  it('(a) a closed clip never changes: trims, cuts, undos, burns of others, sales and playback included', () => {
    fc.assert(
      fc.property(fc.array(withPlayer, { maxLength: 60 }), (ops) => {
        const w = world();
        const snapshots = new Map<string, string>();
        for (const op of ops) {
          apply(w, op);
          for (const clip of w.deck.clips) {
            const json = JSON.stringify(clip);
            const before = snapshots.get(clip.id);
            if (before === undefined) snapshots.set(clip.id, json);
            else expect(json).toBe(before);
          }
        }
      }),
      RUNS,
    );
  });

  it('(b) trimming never increases exposure', () => {
    fc.assert(
      fc.property(fc.array(withPlayer, { maxLength: 60 }), (ops) => {
        const w = world();
        for (const op of ops) {
          const r = apply(w, op);
          if (r) expect(r.after).toBeLessThanOrEqual(r.before);
        }
        for (const clip of w.deck.clips) expect(exposureOf(clip, editsOf(w.deck, clip.id), tapeCfg)).toBeLessThanOrEqual(exposureOf(clip, [], tapeCfg));
      }),
      RUNS,
    );
  });

  it('(c) a price is never negative, and neither is the Static it adds', () => {
    fc.assert(
      fc.property(
        fc.array(withoutPlayer, { maxLength: 40 }),
        fc.integer({ min: 0, max: 12 * 3600 }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.boolean(),
        (ops, clockSec, multiplier, live) => {
          const w = world();
          for (const op of ops) apply(w, op);
          for (const clip of w.deck.clips) {
            for (const { offer } of tapeOffers(w.deck, clip.id, tapeData, { clockSec, priceMultiplierTonight: multiplier, live }) ?? []) {
              if (!offer.ok) continue;
              expect(offer.cents).toBeGreaterThanOrEqual(0);
              expect(offer.staticAdded).toBeGreaterThanOrEqual(0);
            }
          }
        },
      ),
      RUNS,
    );
  });

  it('(d) a clue cannot be found without playback', () => {
    fc.assert(
      fc.property(fc.array(withoutPlayer, { maxLength: 60 }), (ops) => {
        const w = world();
        for (const op of ops) apply(w, op);
        expect(w.deck.found).toEqual([]);
        expect(w.deck.marks).toEqual([]);
      }),
      RUNS,
    );
  });

  it('the generated runs reach clips, trims, sales and found clues (so the properties test something)', () => {
    let clips = 0;
    let edited = 0;
    let sold = 0;
    let found = 0;
    for (const ops of fc.sample(fc.array(withPlayer, { minLength: 30, maxLength: 60 }), { numRuns: 200, seed: 42 })) {
      const w = world();
      for (const op of ops) apply(w, op);
      if (w.deck.clips.length > 0) clips++;
      if (Object.keys(w.deck.edits).length > 0) edited++;
      if (w.deck.sold.length > 0) sold++;
      if (w.deck.found.length > 0) found++;
    }
    expect(clips).toBeGreaterThan(50);
    expect(edited).toBeGreaterThan(10);
    expect(sold).toBeGreaterThan(10);
    expect(found).toBeGreaterThan(0);
  });

  it('(e) the same inputs from the same RNG state give the same deck', () => {
    fc.assert(
      fc.property(fc.array(withPlayer, { maxLength: 60 }), (ops) => {
        const a = world();
        const b = world();
        for (const op of ops) apply(a, op);
        for (const op of ops) apply(b, op);
        expect(JSON.stringify(b.deck)).toBe(JSON.stringify(a.deck));
        expect(b.rngState).toBe(a.rngState);
      }),
      RUNS,
    );
  });
});
