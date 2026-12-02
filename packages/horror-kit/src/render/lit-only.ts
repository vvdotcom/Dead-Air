// Lit-only patches (spec farmhouse-v2, design D7): rects of a background whose pixels of some palette colours (a blood
// trail) are drawn only where light falls on them; elsewhere they are drawn in the patch's hidden colour. Live view
// only (tape shows the truth). The rule is here; the camcorder shader computes the same thing.
//
// Light falls on a patch pixel when
// - the patch's room is lit (its room light is on), or
// - a rect or circle pool hits the pixel (`poolHit`), or
// - the patch is in the player's room and a cone covers the pixel's x: between the cone's apex and its length in the
//   cone's direction, inside its clip's x range. The camera light lands on the floor ahead of the lens, which its narrow
//   cone never reaches from head height (and the floor line lies on the room's lower edge, outside its clip).
import type { Area } from '../data/types.ts';
import type { AreaMap } from '../explore/area-map.ts';
import { poolHit, type LightPool } from './light.ts';

export interface LitOnlyPatch {
  rect: readonly number[];
  /** Palette indices of the colours that need light (up to 4). */
  colours: readonly number[];
  /** Palette index drawn instead while unlit. */
  hidden: number;
  /** Its room's light is on. */
  lit: boolean;
  /** It is in the player's room, so the camera light's cone can reveal it. */
  cone: boolean;
}

/** Floats per patch in the packed uniform data: A = rect, B = up to 4 colour indices (-1 unused), C = (hidden, lit, cone, 0). */
export const LIT_ONLY_FLOATS = 12;
export const LIT_ONLY_COLOURS = 4;

/** Whether light falls on pixel (x, y) (background pixels) for a patch the cone may (`cone`) or may not reveal. */
export function revealed(pools: readonly LightPool[], x: number, y: number, cone: boolean): boolean {
  for (const pool of pools) {
    const c = pool.cone;
    if (!c) {
      if (poolHit(pool, x, y)) return true;
      continue;
    }
    if (!cone) continue;
    const px = x + 0.5;
    const clip = pool.clip;
    if (clip && clip.length >= 4 && (px < (clip[0] ?? 0) || px >= (clip[0] ?? 0) + (clip[2] ?? 0))) continue;
    const dir = Math.cos((c.angleDeg * Math.PI) / 180) >= 0 ? 1 : -1;
    const ahead = (px - c.x) * dir;
    if (ahead >= 0 && ahead <= c.length) return true;
  }
  return false;
}

/** The index drawn for source index `p` at (x, y): the patch's hidden colour when it is a lit-only colour in the dark. */
export function litOnlyIndex(p: number, x: number, y: number, patches: readonly LitOnlyPatch[], pools: readonly LightPool[]): number {
  for (const patch of patches) {
    const [rx = 0, ry = 0, rw = 0, rh = 0] = patch.rect;
    if (x < rx || x >= rx + rw || y < ry || y >= ry + rh) continue;
    if (!patch.colours.includes(p)) continue;
    return patch.lit || revealed(pools, x, y, patch.cone) ? p : patch.hidden;
  }
  return p;
}

/** Packs up to `max` patches into `out` (LIT_ONLY_FLOATS each). Returns the count. Allocates nothing. */
export function packLitOnly(patches: readonly LitOnlyPatch[], max: number, out: Float32Array): number {
  const n = Math.min(patches.length, max, Math.floor(out.length / LIT_ONLY_FLOATS));
  for (let i = 0; i < n; i++) {
    const p = patches[i] as LitOnlyPatch;
    const o = i * LIT_ONLY_FLOATS;
    for (let k = 0; k < 4; k++) out[o + k] = p.rect[k] ?? 0;
    for (let k = 0; k < LIT_ONLY_COLOURS; k++) out[o + 4 + k] = p.colours[k] ?? -1;
    out[o + 8] = p.hidden;
    out[o + 9] = p.lit ? 1 : 0;
    out[o + 10] = p.cone ? 1 : 0;
    out[o + 11] = 0;
  }
  return n;
}

/**
 * The area's lit-only patches on `screen` (`areas.json` `litOnly`, rooms on that screen), with palette keys turned into
 * indices of `paletteKeys` (the theme's key order), lit when their room is in `lit`, and open to the cone when their
 * room is `room` (the player's). Unknown keys are skipped (the data tests catch them). Call on a change, not per frame.
 */
export function litOnlyPatches(area: Area, map: AreaMap, screen: string, paletteKeys: readonly string[], room: string, lit: readonly string[]): LitOnlyPatch[] {
  const out: LitOnlyPatch[] = [];
  for (const d of area.litOnly ?? []) {
    if (map.rooms.get(d.room)?.screen !== screen) continue;
    const hidden = paletteKeys.indexOf(d.hidden);
    const colours = d.colours.map((k) => paletteKeys.indexOf(k)).filter((i) => i >= 0);
    if (hidden < 0 || colours.length === 0) continue;
    out.push({ rect: d.rect, colours, hidden, lit: lit.includes(d.room), cone: d.room === room });
  }
  return out;
}
