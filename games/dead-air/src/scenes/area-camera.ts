// The camcorder in the Area scene (exploration Req 5, 6, 10): every frame, the lens point, the viewfinder rectangle
// (kit, clipped to the room) and its fixed-size drawn frame, the camera light cone (kit pool with its clip), and which entities are framed. Emits
// `entityFramed` when the framed set or filming changes. Allocation-free per frame: every output is made once.
import {
  cameraLightPool,
  framedEntities,
  lensPoint,
  litOnlyPatches,
  meterValue,
  newCameraLightPool,
  newPoint,
  newRect,
  screenObjects,
  viewfinderFrame,
  viewfinderRect,
  type CameraLightConfig,
  type CameraLightPool,
  type LightPool,
  type LitOnlyPatch,
  type MutableRect,
  type Point,
  type Rect,
  type SceneObject,
} from 'horror-kit';
import type { AreaParts } from './area.ts';

const NO_POOLS: readonly LightPool[] = [];

export class AreaCamera {
  private readonly parts: AreaParts;
  readonly lens: Point = newPoint();
  readonly rect: MutableRect = newRect();
  /** Where the viewfinder corners are drawn: a fixed size (explore.viewfinder.frame), never clipped by the walls. */
  readonly frame: MutableRect = newRect();
  private readonly pool: CameraLightPool;
  private readonly lightCfg: CameraLightConfig;
  private poolsOff: readonly LightPool[] = [];
  private poolsOn: LightPool[] = [];
  private objects: SceneObject[] = [];
  private framed: string[] = [];
  private previous: string[] = [];
  private filming = false;
  /** The player switched the light on (F); it shows while the battery has charge. */
  lightOn = false;
  private lightShown: boolean | null = null;
  private suspended = false;
  private readonly paletteKeys: readonly string[];
  /** The room the lit-only patches were built for (spec farmhouse-v2 D7: the cone reveals the player's room). */
  private patchRoom = '';
  private patches: LitOnlyPatch[] = [];

  constructor(parts: AreaParts, paletteKeys: readonly string[]) {
    this.parts = parts;
    this.paletteKeys = paletteKeys;
    const c = parts.setup.explore.cameraLight;
    this.lightCfg = { ramp: c.ramp as CameraLightConfig['ramp'], strip: c.strip, halfAngleDeg: c.halfAngleDeg, length: c.length };
    this.pool = newCameraLightPool(this.lightCfg);
    this.screenChanged();
  }

  /** Call after a screen change, a pickup or a room light change: the screen's pools and its scene objects. */
  screenChanged(): void {
    const { screens, setup, ctx, run } = this.parts;
    this.poolsOff = screens.pools(run.state().explore.power.lit);
    this.poolsOn = [...this.poolsOff, this.pool as unknown as LightPool];
    this.objects = screenObjects(setup.area, setup.map, screens.currentScreen(), ctx.data, run.state().explore.taken, this.objects);
    this.syncLitOnly();
    this.lightShown = null;
  }

  /** One frame: lens, viewfinder, light pool, framed entities. suspended (a close-up is open) draws no pools. */
  update(recLit: boolean, inArea: boolean, suspended = false): void {
    const { player, setup, camcorder, events, run, screens } = this.parts;
    const pose = player.pose;
    const room = setup.map.rooms.get(pose.room);
    if (!room) return;
    if (pose.room !== this.patchRoom) this.syncLitOnly();
    lensPoint(pose.x, room.floor, pose.facing, setup.player.lens, setup.player.facing, this.lens);
    viewfinderRect(this.lens, pose.facing, room.rect, setup.explore.viewfinder, this.rect);
    viewfinderFrame(this.lens, pose.facing, room.rect, setup.explore.viewfinder.frame ?? setup.explore.viewfinder, this.screen, this.frame);
    const shown = inArea && this.lightOn && meterValue(run.state(), 'battery') > 0;
    if (shown) cameraLightPool(this.lens, pose.facing, room.rect, this.lightCfg, this.pool);
    if (suspended !== this.suspended) {
      this.suspended = suspended;
      this.lightShown = null;
    }
    if (shown || shown !== this.lightShown) camcorder.setPools(suspended ? NO_POOLS : shown ? this.poolsOn : this.poolsOff, `Area screen "${screens.currentScreen()}"`);
    this.lightShown = shown;

    framedEntities(this.objects, this.rect, run.state().clockSec ?? 0, this.framed);
    const filming = recLit && inArea;
    for (const of of this.framed) if (!this.previous.includes(of) || filming !== this.filming) events.emit({ type: 'entityFramed', entity: of, framed: true, filming });
    for (const of of this.previous) if (!this.framed.includes(of)) events.emit({ type: 'entityFramed', entity: of, framed: false, filming });
    this.filming = filming;
    const swap = this.previous;
    this.previous = this.framed;
    this.framed = swap;
  }

  /** The lit-only patches of the screen for the player's room and the lit rooms. Called on a change only. */
  private syncLitOnly(): void {
    const { screens, setup, run, player, camcorder } = this.parts;
    this.patchRoom = player.pose.room;
    this.patches = litOnlyPatches(setup.area, setup.map, screens.currentScreen(), this.paletteKeys, this.patchRoom, run.state().explore.power.lit);
    camcorder.setLitOnly(this.patches);
  }

  /** Is the light lit now. */
  lightVisible(): boolean {
    return this.lightShown === true;
  }

  /** The screen (world view) the frame stays on; area.ts sets it from the camera every frame. */
  screen: Rect = [0, 0, 1280, 720];

  /** Is an entity in shot now. */
  framing(): boolean {
    return this.previous.length > 0;
  }

  framedNow(): string[] {
    return [...this.previous];
  }
}
