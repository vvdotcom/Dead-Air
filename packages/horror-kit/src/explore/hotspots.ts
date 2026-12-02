// Hotspots (spec exploration, design 4.5): interactables the player can use live, with the kind of use from their
// data keys (D10): pickup → take, inspect → look with a close-up, inspectText → look with a text close-up (farmhouse-v2), light / banish / use / standoff → use (logged; the
// area rows add the rule), a text live state → look with a caption.
import type { Area, Interactable } from '../data/types.ts';
import { circleBounds, isRect } from '../tape/geometry.ts';
import type { Rect } from '../tape/types.ts';

export type HotspotKind = 'take' | 'look' | 'use' | 'hide' | 'search';

/** A container to search (spec inventory-loot): game minutes, Noise, its loot table, its grid, Nerve the first time. */
export interface SearchSpec {
  minutes: number;
  noise: number;
  table: string;
  grid: readonly [number, number];
  nerve: number;
}

/** Data keys that make an interactable a `use` hotspot. */
export const USE_KEYS = ['light', 'banish', 'use', 'standoff'] as const;

export interface Hotspot {
  id: string;
  room: string;
  bounds: Rect;
  kind: HotspotKind;
  /** Close-up files per view (`inspect`), or null. */
  inspect: { live: string | null; tape: string | null } | null;
  /** State texts per view, for a caption, or null. */
  caption: { live: string | null; tape: string | null } | null;
  pickup: string | null;
  /** A close-up caption per view instead of an image (spec farmhouse-v2 D9, the body), or null. */
  inspectText: { live: string | null; tape: string | null } | null;
  /** A container to search (spec inventory-loot), or null. */
  search: SearchSpec | null;
  /** The `use` keys the interactable has, with their values. */
  uses: Record<string, string | number | boolean>;
}

function textOf(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function searchOf(raw: unknown): SearchSpec | null {
  if (raw === null || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  // Every number is in data (area.schema.json requires them, Req 9.2): no grid, no container.
  if (typeof r['table'] !== 'string' || !Array.isArray(r['grid']) || r['grid'].length !== 2) return null;
  const grid = [Number(r['grid'][0]), Number(r['grid'][1])] as const;
  const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
  return { minutes: num(r['minutes']), noise: num(r['noise']), table: r['table'], grid, nerve: num(r['nerve']) };
}

/** The interactable as a hotspot, or null if it has no rect or circle, isn't there live, or does nothing. */
export function hotspotOf(it: Interactable): Hotspot | null {
  const room = it['room'];
  if (typeof room !== 'string') return null;
  const bounds = isRect(it.rect) ? it.rect : Array.isArray(it.circle) ? circleBounds(it.circle) : null;
  if (!bounds) return null;
  // Only on tape: not interactive live (tape-core Req 1.3).
  if (it.live === undefined && it.tape !== undefined) return null;
  const inspectRaw = it['inspect'];
  const inspect =
    inspectRaw !== null && typeof inspectRaw === 'object'
      ? { live: textOf((inspectRaw as Record<string, unknown>)['live']), tape: textOf((inspectRaw as Record<string, unknown>)['tape']) }
      : null;
  const caption = textOf(it.live) !== null || textOf(it.tape) !== null ? { live: textOf(it.live), tape: textOf(it.tape) } : null;
  const pickup = typeof it['pickup'] === 'string' ? it['pickup'] : null;
  const textRaw = it['inspectText'];
  const inspectText =
    textRaw !== null && typeof textRaw === 'object'
      ? { live: textOf((textRaw as Record<string, unknown>)['live']), tape: textOf((textRaw as Record<string, unknown>)['tape']) }
      : null;
  const search = searchOf(it['search']);
  const uses: Record<string, string | number | boolean> = {};
  for (const key of USE_KEYS) {
    const v = it[key];
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') uses[key] = v;
  }
  let kind: HotspotKind;
  // A hide spot (spec farmhouse-v2 Req 9.1), checked first.
  if (it['hide'] === true) kind = 'hide';
  else if (search !== null) kind = 'search';
  else if (pickup !== null) kind = 'take';
  else if (inspect !== null && (inspect.live !== null || inspect.tape !== null)) kind = 'look';
  else if (inspectText !== null && (inspectText.live !== null || inspectText.tape !== null)) kind = 'look';
  else if (Object.keys(uses).length > 0) kind = 'use';
  else if (caption?.live) kind = 'look';
  else return null;
  return { id: it.id, room, bounds, kind, inspect, caption, pickup, inspectText, search, uses };
}

/** The hotspots of a room, in data order, without the taken ones. */
export function roomHotspots(area: Area, room: string, taken: readonly string[]): Hotspot[] {
  const out: Hotspot[] = [];
  for (const it of area.interactables ?? []) {
    if (it['room'] !== room || taken.includes(it.id)) continue;
    const h = hotspotOf(it);
    if (h) out.push(h);
  }
  return out;
}

/** The hotspot of an interactable id, or null. */
export function hotspotById(area: Area, id: string): Hotspot | null {
  const it = area.interactables?.find((i) => i.id === id);
  return it ? hotspotOf(it) : null;
}

/** Whether feet x is within `reach` of the hotspot's x span. */
export function inReach(h: Hotspot, x: number, reach: number): boolean {
  return x >= h.bounds[0] - reach && x <= h.bounds[0] + h.bounds[2] + reach;
}

/** The hotspot in reach whose centre is nearest to x, or null. Allocation-free. */
export function hotspotInReach(list: readonly Hotspot[], x: number, reach: number): Hotspot | null {
  let best: Hotspot | null = null;
  let bestD = Infinity;
  for (const h of list) {
    if (!inReach(h, x, reach)) continue;
    const d = Math.abs(h.bounds[0] + h.bounds[2] / 2 - x);
    if (d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}
