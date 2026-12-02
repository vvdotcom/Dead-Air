// The Sandbox backgrounds (camcorder-view design 9.2): load an entry's live and tape images and its area's ambience,
// show it (tape image in tape view, ground line, van, light pools), and unload the previous entry's files except the
// Boot set (performance.md rule 1).
import Phaser from 'phaser';
import { fileStem, shippedAudioFile, soundOf, type LightPool, type View } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { getManifests } from '../assets/manifests.ts';
import type { AmbienceState } from '../dev/test-hook.ts';
import { areaAmbience, sandboxBackground, sandboxBackgrounds, type SandboxBackground } from './sandbox-data.ts';

const BOOT_FILES = new Set(gameData.boot.backgrounds);

/** What the backgrounds need from the camcorder (mounted in create, after preload). */
export interface CamcorderLink {
  view(): View;
  setPools(pools: readonly LightPool[], sceneName: string): void;
}

export interface BackgroundParts {
  image: Phaser.GameObjects.Image;
  van: Phaser.GameObjects.Sprite | null;
  hero: Phaser.GameObjects.Sprite;
}

export class SandboxBackgrounds {
  private readonly scene: Phaser.Scene;
  private readonly camcorder: CamcorderLink;
  private parts: BackgroundParts | null = null;
  private index = 0;
  private loading = false;
  private ambienceKey: string;
  private loop: Phaser.Sound.BaseSound | null = null;
  ambience: AmbienceState = 'none';

  constructor(scene: Phaser.Scene, camcorder: CamcorderLink) {
    this.scene = scene;
    this.camcorder = camcorder;
    this.ambienceKey = areaAmbience(sandboxBackground(0).area);
  }

  current(): SandboxBackground {
    return sandboxBackground(this.index);
  }

  busy(): boolean {
    return this.loading;
  }

  /** Queues the first entry's ambience (Scene.preload). Its images are in the Boot set or queued here too. */
  preload(): void {
    const entry = this.current();
    for (const f of this.files(entry)) if (!this.scene.textures.exists(fileStem(f))) this.scene.load.image(fileStem(f), assetUrls.url(`backgrounds/${f}`));
    this.queueAmbience(this.ambienceKey);
  }

  attach(parts: BackgroundParts): void {
    this.parts = parts;
    this.apply();
  }

  /** The image for the current view: the tape version in tape view when there is one. */
  applyView(view: View): void {
    const entry = this.current();
    this.parts?.image.setTexture(fileStem(view === 'tape' && entry.tape ? entry.tape : entry.live));
  }

  /** Shows the next entry once its files are loaded; the old one stays on screen meanwhile. */
  next(): void {
    if (this.loading || sandboxBackgrounds.length < 2) return;
    const from = this.current();
    const to = (this.index + 1) % sandboxBackgrounds.length;
    const entry = sandboxBackground(to);
    const nextAmbience = areaAmbience(entry.area);
    const load = this.scene.load;
    for (const f of this.files(entry)) if (!this.scene.textures.exists(fileStem(f))) load.image(fileStem(f), assetUrls.url(`backgrounds/${f}`));
    if (!this.scene.cache.audio.exists(nextAmbience)) this.queueAmbience(nextAmbience);
    this.loading = true;
    load.once(Phaser.Loader.Events.COMPLETE, () => {
      this.loading = false;
      if (!this.parts) return;
      this.index = to;
      this.apply();
      this.swapAmbience(nextAmbience);
      this.unload(from, entry);
    });
    load.start();
  }

  /** Starts the ambience loop once, after the first key (browsers keep audio locked until a user gesture). */
  startAmbience(): void {
    if (this.ambience !== 'none') return;
    this.playLoop();
  }

  destroy(): void {
    this.loop?.destroy();
    this.loop = null;
    this.scene.sound.removeByKey(this.ambienceKey);
    this.scene.cache.audio.remove(this.ambienceKey);
    this.parts = null;
  }

  private files(entry: SandboxBackground): string[] {
    return entry.tape ? [entry.live, entry.tape] : [entry.live];
  }

  private queueAmbience(key: string): void {
    const sound = soundOf(getManifests().audio, key);
    if (!sound.loop) {
      this.ambience = 'error';
      console.error(`NIGHT STRINGER: ${sound.key} is not a loop in audio.json; the Sandbox ambience is off`);
      return;
    }
    this.scene.load.audio(sound.key, assetUrls.url(`audio/${shippedAudioFile(sound.file)}`));
  }

  private apply(): void {
    const parts = this.parts;
    if (!parts) return;
    const entry = this.current();
    this.applyView(this.camcorder.view());
    parts.hero.y = entry.groundY;
    if (parts.van) {
      parts.van.setVisible(entry.van !== null);
      if (entry.van) parts.van.setPosition(entry.van.x, entry.groundY);
    }
    this.camcorder.setPools(entry.lights, `Sandbox background "${entry.id}"`);
  }

  private playLoop(): void {
    if (this.ambience === 'error' || !this.scene.cache.audio.exists(this.ambienceKey)) return;
    const { master, ambience } = gameData.save.settingsDefaults.volume;
    const loop = this.scene.sound.add(this.ambienceKey, { loop: true, volume: master * ambience });
    this.loop = loop;
    this.ambience = 'waiting';
    loop.once(Phaser.Sound.Events.PLAY, () => {
      this.ambience = 'playing';
    });
    if (this.scene.sound.locked) this.scene.sound.once(Phaser.Sound.Events.UNLOCKED, () => loop.play());
    else loop.play();
  }

  private swapAmbience(key: string): void {
    if (key === this.ambienceKey) return;
    const started = this.ambience === 'waiting' || this.ambience === 'playing';
    this.loop?.destroy();
    this.loop = null;
    this.scene.sound.removeByKey(this.ambienceKey);
    this.scene.cache.audio.remove(this.ambienceKey);
    this.ambienceKey = key;
    if (this.ambience !== 'error') this.ambience = 'none';
    if (started) this.playLoop();
  }

  private unload(from: SandboxBackground, to: SandboxBackground): void {
    const keep = new Set(this.files(to));
    for (const f of this.files(from)) {
      if (keep.has(f) || BOOT_FILES.has(f)) continue;
      if (this.scene.textures.exists(fileStem(f))) this.scene.textures.remove(fileStem(f));
    }
  }
}
