// The Area scene's reader for window.__deadair (read-only, built only when a test calls it).
import { carriedList, carriedWeight, meterValue } from 'horror-kit';
import type { AreaView, SceneReader } from '../dev/test-hook.ts';
import type { AreaParts } from './area.ts';

/** Extra views the later tasks fill in (viewfinder, light, inspect, carried strip, framed entities). */
export interface AreaExtras {
  viewfinder(): [number, number, number, number];
  /** Where the viewfinder corners are drawn (fixed size). */
  viewfinderFrame(): [number, number, number, number];
  light(): boolean;
  inspect(): string | null;
  /** The text close-up's caption (spec farmhouse-v2 D9). */
  inspectText(): string | null;
  /** The camera bag screen (spec inventory-loot). */
  bag(): { open: boolean; container: string | null; focus: { box: string; x: number; y: number }; held: string | null; note: string };
  carriedVisible(): boolean;
  framed(): string[];
  /** Doors armed by a knock (spec standoff). */
  armed(): string[];
  /** The lit-room hum is playing (spec farmhouse-v2). */
  humming(): boolean;
}

const NONE: AreaExtras = {
  viewfinder: () => [0, 0, 0, 0],
  viewfinderFrame: () => [0, 0, 0, 0],
  light: () => false,
  inspect: () => null,
  inspectText: () => null,
  bag: () => ({ open: false, container: null, focus: { box: '', x: 0, y: 0 }, held: null, note: '' }),
  carriedVisible: () => false,
  framed: () => [],
  armed: () => [],
  humming: () => false,
};

export function areaReader(parts: AreaParts, extras: AreaExtras = NONE): SceneReader {
  const { camcorder, run, player, screens, hud, events, thresholds } = parts;
  return {
    player: () => {
      const s = player.sprite;
      return { x: s.x, y: s.y, anim: s.anims.currentAnim?.key ?? null, flipX: s.flipX };
    },
    ambience: () => screens.ambience,
    camcorder: () => ({
      view: camcorder.view(),
      background: screens.currentFile(),
      pools: camcorder.poolCount(),
      loading: false,
      recording: run.recLit(),
      staticLevel: run.staticLevel(),
      osd: { ...camcorder.osd() },
      burst: camcorder.fx().burst,
      fx: { staticAlpha: camcorder.fx().staticAlpha, trackingVisible: camcorder.fx().trackingVisible },
      osdBounds: camcorder.osdBounds().map((r) => [...r] as [number, number, number, number]),
      osdHidden: [...camcorder.osdHidden()],
    }),
    run: () => {
      const s = run.state();
      return {
        phase: s.phase,
        clockSec: s.clockSec,
        battery: meterValue(s, 'battery'),
        tape: meterValue(s, 'tape'),
        nerve: s.meters.nerve,
        static: s.meters.static,
        clips: s.clips.length,
        deckRecording: s.tape.recording !== null,
        staticThresholds: thresholds.seen,
      };
    },
    area: (): AreaView => {
      const s = run.state();
      const h = hud.view();
      return {
        room: player.pose.room,
        screen: screens.currentScreen(),
        x: player.pose.x,
        facing: player.pose.facing,
        role: player.role(),
        gait: player.pose.gait,
        light: extras.light(),
        viewfinder: extras.viewfinder(),
        viewfinderFrame: extras.viewfinderFrame(),
        exitPrompt: h.exitPrompt,
        hotspotPrompt: h.hotspotPrompt,
        caption: h.caption,
        inspect: extras.inspect(),
        carried: carriedList(s, parts.ctx.data).map((c) => ({ item: c.itemId, count: c.count })),
        carriedVisible: extras.carriedVisible(),
        card: h.card,
        crop: player.crop(),
        framed: extras.framed(),
        entitiesVisible: screens.visibleEntities(),
        events: events.countsView(),
        log: run.log().slice(-200).map((e) => ({ kind: e.kind, text: e.text, numbers: { ...e.numbers } })),
        inventory: { ...s.inventory },
        taken: [...s.explore.taken],
        location: { ...s.location },
        noise: s.meters.noise,
        pickupsVisible: screens.visiblePickups(),
        props: screens.visibleProps(),
        ambienceKey: screens.ambienceKey(),
        clipCategories: s.clips.map((c) => c.category),
        armed: extras.armed(),
        flags: { following: [...s.flags.following], inside: [...s.flags.inside] },
        power: { fuseFixed: s.explore.power.fuseFixed, breakerOn: s.explore.power.breakerOn, lit: [...s.explore.power.lit], level: s.meters.power, humming: extras.humming() },
        unlocked: [...s.explore.unlocked],
        searched: [...s.explore.searched],
        inspectText: extras.inspectText(),
        hiding: s.explore.hiding,
        bag: {
          ...extras.bag(),
          kg: carriedWeight(s, parts.ctx.data),
          items: s.bag.map((p) => ({ ...p })),
          stash: s.stash.map((p) => ({ ...p })),
          containers: Object.fromEntries(Object.entries(s.explore.containers).map(([k, v]) => [k, v.map((p) => ({ ...p }))])),
        },
      };
    },
    textureExists: (key) => parts.camcorder.world.scene.textures.exists(key),
  };
}
