// Rounds (spec standoff, Req 4.1-4.4, 4.10; design D3, D4): the intent deck in order, the intent's plan after this
// round's cards (twice after WAIT, skipped by a jam), applying a plan with the clamps, and the next round.
import { srcOf } from '../core/log.ts';
import { clampHold, clampReach, endingAt } from './outcome.ts';
import { emptyPlan } from './plan.ts';
import { isZero, type OpenStandoff, type Plan, type RoundLine, type StandoffDeltaKey, type StandoffEnv, type StandoffOutcome, type Wallet } from './types.ts';

/** This round's intent (offset 0) or the next one (offset 1), in deck order, wrapping. */
export function intentOf(s: OpenStandoff, env: StandoffEnv, offset: 0 | 1): string {
  const deck = env.block.intents;
  return deck[(s.deckAt + offset) % deck.length] ?? '';
}

function add(plan: Plan, key: StandoffDeltaKey, amount: number, src: string): void {
  if (!amount) return;
  plan.effect[key] += amount;
  const list = (plan.src[key] ??= []);
  if (!list.includes(src)) list.push(src);
}

/** What this round's intent does after the cards played (Req 4.3, 4.4). */
export function planIntent(s: OpenStandoff, env: StandoffEnv, w: Wallet): Plan {
  const plan = emptyPlan();
  const id = intentOf(s, env, 0);
  const rule = env.rules.intents[id] ?? {};
  const at = (...p: string[]): string => srcOf('standoff', 'intents', id, ...p);
  const times = s.skipIntent ? 0 : s.actsTwice ? 2 : 1;
  if (times === 0) plan.note = 'skipped';
  for (let k = 0; k < times; k++) {
    if (rule.reach) add(plan, 'reach', rule.reach, at('reach'));
    if (rule.hold) add(plan, 'hold', rule.hold, at('hold'));
    for (const [key, applies] of [['ifUnanswered', !s.answered], ['ifFilming', s.filming]] as const) {
      const m = rule[key];
      if (!m || !applies) continue;
      if (m.nerve) add(plan, 'nerve', m.nerve, at(key, 'nerve'));
      if (m.exposure) {
        add(plan, 'exposure', m.exposure, at(key, 'exposure'));
        // A stare has no clip: its exposure is Static now (Req 4.8).
        add(plan, 'static', m.exposure * env.exposureToStatic, srcOf('game', 'meters', 'static', 'exposureToStatic'));
      }
    }
    if (rule.riderPatience && w.rider) add(plan, 'patience', Math.max(rule.riderPatience, -w.rider.patience), at('riderPatience'));
  }
  if (plan.note === null && isZero(plan.effect)) plan.note = 'no-effect';
  plan.ends = endingAt(env.block, clampHold(s, s.hold + plan.effect.hold), clampReach(s, s.reach + plan.effect.reach));
  return plan;
}

export type LineHead = Pick<RoundLine, 'actor' | 'what' | 'item' | 'rider'>;

/**
 * Applies a plan's Hold, Reach and flags (clamped, Req 4.10), records the round line and returns the ending, if any.
 * A card (actor you or rider) counts as played this round. Meters are the run's.
 */
export function applyPlan(s: OpenStandoff, env: StandoffEnv, plan: Plan, head: LineHead): StandoffOutcome | null {
  const from = s.reach;
  const hold = clampHold(s, s.hold + plan.effect.hold);
  const reach = clampReach(s, s.reach + plan.effect.reach);
  const delta = { ...plan.effect, hold: hold - s.hold, reach: reach - s.reach };
  s.hold = hold;
  s.reach = reach;
  const f = plan.flags;
  if (f.revealWant) s.wantKnown = true;
  if (f.answersAsk) s.answered = true;
  if (f.filming) s.filming = true;
  if (f.actsTwice) s.actsTwice = true;
  if (f.skipIntent) s.skipIntent = true;
  s.exposure += plan.effect.exposure;
  if (head.actor !== 'entity') s.played.push(head.what);
  s.lines.push({ round: s.round, ...head, delta, note: plan.note, from, to: reach });
  if (plan.ends === 'following') return 'following';
  return endingAt(env.block, s.hold, s.reach);
}

/** All of this round's cards are played (Req 4.2). */
export function roundDone(s: OpenStandoff, env: StandoffEnv): boolean {
  return s.played.length >= env.rules.actionsPerRound;
}

export function nextRound(s: OpenStandoff, env: StandoffEnv): void {
  s.round += 1;
  s.deckAt = (s.deckAt + 1) % Math.max(1, env.block.intents.length);
  s.played = [];
  s.answered = false;
  s.filming = false;
  s.actsTwice = false;
  s.skipIntent = false;
  s.exposure = 0;
}
