// mountCamcorder (spec camcorder-view, design 8): puts the camcorder filter on the scene camera, which draws the world
// layer, and adds a second camera without the filter for the overlay layer (the OSD, later the tape FX), so the REC
// dot stays red in live view.
import type Phaser from 'phaser';
import {
  buildOsd,
  colourTable,
  newOsdModel,
  packLitOnly,
  packPools,
  type CamcorderConfig,
  type ColourTable,
  type LightPool,
  type LitOnlyPatch,
  type OsdInput,
  type OsdModel,
  type SpriteManifest,
  type TapeFx,
  type Theme,
  type View,
} from 'horror-kit';
import { CamcorderFilter, registerCamcorderFilter } from './camcorder-filter.ts';
import { OsdView, type OsdPart, type Rect } from './osd-draw.ts';
import { TapeFxView } from './tape-fx.ts';

export const TABLE_KEY = 'camcorder-table';
/**
 * Task 5 finding (Phaser 4.2.1): in an internal camera filter, outTexCoord.y runs bottom-up relative to the scene's
 * rows (a framebuffer texture), so scene row y is (1 - outTexCoord.y) × height. Checked by the e2e reference test.
 */
const FLIP_Y = true;

export interface Camcorder {
  readonly world: Phaser.GameObjects.Layer;
  readonly overlay: Phaser.GameObjects.Layer;
  readonly filter: CamcorderFilter;
  view(): View;
  setView(v: View): void;
  /** Sets the light pools (background pixels); logs one console error and keeps the first maxPools if there are more. */
  setPools(pools: readonly LightPool[], sceneName: string): void;
  poolCount(): number;
  /** Sets the lit-only patches of the screen (spec farmhouse-v2 D7; live view only). */
  setLitOnly(patches: readonly LitOnlyPatch[]): void;
  litOnlyCount(): number;
  /** Builds the OSD model and redraws it when it changed. */
  setOsd(input: OsdInput): void;
  osd(): OsdModel;
  osdBounds(): readonly Rect[];
  /** The Static level (thresholds crossed) for the steady tape static. */
  setStaticLevel(n: number): void;
  /** A static burst (a Static threshold was crossed). */
  burst(): void;
  fx(): Readonly<TapeFx>;
  /** Hides OSD parts until the next call; [] shows them all (spec standoff Req 11). */
  hideOsd(parts: readonly OsdPart[]): void;
  osdHidden(): readonly OsdPart[];
  /** Per frame (seconds): the tape FX and the battery blink. */
  update(dtSec: number): void;
  destroy(): void;
}

export interface CamcorderOptions {
  theme: Theme;
  cfg: CamcorderConfig;
  sprites: SpriteManifest;
  /** The "reduce flashing" setting: no static bursts, no tracking band (horror-feel). */
  reduceFlashing: boolean;
  /** False hides the tape FX overlays (the ?fx=off switch for pixel tests). */
  tapeFx: boolean;
}

export interface ViewFilter {
  readonly filter: CamcorderFilter;
  readonly table: ColourTable;
  destroy(): void;
}

/**
 * The camcorder filter on one camera, with its own colour-table texture (`camcorder-table-<scene key>`), so a scene
 * that shuts down never removes the table of a sleeping scene (spec standoff, design D16).
 */
export function mountViewFilter(scene: Phaser.Scene, cam: Phaser.Cameras.Scene2D.Camera, theme: Theme, cfg: CamcorderConfig): ViewFilter {
  const table = colourTable(theme);
  const key = `${TABLE_KEY}-${scene.sys.settings.key}`;
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addUint8Array(key, table.pixels, table.width, table.rows);
  const maxLit = cfg.light.maxLitOnly ?? 1;
  registerCamcorderFilter(scene, cfg.light.maxPools, maxLit);
  const filter = new CamcorderFilter(cam, key, table, cfg.light.maxPools, maxLit, cfg.scanlines.period, FLIP_Y);
  filter.mono = cfg.liveMono ? 1 : 0;
  cam.filters.internal.add(filter);
  return {
    filter,
    table,
    destroy: () => {
      cam.filters.internal.remove(filter);
      if (scene.textures.exists(key)) scene.textures.remove(key);
    },
  };
}

export function mountCamcorder(scene: Phaser.Scene, opts: CamcorderOptions): Camcorder {
  const { cfg } = opts;
  const cam = scene.cameras.main;
  const view = mountViewFilter(scene, cam, opts.theme, cfg);
  const { filter, table } = view;
  const world = scene.add.layer();
  const overlay = scene.add.layer();
  // Context7 (cameras skill, 4.2.1): ignore() takes a Layer and skips it with all its children.
  const osdCam = scene.cameras.add(0, 0, scene.scale.width, scene.scale.height);
  osdCam.roundPixels = true;
  cam.ignore(overlay);
  osdCam.ignore(world);
  // The tape FX go in first, so they sit under the OSD.
  const fx = new TapeFxView(scene, overlay, opts.sprites, cfg.tape, opts.reduceFlashing, opts.tapeFx);
  // The B/W setting changes the live footer's label (VIEWFINDER - COLOR / - B/W).
  const labels = cfg.liveMono ? { ...cfg.osd.labels, liveFooter: cfg.osd.labels.liveFooterMono ?? cfg.osd.labels.liveFooter } : cfg.osd.labels;
  const osdView = new OsdView(scene, overlay, opts.theme, { ...cfg.osd, labels });
  let level = 0;
  const model = newOsdModel();
  let reported = false;
  let t = 0;

  return {
    world,
    overlay,
    filter,
    view: () => filter.view,
    setView: (v) => {
      filter.view = v;
    },
    setPools: (pools, sceneName) => {
      if (pools.length > cfg.light.maxPools && !reported) {
        reported = true;
        console.error(`NIGHT STRINGER: ${sceneName} has ${pools.length} light pools; camcorder.light.maxPools is ${cfg.light.maxPools}, the rest are ignored`);
      }
      filter.syncPools(packPools(pools, table, cfg.light.maxPools, filter.pools));
    },
    poolCount: () => filter.poolCount,
    setLitOnly: (patches) => {
      const max = cfg.light.maxLitOnly ?? 1;
      if (patches.length > max) console.error(`NIGHT STRINGER: ${patches.length} lit-only patches; camcorder.light.maxLitOnly is ${max}, the rest are ignored`);
      filter.syncLitOnly(packLitOnly(patches, max, filter.litOnly));
    },
    litOnlyCount: () => filter.litCount,
    setOsd: (input) => {
      if (buildOsd(input, cfg.osd, model)) osdView.draw(model);
    },
    osd: () => model,
    osdBounds: () => osdView.bounds(),
    setStaticLevel: (n) => {
      level = n;
    },
    burst: () => fx.burst(),
    fx: () => fx.state(),
    hideOsd: (parts) => osdView.setHidden(parts),
    osdHidden: () => osdView.hiddenParts(),
    update: (dt) => {
      t += dt;
      fx.update(dt, filter.view, level);
      osdView.update(t);
    },
    destroy: () => {
      view.destroy();
      osdView.destroy();
      fx.destroy();
      world.destroy();
      overlay.destroy();
      scene.cameras.remove(osdCam);
    },
  };
}
