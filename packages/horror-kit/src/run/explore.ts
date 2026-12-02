// Exploration Commands (spec exploration, design 5.5): exits taken with a key, hotspots used, items used on a hotspot.
// Each carries the pose, so the kit checks reach itself and a replay needs only the Command list.
import { srcOf } from '../core/log.ts';
import { poseProblem, type Pose } from '../explore/pose.ts';
import type { ExitGeom } from '../explore/area-map.ts';
import { hotspotById, inReach, type Hotspot } from '../explore/hotspots.ts';
import { areaPower } from '../explore/power.ts';
import { fixFuse, toggleRoomLight } from './house.ts';
import type { Handlers } from './handler.ts';
import { weightAllows } from '../inventory/weight.ts';
import { exploreSetup, applyPose, poseCheck, type ExploreSetup } from './live-pose.ts';
import { areaIndex } from './lookup.ts';
import type { Log, RunContext, RunState } from './state.ts';

/** The setup and the hotspot `id` in reach of the pose, or the reason it can't be used. */
export function hotspotForPose(state: RunState, id: string, at: Pose, ctx: RunContext): { setup: ExploreSetup; hotspot: Hotspot } | string {
  const why = poseCheck(state, at, ctx);
  if (why !== null) return why;
  const setup = exploreSetup(state, ctx);
  if (typeof setup === 'string') return setup;
  if (state.explore.taken.includes(id)) return `${id} was already taken`;
  const hotspot = hotspotById(setup.area, id);
  if (!hotspot) return `${id} is not something to use here`;
  if (hotspot.room !== at.room) return `${id} is in ${hotspot.room}, not in ${at.room}`;
  if (!inReach(hotspot, at.x, setup.explore.reachPx)) return `${id} is out of reach`;
  return { setup, hotspot };
}

function storePose(state: RunState, at: Pose, ctx: RunContext, log: Log): void {
  applyPose(state, at, ctx, log);
}

export const exploreHandlers: Handlers = {
  takeExit(state, cmd, ctx, log) {
    const why = poseCheck(state, cmd.at, ctx);
    if (why !== null) return why;
    const setup = exploreSetup(state, ctx);
    if (typeof setup === 'string') return setup;
    const room = setup.map.rooms.get(cmd.at.room);
    // The nearest way to `to` (two hall doors lead to the closet, spec farmhouse-v2: the fifth door and door 4).
    let exit: ExitGeom | undefined;
    for (const e of room?.exits ?? []) {
      if (e.to !== cmd.to || e.kind === 'van') continue;
      if (!exit || (e.x !== null && (exit.x === null || Math.abs(e.x - cmd.at.x) < Math.abs(exit.x - cmd.at.x)))) exit = e;
    }
    if (!room || !exit || exit.x === null) return `no way from ${cmd.at.room} to ${cmd.to}`;
    if (Math.abs(exit.x - cmd.at.x) > setup.explore.reachPx) return `the ${exit.kind} to ${cmd.to} is out of reach`;
    if (exit.requires !== null && !state.explore.unlocked.includes(exit.requires)) return `the ${exit.kind} to ${cmd.to} is locked`;
    const target = setup.map.rooms.get(cmd.to);
    if (!target?.walkable || exit.landing === null) return `${cmd.to} can't be walked yet`;
    const landing: Pose = { room: cmd.to, x: exit.landing, facing: cmd.at.facing, gait: 'still' };
    const bad = poseProblem(landing, setup.map);
    if (bad !== null) return `bad landing for the ${exit.kind} to ${cmd.to}: ${bad}`;
    storePose(state, cmd.at, ctx, log);
    log('info', `took the ${exit.kind} from ${cmd.at.room} to ${cmd.to}`, { from: cmd.at.room, to: cmd.to, kind: exit.kind, x: exit.x, landing: exit.landing });
    applyPose(state, landing, ctx, log);
    return null;
  },

  unlockExit(state, cmd, ctx, log) {
    const why = poseCheck(state, cmd.at, ctx);
    if (why !== null) return why;
    const setup = exploreSetup(state, ctx);
    if (typeof setup === 'string') return setup;
    const room = setup.map.rooms.get(cmd.at.room);
    const exit = room?.exits.find((e) => e.to === cmd.to && e.key !== null);
    if (!room || !exit || exit.x === null || exit.requires === null || exit.key === null) return `no locked way from ${cmd.at.room} to ${cmd.to}`;
    if (Math.abs(exit.x - cmd.at.x) > setup.explore.reachPx) return `the ${exit.kind} to ${cmd.to} is out of reach`;
    if (state.explore.unlocked.includes(exit.requires)) return `the ${exit.kind} to ${cmd.to} is not locked`;
    const key = ctx.data.items.items.find((x) => x.id === exit.key);
    if ((state.inventory[exit.key] ?? 0) < 1) return `the ${exit.kind} to ${cmd.to} is locked: no ${key?.name ?? exit.key}`;
    storePose(state, cmd.at, ctx, log);
    // The key is kept (design D10).
    state.explore.unlocked.push(exit.requires);
    const r = setup.area.rooms?.findIndex((x) => x.id === cmd.at.room) ?? -1;
    const e = r >= 0 ? (setup.area.rooms?.[r]?.exits.findIndex((x) => x.to === cmd.to && x.key !== undefined) ?? -1) : -1;
    log('info', `unlocked the ${exit.kind} from ${cmd.at.room} to ${cmd.to} with the ${key?.name ?? exit.key}`, { from: cmd.at.room, to: cmd.to, unlock: exit.requires, key: exit.key, unlocked: true }, [
      srcOf('area', 'areas', areaIndex(ctx.data, setup.area.id), 'rooms', r, 'exits', e, 'key'),
    ]);
    return null;
  },

  interact(state, cmd, ctx, log) {
    const found = hotspotForPose(state, cmd.id, cmd.at, ctx);
    if (typeof found === 'string') return found;
    const { setup, hotspot } = found;
    storePose(state, cmd.at, ctx, log);
    const a = areaIndex(ctx.data, setup.area.id);
    const i = setup.area.interactables?.findIndex((it) => it.id === hotspot.id) ?? -1;
    if (hotspot.kind === 'take' && hotspot.pickup !== null) {
      const item = ctx.data.items.items.find((x) => x.id === hotspot.pickup);
      if (!item) return `unknown item "${hotspot.pickup}"`;
      const heavy = weightAllows(state, item.id, 1, ctx.data);
      if (heavy !== null) return heavy;
      state.inventory[item.id] = (state.inventory[item.id] ?? 0) + 1;
      state.explore.taken.push(hotspot.id);
      log('info', `took ${item.name} (${hotspot.id})`, { interactable: hotspot.id, kind: 'take', item: item.id, count: state.inventory[item.id] ?? 0, interacted: true }, [
        srcOf('area', 'areas', a, 'interactables', i, 'pickup'),
      ]);
      return null;
    }
    if (hotspot.kind === 'look') {
      log('info', `looked at ${hotspot.id}${hotspot.caption?.live ? `: ${hotspot.caption.live}` : ''}`, { interactable: hotspot.id, kind: 'look', interacted: true });
      return null;
    }
    const room = hotspot.uses['light'];
    if (typeof room === 'string') {
      // House power (spec farmhouse-v2 Req 5.2): a switch toggles its room's light.
      const done = toggleRoomLight(state, room, ctx, log, { interactable: hotspot.id, kind: 'use', ...hotspot.uses }, [srcOf('area', 'areas', a, 'interactables', i, 'light')]);
      if (done !== undefined) return done;
    }
    log('info', `used ${hotspot.id} (no rule yet)`, { interactable: hotspot.id, kind: 'use', ...hotspot.uses, interacted: true });
    return null;
  },
};

/**
 * `useItem` with `on`: the item must be carried and the hotspot in reach. The power panel's fuse has a rule (spec
 * farmhouse-v2: `slot` picks the fuse); anything else is logged with no effect yet (the area rows add it).
 */
export function useItemOn(state: RunState, itemId: string, on: string, at: Pose | undefined, ctx: RunContext, log: Log, slot?: number): string | null {
  if (at === undefined) return 'using an item on something needs the pose (at)';
  const item = ctx.data.items.items.find((x) => x.id === itemId);
  if (!item) return `unknown item "${itemId}"`;
  if ((state.inventory[item.id] ?? 0) < 1) return `no ${item.name} left`;
  const found = hotspotForPose(state, on, at, ctx);
  if (typeof found === 'string') return found;
  const power = areaPower(found.setup.area);
  storePose(state, at, ctx, log);
  // A refusal returns the old state, so the pose stored above is dropped with it.
  if (power && on === power.panel && item.id === power.fuse.item) return fixFuse(state, power, found.setup.area.id, slot, ctx, log);
  log('info', `used ${item.name} on ${on} (no rule yet)`, { item: item.id, on, itemUsed: true });
  return null;
}
