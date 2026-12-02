// Fights in the run (spec combat, docs/COMBAT_AND_LOOT_DESIGN.md B): a horror with a `combat` block is fought instead
// of stood off (the knock at the door, the van visit), and the main horror is fought at its dark end (the tunnel).
// `fightTurn` resolves one turn with the run's RNG and applies its meters and used items; `leaveFight` closes it:
// the filmed turns become a clip of the horror, the time passes, the body carries over to the next fight tonight.
import { srcOf } from '../core/log.ts';
import type { EntityCombat, KitData, RiderFight, TapeRule } from '../data/types.ts';
import { openFight, PLAYER_PARTS, resolveTurn, turnProblem, type CompanionAct, type FightOutcome, type FightSource, type Main, type Move, type OpenFight, type TurnEnv } from '../combat/fight.ts';
import { VAN } from '../inventory/grid.ts';
import { inFightReach, useFromReach } from '../inventory/reach.ts';
import { meterValue, changeMeter } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { tidy } from '../meters/bounds.ts';
import { sellLive } from '../economy/sales.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { roomLit } from './house.ts';
import { callArea, entityById, nightScale, scaled } from './lookup.ts';
import { tonightOf } from './standoff.ts';
import type { Log, RunContext, RunState } from './state.ts';
import { recordClip } from './tape-bridge.ts';
import { riderLeaves } from './riders.ts';

/** The entity's combat block and the game's rules, or null when it isn't fought. */
export function combatOf(data: KitData, entityId: string): { entity: EntityCombat; name: string } | null {
  const e = entityById(data, entityId);
  return e?.combat && data.game.combat ? { entity: e.combat, name: e.name } : null;
}

/** Why a fight with this horror can't open now (it is gone tonight), or null. */
export function fightBlocked(state: RunState, entityId: string, ctx: RunContext): string | null {
  const c = combatOf(ctx.data, entityId);
  if (!c) return `${entityId} can't be fought`;
  if (state.fight) return 'a fight is open';
  if (state.exorcised.includes(entityId)) return `${c.name} was exorcised`;
  const outcome = state.lesser.tonight[entityId]?.outcome;
  if (outcome === 'gone') return `${c.name} is gone for tonight`;
  return null;
}

/** Opens a fight (from the door, the van visit, or the dark end). */
export function openFightIn(state: RunState, entityId: string, where: string, source: FightSource, ctx: RunContext, log: Log): string | null {
  const blocked = fightBlocked(state, entityId, ctx);
  if (blocked !== null) return blocked;
  const c = combatOf(ctx.data, entityId);
  const rules = ctx.data.game.combat;
  if (!c || !rules) return `${entityId} can't be fought`;
  // A fight indoors in a lit room weakens a light-hating horror (the room under the player's feet).
  const at = state.explore.at;
  const lit = at !== null && roomLit(state, at.room);
  // Later nights are harder (game.nightScaling): every part has more HP (spec night-loop).
  const scale = nightScale(state, ctx.data);
  const parts = Object.fromEntries(Object.entries(c.entity.parts).map(([k, hp]) => [k, scaled(hp, scale)]));
  state.fight = openFight(entityId, where, source, { ...c.entity, parts }, rules, state.body, lit);
  tonightOf(state, entityId);
  const f = state.fight;
  // A played tape's rule (entity tapeRule): the fight opens nearer, its first intents fail.
  const rule = borrowedRule(state, ctx.data);
  if (rule) {
    f.rule = rule.name;
    if (rule.openBand !== undefined) f.band = Math.max(f.band, rule.openBand);
    f.ruleSkips = rule.skipFirst ?? 0;
    f.shownNext = rule.skipFirst ? rule.name : f.shownNext;
    log('info', `the tape's rule: ${rule.name}`, { entity: entityId, rule: rule.entityId, borrowed: true }, [srcOf('entity', 'entities', ctx.data.entity.entities.findIndex((e) => e.id === rule.entityId), 'combat', 'tapeRule')]);
  }
  const ei = ctx.data.entity.entities.findIndex((e) => e.id === entityId);
  const src = [srcOf('entity', 'entities', ei, 'combat', 'start', where)];
  if (scale !== 1) src.push(srcOf('game', 'nightScaling', String(state.night)));
  log('info', `fight with ${c.name} (${where}): ${rules.bands[f.band] ?? f.band}${lit && c.entity.litRoomMinus ? `, lit room: every part -${c.entity.litRoomMinus}` : ''}${scale !== 1 ? `, night ${state.night}: parts and strikes x${scale}` : ''}; it shows ${f.shownNext}`, {
    entity: entityId,
    where,
    source,
    band: f.band,
    lit,
    nightScale: scale,
    fightOpened: true,
  }, src);
  return null;
}

/** The rule of the tape played last, while it lasts (entity `tapeRule`), or null. */
export function borrowedRule(state: RunState, data: KitData): (TapeRule & { entityId: string }) | null {
  const b = state.borrowed;
  if (!b || b.fights < 1) return null;
  const r = entityById(data, b.entityId)?.combat?.tapeRule;
  return r ? { ...r, entityId: b.entityId } : null;
}

/** The companion in the party who fights (riders `skill.fight`), or null. */
export function fightCompanion(state: RunState, data: KitData): { id: string; name: string; pips: number; readsLies: boolean; acts: NonNullable<RiderFight['acts']> } | null {
  for (const id of state.recruited ?? []) {
    if (state.ridersLeft.includes(id)) continue;
    const r = data.riders.riders.find((x) => x.id === id);
    const s = r?.skill.fight;
    if (r && s) return { id, name: r.name, pips: s.pips ?? 0, readsLies: s.readsLies ?? false, acts: s.acts ?? {} };
  }
  return null;
}

/** The resolver's environment from the run: hands from the bag, carried counts, Nerve, battery, the lit room. */
export function fightEnv(state: RunState, f: OpenFight, ctx: RunContext): TurnEnv | null {
  const c = combatOf(ctx.data, f.entityId);
  const rules = ctx.data.game.combat;
  if (!c || !rules) return null;
  const item = (id: string) => ctx.data.items.items.find((i) => i.id === id);
  const hand = (c: string): string | null => state.bag.find((p) => p.c === c)?.item ?? null;
  const at = state.explore.at;
  const cassette = state.activeCassette;
  return {
    blankCassette: cassette !== null && !state.clips.some((x) => x.cassetteId === cassette),
    spirit: (id) => {
      const e = ctx.data.entity.entities.find((x) => x.combat?.cursedTape === id);
      return e?.combat?.possession ? { entityId: e.id, name: e.name, powers: e.combat.possession.powers, weakness: e.combat.possession.weakness } : null;
    },
    possessUses: (id) => state.possessions[id] ?? 0,
    // Its STRIKE hurts more on later nights (game.nightScaling, spec night-loop).
    rules: { ...rules, strike: scaled(rules.strike, nightScale(state, ctx.data)) },
    entity: c.entity,
    entityName: c.name,
    weapon: (id) => item(id)?.weapon,
    itemName: (id) => item(id)?.name ?? id,
    hands: { left: hand('left-hand'), right: hand('right-hand') },
    // Only what is in the hands or on the belt (spec inventory-loot Req 1.6): the backpack is out of reach in a fight.
    has: (id) => inFightReach(state, ctx.data, id),
    nerve: state.meters.nerve,
    battery: meterValue(state, 'battery'),
    lit: at !== null && roomLit(state, at.room),
    // The companion is not in a fight with the horror she was inside.
    companion: entityById(ctx.data, f.entityId)?.combat?.host ? null : fightCompanion(state, ctx.data),
    borrowed: ((r) => (r ? { name: r.name, unseenDown: r.unseenDown ?? false, freeLight: r.freeLight ?? false } : null))(borrowedRule(state, ctx.data)),
  };
}

/**
 * Takes a cursed tape out of the run to sell or burn it (spec inventory-loot Req 6.3, task 17): from the van stash when
 * `from` is the stash, or when it is only there; else a carried one. Null when taken, else why not.
 */
function takeTape(state: RunState, itemId: string, from: string | undefined): string | null {
  const inStash = state.stash.findIndex((p) => p.item === itemId);
  const carried = state.inventory[itemId] ?? 0;
  if (from === VAN || (from === undefined && carried < 1)) {
    if (inStash < 0) return `no ${itemId} in the van stash`;
    state.stash.splice(inStash, 1);
    return null;
  }
  if (carried < 1) return `no ${itemId} carried`;
  state.inventory[itemId] = carried - 1;
  return null;
}

/** The blank cassette in the camera becomes the horror's cursed tape (spec finishers C). */
function captureOnTape(state: RunState, entityId: string, ctx: RunContext, log: Log): void {
  const item = entityById(ctx.data, entityId)?.combat?.cursedTape;
  if (!item) return;
  const cassette = state.activeCassette;
  state.cassettes = state.cassettes.filter((c) => c.id !== cassette);
  state.activeCassette = null;
  state.inventory[item] = (state.inventory[item] ?? 0) + 1;
  const name = ctx.data.items.items.find((i) => i.id === item)?.name ?? item;
  log('info', `${cassette ?? 'the cassette'} is now ${name}`, { item, cassette, captured: true }, [srcOf('entity', 'entities', ctx.data.entity.entities.findIndex((e) => e.id === entityId), 'combat', 'cursedTape')]);
}

/** A cursed tape item, and the horror on it, or null. */
function cursedTapeOf(data: KitData, itemId: string): string | null {
  return data.entity.entities.find((e) => e.combat?.cursedTape === itemId)?.id ?? null;
}

/** Losing the camera (a GRAB at GRAPPLED): the cassette in it and its clips are lost, as at Nerve 0 (B.7). */
function loseCassette(state: RunState, log: Log): void {
  const cassette = state.activeCassette;
  const lost = state.clips.filter((c) => c.cassetteId !== null && c.cassetteId === cassette);
  state.clips = state.clips.filter((c) => !lost.includes(c));
  state.tonight.lost.push(...lost);
  state.cassettes = state.cassettes.filter((c) => c.id !== cassette);
  state.activeCassette = null;
  log('info', `the camera is torn away: ${cassette ?? 'no cassette'} and ${lost.length} clip(s) on it are lost`, { cassette, clipsLost: lost.length, cameraLost: true });
}

/**
 * The host inside a horror (spec combat host): a capture frees her and she joins the ride-alongs (the horror is on the
 * tape, gone for the run); a finish kills her and an exorcism takes her with it, so she never rides.
 */
function hostOutcome(state: RunState, entityId: string, outcome: FightOutcome, ctx: RunContext, log: Log): void {
  const host = entityById(ctx.data, entityId)?.combat?.host;
  if (!host) return;
  const ei = ctx.data.entity.entities.findIndex((e) => e.id === entityId);
  const src = [srcOf('entity', 'entities', ei, 'combat', 'host')];
  if (outcome === 'captured') {
    const recruited = (state.recruited ??= []);
    if (!recruited.includes(host.rider)) recruited.push(host.rider);
    if (!state.exorcised.includes(entityId)) state.exorcised.push(entityId);
    log('info', `${host.name} is free: she rides with you from now on`, { entity: entityId, rider: host.rider, hostFreed: true }, src);
  } else if (outcome === 'won' || outcome === 'exorcised') {
    if (!state.ridersLeft.includes(host.rider)) state.ridersLeft.push(host.rider);
    if (!state.exorcised.includes(entityId)) state.exorcised.push(entityId);
    log('info', `${host.name} is gone`, { entity: entityId, rider: host.rider, hostLost: true }, src);
  }
}

const OUTCOME_TONIGHT = { won: 'gone', exorcised: 'gone', captured: 'gone', fled: 'following', lost: 'got-want' } as const;

/** Closes the fight: game time for its turns, the filmed turns as a clip of the horror, the body carried over. */
export function closeFight(state: RunState, ctx: RunContext, log: Log): void {
  const f = state.fight;
  const rules = ctx.data.game.combat;
  if (!f || !rules) return;
  state.fight = null;
  state.body = Object.fromEntries(Object.entries(f.body).map(([k, v]) => [k, v.hp]));
  const name = combatOf(ctx.data, f.entityId)?.name ?? f.entityId;
  if (f.outcome !== null) {
    tonightOf(state, f.entityId).outcome = OUTCOME_TONIGHT[f.outcome];
    if (f.outcome === 'fled' && !state.flags.following.includes(f.entityId)) state.flags.following.push(f.entityId);
    hostOutcome(state, f.entityId, f.outcome, ctx, log);
  }
  state.lastFight = { entityId: f.entityId, where: f.where, outcome: f.outcome, turns: f.turn - 1, footage: f.footage, highlights: f.highlights, filmedTurns: f.filmedTurns, lines: f.lines };
  // A played tape's rule lasts its fights; then its eyes close.
  if (state.borrowed && f.rule) {
    state.borrowed.fights--;
    if (state.borrowed.fights < 1) {
      log('info', `${f.rule}: the tape is spent`, { rule: state.borrowed.entityId, borrowedSpent: true });
      state.borrowed = null;
    }
  }
  // The fight took game time: each turn is footage.secondsPerTurn; the filmed ones used tape and battery.
  const rate = ctx.data.game.clock.gameSecondsPerRealSecond;
  const turns = f.turn - 1;
  const seconds = turns * rules.footage.secondsPerTurn;
  const steps = Math.max(0, Math.round(seconds / rate));
  const startSec = state.clockSec ?? 0;
  const filmedSeconds = f.filmedTurns * rules.footage.secondsPerTurn;
  const cassette = state.activeCassette !== null ? { id: state.activeCassette, minutesLeft: meterValue(state, 'tape') } : null;
  // A fight at dusk (the knock at home, spec home-base) takes no game time: the clock has not started.
  if (steps > 0 && state.phase !== 'ended' && state.clockSec !== null) {
    advance(state, { steps, activity: 'passive', totals: cassette && filmedSeconds > 0 ? { tape: -tidy(Math.min(filmedSeconds / 60, cassette.minutesLeft)) } : {}, reason: `the fight (${turns} turns)`, src: [srcOf('game', 'combat', 'footage', 'secondsPerTurn')] }, ctx, log);
  }
  log('info', `fight with ${name}: ${f.outcome ?? 'closed'} after ${turns} turn(s); filmed ${f.filmedTurns}, footage ${f.footage}, highlights ${f.highlights}`, {
    entity: f.entityId,
    outcome: f.outcome,
    turns,
    filmedTurns: f.filmedTurns,
    footage: f.footage,
    fightEnded: true,
  });
  const area = callArea(state, ctx.data);
  if (cassette && filmedSeconds > 0 && area && f.outcome !== 'lost') {
    const clip = recordClip(state, { category: 'entity-kept', entityId: f.entityId, seconds: filmedSeconds, startSec, areaId: area.id, cassette }, ctx, log);
    // The clip carries the fight's footage value: it raises the price (spec combat task 21).
    if (clip) clip.footage = f.footage;
    if (clip) sellLive(state, clip, ctx, log);
  }
  // The door is answered (spec home-base Req 7.4).
  if (state.home?.knock === f.entityId) state.home.knock = null;
  // Collapse (B.8): the camera and its cassette are gone, you come to in the van, whole but shaken.
  if (f.outcome === 'lost') {
    if (state.activeCassette !== null) loseCassette(state, log);
    state.body = null;
    if (state.phase === 'area') enterPhase(state, 'van', ctx, log);
  }
}

export const fightHandlers: Handlers = {
  startFight(state, cmd, ctx, log) {
    const area = callArea(state, ctx.data);
    if (!area) return 'no area';
    const here = [area.main, ...(area.lesser ?? [])];
    if (!here.includes(cmd.entityId)) return `${cmd.entityId} is not a horror of this area`;
    return openFightIn(state, cmd.entityId, cmd.where, state.phase === 'van' ? 'van' : 'area', ctx, log);
  },

  fightTurn(state, cmd, ctx, log) {
    const f = state.fight;
    if (!f) return 'no fight is open';
    const env = fightEnv(state, f, ctx);
    if (!env) return 'this horror has no combat rules';
    const input = { move: cmd.move as Move, main: cmd.main as Main, target: cmd.target ?? null, item: cmd.item ?? null, ...(cmd.companion ? { companion: cmd.companion as CompanionAct } : {}) };
    const why = turnProblem(f, input, env);
    if (why !== null) return why;
    const before = f.lines.length;
    const r = resolveTurn(f, input, env, ctx.rng, state.rngState);
    state.rngState = r.rngState;
    state.fight = r.fight;
    const src = [srcOf('game', 'combat')];
    for (const line of r.fight.lines.slice(before)) {
      log('info', `${line.who === 'you' ? '' : 'it: '}${line.text}${line.roll ? ` (${line.roll.r} vs ${line.roll.chance}%)` : ''}`, { turn: line.turn, who: line.who, ...(line.roll ? { chance: line.roll.chance, r: line.roll.r } : {}), fightLine: true });
    }
    if (r.nerve !== 0) changeMeter(state, 'nerve', r.nerve, src, 'the fight', ctx, log);
    if (r.battery !== 0) changeMeter(state, 'battery', r.battery, [srcOf('game', 'combat', 'light', 'battery')], 'the camera light', ctx, log);
    for (const [id, n] of Object.entries(r.used)) useFromReach(state, ctx.data, id, n);
    if (r.possessedWith !== null) state.possessions[r.possessedWith] = (state.possessions[r.possessedWith] ?? 0) + 1;
    if (r.static !== 0) changeMeter(state, 'static', r.static, [srcOf('game', 'combat', 'finishers')], 'the fight', ctx, log);
    if (r.cameraGrabbed) loseCassette(state, log);
    if (r.fight.outcome === 'exorcised' && !state.exorcised.includes(f.entityId)) state.exorcised.push(f.entityId);
    if (r.fight.outcome === 'captured') captureOnTape(state, f.entityId, ctx, log);
    // Nerve 0 in a fight: collapse (the halt is not raised: the fight ends as lost and the player leaves it).
    if (state.halt === 'nerve-zero') state.halt = null;
    return null;
  },

  /** Sell a cursed tape to the tabloid (spec finishers C): the tape is gone, the cash is in. */
  sellTape(state, cmd, ctx, log) {
    const fin = ctx.data.game.combat?.finishers;
    if (!fin || cursedTapeOf(ctx.data, cmd.itemId) === null) return `${cmd.itemId} is not a cursed tape`;
    const gone = takeTape(state, cmd.itemId, cmd.from);
    if (gone !== null) return gone;
    changeMeter(state, 'cash', fin.price, [srcOf('game', 'combat', 'finishers', 'price')], `sold ${cmd.itemId} to ${fin.sellTo}`, ctx, log);
    log('info', `sold ${cmd.itemId} to ${fin.sellTo} for $${(fin.price / 100).toFixed(0)}`, { item: cmd.itemId, cents: fin.price, tapeSold: true });
    const soldOf = cursedTapeOf(ctx.data, cmd.itemId);
    if (soldOf !== null && !(state.tapesSold ??= []).includes(soldOf)) state.tapesSold.push(soldOf);
    // The worst night of her life, on national TV: a freed host leaves for good (spec combat host).
    const host = entityById(ctx.data, cursedTapeOf(ctx.data, cmd.itemId) ?? '')?.combat?.host;
    if (host && (state.recruited ?? []).includes(host.rider)) riderLeaves(state, host.rider, `you sold her tape to ${fin.sellTo}`, log);
    return null;
  },

  /**
   * Play a cursed tape instead of selling it: the tape is used up (never both), and its horror's rule (entity
   * `tapeRule`) is yours on the next fights. One rule at a time: a new tape replaces the last.
   */
  playTape(state, cmd, ctx, log) {
    const entity = cursedTapeOf(ctx.data, cmd.itemId);
    if (entity === null) return `${cmd.itemId} is not a cursed tape`;
    const rule = entityById(ctx.data, entity)?.combat?.tapeRule;
    if (!rule) return `${cmd.itemId} has nothing to lend`;
    if (state.fight) return 'not in a fight';
    const gone = takeTape(state, cmd.itemId, cmd.from);
    if (gone !== null) return gone;
    state.borrowed = { entityId: entity, tape: cmd.itemId, fights: rule.fights };
    if (!(state.tapesPlayed ??= []).includes(entity)) state.tapesPlayed.push(entity);
    // The spirit she was freed from goes into you instead: she won't stay for that.
    const host = entityById(ctx.data, entity)?.combat?.host;
    if (host && (state.recruited ?? []).includes(host.rider)) riderLeaves(state, host.rider, `you played her tape`, log);
    log('info', `played ${cmd.itemId}: ${rule.name}`, { item: cmd.itemId, entity, rule: rule.name, tapePlayed: true }, [srcOf('entity', 'entities', ctx.data.entity.entities.findIndex((e) => e.id === entity), 'combat', 'tapeRule')]);
    return null;
  },

  /** Burn a cursed tape (spec finishers C): an exorcism of the horror on it. */
  burnTape(state, cmd, ctx, log) {
    const fin = ctx.data.game.combat?.finishers;
    const entity = cursedTapeOf(ctx.data, cmd.itemId);
    if (!fin || entity === null) return `${cmd.itemId} is not a cursed tape`;
    const gone = takeTape(state, cmd.itemId, cmd.from);
    if (gone !== null) return gone;
    if (!state.exorcised.includes(entity)) state.exorcised.push(entity);
    changeMeter(state, 'static', fin.exorciseStatic, [srcOf('game', 'combat', 'finishers', 'exorciseStatic')], `burned ${cmd.itemId}`, ctx, log);
    log('info', `burned ${cmd.itemId}: ${entity} is exorcised`, { item: cmd.itemId, entity, tapeBurned: true });
    return null;
  },

  leaveFight(state, _cmd, ctx, log) {
    const f = state.fight;
    if (!f) return 'no fight is open';
    if (f.outcome === null) return 'the fight is not over';
    closeFight(state, ctx, log);
    return null;
  },
};

/** The player's body at the start of a run (whole). */
export function wholeBody(data: KitData): Record<string, number> | null {
  const rules = data.game.combat;
  return rules ? Object.fromEntries(PLAYER_PARTS.map((p) => [p, rules.player[p] ?? 0])) : null;
}
