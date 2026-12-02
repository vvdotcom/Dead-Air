// Card plans (spec standoff, Req 3.2, 3.3, 4.5-4.8; design D2, D5, D7, D8): what an action costs and does to this
// horror now. The display, the playtest preview and the resolver all use this one function.
import { srcOf } from '../core/log.ts';
import type { ActionEffect, StandoffAction } from '../data/standoff-types.ts';
import { clampHold, clampReach, endingAt } from './outcome.ts';
import { isZero, noFlags, zeroDelta, type StandoffDeltaKey, type OpenStandoff, type Plan, type StandoffEnv, type Wallet } from './types.ts';

export function emptyPlan(): Plan {
  return { refused: null, cost: zeroDelta(), effect: zeroDelta(), footage: 0, flags: noFlags(), ends: null, note: null, src: {} };
}

function add(plan: Plan, part: 'cost' | 'effect', key: StandoffDeltaKey, amount: number, src: string): void {
  if (amount === 0) return;
  plan[part][key] += amount;
  const list = (plan.src[key] ??= []);
  if (!list.includes(src)) list.push(src);
}

function refuse(plan: Plan, reason: string): void {
  plan.refused ??= reason;
}

/** Does the want's `rightAnswer` name this action (`<action>` or `<action>:<line>`)? */
export function namesAction(env: StandoffEnv, actionId: string): boolean {
  const answer = env.block.want.rightAnswer;
  return answer === actionId || answer.startsWith(`${actionId}:`);
}

/** The plan of playing `actionId` (with `itemId` for a per-item action). A refused plan still says what it would do. */
export function planAction(s: OpenStandoff, env: StandoffEnv, w: Wallet, actionId: string, itemId?: string | null): Plan {
  const plan = emptyPlan();
  const index = env.rules.actions.findIndex((a) => a.id === actionId);
  const action = env.rules.actions[index];
  if (!action) {
    plan.refused = `unknown action "${actionId}"`;
    return plan;
  }
  const at = (...p: (string | number)[]): string => srcOf('standoff', 'actions', index, ...p);
  if (s.played.includes(action.id)) refuse(plan, `${action.label} was played this round`);
  if (s.played.length >= env.rules.actionsPerRound) refuse(plan, 'no actions left this round');
  payCosts(plan, action, w, at);
  if (action.effect === 'per-item') itemEffect(plan, env, w, action, itemId ?? null);
  else if (action.effect === 'per-rider') riderEffect(plan, env, w);
  else actionEffect(plan, s, env, w, action, action.effect, at);
  finish(plan, s, env);
  return plan;
}

function payCosts(plan: Plan, action: StandoffAction, w: Wallet, at: (...p: (string | number)[]) => string): void {
  const c = action.cost;
  if (c.tapeMinutes !== undefined) {
    if (!w.cassette) refuse(plan, 'no cassette in the camera');
    else if (w.tapeMinutes < c.tapeMinutes) refuse(plan, `less than ${c.tapeMinutes} tape min left`);
    else if (w.cantRecord !== null) refuse(plan, w.cantRecord);
    add(plan, 'cost', 'tapeMinutes', -c.tapeMinutes, at('cost', 'tapeMinutes'));
    plan.footage = c.tapeMinutes;
  }
  if (c.battery !== undefined) {
    if (w.battery < c.battery) refuse(plan, `needs ${c.battery}% battery`);
    add(plan, 'cost', 'battery', -c.battery, at('cost', 'battery'));
  }
  if (c.nerve !== undefined) add(plan, 'cost', 'nerve', -c.nerve, at('cost', 'nerve'));
  if (c.patience !== undefined) {
    if (!w.rider || w.rider.patience < c.patience) refuse(plan, 'no patience left');
    add(plan, 'cost', 'patience', -c.patience, at('cost', 'patience'));
  }
  if (c.item !== undefined) add(plan, 'cost', 'items', -c.item, at('cost', 'item'));
}

function actionEffect(plan: Plan, s: OpenStandoff, env: StandoffEnv, w: Wallet, action: StandoffAction, e: ActionEffect, at: (...p: (string | number)[]) => string): void {
  const known = action.limit !== undefined && w.usedTonight.includes(action.id);
  if (action.limit !== undefined) plan.flags.limitUsed = true;
  if (known && e.ifKnown) {
    // Req 4.5: a second lie tonight backfires; only the ifKnown effect applies.
    plan.note = 'backfire';
    const k = e.ifKnown;
    if (k.hold) add(plan, 'effect', 'hold', k.hold, at('effect', 'ifKnown', 'hold'));
    if (k.reach) add(plan, 'effect', 'reach', k.reach, at('effect', 'ifKnown', 'reach'));
    if (k.nerve) add(plan, 'effect', 'nerve', k.nerve, at('effect', 'ifKnown', 'nerve'));
    return;
  }
  if (e.hold) add(plan, 'effect', 'hold', e.hold, at('effect', 'hold'));
  if (e.reach) add(plan, 'effect', 'reach', e.reach, at('effect', 'reach'));
  if (e.nerve) add(plan, 'effect', 'nerve', e.nerve, at('effect', 'nerve'));
  // Shyness is keyed by the action id (`shy.film`, `shy.light`).
  const shy = (env.block.shy as Record<string, boolean | undefined> | undefined)?.[action.id] === true;
  if (shy && e.holdIfShy) add(plan, 'effect', 'hold', e.holdIfShy, at('effect', 'holdIfShy'));
  if (shy && e.reachIfShy) add(plan, 'effect', 'reach', e.reachIfShy, at('effect', 'reachIfShy'));
  if (e.footage) plan.flags.filming = true;
  if (e.exposure) {
    add(plan, 'effect', 'exposure', e.exposure, at('effect', 'exposure'));
    // Footage keeps its exposure on the clip (Static when sold, D5); any other exposure is Static now.
    if (!e.footage) add(plan, 'effect', 'static', e.exposure * env.exposureToStatic, srcOf('game', 'meters', 'static', 'exposureToStatic'));
  }
  if (e.revealWant && !s.wantKnown) {
    plan.flags.revealWant = true;
    plan.note = 'reveal';
  }
  if (e.holdIfRightAnswer && namesAction(env, action.id) && (!e.revealWant || s.wantKnown)) {
    add(plan, 'effect', 'hold', e.holdIfRightAnswer, at('effect', 'holdIfRightAnswer'));
    plan.flags.rightAnswer = true;
    plan.note = 'right-answer';
  }
  if (e.answersAsk) plan.flags.answersAsk = true;
  if (e.entityActsTwice) plan.flags.actsTwice = true;
  if (e.end === 'following') plan.ends = 'following';
}

function itemEffect(plan: Plan, env: StandoffEnv, w: Wallet, action: StandoffAction, itemId: string | null): void {
  if (itemId === null) {
    refuse(plan, 'no item chosen');
    return;
  }
  const index = env.items.findIndex((i) => i.id === itemId);
  const item = env.items[index];
  const b = item?.standoff;
  if (!item || !b) {
    refuse(plan, `${itemId} has no standoff use`);
    return;
  }
  if ((w.inventory[itemId] ?? 0) < (action.cost.item ?? 1)) refuse(plan, `no ${item.name} left`);
  const isrc = (k: string): string => srcOf('items', 'items', index, 'standoff', k);
  if (b.lure) {
    refuse(plan, 'no rule yet');
    plan.note = 'no-rule';
  }
  if (b.holdAll) add(plan, 'effect', 'hold', b.holdAll, isrc('holdAll'));
  if (b.reach) add(plan, 'effect', 'reach', b.reach, isrc('reach'));
  if (b.holdIfRightAnswer && env.block.want.rightAnswer === `item:${item.id}`) {
    add(plan, 'effect', 'hold', b.holdIfRightAnswer, isrc('holdIfRightAnswer'));
    plan.flags.rightAnswer = true;
    plan.note = 'right-answer';
  }
}

function riderEffect(plan: Plan, env: StandoffEnv, w: Wallet): void {
  const index = w.rider ? env.riders.findIndex((r) => r.id === w.rider?.id) : -1;
  const b = env.riders[index]?.skill.standoff;
  if (!b) {
    refuse(plan, 'no ride-along to help');
    return;
  }
  const rsrc = (k: string): string => srcOf('riders', 'riders', index, 'skill', 'standoff', k);
  if (b.nerve) add(plan, 'effect', 'nerve', b.nerve, rsrc('nerve'));
  if (b.reach) add(plan, 'effect', 'reach', b.reach, rsrc('reach'));
  if (b.skipIntent) plan.flags.skipIntent = true;
}

/** The ending the plan would cause, and `no-effect` when it changes nothing. */
function finish(plan: Plan, s: OpenStandoff, env: StandoffEnv): void {
  const f = plan.flags;
  const acts = f.revealWant || f.answersAsk || f.filming || f.actsTwice || f.skipIntent || plan.ends !== null;
  if (plan.note === null && isZero(plan.effect) && !acts) plan.note = 'no-effect';
  plan.ends ??= endingAt(env.block, clampHold(s, s.hold + plan.effect.hold), clampReach(s, s.reach + plan.effect.reach));
}
