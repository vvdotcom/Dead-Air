// The Area scene's screens (exploration design 6): loads the area's files from the kit load plan, shows one screen
// (live or tape background, exit props, placed entities by view, pickups not yet taken), plays the screen's ambience,
// and removes everything it loaded on shutdown except the Boot set (performance.md rule 1).
import Phaser from 'phaser';
import {
  animOf,
  animsForSheet,
  fileStem,
  MAIN_SCREEN,
  roomLightPools,
  sheetOf,
  shippedAudioFile,
  soundOf,
  type AudioManifest,
  type Entity,
  type KitData,
  type LightPool,
  type RoomPool,
  type SpriteManifest,
  type View,
} from 'horror-kit';
import gameData from '../../data/game.json';
import { settings } from '../save/settings.ts';
import { assetUrls } from '../assets/asset-urls.ts';
import { registerAnims } from '../assets/register-anims.ts';
import type { AreaSetup } from '../data/area-data.ts';
import type { AmbienceState } from '../dev/test-hook.ts';
import { queueSfx, unloadSfx } from '../stage/sfx.ts';

const BOOT_FILES = new Set<string>(gameData.boot.backgrounds);
const BOOT_SHEETS = new Set<string>(gameData.boot.sheets);

interface Placed {
  room: string;
  screen: string;
  sprite: Phaser.GameObjects.Sprite;
}

interface PickupView {
  id: string;
  screen: string;
  image: Phaser.GameObjects.Image;
}

export const iconKey = (icon: string): string => `icon-${icon}`;
const pickupKey = (id: string): string => `pickup-${id}`;

export class AreaScreens {
  private readonly scene: Phaser.Scene;
  private readonly setup: AreaSetup;
  private readonly sprites: SpriteManifest;
  private readonly audio: AudioManifest;
  private readonly data: KitData;
  private image: Phaser.GameObjects.Image | null = null;
  private readonly props: Placed[] = [];
  private readonly entities: (Placed & { entity: string; liveSeen: boolean })[] = [];
  private readonly pickups: PickupView[] = [];
  private readonly roomPools: RoomPool[] = [];
  private screen = MAIN_SCREEN;
  private view: View = 'live';
  private loop: Phaser.Sound.BaseSound | null = null;
  private loopKey: string | null = null;
  ambience: AmbienceState = 'none';
  private started = false;
  /** A placed horror that is gone (spec tower: killed, captured or freed) is no longer drawn. */
  isGone: (entity: string) => boolean = () => false;

  constructor(scene: Phaser.Scene, setup: AreaSetup, data: KitData, manifests: { sprites: SpriteManifest; audio: AudioManifest }) {
    this.scene = scene;
    this.setup = setup;
    this.data = data;
    this.sprites = manifests.sprites;
    this.audio = manifests.audio;
  }

  /** Queues every file of the load plan (Scene.preload). */
  preload(): void {
    const { plan, area, explore } = this.setup;
    const load = this.scene.load;
    for (const f of plan.backgrounds) if (!this.scene.textures.exists(fileStem(f))) load.image(fileStem(f), assetUrls.url(`backgrounds/${f}`));
    for (const key of plan.sheets) {
      if (this.scene.textures.exists(key)) continue;
      const s = sheetOf(this.sprites, key);
      load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
    for (const f of plan.closeUps) load.image(fileStem(f), assetUrls.url(`inspect/${f}`));
    const cell = explore.carried.cell;
    for (const icon of plan.icons) load.svg(iconKey(icon), assetUrls.url(`ui/icons/${icon}.svg`), { width: cell, height: cell });
    for (const it of area.interactables ?? []) {
      const pickup = it['pickup'];
      const rect = it.rect;
      if (typeof pickup !== 'string' || !Array.isArray(rect)) continue;
      const icon = this.itemIcon(pickup);
      if (icon) load.svg(pickupKey(it.id), assetUrls.url(`ui/icons/${icon}.svg`), { width: rect[2] ?? cell, height: rect[3] ?? cell });
    }
    for (const key of plan.ambience) this.queueAmbience(key);
    // The standoffs met here load with the area (spec standoff, design D18): no load pause at the door.
    for (const key of plan.standoffSheets) {
      if (this.scene.textures.exists(key)) continue;
      const s = sheetOf(this.sprites, key);
      load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
    for (const key of plan.sfx) queueSfx(this.scene, this.audio, key);
  }

  /** Builds the world objects into `world` (Scene.create, after the files loaded). */
  create(world: Phaser.GameObjects.Layer, taken: readonly string[]): void {
    const { map, area, plan } = this.setup;
    for (const key of plan.sheets) registerAnims(this.scene, this.sprites, key);
    const main = map.screens.get(MAIN_SCREEN);
    this.image = this.scene.add.image(0, 0, fileStem(main?.live ?? '')).setOrigin(0, 0);
    world.add(this.image);
    for (const room of map.rooms.values()) {
      for (const exit of room.exits) {
        if (!exit.prop || exit.x === null) continue;
        const anim = animOf(this.sprites, exit.prop);
        const sheet = sheetOf(this.sprites, anim.sheet);
        const sprite = this.scene.add.sprite(exit.x, room.floor, sheet.key).setOrigin(sheet.origin.x, sheet.origin.y).play(anim.key);
        world.add(sprite);
        this.props.push({ room: room.id, screen: room.screen, sprite });
      }
    }
    for (const it of area.interactables ?? []) {
      const room = typeof it['room'] === 'string' ? map.rooms.get(it['room']) : undefined;
      if (!room || typeof it['pickup'] !== 'string' || !Array.isArray(it.rect) || !this.scene.textures.exists(pickupKey(it.id))) continue;
      const image = this.scene.add.image(it.rect[0] ?? 0, it.rect[1] ?? 0, pickupKey(it.id)).setOrigin(0, 0);
      world.add(image);
      this.pickups.push({ id: it.id, screen: room.screen, image });
    }
    for (const p of area.placements ?? []) {
      const room = map.rooms.get(p.room);
      const entity = this.entityDef(p.entity);
      if (!room || !entity) continue;
      const sheet = sheetOf(this.sprites, p.look?.sprite ?? entity.sprite);
      const sprite = this.scene.add.sprite(p.x, room.floor, sheet.key).setOrigin(sheet.origin.x, sheet.origin.y);
      const idle = p.look?.idle ?? entity.idle ?? animsForSheet(this.sprites, sheet.key)[0]?.key;
      if (idle) sprite.play(idle);
      world.add(sprite);
      this.entities.push({ room: room.id, screen: room.screen, sprite, entity: p.entity, liveSeen: p.live !== null });
    }
    this.show(MAIN_SCREEN, 'live', taken);
  }

  /** Shows a screen in a view; hides what belongs elsewhere or is taken. */
  show(screen: string, view: View, taken: readonly string[]): void {
    this.screen = screen;
    this.view = view;
    const s = this.setup.map.screens.get(screen);
    if (s && this.image) this.image.setTexture(fileStem(view === 'tape' && s.tape ? s.tape : s.live));
    for (const p of this.props) p.sprite.setVisible(p.screen === screen);
    for (const e of this.entities) e.sprite.setVisible(e.screen === screen && (view === 'tape' || e.liveSeen) && !this.isGone(e.entity));
    for (const p of this.pickups) p.image.setVisible(p.screen === screen && !taken.includes(p.id));
    if (this.started) this.playAmbience();
  }

  currentScreen(): string {
    return this.screen;
  }

  /** The sprite of a placed entity (spec tower: the roamers move it), or null. */
  spriteOf(entity: string): Phaser.GameObjects.Sprite | null {
    return this.entities.find((e) => e.entity === entity)?.sprite ?? null;
  }

  /** The background file on screen now. */
  currentFile(): string {
    const s = this.setup.map.screens.get(this.screen);
    return (this.view === 'tape' && s?.tape ? s.tape : s?.live) ?? '';
  }

  /**
   * The light pools of the screen: the area's fixed lights (drawn on the main screen's background) and one rect pool
   * per lit room on it (spec farmhouse-v2 Req 5.4). Called on a screen or light change, not per frame.
   */
  pools(lit: readonly string[] = []): readonly LightPool[] {
    const fixed = this.screen === MAIN_SCREEN ? ((this.setup.area.lights ?? []) as unknown as readonly LightPool[]) : [];
    const power = this.setup.area.power;
    if (!power || lit.length === 0) return fixed;
    const n = roomLightPools(this.setup.map, this.screen, lit, power.roomLight, this.roomPools);
    return [...fixed, ...this.roomPools.slice(0, n)];
  }

  visibleEntities(): string[] {
    return this.entities.filter((e) => e.sprite.visible).map((e) => e.entity);
  }

  visiblePickups(): string[] {
    return this.pickups.filter((p) => p.image.visible).map((p) => p.id);
  }

  visibleProps(): string[] {
    return this.props.filter((p) => p.sprite.visible).map((p) => p.sprite.anims.currentAnim?.key ?? '');
  }

  ambienceKey(): string | null {
    return this.loopKey;
  }

  /** Starts the ambience after the first key (browsers keep audio locked until a user gesture). */
  startAmbience(): void {
    if (this.started) return;
    this.started = true;
    this.playAmbience();
  }

  destroy(): void {
    this.loop?.destroy();
    this.loop = null;
    const { plan } = this.setup;
    for (const key of plan.ambience) {
      this.scene.sound.removeByKey(key);
      this.scene.cache.audio.remove(key);
    }
    for (const key of plan.sheets) {
      if (BOOT_SHEETS.has(key)) continue;
      for (const a of animsForSheet(this.sprites, key)) this.scene.anims.remove(a.key);
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
    const files = [...plan.backgrounds.filter((f) => !BOOT_FILES.has(f)), ...plan.closeUps].map(fileStem);
    const icons = [...plan.icons.map(iconKey), ...this.pickups.map((p) => pickupKey(p.id))];
    for (const key of [...files, ...icons, ...plan.standoffSheets]) if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    unloadSfx(this.scene, plan.sfx);
  }

  private entityDef(id: string): { sprite: string; idle: string | undefined } | null {
    const e = this.data.entity.entities.find((x) => x.id === id) as (Entity & { anims?: Record<string, string> }) | undefined;
    return e ? { sprite: e.sprite, idle: e.anims?.['idle'] } : null;
  }

  private itemIcon(itemId: string): string | null {
    return this.data.items.items.find((i) => i.id === itemId)?.icon ?? null;
  }

  private queueAmbience(key: string): void {
    if (this.scene.cache.audio.exists(key)) return;
    const sound = soundOf(this.audio, key);
    if (!sound.loop) {
      this.ambience = 'error';
      console.error(`NIGHT STRINGER: ${sound.key} is not a loop in audio.json; the area ambience is off`);
      return;
    }
    this.scene.load.audio(sound.key, assetUrls.url(`audio/${shippedAudioFile(sound.file)}`));
  }

  private playAmbience(): void {
    const s = this.setup.map.screens.get(this.screen);
    const key = s?.ambience ?? null;
    if (key === this.loopKey) return;
    this.loop?.destroy();
    this.loop = null;
    this.loopKey = key;
    if (key === null || this.ambience === 'error' || !this.scene.cache.audio.exists(key)) return;
    const { master, ambience } = settings().volume;
    const loop = this.scene.sound.add(key, { loop: true, volume: master * ambience });
    this.loop = loop;
    this.ambience = 'waiting';
    loop.once(Phaser.Sound.Events.PLAY, () => {
      this.ambience = 'playing';
    });
    if (this.scene.sound.locked) this.scene.sound.once(Phaser.Sound.Events.UNLOCKED, () => loop.play());
    else loop.play();
  }
}
