// The close-up (exploration Req 8.4, 8.5): an `assets/inspect` image at `explore.inspect.scale` on a K backdrop, in the
// world layer so it goes through the camcorder filter (mono in live view, colour in tape view). E or Esc closes it.
// A text close-up (spec farmhouse-v2 D9, the body) shows a caption centred on the same backdrop instead of an image.
import type Phaser from 'phaser';
import { fileStem, themeColour, type ExploreConfig, type Theme } from 'horror-kit';
import type { OsdPart } from '../stage/osd-draw.ts';
import { OutlinedText } from '../stage/outlined-text.ts';

export class AreaInspect {
  private readonly backdrop: Phaser.GameObjects.Graphics;
  private readonly image: Phaser.GameObjects.Image;
  private readonly text: OutlinedText;
  private openFile: string | null = null;
  private openText: string | null = null;
  private readonly hide: readonly OsdPart[];
  private readonly centre: [number, number];
  private readonly hideOsd: (parts: readonly OsdPart[]) => void;

  /** `hideOsd` hides the camcorder OSD parts of `explore.inspect.hideOsd` while a close-up is open (spec standoff Req 11). */
  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.Layer, theme: Theme, cfg: ExploreConfig, hideOsd: (parts: readonly OsdPart[]) => void = () => {}, font = 'text') {
    this.hide = cfg.inspect.hideOsd ?? [];
    this.hideOsd = hideOsd;
    const { width, height } = scene.scale;
    this.backdrop = scene.add.graphics();
    this.backdrop.fillStyle(themeColour(theme, cfg.inspect.backdrop), 1).fillRect(0, 0, width, height);
    this.image = scene.add.image(Math.round(width / 2), Math.round(height / 2), '__DEFAULT').setOrigin(0.5, 0.5).setScale(cfg.inspect.scale);
    world.add([this.backdrop, this.image]);
    const c = cfg.caption;
    this.text = new OutlinedText(scene, world, font, c.scale, themeColour(theme, c.colour), themeColour(theme, c.outline));
    this.centre = [Math.round(width / 2), Math.round(height / 2)];
    this.close();
  }

  /** Opens a close-up file (assets/inspect, loaded by the area's load plan). */
  open(file: string): void {
    this.openFile = file;
    this.image.setTexture(fileStem(file));
    this.backdrop.setVisible(true);
    this.image.setVisible(true);
    this.hideOsd(this.hide);
  }

  /** Opens a text close-up: the caption centred on the backdrop (spec farmhouse-v2 D9). */
  openCaption(text: string): void {
    this.openText = text;
    this.image.setVisible(false);
    this.backdrop.setVisible(true);
    this.text.show(text.toUpperCase(), this.centre[0], 0, 'center');
    this.text.show(text.toUpperCase(), this.centre[0], this.centre[1] - Math.round(this.text.height() / 2), 'center');
    this.hideOsd(this.hide);
  }

  close(): void {
    const wasOpen = this.openFile !== null || this.openText !== null;
    this.openFile = null;
    this.openText = null;
    this.text.hide();
    this.backdrop.setVisible(false);
    this.image.setVisible(false);
    if (wasOpen) this.hideOsd([]);
  }

  isOpen(): boolean {
    return this.openFile !== null || this.openText !== null;
  }

  /** The open text close-up's caption, or null. */
  caption(): string | null {
    return this.openText;
  }

  file(): string | null {
    return this.openFile;
  }

  destroy(): void {
    this.backdrop.destroy();
    this.image.destroy();
    this.text.destroy();
  }
}
