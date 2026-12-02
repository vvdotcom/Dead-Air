// What an area scene loads (spec exploration Req 14.2, performance.md rule 1): its screens' backgrounds, the sheets of
// its placed entities and exit props, its close-ups, its ambience loops and the item icons. Also the input for the
// MCP's load_plan (row 0b).
import type { Area, KitData } from '../data/types.ts';
import { animOf, type SpriteManifest } from '../data/sprite-manifest.ts';
import type { AreaMap } from './area-map.ts';

export interface AreaLoadPlan {
  backgrounds: string[];
  sheets: string[];
  closeUps: string[];
  ambience: string[];
  icons: string[];
  /** Full-scene standoff sheets of the lesser horrors met here (spec standoff). */
  standoffSheets: string[];
  /** One-shot and per-round sounds: standoff scene sfx and knocks. */
  sfx: string[];
}

function add(list: string[], value: string | null | undefined): void {
  if (typeof value === 'string' && value.length > 0 && !list.includes(value)) list.push(value);
}

export function areaLoadPlan(area: Area, map: AreaMap, data: KitData, sprites: SpriteManifest): AreaLoadPlan {
  const plan: AreaLoadPlan = { backgrounds: [], sheets: [], closeUps: [], ambience: [], icons: [], standoffSheets: [], sfx: [] };
  for (const screen of map.screens.values()) {
    // A screen no room can walk to yet (behind a locked door) is loaded by the row that opens it.
    const walkable = screen.rooms.some((id) => map.rooms.get(id)?.walkable === true);
    if (!walkable) continue;
    add(plan.backgrounds, screen.live);
    add(plan.backgrounds, screen.tape);
    add(plan.ambience, screen.ambience);
  }
  for (const p of area.placements ?? []) add(plan.sheets, p.look?.sprite ?? data.entity.entities.find((e) => e.id === p.entity)?.sprite);
  for (const room of map.rooms.values()) for (const exit of room.exits) if (exit.prop) add(plan.sheets, animOf(sprites, exit.prop).sheet);
  for (const it of area.interactables ?? []) {
    const inspect = it['inspect'];
    if (inspect === null || typeof inspect !== 'object') continue;
    const room = typeof it['room'] === 'string' ? map.rooms.get(it['room']) : undefined;
    if (room && !room.walkable) continue;
    add(plan.closeUps, (inspect as Record<string, unknown>)['live'] as string | undefined);
    add(plan.closeUps, (inspect as Record<string, unknown>)['tape'] as string | undefined);
  }
  for (const item of data.items.items) add(plan.icons, item.icon);
  // The standoffs met here (spec standoff, design D18): the area's lesser horrors and its van visitors, and the knocks.
  const visitors = [...(area.lesser ?? []), ...(area.parking ?? []).map((p) => p.vanVisits)];
  for (const id of visitors) {
    const entity = data.entity.entities.find((e) => e.id === id && e.standoff !== undefined);
    // Every picture it may open with: the default and the per-place ones (spec farmhouse-v2 D13: the van window).
    for (const scene of [entity?.standoffScene, ...Object.values(entity?.standoffScenes ?? {})]) {
      add(plan.standoffSheets, scene?.sheet);
      add(plan.sfx, scene?.sfx);
    }
  }
  for (const it of area.interactables ?? []) add(plan.sfx, it.knock?.sfx);
  // The area's own sounds and a hotspot's (spec farmhouse-v2: the fuse, the pull cord, the lit-room hum).
  for (const it of area.interactables ?? []) add(plan.sfx, typeof it['sfx'] === 'string' ? it['sfx'] : null);
  for (const key of Object.values(area.sfx ?? {})) add(plan.sfx, key);
  return plan;
}
