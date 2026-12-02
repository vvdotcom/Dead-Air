// Playing a standoff's rounds in the run (spec standoff, Req 4, 5.4, 7.2; design 5.3): each card and each intent is
// a kit plan; this file pays its meters with their sources, films FILM's clip, charges the round's minutes and ends it.
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { changeMeter, meterValue } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { sellLive } from '../economy/sales.ts';
import { planAction } from '../standoff/plan.ts';
import { applyPlan, intentOf, nextRound, planIntent, roundDone } from '../standoff/round.ts';
import type { OpenStandoff, Plan, StandoffEnv, StandoffOutcome, Wallet } from '../standoff/types.ts';
import type { KitData } from '../data/types.ts';
import type { Handlers } from './handler.ts';
import { entityById } from './lookup.ts';
import { closeStandoff, standoffEnv, tonightOf } from './standoff.ts';
import type { Log, RunContext, RunState } from './state.ts';
import { recordClip } from './tape-bridge.ts';

/** What the player can pay with now (the resolver's wallet). */
export function walletOf(state: RunState, data: KitData): Wallet {
  const s = state.pendingStandoff;
  const battery = meterValue(state, 'battery');
  return {
    cassette: state.activeCassette !== null,
    tapeMinutes: meterValue(state, 'tape'),
    battery,
    cantRecord: state.activePack === null ? 'no battery in the camera' : battery <= 0 ? 'the battery is dead' : null,
    nerve: state.meters.nerve,
    inventory: state.inventory,
    rider: state.rider ? { id: state.rider.id, patience: state.rider.patience, max: data.riders.patience } : null,
    usedTonight: s ? (state.lesser.tonight[s.entityId]?.used ?? []) : [],
  };
}

/** Pays one part (cost or effect) of a plan: each meter once, with the plan's sources. */
function pay(state: RunState, plan: Plan, part: 'cost' | 'effect', reason: string, item: string | null, ctx: RunContext, log: Log): void {
  const d = plan[part];
  const src = (k: keyof typeof d): string[] => plan.src[k] ?? [];
  if (d.nerve) changeMeter(state, 'nerve', d.nerve, src('nerve'), reason, ctx, log);
  if (d.battery) changeMeter(state, 'battery', d.battery, src('battery'), reason, ctx, log);
  if (d.tapeMinutes) changeMeter(state, 'tape', d.tapeMinutes, src('tapeMinutes'), reason, ctx, log);
  if (d.static) changeMeter(state, 'static', d.static, src('static'), reason, ctx, log);
  if (d.items && item !== null) {
    state.inventory[item] = Math.max(0, (state.inventory[item] ?? 0) + d.items);
    log('info', `${reason}: ${item} ${d.items}`, { item, change: d.items, left: state.inventory[item] ?? 0 }, src('items'));
  }
  if (d.patience && state.rider) {
    const before = state.rider.patience;
    state.rider.patience = Math.max(0, before + d.patience);
    log('info', `${reason}: ${state.rider.id} patience ${before} -> ${state.rider.patience}`, { rider: state.rider.id, before, after: state.rider.patience }, src('patience'));
  }
}

/** FILM: the tape minutes of the entity facing the lens, listed like any recording (design D5). */
function film(state: RunState, s: OpenStandoff, minutes: number, ctx: RunContext, log: Log): void {
  if (state.activeCassette === null) return;
  const cassette = { id: state.activeCassette, minutesLeft: meterValue(state, 'tape') };
  const seconds = tidy(minutes * 60);
  const clip = recordClip(state, { category: 'entity-kept', entityId: s.entityId, seconds, startSec: state.clockSec ?? 0, areaId: state.call ?? s.where, cassette }, ctx, log);
  if (!clip) return;
  log('info', `${clip.id}: ${clip.minutes} min entity-kept of ${s.entityId}, exposure ${clip.exposure} on ${clip.cassetteId}`, { clip: clip.id, minutes: clip.minutes, exposure: clip.exposure }, [
    srcOf('game', 'meters', 'static', 'exposurePerEntityMinute'),
  ]);
  sellLive(state, clip, ctx, log);
}

/** The round's game minutes (Req 4.9), charged once when it resolves or the standoff ends. */
function chargeRound(state: RunState, s: OpenStandoff, ctx: RunContext, log: Log): void {
  const minutes = ctx.data.standoff.roundMinutes;
  const steps = stepsForMinutes(ctx.data.game, minutes) ?? Math.ceil((minutes * 60) / ctx.data.game.clock.gameSecondsPerRealSecond);
  if (steps > 0) advance(state, { steps, activity: 'passive', reason: `standoff round ${s.round}`, src: [srcOf('standoff', 'roundMinutes')] }, ctx, log);
}

function nerveGone(state: RunState, ctx: RunContext): boolean {
  return state.meters.nerve <= ctx.data.game.meters.nerve.min;
}

/** Ends the standoff: the round's minutes, then the outcome. Nerve 0 without an ending counts as backing off (D11). */
function finish(state: RunState, s: OpenStandoff, outcome: StandoffOutcome | null, ctx: RunContext, log: Log): void {
  chargeRound(state, s, ctx, log);
  if (outcome === null) log('info', 'nerve gone: you back off', { nerve: state.meters.nerve }, ['game#/meters/nerve/min']);
  closeStandoff(state, outcome ?? 'following', ctx, log);
}

/** Resolves this round's intent (Req 4.3, 4.4), charges the round, ends the standoff or starts the next round. */
function resolveRound(state: RunState, s: OpenStandoff, env: StandoffEnv, ctx: RunContext, log: Log): void {
  const plan = planIntent(s, env, walletOf(state, ctx.data));
  const intent = intentOf(s, env, 0);
  log('info', `standoff round ${s.round}: ${env.block.short} ${intent}${plan.note === 'skipped' ? ' (skipped)' : ''}`, { intent, round: s.round, note: plan.note });
  pay(state, plan, 'effect', `standoff: ${intent}`, null, ctx, log);
  const outcome = applyPlan(s, env, plan, { actor: 'entity', what: intent, item: null, rider: null });
  if (outcome !== null || nerveGone(state, ctx)) {
    finish(state, s, outcome, ctx, log);
    return;
  }
  chargeRound(state, s, ctx, log);
  nextRound(s, env);
}

export const standoffPlayHandlers: Handlers = {
  standoffAct(state, cmd, ctx, log) {
    const s = state.pendingStandoff;
    const env = s ? standoffEnv(ctx.data, s.entityId) : null;
    if (!s || !env) return 'no standoff is open';
    const plan = planAction(s, env, walletOf(state, ctx.data), cmd.action, cmd.item ?? null);
    if (plan.refused !== null) return plan.refused;
    const action = env.rules.actions.find((a) => a.id === cmd.action);
    const item = action?.effect === 'per-item' ? (cmd.item ?? null) : null;
    const label = item !== null ? `${action?.label ?? cmd.action} ${item}` : (action?.label ?? cmd.action);
    const reason = `standoff: ${label}`;
    log('info', `standoff round ${s.round}: you ${label}${plan.note ? ` (${plan.note})` : ''}`, { action: cmd.action, item, round: s.round, note: plan.note });
    if (plan.footage > 0) film(state, s, plan.footage, ctx, log);
    pay(state, plan, 'cost', reason, item, ctx, log);
    pay(state, plan, 'effect', reason, item, ctx, log);
    if (plan.flags.limitUsed) {
      const used = tonightOf(state, s.entityId).used;
      if (!used.includes(cmd.action)) used.push(cmd.action);
    }
    if (plan.flags.revealWant && !state.lesser.wantsKnown.includes(s.entityId)) {
      state.lesser.wantsKnown.push(s.entityId);
      log('info', `you learn what ${entityById(ctx.data, s.entityId)?.name ?? s.entityId} wants: ${env.block.want.text}`, { entity: s.entityId, wantKnown: true });
    }
    const rider = action?.effect === 'per-rider' ? (state.rider?.id ?? null) : null;
    const outcome = applyPlan(s, env, plan, { actor: rider !== null ? 'rider' : 'you', what: cmd.action, item, rider });
    if (outcome !== null || nerveGone(state, ctx)) finish(state, s, outcome, ctx, log);
    else if (roundDone(s, env)) resolveRound(state, s, env, ctx, log);
    return null;
  },

  standoffEndRound(state, _cmd, ctx, log) {
    const s = state.pendingStandoff;
    const env = s ? standoffEnv(ctx.data, s.entityId) : null;
    if (!s || !env) return 'no standoff is open';
    resolveRound(state, s, env, ctx, log);
    return null;
  },
};
