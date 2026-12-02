// The Area scene's data (exploration design 6): `game.json` `explore` and `player` typed by the kit, the call area, its
// map (kit), and its load plan. A bad map is a boot error naming the JSON path (Req 1.6).
import { AreaMapError, areaLoadPlan, areaMapOf, type Area, type AreaLoadPlan, type AreaMap, type ExploreConfig, type KitData, type PlayerConfig, type SpriteManifest } from 'horror-kit';

export interface AreaSetup {
  area: Area;
  map: AreaMap;
  plan: AreaLoadPlan;
  explore: ExploreConfig;
  player: PlayerConfig & { figure: readonly number[]; lens: readonly number[] };
}

/** An area the Area scene can play: it has rooms and an entry (spec van-hq Req 2.2). */
export function playableArea(data: KitData, id: string): boolean {
  const area = data.area.areas.find((a) => a.id === id);
  return area !== undefined && area.rooms !== undefined && area.entry !== undefined;
}

/**
 * The area `areaId` (the run's call; default `explore.start.call`), or the error lines for the boot error overlay.
 */
export function areaSetup(data: KitData, sprites: SpriteManifest, areaId?: string): AreaSetup | string[] {
  const explore = data.game.explore;
  const player = data.game.player;
  if (!explore) return ['games/dead-air/data/game.json: no "explore" section; the Area scene needs it.'];
  if (!player?.figure || !player.lens) return ['games/dead-air/data/game.json: player.figure and player.lens are needed by the Area scene.'];
  const id = areaId ?? explore.start.call;
  const area = data.area.areas.find((a) => a.id === id);
  if (!area) return [`games/dead-air/data/game.json explore.start.call: no area "${id}" in areas.json.`];
  if (!area.rooms || !area.entry) return [`games/dead-air/data/areas.json: area "${area.id}" has no rooms or entry; the Area scene needs both.`];
  try {
    const map = areaMapOf(area, data);
    return { area, map, plan: areaLoadPlan(area, map, data, sprites), explore, player: player as AreaSetup['player'] };
  } catch (e) {
    if (e instanceof AreaMapError) return [`games/dead-air/data/areas.json ${e.path}: ${e.message.slice(e.path.length + 2)}`];
    return [`games/dead-air/data/areas.json: ${e instanceof Error ? e.message : String(e)}`];
  }
}
