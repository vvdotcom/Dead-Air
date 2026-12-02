// Properties of the standoff resolver (Req 7.4, testing.md): fast-check over random card sequences with any wallet.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureEnv, fixtureOpen, fixtureWallet } from '../__fixtures__/standoff.ts';
import { handOf } from './hand.ts';
import { clampHold, clampReach } from './outcome.ts';
import { applyPlan, intentOf, nextRound, planIntent, roundDone } from './round.ts';
import type { OpenStandoff, StandoffOutcome, Wallet } from './types.ts';

const env = fixtureEnv();
const ACTIONS = [...env.rules.actions.map((a) => a.id), 'end'];
const ITEMS = ['flare', 'chalk', 'map', 'bell'];

const step = fc.record({ action: fc.constantFrom(...ACTIONS), item: fc.constantFrom(...ITEMS) });
const wallet = fc.record({
  battery: fc.integer({ min: 0, max: 100 }),
  tapeMinutes: fc.integer({ min: 0, max: 30 }),
  rider: fc.option(fc.record({ id: fc.constantFrom('doc', 'ace', 'ham'), patience: fc.integer({ min: 0, max: 3 }), max: fc.constant(3) }), { nil: null }),
  usedTonight: fc.subarray(['lie']),
});

interface Trace {
  s: OpenStandoff;
  outcome: StandoffOutcome | null;
  ok: boolean;
  costs: number;
}

/** Plays a sequence with the kit's own functions, checking each applied card against its plan. */
function play(steps: readonly { action: string; item: string }[], w: Wallet): Trace {
  const s = fixtureOpen(env);
  let outcome: StandoffOutcome | null = null;
  let ok = true;
  let costs = 0;
  for (const st of steps) {
    if (outcome) break;
    if (st.action === 'end' || roundDone(s, env)) {
      const plan = planIntent(s, env, w);
      const before = { hold: s.hold, reach: s.reach };
      outcome = applyPlan(s, env, plan, { actor: 'entity', what: intentOf(s, env, 0), item: null, rider: null });
      ok &&= s.hold === clampHold(s, before.hold + plan.effect.hold) && s.reach === clampReach(s, before.reach + plan.effect.reach);
      if (!outcome) nextRound(s, env);
      continue;
    }
    const card = handOf(s, env, w, st.item).find((c) => c.action.id === st.action);
    if (!card || card.plan.refused !== null) continue;
    const before = { hold: s.hold, reach: s.reach, played: s.played.length };
    outcome = applyPlan(s, env, card.plan, { actor: card.action.effect === 'per-rider' ? 'rider' : 'you', what: card.action.id, item: card.item, rider: card.action.effect === 'per-rider' ? (w.rider?.id ?? null) : null });
    costs++;
    // The plan shown is the plan applied (D2), and a card is played once.
    ok &&= s.hold === clampHold(s, before.hold + card.plan.effect.hold) && s.reach === clampReach(s, before.reach + card.plan.effect.reach);
    ok &&= s.played.length === before.played + 1;
    ok &&= outcome === card.plan.ends;
  }
  return { s, outcome, ok, costs };
}

describe('standoff properties', () => {
  it('Hold and Reach stay in range; each played card is applied as planned, once', () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), wallet, (steps, wv) => {
        const w = fixtureWallet(wv);
        const { s, ok } = play(steps, w);
        expect(ok).toBe(true);
        for (const line of s.lines) {
          expect(line.to).toBeGreaterThanOrEqual(0);
          expect(line.to).toBeLessThanOrEqual(s.reachMax);
        }
        expect(s.hold).toBeGreaterThanOrEqual(0);
        expect(s.hold).toBeLessThanOrEqual(s.holdMax);
        expect(s.reach).toBeGreaterThanOrEqual(0);
        expect(s.reach).toBeLessThanOrEqual(s.reachMax);
        expect(s.played.length).toBeLessThanOrEqual(env.rules.actionsPerRound);
        expect(new Set(s.played).size).toBe(s.played.length);
      }),
      { numRuns: 300 },
    );
  });

  it('an ending happens exactly when Hold is 0, Reach is 0 or the player backed off', () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), wallet, (steps, wv) => {
        const { s, outcome } = play(steps, fixtureWallet(wv));
        const backedOff = s.lines.at(-1)?.what === 'back-off';
        if (outcome === null) expect(s.hold > 0 && s.reach > 0).toBe(true);
        else if (outcome === 'gone') expect(s.hold).toBe(0);
        else if (outcome === 'following') expect(backedOff).toBe(true);
        else expect(s.reach).toBe(0);
      }),
      { numRuns: 300 },
    );
  });

  it('the same cards give the same lines (no hidden rolls, Req 7.3)', () => {
    fc.assert(
      fc.property(fc.array(step, { maxLength: 30 }), wallet, (steps, wv) => {
        const w = fixtureWallet(wv);
        expect(play(steps, w).s.lines).toEqual(play(steps, w).s.lines);
      }),
      { numRuns: 100 },
    );
  });
});
