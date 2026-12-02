// OsdView (camcorder-view design 8): draws a kit OsdModel with hard-edged Graphics rectangles and the bitmap fonts.
// Redrawn only when the model changes; per frame it only toggles the low-battery blink. Colours come from the theme
// through the palette keys in game.json (camcorder.osd.colours).
import Phaser from 'phaser';
import { blinkOn, themeColour, type OsdConfig, type OsdModel, type OsdText, type Theme } from 'horror-kit';

export type Rect = [x: number, y: number, w: number, h: number];

/** OSD parts that can be hidden (`game.json` `explore.inspect.hideOsd`). */
export type OsdPart = 'viewLabel' | 'battery';

interface Colours {
  line: number;
  dim: number;
  empty: number;
  danger: number;
  dangerHi: number;
  outline: number;
}

/** The four 1-px offsets of the stamp outline, scaled by `osd.stamp.outline`. */
const OUTLINE_DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export class OsdView {
  private readonly scene: Phaser.Scene;
  private readonly cfg: OsdConfig;
  private readonly c: Colours;
  private readonly width: number;
  private readonly height: number;
  private readonly live: Phaser.GameObjects.Container;
  private readonly tape: Phaser.GameObjects.Container;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly battery: Phaser.GameObjects.Graphics;
  private readonly tapeG: Phaser.GameObjects.Graphics;
  private readonly recText: Phaser.GameObjects.BitmapText;
  private readonly tapeLeft: Phaser.GameObjects.BitmapText;
  private readonly counter: Phaser.GameObjects.BitmapText;
  private readonly viewLabel: Phaser.GameObjects.BitmapText;
  private readonly signal: Phaser.GameObjects.BitmapText;
  private readonly signalOutline: Phaser.GameObjects.BitmapText[];
  private readonly footer: Phaser.GameObjects.BitmapText;
  private readonly playText: Phaser.GameObjects.BitmapText;
  private readonly speed: Phaser.GameObjects.BitmapText;
  private readonly tapeCounter: Phaser.GameObjects.BitmapText;
  private readonly tapeFooter: Phaser.GameObjects.BitmapText;
  private readonly stampTime: Phaser.GameObjects.BitmapText[];
  private readonly stampDate: Phaser.GameObjects.BitmapText[];
  private batteryLow = false;
  private hidden: OsdPart[] = [];
  private readonly boundsList: Rect[] = [];

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, theme: Theme, cfg: OsdConfig) {
    this.scene = scene;
    this.cfg = cfg;
    const k = cfg.colours;
    this.c = {
      line: themeColour(theme, k.line),
      dim: themeColour(theme, k.dim),
      empty: themeColour(theme, k.empty),
      danger: themeColour(theme, k.danger),
      dangerHi: themeColour(theme, k.dangerHi),
      outline: themeColour(theme, k.outline),
    };
    this.width = scene.scale.width;
    this.height = scene.scale.height;
    this.live = scene.add.container(0, 0);
    this.tape = scene.add.container(0, 0);
    this.g = scene.add.graphics();
    this.battery = scene.add.graphics();
    this.tapeG = scene.add.graphics();
    this.recText = this.text(cfg.rec.text, cfg.labels.rec, this.c.line);
    this.tapeLeft = this.text(cfg.tapeLeft, '', this.c.dim);
    this.counter = this.text(cfg.counter, '', this.c.dim);
    this.viewLabel = this.text(cfg.viewLabel, cfg.labels.live, this.c.line);
    const signalText = { at: cfg.signal.at, font: cfg.signal.font, scale: cfg.signal.scale } as const;
    // Req 12 (exploration): the bars and the label get the stamp's 1-px K outline, so they read over a bright moon.
    this.signalOutline = (cfg.signal.outline ?? 0) > 0 ? OUTLINE_DIRS.map(() => this.text(signalText, '', this.c.outline)) : [];
    this.signal = this.text(signalText, '', this.c.line);
    this.footer = this.text(cfg.footer, cfg.labels.liveFooter, this.c.line);
    this.playText = this.text(cfg.tapeTop.text, cfg.labels.play, this.c.line);
    this.speed = this.text(cfg.tapeTop.speed, cfg.labels.speed, this.c.dim);
    this.tapeCounter = this.text(cfg.tapeTop.counter, '', this.c.line);
    this.tapeFooter = this.text(cfg.footer, cfg.labels.tapeFooter, this.c.line);
    const stampText = { at: cfg.stamp.at, font: cfg.stamp.font, scale: cfg.stamp.scale } as const;
    const outlined = (): Phaser.GameObjects.BitmapText[] => [
      ...OUTLINE_DIRS.map(() => this.text(stampText, '', this.c.outline)),
      this.text(stampText, '', this.c.line),
    ];
    this.stampTime = outlined();
    this.stampDate = outlined();
    this.live.add([this.g, this.battery, this.recText, this.tapeLeft, this.counter, this.viewLabel, ...this.signalOutline, this.signal, this.footer]);
    this.tape.add([this.tapeG, this.playText, this.speed, this.tapeCounter, this.tapeFooter]);
    layer.add([this.live, this.tape, ...this.stampTime, ...this.stampDate]);
  }

  /** Redraws everything from the model (called when buildOsd reports a change). */
  draw(m: OsdModel): void {
    const cfg = this.cfg;
    const live = m.view === 'live';
    this.live.setVisible(live);
    this.tape.setVisible(!live);
    this.boundsList.length = 0;
    this.batteryLow = m.batteryLow;

    const g = this.g;
    g.clear();
    this.drawBrackets(g);
    if (m.rec) {
      const [dx, dy] = cfg.rec.dot;
      g.fillStyle(this.c.danger, 1).fillCircle(dx, dy, cfg.rec.dotRadius);
      if (cfg.rec.coreRadius > 0) g.fillStyle(this.c.dangerHi, 1).fillCircle(dx, dy, cfg.rec.coreRadius);
      if (live) this.boundsList.push([dx - cfg.rec.dotRadius, dy - cfg.rec.dotRadius, 2 * cfg.rec.dotRadius + 1, 2 * cfg.rec.dotRadius + 1]);
    }
    this.recText.setVisible(m.rec);
    this.drawBattery(m.batteryPx);
    this.tapeLeft.setText(m.tapeText);
    this.counter.setText(m.counter);
    this.place(this.viewLabel, cfg.viewLabel, 'center');
    this.drawNerve(g, m);
    this.drawSignal(g, m, live);

    const tg = this.tapeG;
    tg.clear();
    const [px, py] = cfg.tapeTop.play;
    const s = cfg.tapeTop.playSize;
    tg.fillStyle(this.c.line, 1).fillTriangle(px, py, px, py + s, px + Math.floor(s * 0.75), py + s / 2);
    this.tapeCounter.setText(m.counter);
    this.place(this.tapeCounter, cfg.tapeTop.counter, 'right');

    this.drawStamp(m);
  }

  /** Per frame: the low-battery blink (Req 5.7). No allocation. */
  update(tSec: number): void {
    this.battery.setVisible(!this.hidden.includes('battery') && (!this.batteryLow || blinkOn(tSec, this.cfg.battery.blinkSeconds)));
  }

  /** Hides OSD parts (spec standoff Req 11: the LIVE label and the battery while a close-up is open); [] shows them all. */
  setHidden(parts: readonly OsdPart[]): void {
    this.hidden = [...parts];
    this.viewLabel.setVisible(!this.hidden.includes('viewLabel'));
    this.battery.setVisible(!this.hidden.includes('battery'));
  }

  hiddenParts(): readonly OsdPart[] {
    return this.hidden;
  }

  /** Rects that may hold palette keys outside the mono ramp (the danger keys, empty cells), for the e2e palette check. */
  bounds(): readonly Rect[] {
    return this.boundsList;
  }

  destroy(): void {
    this.live.destroy();
    this.tape.destroy();
    for (const t of [...this.stampTime, ...this.stampDate]) t.destroy();
  }

  private text(spec: OsdText, value: string, tint: number): Phaser.GameObjects.BitmapText {
    const key = this.cfg.fonts[spec.font];
    const base = (this.scene.cache.bitmapFont.get(key) as { data: { size: number } } | undefined)?.data.size ?? 1;
    const t = this.scene.add.bitmapText(spec.at[0], spec.at[1], key, value, base * spec.scale);
    t.setTint(tint);
    return t;
  }

  private place(t: Phaser.GameObjects.BitmapText, spec: OsdText, align: 'center' | 'right'): void {
    const w = t.width;
    t.x = align === 'center' ? Math.round(spec.at[0] - w / 2) : Math.round(spec.at[0] - w);
  }

  private drawBrackets(g: Phaser.GameObjects.Graphics): void {
    const { inset, arm, thickness: t } = this.cfg.brackets;
    const r = this.width - inset;
    const b = this.height - inset;
    g.fillStyle(this.c.line, 1);
    g.fillRect(inset, inset, arm, t).fillRect(inset, inset, t, arm);
    g.fillRect(r - arm, inset, arm, t).fillRect(r - t, inset, t, arm);
    g.fillRect(inset, b - t, arm, t).fillRect(inset, b - arm, t, arm);
    g.fillRect(r - arm, b - t, arm, t).fillRect(r - t, b - arm, t, arm);
  }

  private drawBattery(fillPx: number): void {
    const { rect, nub, inset } = this.cfg.battery;
    const [x = 0, y = 0, w = 0, h = 0] = rect;
    const g = this.battery;
    g.clear();
    g.fillStyle(this.c.line, 1);
    g.fillRect(x, y, w, 1).fillRect(x, y + h - 1, w, 1).fillRect(x, y, 1, h).fillRect(x + w - 1, y, 1, h);
    g.fillRect(x + w, y + Math.floor((h - nub[1]) / 2), nub[0], nub[1]);
    if (fillPx > 0) g.fillRect(x + inset, y + inset, fillPx, h - 2 * inset);
  }

  private drawNerve(g: Phaser.GameObjects.Graphics, m: OsdModel): void {
    const { at, cell, gap, border } = this.cfg.nerve;
    const pad = border + gap;
    const w = 2 * pad + m.nerveMax * cell[0] + Math.max(0, m.nerveMax - 1) * gap;
    const h = 2 * pad + cell[1];
    const [x, y] = at;
    g.fillStyle(this.c.empty, 1);
    g.fillRect(x, y, w, border).fillRect(x, y + h - border, w, border).fillRect(x, y, border, h).fillRect(x + w - border, y, border, h);
    for (let i = 0; i < m.nerveMax; i++) {
      g.fillStyle(i < m.nerveCells ? this.c.line : this.c.empty, 1);
      g.fillRect(x + pad + i * (cell[0] + gap), y + pad, cell[0], cell[1]);
    }
    if (m.view === 'live') this.boundsList.push([x, y, w, h]);
  }

  private drawSignal(g: Phaser.GameObjects.Graphics, m: OsdModel, live: boolean): void {
    const s = this.cfg.signal;
    const label = this.signal;
    label.setText(m.signalText);
    label.setTint(m.noService ? this.c.dangerHi : this.c.line);
    const tall = s.bars * s.barStep;
    const [right, top] = s.at;
    label.x = Math.round(right - label.width);
    label.y = top + tall - Math.round(label.height);
    const o = s.outline ?? 0;
    this.signalOutline.forEach((t, i) => {
      const [ox, oy] = OUTLINE_DIRS[i] ?? [0, 0];
      t.setText(m.signalText);
      t.x = label.x + ox * o;
      t.y = label.y + oy * o;
    });
    const barsW = s.bars * s.barWidth + (s.bars - 1) * s.gap;
    const left = label.x - s.labelGap - barsW;
    if (o > 0) {
      g.fillStyle(this.c.outline, 1);
      for (let i = 0; i < s.bars; i++) {
        const bh = (i + 1) * s.barStep;
        g.fillRect(left + i * (s.barWidth + s.gap) - o, top + tall - bh - o, s.barWidth + 2 * o, bh + 2 * o);
      }
    }
    for (let i = 0; i < s.bars; i++) {
      const bh = (i + 1) * s.barStep;
      g.fillStyle(i < m.bars ? this.c.line : this.c.empty, 1);
      g.fillRect(left + i * (s.barWidth + s.gap), top + tall - bh, s.barWidth, bh);
    }
    if (live) this.boundsList.push([left - o, top - o, right - left + 2 * o, tall + 2 * o]);
  }

  private drawStamp(m: OsdModel): void {
    const st = this.cfg.stamp;
    const [right, top] = st.at;
    // Line height from the font size, not from the text (an empty text has no height on the first draw).
    const lineHeight = this.stampTime[4]?.fontSize ?? 0;
    const lines: [Phaser.GameObjects.BitmapText[], string, number][] = [
      [this.stampTime, m.stampTime, top],
      [this.stampDate, m.stampDate, top + lineHeight + st.lineGap],
    ];
    for (const [copies, text, y] of lines) {
      copies.forEach((t, i) => {
        t.setText(text);
        const [ox, oy] = OUTLINE_DIRS[i] ?? [0, 0];
        t.x = Math.round(right - t.width) + ox * st.outline;
        t.y = y + oy * st.outline;
      });
    }
    const main = this.stampDate[4];
    if (main) {
      main.setCharacterTint(0, -1, Phaser.TintModes.MULTIPLY, this.c.line);
      if (m.yearAt >= 0) {
        main.setCharacterTint(m.yearAt, m.stampDate.length - m.yearAt, Phaser.TintModes.MULTIPLY, this.c.dangerHi);
        this.boundsList.push([Math.round(main.x), Math.round(main.y), Math.ceil(main.width), Math.ceil(main.height)]);
      }
    }
  }
}
