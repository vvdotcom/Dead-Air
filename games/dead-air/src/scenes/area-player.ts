// The player in the Area scene (exploration design 6): the kit walker on a sprite. Role → animation (game.json
// player.anims), the walk-record-back mirroring, the run time scale, feet on the room floor, the walk span of the room's
// run, and the crop in rooms shorter than the figure (D15). Allocation-free per frame.
import type Phaser from 'phaser';
import {
  animOf,
  animSeconds,
  newWalker,
  newWalkerView,
  roomAt,
  sheetOf,
  stepWalker,
  walkerView,
  type AreaMap,
  type Facing,
  type Pose,
  type SheetSpec,
  type SpriteManifest,
  type WalkerConfig,
  type WalkerInput,
  type WalkerRole,
  type WalkerState,
  type WalkerView,
} from 'horror-kit';
import type { AreaSetup } from '../data/area-data.ts';

export class AreaPlayer {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly walker: WalkerState;
  readonly pose: Pose;
  private readonly map: AreaMap;
  private readonly cfg: WalkerConfig;
  private readonly view: WalkerView = newWalkerView();
  private readonly anims: Readonly<Record<string, string>>;
  private readonly sheet: SheetSpec;
  private readonly figureHeight: number;
  private run = -1;
  private lastRole: WalkerRole | null = null;
  private lastReverse = false;
  private cropTop = 0;
  private readonly baseSpeed: [number, number | undefined];

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.Layer, setup: AreaSetup, sprites: SpriteManifest) {
    const { player, map, area } = setup;
    this.map = map;
    this.anims = player.anims;
    this.sheet = sheetOf(sprites, player.sheet);
    for (const key of Object.values(player.anims)) animOf(sprites, key);
    this.figureHeight = player.figure[3] ?? 0;
    this.cfg = {
      speed: player.walkPxPerSecond,
      ...(player.runPxPerSecond !== undefined ? { runSpeed: player.runPxPerSecond } : {}),
      minX: 0,
      maxX: 0,
      turnSeconds: animSeconds(animOf(sprites, player.anims['turn'] ?? '')),
      sheetFacing: player.facing,
      ...(player.walkRecordBackFacing !== undefined ? { backFacing: player.walkRecordBackFacing } : {}),
    };
    this.baseSpeed = [player.walkPxPerSecond, player.runPxPerSecond];
    const entry = area.entry as { room: string; x: number; facing: Facing };
    this.walker = newWalker(entry.x, entry.facing);
    this.pose = { room: entry.room, x: entry.x, facing: entry.facing, gait: 'still' };
    this.sprite = scene.add.sprite(entry.x, 0, this.sheet.key).setOrigin(this.sheet.origin.x, this.sheet.origin.y);
    world.add(this.sprite);
    this.placeAt(entry.room, entry.x, entry.facing);
  }

  /** Walk and run speed times `factor` (spec inventory-loot: carrying too much). */
  setSlow(factor: number): void {
    this.cfg.speed = this.baseSpeed[0] * factor;
    if (this.baseSpeed[1] !== undefined) this.cfg.runSpeed = this.baseSpeed[1] * factor;
  }

  /** Puts the player in a room at feet x (an exit landing, the van exit, the entry). */
  placeAt(room: string, x: number, facing: Facing): void {
    const geom = this.map.rooms.get(room);
    if (!geom) return;
    this.run = geom.run;
    const span = this.map.runs[geom.run]?.span ?? [x, x];
    this.cfg.minX = span[0];
    this.cfg.maxX = span[1];
    this.walker.x = Math.min(span[1], Math.max(span[0], x));
    this.walker.facing = facing;
    this.walker.turnTo = null;
    this.walker.turnLeft = 0;
    this.walker.moveDir = 0;
    this.walker.gait = 'still';
    this.syncPose();
    this.applyView();
  }

  /** One frame of movement. Returns true when the room under the feet changed. */
  step(input: WalkerInput, dt: number): boolean {
    stepWalker(this.walker, input, dt, this.cfg);
    const before = this.pose.room;
    this.syncPose();
    this.applyView();
    return this.pose.room !== before;
  }

  role(): WalkerRole {
    return this.walker.role;
  }

  /** Rows cut off the top of the frame in a short room (0 when none). */
  crop(): number {
    return this.cropTop;
  }

  private syncPose(): void {
    const p = this.pose;
    p.x = Math.round(this.walker.x);
    p.room = roomAt(this.map, this.run, p.x);
    p.facing = this.walker.facing;
    p.gait = this.walker.gait;
  }

  private applyView(): void {
    const sprite = this.sprite;
    const v = walkerView(this.walker, this.cfg, this.view);
    if (v.role !== this.lastRole || v.reverse !== this.lastReverse) {
      const key = this.anims[v.role] ?? this.anims['idle'] ?? '';
      if (v.reverse) sprite.playReverse(key);
      else sprite.play(key);
      this.lastRole = v.role;
      this.lastReverse = v.reverse;
    }
    sprite.anims.timeScale = v.timeScale;
    sprite.setFlipX(v.flipX);
    sprite.x = this.pose.x;
    const room = this.map.rooms.get(this.pose.room);
    if (!room) return;
    sprite.y = room.floor;
    // D15: in a room shorter than the figure the sprite is cut at the room's top edge (the floor slab is in front).
    const frameTop = room.floor - this.sheet.frameHeight;
    const cut = room.rect[3] < this.figureHeight ? Math.max(0, room.rect[1] - frameTop) : 0;
    if (cut !== this.cropTop) {
      this.cropTop = cut;
      if (cut > 0) sprite.setCrop(0, cut, this.sheet.frameWidth, this.sheet.frameHeight - cut);
      else sprite.setCrop();
    }
  }
}
