// The Area scene's HUD in the camcorder overlay (unfiltered, under the OSD's rules: palette keys from game.json, bitmap
// fonts, hard 1-px outlines): the viewfinder corners, the exit and hotspot prompts, the caption, and the van / night-over
// card.
import type Phaser from 'phaser';
import { themeColour, type ExploreConfig, type OsdConfig, type Theme } from 'horror-kit';
import { OutlinedText } from '../stage/outlined-text.ts';

export class AreaHud {
  private readonly exitPrompt: OutlinedText;
  private readonly hotspotPrompt: OutlinedText;
  private readonly caption: OutlinedText;
  private readonly card: OutlinedText;
  private readonly corners: Phaser.GameObjects.Graphics;
  private readonly cornerColour: { rec: number; idle: number; framed: number };
  private readonly drawn: [number, number, number, number, number] = [-1, -1, -1, -1, -1];
  private readonly cfg: ExploreConfig;
  private captionLeft = 0;
  private readonly width: number;
  private readonly height: number;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, theme: Theme, cfg: ExploreConfig, osd: OsdConfig) {
    this.cfg = cfg;
    this.corners = scene.add.graphics();
    layer.add(this.corners);
    this.cornerColour = {
      rec: themeColour(theme, cfg.viewfinder.colours.rec),
      idle: themeColour(theme, cfg.viewfinder.colours.idle),
      framed: themeColour(theme, cfg.viewfinder.colours.framed ?? cfg.viewfinder.colours.rec),
    };
    this.width = scene.scale.width;
    this.height = scene.scale.height;
    const p = cfg.prompt;
    const c = cfg.caption;
    const font = (role: 'label' | 'text'): string => osd.fonts[role];
    const prompt = (): OutlinedText => new OutlinedText(scene, layer, font(p.font), p.scale, themeColour(theme, p.colour), themeColour(theme, p.outline));
    this.exitPrompt = prompt();
    this.hotspotPrompt = prompt();
    this.caption = new OutlinedText(scene, layer, font(c.font), c.scale, themeColour(theme, c.colour), themeColour(theme, c.outline));
    this.card = new OutlinedText(scene, layer, font(c.font), c.scale, themeColour(theme, c.colour), themeColour(theme, c.outline));
  }

  /**
   * The viewfinder corners (Req 5.2): C1 while REC is lit, T2 otherwise, `framed` (R2) while an entity is in shot;
   * hidden when show is false or the rect is empty. Redrawn only when it changes.
   */
  setViewfinder(rect: readonly number[], rec: boolean, show: boolean, framed = false): void {
    const [x = 0, y = 0, w = 0, h = 0] = rect;
    const visible = show && w > 0 && h > 0;
    const mode = visible ? (framed ? 3 : rec ? 2 : 1) : 0;
    const d = this.drawn;
    if (d[0] === x && d[1] === y && d[2] === w && d[3] === h && d[4] === mode) return;
    d[0] = x;
    d[1] = y;
    d[2] = w;
    d[3] = h;
    d[4] = mode;
    const g = this.corners;
    g.clear();
    if (!visible) return;
    const { arm: armMax, thickness: t } = this.cfg.viewfinder;
    const arm = Math.min(armMax, Math.floor(w / 2), Math.floor(h / 2));
    const r = x + w;
    const b = y + h;
    g.fillStyle(framed ? this.cornerColour.framed : rec ? this.cornerColour.rec : this.cornerColour.idle, 1);
    g.fillRect(x, y, arm, t).fillRect(x, y, t, arm);
    g.fillRect(r - arm, y, arm, t).fillRect(r - t, y, t, arm);
    g.fillRect(x, b - t, arm, t).fillRect(x, b - arm, t, arm);
    g.fillRect(r - arm, b - t, arm, t).fillRect(r - t, b - arm, t, arm);
  }

  /** The prompt of the exit in reach, above the head at its x; null hides it. */
  setExitPrompt(text: string | null, x: number, headY: number): void {
    if (text === null) this.exitPrompt.hide();
    else this.exitPrompt.show(text, x, headY - (this.cfg.prompt.gap ?? 0) - this.exitPrompt.height(), 'center');
  }

  /** The prompt of the hotspot in reach, above its top edge (kept on screen). */
  setHotspotPrompt(text: string | null, x: number, top: number): void {
    if (text === null) this.hotspotPrompt.hide();
    else this.hotspotPrompt.show(text, x, Math.max(0, top - (this.cfg.prompt.gap ?? 0) - this.hotspotPrompt.height()), 'center');
  }

  /** Shows a caption for `explore.caption.seconds`, centred on x, above the prompt line over `top` (kept on screen). */
  showCaption(text: string, x: number, top: number): void {
    const gap = this.cfg.prompt.gap ?? 0;
    this.caption.show(text.toUpperCase(), x, 0, 'center');
    const y = Math.max(0, top - 2 * gap - this.hotspotPrompt.height() - this.caption.height());
    this.caption.show(text.toUpperCase(), x, y, 'center');
    this.captionLeft = this.cfg.caption.seconds;
  }

  /** A card in the middle of the screen (the van, the night over); null hides it. */
  setCard(text: string | null): void {
    if (text === null) this.card.hide();
    else this.card.show(text, this.width / 2, this.height / 2, 'center');
  }

  update(dt: number): void {
    if (this.captionLeft > 0) {
      this.captionLeft -= dt;
      if (this.captionLeft <= 0) this.caption.hide();
    }
  }

  view(): { exitPrompt: string | null; hotspotPrompt: string | null; caption: string | null; card: string | null } {
    const v = (t: OutlinedText): string | null => (t.visible() ? t.value() : null);
    return { exitPrompt: v(this.exitPrompt), hotspotPrompt: v(this.hotspotPrompt), caption: v(this.caption), card: v(this.card) };
  }

  destroy(): void {
    for (const t of [this.exitPrompt, this.hotspotPrompt, this.caption, this.card]) t.destroy();
    this.corners.destroy();
  }
}
