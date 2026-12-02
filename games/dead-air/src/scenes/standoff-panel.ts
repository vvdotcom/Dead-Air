// The Standoff scene's right-hand panel (spec standoff, Req 8.5): title and round, the horror and where, the want,
// Hold cells, the Reach track, the intent box, the last round lines and the meters. Drawn from the kit's texts; hard
// rectangles only (art rules). Redrawn when the run changes, never per frame.
import type Phaser from 'phaser';
import { fill, intentText, reachLabel, roundLineText, type OpenStandoff, type StandoffEnv, type StandoffWords } from 'horror-kit';
import { alignRight, type StandoffUi } from './standoff-ui.ts';

export interface PanelMeters {
  nerve: number;
  nerveMax: number;
  static: number;
  staticMax: number;
  battery: number;
  batteryMax: number;
  tape: number;
  tapeMax: number;
}

export interface PanelModel {
  s: OpenStandoff;
  env: StandoffEnv;
  words: StandoffWords;
  name: string;
  where: string;
  meters: PanelMeters;
  itemName: (id: string) => string;
}

type Text = Phaser.GameObjects.BitmapText;

export class StandoffPanel {
  private readonly ui: StandoffUi;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Text;
  private readonly round: Text;
  private readonly name: Text;
  private readonly where: Text;
  private readonly wantsLabel: Text;
  private readonly want: Text;
  private readonly holdLabel: Text;
  private readonly holdHint: Text;
  private readonly reachLabel: Text;
  private readonly reachBoxes: Text[] = [];
  private readonly reachHint: Text;
  private readonly intentHeader: Text;
  private readonly intentName: Text;
  private readonly intentLine: Text;
  private readonly intentEffect: Text;
  private readonly intentThen: Text;
  private readonly logLabel: Text;
  private readonly log: Text[] = [];
  private readonly meterLabels: Text[];
  /** The round lines shown (for the test hook). */
  lines: string[] = [];

  constructor(ui: StandoffUi, words: StandoffWords, reachCount: number) {
    this.ui = ui;
    const p = ui.layout.panel;
    this.g = ui.scene.add.graphics();
    ui.layer.add(this.g);
    this.title = ui.text('small', 'line', p.left, p.title).setText(words.title);
    this.round = ui.text('small', 'line', 0, p.title);
    this.name = ui.text('big', 'line', p.left, p.name);
    this.where = ui.text('small', 'dim', p.left, p.where);
    this.wantsLabel = ui.text('small', 'dangerText', p.wants.label[0], p.wants.label[1]).setText(words.wants);
    this.want = ui.text('small', 'line', p.wants.text[0], p.wants.text[1]).setMaxWidth(p.wants.width).setLineSpacing(p.wants.lineSpacing);
    this.holdLabel = ui.text('small', 'dim', p.left, p.hold.y + 2).setText(words.hold);
    this.holdHint = ui.text('small', 'dim', 0, p.hold.y + 2);
    this.reachLabel = ui.text('small', 'dim', p.left, p.reach.y + 4).setText(words.reach);
    for (let i = 0; i < reachCount; i++) this.reachBoxes.push(ui.text('small', 'line', 0, p.reach.y + 4));
    this.reachHint = ui.text('small', 'dim', p.left, p.reach.hint);
    const ib = p.intent.box;
    this.intentHeader = ui.text('small', 'line', ib[0] + 6, ib[1] + 3).setText(words.next);
    this.intentName = ui.text('intent', 'dangerText', p.intent.name[0], p.intent.name[1]);
    this.intentLine = ui.text('small', 'line', p.intent.line[0], p.intent.line[1]);
    this.intentEffect = ui.text('small', 'line', p.intent.effect[0], p.intent.effect[1]);
    this.intentThen = ui.text('small', 'dim', p.intent.then[0], p.intent.then[1]);
    this.logLabel = ui.text('small', 'dim', p.left, p.log.label).setText(words.log);
    for (let i = 0; i < p.log.lines; i++) this.log.push(ui.text('small', 'dim', p.left, p.log.first + i * p.log.step));
    const m = p.meters;
    const at: [number, number, string][] = [
      [m.labels[0], m.rows[0], words.meters.nerve],
      [m.labels[0], m.rows[1], words.meters.static],
      [m.labels[1], m.rows[0], words.meters.battery],
      [m.labels[1], m.rows[1], words.meters.tape],
    ];
    this.meterLabels = at.map(([x, y, text]) => ui.text('small', 'dim', x, y).setText(text));
  }

  draw(m: PanelModel): void {
    const { ui } = this;
    const p = ui.layout.panel;
    const { s, env, words } = m;
    const g = this.g;
    g.clear();
    const [px, py, pw, ph] = p.rect;
    g.fillStyle(ui.colour('panel'), 1).fillRect(px, py, pw, ph);
    g.fillStyle(ui.colour('divider'), 1).fillRect(px, py, p.divider, ph);

    this.round.setText(fill(words.round, { n: s.round }));
    alignRight(this.round, p.right);
    this.name.setText(m.name.toUpperCase());
    this.where.setText(`${words.lesser} - ${m.where}`.toUpperCase());

    const [wx, wy, ww, wh] = p.wants.box;
    g.fillStyle(ui.colour('box'), 1).fillRect(wx, wy, ww, wh);
    g.fillStyle(ui.colour('divider'), 1).fillRect(wx, wy, ww, 1).fillRect(wx, wy + wh - 1, ww, 1).fillRect(wx, wy, 1, wh).fillRect(wx + ww - 1, wy, 1, wh);
    this.want.setText((s.wantKnown ? env.block.want.text : words.wantUnknown).toUpperCase());

    // Hold: one cell per point of Hold at the start; lit cells are what is left.
    const h = p.hold;
    for (let i = 0; i < s.holdMax; i++) {
      g.fillStyle(ui.colour(i < s.hold ? 'line' : 'empty'), 1).fillRect(h.cells + i * h.step, h.y, h.cell[0], h.cell[1]);
    }
    this.holdHint.setText(`${s.hold}/${s.holdMax}  ${words.holdHint}`);
    this.holdHint.x = h.cells + s.holdMax * h.step + h.cell[0];

    // Reach: the labels from the farthest to the want; the horror's position is red.
    const r = p.reach;
    const here = env.block.reach.length - 1 - s.reach;
    this.reachBoxes.forEach((t, i) => {
      const x = r.boxes + i * r.step;
      const current = i === here;
      g.fillStyle(ui.colour(current ? 'danger' : 'box'), 1).fillRect(x, r.y, r.box[0], r.box[1]);
      g.fillStyle(ui.colour('divider'), 1).fillRect(x, r.y, r.box[0], 1).fillRect(x, r.y + r.box[1] - 1, r.box[0], 1);
      t.setText(env.block.reach[i] ?? '');
      t.x = Math.round(x + (r.box[0] - t.width) / 2);
    });
    this.reachHint.setText(fill(words.reachHint, { last: env.block.reach[env.block.reach.length - 1] ?? '' }));

    const [ix, iy, iw, ih] = p.intent.box;
    g.fillStyle(ui.colour('intentBox'), 1).fillRect(ix, iy, iw, ih);
    g.fillStyle(ui.colour('danger'), 1).fillRect(ix, iy, iw, p.intent.header);
    g.fillRect(ix, iy, 1, ih).fillRect(ix + iw - 1, iy, 1, ih).fillRect(ix, iy + ih - 1, iw, 1);
    const it = intentText(s, env, words);
    this.intentName.setText(it.name);
    this.intentLine.setText(it.line ?? '');
    this.intentEffect.setText(s.skipIntent ? words.effect.skip : s.actsTwice ? `${it.effect} (${words.effect.twice})` : it.effect);
    this.intentThen.setText(it.then);
    // A long intent name (APPROACH) pushes its line and effect right.
    const x = Math.max(p.intent.line[0], Math.round(this.intentName.x + this.intentName.width + p.intent.nameGap));
    this.intentLine.x = x;
    this.intentEffect.x = x;

    // The last round lines; this round's are bright.
    const lines = s.lines.slice(-this.log.length);
    this.lines = lines.map((l) => roundLineText(l, env, words, m.itemName));
    this.log.forEach((t, i) => {
      const line = lines[i];
      t.setText(line ? (this.lines[i] ?? '') : '');
      t.setTint(ui.colour(line && line.round === s.round ? 'line' : 'dim'));
    });

    const me = p.meters;
    const bars: [number, number, number, number, boolean][] = [
      [me.bars[0], me.rows[0], m.meters.nerve / m.meters.nerveMax, me.cells[0], false],
      [me.bars[0], me.rows[1], m.meters.static / m.meters.staticMax, me.cells[0], true],
      [me.bars[1], me.rows[0], m.meters.battery / m.meters.batteryMax, me.cells[1], false],
      [me.bars[1], me.rows[1], m.meters.tape / m.meters.tapeMax, me.cells[1], false],
    ];
    for (const [x, y, frac, cells, danger] of bars) {
      const lit = Math.round(Math.max(0, Math.min(1, frac)) * cells);
      for (let i = 0; i < cells; i++) g.fillStyle(ui.colour(i < lit ? (danger ? 'danger' : 'line') : 'empty'), 1).fillRect(x + i * me.step, y, me.cell[0], me.cell[1]);
    }
  }

  /** The reach label the panel marks (for the hook). */
  reachText(m: Pick<PanelModel, 's' | 'env'>): string {
    return reachLabel(m.env.block, m.s.reach);
  }

  destroy(): void {
    this.g.destroy();
    for (const t of [this.title, this.round, this.name, this.where, this.wantsLabel, this.want, this.holdLabel, this.holdHint, this.reachLabel, ...this.reachBoxes, this.reachHint]) t.destroy();
    for (const t of [this.intentHeader, this.intentName, this.intentLine, this.intentEffect, this.intentThen, this.logLabel, ...this.log, ...this.meterLabels]) t.destroy();
  }
}
