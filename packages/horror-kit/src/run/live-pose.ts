// The pose in the run (spec exploration, design 5.3): a `tick` with `at` stores where the player stood, logs a room
// change once, moves the run's location to the signal spot under the feet, charges the gait's noise and the camera light,
// and gives the recorder the real viewfinder rectangle and the screen's scene objects.
import { srcOf } from '../core/log.ts';
import type { Area, ExploreConfig, PlayerConfig } from '../data/types.ts';
import { AreaMapError, areaMapOf, type AreaMap } from '../explore/area-map.ts';
import { poseProblem, type Pose } from '../explore/pose.ts';
import { hotspotById, inReach } from '../explore/hotspots.ts';
import { screenObjects } from '../explore/scene-objects.ts';
import { lensPoint, newPoint, newRect, viewfinderRect } from '../explore/viewfinder.ts';
import { meterValue } from '../meters/meters.ts';
import { spotInRoom } from '../meters/signal.ts';
import type { PerStep } from '../meters/time.ts';
import type { Rect, SceneObject } from '../tape/types.ts';
import type { CommandOf } from './commands.ts';
import { callArea } from './lookup.ts';
import type { Log, RunContext, RunState } from './state.ts';

export interface ExploreSetup {
  area: Area;
  map: AreaMap;
  explore: ExploreConfig;
  player: PlayerConfig & { lens: readonly number[] };
}

/** The call area, its map and the exploration config, or the reason exploration can't run here. */
export function exploreSetup(state: RunState, ctx: RunContext): ExploreSetup | string {
  const area = callArea(state, ctx.data);
  if (!area) return 'no area';
  const explore = ctx.data.game.explore;
  const player = ctx.data.game.player;
  if (!explore || !player?.lens) return 'this game has no exploration config (game.explore, game.player.lens)';
  if (!area.rooms || area.rooms.length === 0) return `${area.id} has no rooms`;
  try {
    return { area, map: areaMapOf(area, ctx.data), explore, player: player as PlayerConfig & { lens: readonly number[] } };
  } catch (e) {
    return e instanceof AreaMapError ? e.message : String(e);
  }
}

/** Why the pose can't be used now, or null (area phase, a walkable room of the call area, x in its span). */
export function poseCheck(state: RunState, at: Pose, ctx: RunContext): string | null {
  if (state.phase !== 'area') return `a pose belongs to the area, not to ${state.phase}`;
  const setup = exploreSetup(state, ctx);
  if (typeof setup === 'string') return setup;
  return poseProblem(at, setup.map);
}

/** Stores the pose, logs a room change, and sets the location from the signal spot under the feet. */
export function applyPose(state: RunState, at: Pose, ctx: RunContext, log: Log): void {
  const area = callArea(state, ctx.data);
  const from = state.explore.at?.room ?? null;
  if (from !== at.room) log('info', `entered ${at.room}`, { room: at.room, from, entered: true });
  state.explore.at = { room: at.room, x: at.x, facing: at.facing, gait: at.gait };
  const spot = area ? spotInRoom(area, at.room, at.x) : null;
  state.location = spot === null ? { kind: 'area', spot: null } : { kind: 'spot', spot };
}

/** Why the camera light can't be on now, or null. */
export function canLight(state: RunState): string | null {
  if (state.phase !== 'area') return `the camera light works in the area, not in ${state.phase}`;
  if (meterValue(state, 'battery') <= 0) return 'the battery is dead';
  return null;
}

/** The per-step extras of a tick: the gait's noise and the camera light's drain. Logs a light refusal once. */
export function tickExtras(state: RunState, light: boolean, at: Pose | undefined, ctx: RunContext, log: Log): PerStep[] {
  const g = ctx.data.game;
  const extras: PerStep[] = [];
  if (at?.gait === 'walk') extras.push({ meter: 'noise', amount: g.noise.walk, src: [srcOf('game', 'noise', 'walk')] });
  if (at?.gait === 'run') extras.push({ meter: 'noise', amount: g.noise.run, src: [srcOf('game', 'noise', 'run')] });
  if (light) {
    const why = canLight(state);
    if (why === null) {
      state.explore.lightRefused = null;
      state.explore.light = true;
      extras.push({ meter: 'battery', amount: -g.meters.battery.drainPerSecond.light, src: [srcOf('game', 'meters', 'battery', 'drainPerSecond', 'light')] });
    } else {
      state.explore.light = false;
      if (state.explore.lightRefused !== why) {
        log('info', `light refused: ${why}`, { reason: why });
        state.explore.lightRefused = why;
      }
    }
  } else {
    state.explore.light = false;
    state.explore.lightRefused = null;
  }
  return extras;
}

export interface PoseFrame {
  viewfinder: Rect;
  objects: SceneObject[];
}

const lens = newPoint();

/** The viewfinder rectangle and the scene objects for the stored pose, or null without one. */
export function poseFrame(state: RunState, ctx: RunContext): PoseFrame | null {
  const at = state.explore.at;
  if (at === null) return null;
  const setup = exploreSetup(state, ctx);
  if (typeof setup === 'string') return null;
  const room = setup.map.rooms.get(at.room);
  if (!room) return null;
  lensPoint(at.x, room.floor, at.facing, setup.player.lens, setup.player.facing, lens);
  const rect = viewfinderRect(lens, at.facing, room.rect, setup.explore.viewfinder, newRect());
  return { viewfinder: rect, objects: screenObjects(setup.area, setup.map, room.screen, ctx.data, state.explore.taken, []) };
}

/**
 * Why a tick can't hide (spec farmhouse-v2 Req 9.3, design D12): hiding takes the pose, no recording and no light, and
 * a hide spot in the pose's room within reach. Null when the tick doesn't hide or may.
 */
export function hideCheck(state: RunState, cmd: CommandOf<'tick'>, ctx: RunContext): string | null {
  if (cmd.hide === undefined) return null;
  if (cmd.record === true) return "can't hide and record";
  if (cmd.light === true) return "can't hide with the light on";
  if (cmd.at === undefined) return 'hiding needs the pose (at)';
  const setup = exploreSetup(state, ctx);
  if (typeof setup === 'string') return setup;
  const h = hotspotById(setup.area, cmd.hide);
  if (!h || h.kind !== 'hide') return `${cmd.hide} is not a hide spot`;
  if (h.room !== cmd.at.room) return `${cmd.hide} is in ${h.room}, not in ${cmd.at.room}`;
  if (!inReach(h, cmd.at.x, setup.explore.reachPx)) return `${cmd.hide} is out of reach`;
  return null;
}

/** While hidden: Noise and Nerve per step (game explore.hide); logs hiding and coming out once each (Req 9.4, 9.5). */
export function hideStep(state: RunState, spot: string | null, extras: PerStep[], ctx: RunContext, log: Log): void {
  const was = state.explore.hiding;
  if (spot !== was) {
    if (was !== null) log('info', `came out of ${was}`, { hide: was, hidden: false });
    if (spot !== null) log('info', `hid in ${spot}`, { hide: spot, hidden: true });
    state.explore.hiding = spot;
  }
  const hide = ctx.data.game.explore?.hide;
  if (spot === null || !hide) return;
  if (hide.noisePerSecond > 0) extras.push({ meter: 'noise', amount: -hide.noisePerSecond, src: [srcOf('game', 'explore', 'hide', 'noisePerSecond')] });
  if (hide.nervePerSecond > 0) extras.push({ meter: 'nerve', amount: -hide.nervePerSecond, src: [srcOf('game', 'explore', 'hide', 'nervePerSecond')] });
}
