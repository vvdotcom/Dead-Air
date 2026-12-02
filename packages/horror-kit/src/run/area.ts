// Park and Area: parking, exploring, recording, signal spots, coffee, walking back to the van, the confrontation.
import { srcOf } from '../core/log.ts';
import { tidy } from '../meters/bounds.ts';
import { changeMeter, meterValue } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { sellLive } from '../economy/sales.ts';
import { recordClip } from './tape-bridge.ts';
import { useItemOn } from './explore.ts';
import { resetPower } from './house.ts';
import { enterPhase } from './entry.ts';
import type { Handlers } from './handler.ts';
import { areaIndex, callArea } from './lookup.ts';
import { openStandoffIn } from './standoff.ts';
import { minutesToSteps, parkingSrc, walkParking, walkSeconds } from './walk.ts';

export const areaHandlers: Handlers = {
  park(state, cmd, ctx, log) {
    const area = callArea(state, ctx.data);
    const spot = area?.parking?.find((p) => p.id === cmd.spotId);
    if (!area || !spot) return `no parking spot "${cmd.spotId}" here`;
    state.parking = spot.id;
    log('info', `parked ${spot.id}`, { spot: spot.id, walkSeconds: spot.walkSeconds }, parkingSrc(state, ctx));
    // Arriving (not walking back from the van): the house is dark (spec farmhouse-v2 Req 6.1).
    resetPower(state, ctx, log);
    // The walk from the van is area time (spec exploration Req 3.5): enter the area, then walk in.
    enterPhase(state, 'area', ctx, log);
    walkParking(state, `walk in from the van (${spot.id})`, ctx, log);
    return null;
  },

  explore(state, cmd, ctx, log) {
    const steps = minutesToSteps(state, cmd.minutes, ctx);
    if (typeof steps === 'string') return steps;
    advance(state, { steps, activity: 'walk', reason: `explore ${cmd.minutes} min`, src: [] }, ctx, log);
    return null;
  },

  record(state, cmd, ctx, log) {
    const g = ctx.data.game;
    const area = callArea(state, ctx.data);
    if (!area) return 'no area';
    const steps = minutesToSteps(state, cmd.minutes, ctx);
    if (typeof steps === 'string') return steps;
    const here = [area.main, ...(area.lesser ?? [])].filter((x): x is string => typeof x === 'string');
    if (cmd.category === 'entity-kept') {
      if (cmd.entityId === null || !here.includes(cmd.entityId)) return `choose an entity of this area (${here.join(', ')})`;
    } else if (cmd.entityId !== null) {
      return 'ordinary footage has no entity';
    }
    if (state.activeCassette === null) return 'no cassette in the camera';
    if (meterValue(state, 'battery') <= 0) return 'the battery is dead';
    const rate = g.clock.gameSecondsPerRealSecond;
    const tapeSteps = Math.floor(tidy((meterValue(state, 'tape') * 60) / rate));
    if (tapeSteps < 1) return 'the cassette is full';
    const planned = Math.min(steps, tapeSteps);
    const plannedMinutes = tidy((planned * rate) / 60);
    const startSec = state.clockSec ?? 0;
    const cassette = { id: state.activeCassette, minutesLeft: meterValue(state, 'tape') };
    const r = advance(
      state,
      { steps: planned, activity: 'record', totals: { tape: -plannedMinutes }, reason: `record ${cmd.minutes} min ${cmd.category}`, src: [srcOf('game', 'meters', 'tape')] },
      ctx,
      log,
    );
    const minutes = tidy((r.stepsDone * rate) / 60);
    if (r.stepsDone < steps) {
      log('info', `recorded ${minutes} of ${cmd.minutes} min (${r.stoppedBy ?? 'tape'} ran out)`, { requested: cmd.minutes, recorded: minutes, stoppedBy: r.stoppedBy ?? 'tape' });
    }
    if (minutes > 0) {
      const kept = cmd.category === 'entity-kept';
      // The camcorder films a tape clip; the listing's minutes and exposure come from it (tape-core design §9).
      const clip = recordClip(state, { category: cmd.category, entityId: cmd.entityId, seconds: r.stepsDone * rate, startSec, areaId: area.id, cassette }, ctx, log);
      if (!clip) return null;
      log(
        'info',
        `${clip.id}: ${clip.minutes} min ${clip.category}${kept ? ` of ${cmd.entityId}, exposure ${clip.exposure}` : ''} on ${clip.cassetteId}`,
        { clip: clip.id, minutes: clip.minutes, exposure: clip.exposure },
        kept ? [srcOf('game', 'meters', 'static', 'exposurePerEntityMinute')] : [],
      );
      sellLive(state, clip, ctx, log);
    }
    return null;
  },

  walkToSpot(state, cmd, ctx, log) {
    if (state.location.kind !== 'area') return 'walk back from the signal spot first';
    const area = callArea(state, ctx.data);
    const i = area?.signal?.findIndex((s) => s.where === cmd.where) ?? -1;
    const spot = i >= 0 ? area?.signal?.[i] : undefined;
    if (!area || !spot) return `no signal spot "${cmd.where}" here`;
    const seconds = spot.walkSeconds ?? ctx.data.game.signal.spotWalkSeconds;
    const src = spot.walkSeconds !== undefined ? srcOf('area', 'areas', areaIndex(ctx.data, area.id), 'signal', i, 'walkSeconds') : srcOf('game', 'signal', 'spotWalkSeconds');
    walkSeconds(state, seconds, `walk to ${spot.where}`, [src], ctx, log);
    if (state.halt === null) state.location = { kind: 'spot', spot: spot.where };
    return null;
  },

  walkFromSpot(state, _cmd, ctx, log) {
    if (state.location.kind !== 'spot') return 'not at a signal spot';
    const area = callArea(state, ctx.data);
    const i = area?.signal?.findIndex((s) => s.where === state.location.spot) ?? -1;
    const spot = i >= 0 ? area?.signal?.[i] : undefined;
    const seconds = spot?.walkSeconds ?? ctx.data.game.signal.spotWalkSeconds;
    const src = spot?.walkSeconds !== undefined && area ? srcOf('area', 'areas', areaIndex(ctx.data, area.id), 'signal', i, 'walkSeconds') : srcOf('game', 'signal', 'spotWalkSeconds');
    walkSeconds(state, seconds, `walk back from ${state.location.spot ?? 'the spot'}`, [src], ctx, log);
    if (state.halt === null) state.location = { kind: 'area', spot: null };
    return null;
  },

  walkToVan(state, _cmd, ctx, log) {
    walkParking(state, 'walk to the van', ctx, log);
    if (state.halt === null) enterPhase(state, 'van', ctx, log);
    return null;
  },

  useItem(state, cmd, ctx, log) {
    if (cmd.on !== undefined) return useItemOn(state, cmd.itemId, cmd.on, cmd.at, ctx, log, cmd.slot);
    const index = ctx.data.items.items.findIndex((i) => i.id === cmd.itemId);
    const item = ctx.data.items.items[index];
    if (!item) return `unknown item "${cmd.itemId}"`;
    if ((state.inventory[item.id] ?? 0) < 1) return `no ${item.name} left`;
    const nerve = typeof item.use === 'object' ? item.use['nerve'] : undefined;
    if (typeof nerve !== 'number') return `${item.name} can't be used here`;
    state.inventory[item.id] = (state.inventory[item.id] ?? 0) - 1;
    changeMeter(state, 'nerve', nerve, [srcOf('items', 'items', index, 'use', 'nerve')], `use ${item.name}`, ctx, log);
    log('info', `used ${item.name}`, { item: item.id, on: null, itemUsed: true });
    return null;
  },

  triggerLesser(state, cmd, ctx, log) {
    const area = callArea(state, ctx.data);
    if (!area?.lesser?.includes(cmd.entityId)) return `"${cmd.entityId}" is not a lesser horror of this area`;
    // Where it happens: the interactable (spec standoff Req 2.4), else the signal spot or the area.
    return openStandoffIn(state, cmd.entityId, cmd.where ?? state.location.spot ?? 'area', 'area', ctx, log);
  },

  setChainComplete(state, cmd, _ctx, log) {
    state.chainComplete = cmd.value;
    log('info', `chain complete: ${cmd.value ? 'yes' : 'no'} (stub until the area spec)`, { chainComplete: cmd.value });
    return null;
  },

  confront(state, _cmd, ctx, log) {
    if (!state.chainComplete) return 'the puzzle chain is not complete';
    enterPhase(state, 'confrontation', ctx, log);
    return null;
  },
};
