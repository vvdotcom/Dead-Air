// The carried strip (exploration Req 9.3, D11): what the player has on them, as item icons (assets/ui/icons, C1 line art)
// with their key number and count, in the camcorder overlay. Shown for `explore.carried.showSeconds` after a change and
// while I is held. Rebuilt only when the list changes (kit sameCarried).
import type Phaser from 'phaser';
import { sameCarried, themeColour, type CarriedEntry, type ExploreConfig, type OsdConfig, type Theme } from 'horror-kit';
import { OutlinedText } from '../stage/outlined-text.ts';
import { iconKey } from './area-screens.ts';

interface Slot {
  icon: Phaser.GameObjects.Image;
  label: OutlinedText;
}

export class CarriedStrip {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly cfg: ExploreConfig['carried'];
  private readonly font: string;
  private readonly colour: number;
  private readonly outline: number;
  private readonly slots: Slot[] = [];
  private entries: CarriedEntry[] = [];
  private showLeft = 0;
  private shown = false;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, theme: Theme, cfg: ExploreConfig, osd: OsdConfig) {
    this.scene = scene;
    this.layer = layer;
    this.cfg = cfg.carried;
    this.font = osd.fonts[cfg.carried.font];
    this.colour = themeColour(theme, cfg.carried.colour);
    this.outline = themeColour(theme, cfg.prompt.outline);
  }

  /** The carried list from the kit; a change rebuilds the strip and shows it for a while. */
  set(entries: readonly CarriedEntry[]): void {
    if (sameCarried(entries, this.entries)) return;
    const grew = entries.length > 0;
    this.entries = entries.map((e) => ({ ...e }));
    this.rebuild();
    if (grew) this.showLeft = this.cfg.showSeconds;
  }

  update(dt: number, held: boolean): void {
    if (this.showLeft > 0) this.showLeft -= dt;
    const show = this.entries.length > 0 && (held || this.showLeft > 0);
    if (show === this.shown) return;
    this.shown = show;
    for (const s of this.slots) {
      s.icon.setVisible(show);
      if (show) this.placeLabel(s, this.slots.indexOf(s));
      else s.label.hide();
    }
  }

  visible(): boolean {
    return this.shown;
  }

  /** The item in strip position `n` (1-based), or null. */
  itemAt(n: number): CarriedEntry | null {
    return this.entries[n - 1] ?? null;
  }

  destroy(): void {
    for (const s of this.slots) {
      s.icon.destroy();
      s.label.destroy();
    }
    this.slots.length = 0;
  }

  private rebuild(): void {
    this.destroy();
    const [x0 = 0, y0 = 0] = this.cfg.at;
    this.entries.forEach((e, i) => {
      const icon = this.scene.add.image(x0 + i * this.slotWidth(), y0, iconKey(e.icon)).setOrigin(0, 0).setVisible(this.shown);
      this.layer.add(icon);
      const label = new OutlinedText(this.scene, this.layer, this.font, this.cfg.scale, this.colour, this.outline);
      const slot = { icon, label };
      this.slots.push(slot);
      if (this.shown) this.placeLabel(slot, i);
    });
  }

  private placeLabel(s: Slot, i: number): void {
    const e = this.entries[i];
    if (!e) return;
    const [x0 = 0, y0 = 0] = this.cfg.at;
    s.label.show(`${i + 1} X${e.count}`, x0 + i * this.slotWidth(), y0 + this.cfg.cell + this.cfg.gap / 2);
  }

  /** One slot: the icon and room for its "n Xc" label. */
  private slotWidth(): number {
    return 3 * this.cfg.cell + this.cfg.gap;
  }
}
