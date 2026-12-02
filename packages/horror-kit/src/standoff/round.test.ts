import { describe, expect, it } from 'vitest';
import { fixtureEnv, fixtureOpen, fixtureWallet } from '../__fixtures__/standoff.ts';
import { planAction } from './plan.ts';
import { applyPlan, intentOf, nextRound, planIntent, roundDone } from './round.ts';
import type { OpenStandoff } from './types.ts';

const env = fixtureEnv();
const w = fixtureWallet();
const you = (what: string) => ({ actor: 'you' as const, what, item: null, rider: null });
const at = (deckAt: number, over: Partial<OpenStandoff> = {}) => fixtureOpen(env, { deckAt, ...over });

describe('the intent deck', () => {
  it('runs in data order and wraps; the next intent is shown too (D3)', () => {
    const s = fixtureOpen();
    expect([intentOf(s, env, 0), intentOf(s, env, 1)]).toEqual(['ASK', 'APPROACH']);
    const last = at(4);
    expect([intentOf(last, env, 0), intentOf(last, env, 1)]).toEqual(['MIMIC', 'ASK']);
  });
});

describe('planIntent', () => {
  it('APPROACH: one step closer; WAIT: Hold +1 (capped at the start Hold when applied)', () => {
    expect(planIntent(at(1), env, w).effect.reach).toBe(-1);
    const s = at(3);
    expect(planIntent(s, env, w).effect.hold).toBe(1);
    applyPlan(s, env, planIntent(s, env, w), { actor: 'entity', what: 'WAIT', item: null, rider: null });
    expect(s.hold).toBe(s.holdMax);
    expect(s.lines[0]?.delta.hold).toBe(0);
  });

  it('ASK costs Nerve unless the player answered this round', () => {
    expect(planIntent(at(0), env, w).effect.nerve).toBe(-1);
    const answered = planIntent(at(0, { answered: true }), env, w);
    expect(answered).toMatchObject({ note: 'no-effect', effect: { nerve: 0 } });
  });

  it('STARE: exposure as Static now, only while filming this round', () => {
    expect(planIntent(at(2), env, w).note).toBe('no-effect');
    const p = planIntent(at(2, { filming: true }), env, w);
    expect(p.effect).toMatchObject({ exposure: 1, static: 2 });
    expect(p.src.static).toEqual(['game#/meters/static/exposureToStatic']);
    expect(p.src.exposure).toEqual(['standoff#/intents/STARE/ifFilming/exposure']);
  });

  it('MIMIC: the rider loses patience; nothing without a rider or with none left', () => {
    expect(planIntent(at(4), env, w).note).toBe('no-effect');
    expect(planIntent(at(4), env, fixtureWallet({ rider: { id: 'doc', patience: 2, max: 3 } })).effect.patience).toBe(-1);
    expect(planIntent(at(4), env, fixtureWallet({ rider: { id: 'doc', patience: 0, max: 3 } })).effect.patience).toBe(0);
  });

  it('acts twice after WAIT, not at all after a jam (Req 4.3)', () => {
    expect(planIntent(at(1, { actsTwice: true }), env, w).effect.reach).toBe(-2);
    expect(planIntent(at(1, { skipIntent: true }), env, w)).toMatchObject({ note: 'skipped', effect: { reach: 0 } });
  });

  it('predicts its ending', () => {
    expect(planIntent(at(1, { reach: 1 }), env, w).ends).toBe('inside');
  });
});

describe('applyPlan and the round', () => {
  it('applies Hold, Reach and the flags, records the line and the card as played', () => {
    const s = fixtureOpen();
    expect(applyPlan(s, env, planAction(s, env, w, 'film'), you('film'))).toBeNull();
    expect(s).toMatchObject({ hold: 3, filming: true, exposure: 1, played: ['film'] });
    expect(s.lines[0]).toMatchObject({ round: 1, actor: 'you', what: 'film', note: null, from: 2, to: 2, delta: { hold: -1, exposure: 1 } });
    applyPlan(s, env, planAction(s, env, w, 'talk'), you('talk'));
    expect(s).toMatchObject({ wantKnown: true, answered: true });
    expect(roundDone(s, env)).toBe(true);
  });

  it('returns the ending: gone at Hold 0, the want at Reach 0, following on back-off', () => {
    const a = fixtureOpen(env, { hold: 1 });
    expect(applyPlan(a, env, planAction(a, env, w, 'film'), you('film'))).toBe('gone');
    const b = fixtureOpen(env, { reach: 1 });
    expect(applyPlan(b, env, planIntent(at(1, { reach: 1 }), env, w), { actor: 'entity', what: 'APPROACH', item: null, rider: null })).toBe('inside');
    const c = fixtureOpen();
    expect(applyPlan(c, env, planAction(c, env, w, 'back-off'), you('back-off'))).toBe('following');
  });

  it('clamps Reach at the farthest step (Req 4.10)', () => {
    const s = fixtureOpen();
    applyPlan(s, env, planAction(s, env, w, 'item', 'chalk'), { ...you('item'), item: 'chalk' });
    expect(s.reach).toBe(s.reachMax);
    expect(s.lines[0]?.delta.reach).toBe(0);
  });

  it('the next round: the next intent, nothing played, the round flags reset', () => {
    const s = fixtureOpen(env, { played: ['film', 'wait'], filming: true, actsTwice: true, answered: true, skipIntent: true, exposure: 1 });
    nextRound(s, env);
    expect(s).toMatchObject({ round: 2, deckAt: 1, played: [], filming: false, actsTwice: false, answered: false, skipIntent: false, exposure: 0 });
  });
});
