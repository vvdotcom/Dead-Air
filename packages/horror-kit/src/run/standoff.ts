// Opening and closing standoffs in the run (spec standoff, Req 2, 5; design 5.3). The rounds are standoff-play.ts.
import { srcOf } from '../core/log.ts';
import { changeMeter, meterValue } from '../meters/meters.ts';
import { followStart, openStandoff, reachLabel } from '../standoff/open.ts';
import { STANDOFF_OUTCOMES, type StandoffEnv, type StandoffOutcome, type StandoffSource } from '../standoff/types.ts';
import type { KitData } from '../data/types.ts';
import type { Handlers } from './handler.ts';
import { entityById, nightScale, ridersAlong, scaled } from './lookup.ts';
import { combatOf, openFightIn } from './fight.ts';
import type { LesserTonight, Log, RunContext, RunState } from './state.ts';

/** The resolver's environment for an entity with a standoff block, or null. */
export function standoffEnv(data: KitData, entityId: string): StandoffEnv | null {
  const entity = entityById(data, entityId);
  if (!entity?.standoff) return null;
  return {
    rules: data.standoff,
    entityId: entity.id,
    block: entity.standoff,
    items: data.items.items,
    riders: data.riders.riders,
    exposureToStatic: data.game.meters.static.exposureToStatic,
  };
}

export function tonightOf(state: RunState, entityId: string): LesserTonight {
  return (state.lesser.tonight[entityId] ??= { outcome: null, used: [], vanVisited: false });
}

/** Why a standoff with this entity can't open now (Req 2.3), or null. */
export function standoffBlocked(state: RunState, entityId: string, ctx: RunContext): string | null {
  const entity = entityById(ctx.data, entityId);
  if (!entity?.standoff) return `${entity?.name ?? entityId} has no standoff (it acts by its rule only)`;
  const outcome = state.lesser.tonight[entityId]?.outcome;
  if (outcome === 'gone') return `${entity.name} left for tonight`;
  if (outcome === 'inside') return `${entity.name} is already inside for tonight`;
  return null;
}

/** Opens a standoff (Req 2.1, 2.2, 2.6). Returns a refusal or null. */
export function openStandoffIn(state: RunState, entityId: string, where: string, source: StandoffSource, ctx: RunContext, log: Log): string | null {
  // Spec combat: a horror with a combat block is fought instead (the knock at the door, the van visit); on the road it
  // stays a standoff.
  if (source !== 'road' && combatOf(ctx.data, entityId)) return openFightIn(state, entityId, where, source, ctx, log);
  const blocked = standoffBlocked(state, entityId, ctx);
  if (blocked !== null) return blocked;
  const env = standoffEnv(ctx.data, entityId);
  const entity = entityById(ctx.data, entityId);
  if (!env || !entity) return `${entityId} has no standoff`;
  const following = state.flags.following.includes(entityId);
  if (following) state.flags.following = state.flags.following.filter((id) => id !== entityId);
  // Later nights are harder (game.nightScaling): more Hold to wear down (spec night-loop).
  const scale = nightScale(state, ctx.data);
  const block = scale === 1 ? env.block : { ...env.block, hold: scaled(env.block.hold, scale) };
  // A rider who was one of them (skill.standoff.knowsWant) names the want before the first round.
  // Tonight's rider, or a freed host who is always in the party (state.recruited, not left).
  const rider = ridersAlong(state, ctx.data).find((r) => r.skill.standoff?.knowsWant === true);
  const riderKnows = rider !== undefined;
  const s = openStandoff(entityId, block, env.rules, { where, source, following, wantKnown: riderKnows || state.lesser.wantsKnown.includes(entityId) });
  if (riderKnows && rider) log('info', `${rider.name}: "${env.block.want.text}" that's what it wants`, { entity: entityId, rider: rider.id, wantKnown: true });
  state.pendingStandoff = s;
  tonightOf(state, entityId);
  const ei = ctx.data.entity.entities.indexOf(entity);
  const src = [srcOf('entity', 'entities', ei, 'standoff', 'hold'), srcOf('entity', 'entities', ei, 'standoff', 'startReach')];
  if (following) {
    const bi = ctx.data.standoff.actions.findIndex((a) => typeof a.effect === 'object' && a.effect.end === 'following');
    src.push(srcOf('standoff', 'actions', bi, 'effect', 'nextStartReach'));
  }
  const reach = reachLabel(env.block, s.reach);
  log(
    'info',
    `standoff with ${entity.name} (${where}): hold ${s.hold}, reach ${reach}${following ? `, following you (${followStart(env.rules)} step)` : ''}`,
    { entity: entityId, where, source, hold: s.hold, reach: s.reach, reachLabel: reach, following, standoffOpened: true },
    src,
  );
  return null;
}

/** Closes the open standoff with an outcome (null: the night or a debug jump closed it) and applies its rules (Req 5). */
export function closeStandoff(state: RunState, outcome: StandoffOutcome | null, ctx: RunContext, log: Log): void {
  const s = state.pendingStandoff;
  if (!s) return;
  const entity = entityById(ctx.data, s.entityId);
  const ei = entity ? ctx.data.entity.entities.indexOf(entity) : -1;
  const onGet = outcome === 'got-want' || outcome === 'inside' ? (entity?.standoff?.want.onGet ?? null) : null;
  tonightOf(state, s.entityId).outcome = outcome;
  if (outcome === 'following' && !state.flags.following.includes(s.entityId)) state.flags.following.push(s.entityId);
  if (onGet === 'inside' && !state.flags.inside.includes(s.entityId)) state.flags.inside.push(s.entityId);
  const onGetSrc = srcOf('entity', 'entities', ei, 'standoff', 'want', 'onGet');
  if (onGet === 'battery-zero') changeMeter(state, 'battery', -meterValue(state, 'battery'), [onGetSrc], `${entity?.name ?? s.entityId} got its want`, ctx, log);
  else if (onGet === 'names-a-call' || onGet === 'camera-dropped') log('info', `${onGet}: no rule yet`, { entity: s.entityId, onGet }, [onGetSrc]);
  state.lesser.last = { entityId: s.entityId, where: s.where, outcome, rounds: s.round, hold: s.hold, reach: s.reach, lines: s.lines };
  log(
    'info',
    `standoff with ${entity?.name ?? s.entityId}: ${outcome ?? 'closed'}${onGet ? ` (onGet: ${onGet})` : ''}`,
    { entity: s.entityId, outcome, onGet, rounds: s.round, standoffEnded: true },
    outcome ? [srcOf('standoff', 'outcomes', outcome)] : [],
  );
  state.pendingStandoff = null;
  // A person inside the horror (combat.host): if it reaches you, the fight opens there; met on the road, it is out on
  // the road (on the shoulder in the headlights), anywhere else where it was met.
  if ((outcome === 'got-want' || outcome === 'inside') && entity?.combat?.host && state.fight === null) {
    log('info', `${entity.name} reaches you: ${entity.combat.host.name} is not alone in there`, { entity: s.entityId, hostFight: true }, [srcOf('entity', 'entities', ei, 'combat', 'host')]);
    openFightIn(state, s.entityId, s.source === 'road' ? 'road' : s.where, 'van', ctx, log);
  }
}

export const standoffHandlers: Handlers = {
  /** Debug shortcut (design D10): ends the open standoff with an outcome, by the same rules as a played ending. */
  standoffOutcome(state, cmd, ctx, log) {
    if (!state.pendingStandoff) return 'no standoff is open';
    const outcome = STANDOFF_OUTCOMES.find((o) => o === cmd.outcome);
    if (!outcome || !(cmd.outcome in ctx.data.standoff.outcomes)) return `unknown outcome "${cmd.outcome}" (${Object.keys(ctx.data.standoff.outcomes).join(', ')})`;
    closeStandoff(state, outcome, ctx, log);
    return null;
  },
};
