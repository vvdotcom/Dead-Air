// The standoff picture (spec standoff, Req 8.2, 8.3; design D16, D17): the entity's standoff sheet in the 800x500
// viewport through the camcorder's live filter, one frame per round (the kit's frame rule). The viewfinder brackets,
// REC and the round's exposure are drawn on the unfiltered UI layer, so REC stays red.
// Context7 (cameras skill, 4.2.1): setViewport(x, y, w, h); ignore() takes a Layer.
import type Phaser from 'phaser';
import { fill, signed, standoffFrame, type CamcorderConfig, type OpenStandoff, type StandoffWords, type Theme } from 'horror-kit';
import { mountViewFilter, type ViewFilter } from '../stage/camcorder.ts';
import type { StandoffUi } from './standoff-ui.ts';

export class StandoffPicture {
  readonly layer: Phaser.GameObjects.Layer;
  private readonly ui: StandoffUi;
  private readonly view: ViewFilter;
  private readonly sprite: Phaser.GameObjects.Sprite;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly rec: Phaser.GameObjects.BitmapText;
  private readonly exposure: Phaser.GameObjects.BitmapText;
  private readonly frames: number;
  private shown = -1;

  constructor(ui: StandoffUi, theme: Theme, cfg: CamcorderConfig, sheet: string, frames: number, recLabel: string) {
    this.ui = ui;
    this.frames = frames;
    const { scene } = ui;
    const pic = ui.layout.picture;
    const cam = scene.cameras.main;
    cam.setViewport(pic.rect[0], pic.rect[1], pic.rect[2], pic.rect[3]);
    cam.roundPixels = true;
    this.view = mountViewFilter(scene, cam, theme, cfg);
    this.view.filter.view = 'live';
    this.layer = scene.add.layer();
    this.sprite = scene.add.sprite(0, 0, sheet, 0).setOrigin(0, 0);
    this.layer.add(this.sprite);
    this.g = scene.add.graphics();
    ui.layer.add(this.g);
    this.rec = ui.text('big', 'line', pic.rec.text[0], pic.rec.text[1]).setText(recLabel);
    this.exposure = ui.text('small', 'dangerText', 0, pic.exposure[1]);
  }

  /** The frame for the round and Reach, REC while filmed this round, and this round's exposure. */
  draw(s: OpenStandoff, words: StandoffWords): void {
    const frame = standoffFrame(s, this.frames);
    if (frame !== this.shown) {
      this.shown = frame;
      this.sprite.setFrame(frame);
    }
    const pic = this.ui.layout.picture;
    const g = this.g;
    g.clear();
    const [x, y, w, h] = pic.brackets.rect;
    const { arm, thickness: t } = pic.brackets;
    g.fillStyle(this.ui.colour('line'), 1);
    g.fillRect(x, y, arm, t).fillRect(x, y, t, arm);
    g.fillRect(x + w - arm, y, arm, t).fillRect(x + w - t, y, t, arm);
    g.fillRect(x, y + h - t, arm, t).fillRect(x, y + h - arm, t, arm);
    g.fillRect(x + w - arm, y + h - t, arm, t).fillRect(x + w - t, y + h - arm, t, arm);
    if (s.filming) g.fillStyle(this.ui.colour('danger'), 1).fillCircle(pic.rec.dot[0], pic.rec.dot[1], pic.rec.dotRadius);
    this.rec.setVisible(s.filming);
    this.exposure.setText(s.exposure > 0 ? fill(words.effect.exposure, { n: signed(s.exposure) }) : '');
    this.exposure.x = Math.round(pic.exposure[0] - this.exposure.width);
  }

  frame(): number {
    return this.shown;
  }

  destroy(): void {
    this.view.destroy();
    this.sprite.destroy();
    this.layer.destroy();
    this.g.destroy();
    this.rec.destroy();
    this.exposure.destroy();
  }
}
