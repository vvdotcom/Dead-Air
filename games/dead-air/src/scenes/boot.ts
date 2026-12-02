// Boot: the loading bar, the two asset manifests, then the Boot set (game.json `boot`), then the first scene
// (`boot.firstScene`, or ?scene= in the page URL; exploration Req 11.1).
import Phaser from 'phaser';
import { fileStem, ManifestError, parseAudioManifest, parseSpriteManifest, sheetOf, themeColour, type SpriteManifest } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { setManifests } from '../assets/manifests.ts';
import { registerAnims } from '../assets/register-anims.ts';
import { loadSettings } from '../save/settings.ts';
import { showBootError } from '../stage/boot-error.ts';
import { loadTheme } from '../stage/theme.ts';

const ANIMS_FILE = 'sprites/anims.json';
/** Scenes a page URL may ask for with ?scene=<key> (exploration Req 11.1). */
const SCENES = new Set(['area', 'sandbox', 'dusk', 'title']);

/** ?scene=<key> when it names a scene, else game.json boot.firstScene. */
export function firstScene(): string {
  const asked = new URLSearchParams(window.location.search).get('scene');
  if (asked !== null && SCENES.has(asked)) return asked;
  return gameData.boot.firstScene;
}

const AUDIO_FILE = 'audio/audio.json';
/** art-rules.md: line work is 1 px. */
const LINE = 1;

export class BootScene extends Phaser.Scene {
  private bar: Phaser.GameObjects.Graphics | null = null;
  private failed = false;

  constructor() {
    super('boot');
  }

  preload(): void {
    this.failed = false;
    this.bar = this.add.graphics();
    this.drawBar(0);
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => this.fail(`${file.key} ${file.src}: the file did not load`));
    this.queue(() => {
      this.load.json(fileStem(ANIMS_FILE), assetUrls.url(ANIMS_FILE));
      this.load.json(fileStem(AUDIO_FILE), assetUrls.url(AUDIO_FILE));
    });
  }

  create(): void {
    if (this.failed) return;
    let sprites: SpriteManifest;
    try {
      sprites = parseSpriteManifest(this.cache.json.get(fileStem(ANIMS_FILE)), `assets/${ANIMS_FILE}`);
      const audio = parseAudioManifest(this.cache.json.get(fileStem(AUDIO_FILE)), `assets/${AUDIO_FILE}`);
      setManifests({ sprites, audio });
    } catch (e) {
      this.fail(e instanceof ManifestError ? e.message : `manifest: ${String(e)}`);
      return;
    }

    const ok = this.queue(() => {
      for (const file of gameData.boot.backgrounds) this.load.image(fileStem(file), assetUrls.url(`backgrounds/${file}`));
      for (const key of gameData.boot.sheets) {
        const s = sheetOf(sprites, key);
        this.load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
      }
      for (const key of gameData.boot.fonts) this.load.bitmapFont(key, assetUrls.url(`fonts/${key}.png`), assetUrls.url(`fonts/${key}.xml`));
    });
    if (!ok) return;
    this.load.on(Phaser.Loader.Events.PROGRESS, (p: number) => this.drawBar(p));
    this.load.once(Phaser.Loader.Events.COMPLETE, () => this.finish(sprites));
    this.load.start();
  }

  private finish(sprites: SpriteManifest): void {
    if (this.failed) return;
    try {
      for (const key of gameData.boot.sheets) registerAnims(this, sprites, key);
    } catch (e) {
      this.fail(e instanceof Error ? e.message : String(e));
      return;
    }
    // The player's settings first (spec save-load Req 7): volumes and reduce flashing apply from the first scene.
    void loadSettings().finally(() => this.scene.start(firstScene()));
  }

  /** Runs loader calls, turning a missing asset path or an unknown key into a boot error. */
  private queue(add: () => void): boolean {
    try {
      add();
      return true;
    } catch (e) {
      this.fail(e instanceof Error ? e.message : String(e));
      return false;
    }
  }

  private fail(line: string): void {
    this.failed = true;
    showBootError([line]);
  }

  private drawBar(progress: number): void {
    const bar = this.bar;
    if (!bar) return;
    const { rect, border, track, fill } = gameData.boot.loadingBar;
    const [x = 0, y = 0, w = 0, h = 0] = rect;
    const theme = loadTheme(gameData.theme);
    const innerW = w - 2 * LINE;
    bar.clear();
    bar.fillStyle(themeColour(theme, border), 1);
    bar.fillRect(x, y, w, h);
    bar.fillStyle(themeColour(theme, track), 1);
    bar.fillRect(x + LINE, y + LINE, innerW, h - 2 * LINE);
    const filled = Math.floor(innerW * Math.min(1, Math.max(0, progress)));
    if (filled > 0) {
      bar.fillStyle(themeColour(theme, fill), 1);
      bar.fillRect(x + LINE, y + LINE, filled, h - 2 * LINE);
    }
  }
}
