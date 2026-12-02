// Drive: resolve the road event cards with exact odds, then arrive and pay for the drive (Req 7, 8.6).
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { changeMeter } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { purchase } from '../economy/shop.ts';
import { applyOutcome } from '../road/effects.ts';
import { describeOption, eventIndex, roll } from '../road/roll.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { areaIndex, callArea } from './lookup.ts';
import { riderLeaves } from './riders.ts';
import { openStandoffIn } from './standoff.ts';
import { raiseHalt } from './state.ts';

export const driveHandlers: Handlers = {
  chooseOption(state, cmd, ctx, log) {
    const drive = state.drive;
    if (!drive || !drive.eventIds.includes(cmd.eventId)) return `"${cmd.eventId}" is not on the road tonight`;
    if (cmd.eventId in drive.resolved) return `"${cmd.eventId}" is already resolved`;
    const ei = eventIndex(ctx.data, cmd.eventId);
    const event = ctx.data.events.roadEvents[ei];
    const option = event?.options[cmd.index];
    const view = event ? describeOption(event, cmd.index, state, ctx.data) : null;
    if (!event || !option || !view) return `no option ${cmd.index} on "${cmd.eventId}"`;
    if (!view.requirement.met) return view.requirement.reason ?? 'requirement not met';

    const r = roll(ctx.rng, state.rngState, option.odds);
    state.rngState = r.rngState;
    log(
      'roll',
      `${event.title}: "${option.label}" at ${view.odds}%: rolled ${r.r}, ${r.success ? 'success' : 'fail'}`,
      { event: event.id, option: cmd.index, r: r.r, oddsShown: view.odds, oddsUsed: option.odds, success: r.success },
      [view.src],
    );
    drive.resolved[event.id] = { index: cmd.index, success: r.success };

    for (const [rider, reaction] of Object.entries(option.riderReaction ?? {})) {
      if (reaction === 'leaves' && state.rider?.id === rider) riderLeaves(state, rider, `you chose "${option.label}"`, log);
    }

    const outcome = r.success ? option.success : option.fail;
    if (outcome === undefined) {
      log('info', 'nothing happens', { event: event.id });
      return null;
    }
    const result = applyOutcome(outcome, ['roadEvents', ei, 'options', cmd.index, r.success ? 'success' : 'fail'], state, ctx, log);
    if ('open' in result) {
      const reason = openStandoffIn(state, result.open.entityId, result.open.where, 'road', ctx, log);
      if (reason !== null) log('info', `no standoff: ${reason}`, { entity: result.open.entityId });
    }
    if ('stranded' in result) raiseHalt(state, 'stranded');
    return null;
  },

  /** The gas station on the way (spec night-loop): buy gallons at the shop price; the stop takes its minutes. */
  refuel(state, cmd, ctx, log) {
    const station = ctx.data.game.van.gasStation;
    if (!station) return 'there is no gas station on this road';
    const why = purchase(state, station.shop, cmd.gallons, ctx, log);
    if (why !== null) return why;
    const steps = stepsForMinutes(ctx.data.game, station.minutes) ?? 0;
    if (steps > 0) advance(state, { steps, activity: 'passive', reason: 'the gas station', src: [srcOf('game', 'van', 'gasStation', 'minutes')] }, ctx, log);
    return null;
  },

  arrive(state, _cmd, ctx, log) {
    const drive = state.drive;
    const open = drive ? drive.eventIds.filter((id) => !(id in drive.resolved)) : [];
    if (open.length > 0) return `resolve the road events first (${open.join(', ')})`;
    const area = callArea(state, ctx.data);
    if (area?.drive) {
      const g = ctx.data.game;
      const ai = areaIndex(ctx.data, area.id);
      const minutes = Math.max(0, tidy(area.drive.minutes - (drive?.driveMinutesCut ?? 0)));
      const gas = -tidy(area.drive.miles * g.meters.gas.drivePerMile);
      const steps = stepsForMinutes(g, minutes) ?? 0;
      const src = [srcOf('area', 'areas', ai, 'drive'), srcOf('game', 'meters', 'gas', 'drivePerMile')];
      if (steps > 0) advance(state, { steps, activity: 'drive', totals: { gas }, reason: `drive to ${area.name}`, src }, ctx, log);
      else changeMeter(state, 'gas', gas, src, `drive to ${area.name}`, ctx, log);
    }
    if (state.halt === null) enterPhase(state, 'park', ctx, log);
    return null;
  },
};
