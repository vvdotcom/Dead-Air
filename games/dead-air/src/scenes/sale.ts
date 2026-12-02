// The Sale scene (spec slice-check D4): the placeholder for the edit bay. Launched over the sleeping Area when the night
// is over. Phase sell: the VCR tape index, one row per clip with each buyer's offer from the kit (`saleOffers`), the
// signal bars (NO SVC in red), H drives to the highway, Enter calls the buyer (`sell`), D goes to dawn. Phase dawn: the
// motel with the night's report on the TV (`dawnReport`), the 6 a.m. lower-third or the tabloid's fax. Enter starts the
// next night at Dusk with the same run; after the last night it shows the ending, then rewinds to a new run.
import Phaser from 'phaser';
import { dawnReport, endingById, entityById, formatClock, saleOffers, themeColour, type SaleOffers } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { Companions, preloadCompanions } from './companion.ts';
import { setSaleReader, type SaleView } from '../dev/test-hook.ts';
import { loadTheme } from '../stage/theme.ts';
import { finishAuto } from '../save/tapes.ts';
import { TITLE_SCENE } from './menus/title.ts';
import { DRIVE_SCENE } from './drive.ts';
import { DUSK_SCENE } from './dusk.ts';
import type { LiveRun } from './live-run.ts';
import { drawDawn, dawnExtras } from './sale-dawn.ts';
import { brackets, dollars, fill, inside, minutesText, staticText, TextPool } from './sale-draw.ts';
import { camcorderConfig } from './sandbox-data.ts';

export interface SaleInit {
  run: LiveRun;
  from: string;
}

export const SALE_SCENE = 'sale';
const view = gameData.saleView;
const L = view.labels;
const BG = 'sale-bg_motel';
type Action = 'up' | 'down' | 'left' | 'right' | 'buyer1' | 'buyer2' | 'enter' | 'highway' | 'dawn';
type Rect = [number, number, number, number];

export class SaleScene extends Phaser.Scene {
  private run: LiveRun | null = null;
  private from = '';
  private row = 0;
  private buyer = 0;
  private status = '';
  private dirty = true;
  private g: Phaser.GameObjects.Graphics | null = null;
  private bg: Phaser.GameObjects.Image | null = null;
  private party: Companions | null = null;
  private texts: TextPool | null = null;
  private col: Record<string, number> = {};
  private readonly presses: string[] = [];
  private cleanup: (() => void)[] = [];
  /** Click targets drawn last frame. */
  private cells: { row: number; buyer: number; rect: Rect }[] = [];
  private buttons: { action: Action; rect: Rect }[] = [];

  constructor() {
    super(SALE_SCENE);
  }

  init(data: SaleInit): void {
    this.run = data.run;
    this.from = data.from;
    this.row = 0;
    this.buyer = 0;
    this.status = '';
    this.dirty = true;
  }

  preload(): void {
    if (!this.textures.exists(BG)) this.load.image(BG, assetUrls.url(`backgrounds/${gameData.dawn.background}`));
    preloadCompanions(this, this.run?.state() ?? null, 'motel');
  }

  create(): void {
    const run = this.run;
    if (!run) return;
    const theme = loadTheme(gameData.theme);
    this.col = Object.fromEntries(Object.entries(view.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    this.cameras.main.roundPixels = true;
    this.cameras.main.setBackgroundColor(this.col['background'] ?? 0);
    const layer = this.add.layer();
    this.bg = this.add.image(0, 0, BG).setOrigin(0, 0).setVisible(false);
    layer.add(this.bg);
    // Della, freed (a capture): at home by the window, behind the bed.
    this.party = new Companions(this, layer, run.state(), 'motel', BG);
    this.g = this.add.graphics();
    layer.add(this.g);
    this.texts = new TextPool(this, layer, camcorderConfig.osd.fonts, this.col['outline'] ?? 0);
    this.cleanup.push(run.onChange(() => (this.dirty = true)));
    const keys = view.keys as Record<string, Action>;
    const listener = (e: KeyboardEvent): void => {
      if (e.repeat || !keys[e.code]) return;
      e.preventDefault();
      this.presses.push(e.code);
    };
    window.addEventListener('keydown', listener);
    this.cleanup.push(() => window.removeEventListener('keydown', listener));
    // F9 (scale mode) stays with the sleeping Area's listener; a second one here would toggle twice.
    const click = (p: Phaser.Input.Pointer): void => void this.presses.push(`click:${Math.round(p.x)},${Math.round(p.y)}`);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, click);
    this.cleanup.push(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, click));
    setSaleReader(() => this.view());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const c of this.cleanup) c();
      this.cleanup = [];
      this.presses.length = 0;
      setSaleReader(null);
      this.texts?.destroy();
      this.texts = null;
      this.g?.destroy();
      this.party?.destroy();
      this.party = null;
      this.bg?.destroy();
      this.g = null;
      this.bg = null;
      if (this.textures.exists(BG)) this.textures.remove(BG);
    });
  }

  update(): void {
    for (const p of this.presses) this.press(p);
    this.presses.length = 0;
    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }
  }

  // ---- input ----

  private press(code: string): void {
    const run = this.run;
    if (!run) return;
    this.dirty = true;
    const phase = run.state().phase;
    if (code.startsWith('click:')) {
      const [x, y] = code.slice(6).split(',').map(Number) as [number, number];
      if (phase !== 'sell') return this.act('enter');
      const b = this.buttons.find((t) => inside(t.rect, x, y));
      if (b) return this.act(b.action);
      const c = this.cells.find((t) => inside(t.rect, x, y));
      if (c) {
        this.row = c.row;
        this.buyer = c.buyer;
      }
      return;
    }
    const a = (view.keys as Record<string, Action>)[code];
    if (a) this.act(a);
  }

  private act(a: Action): void {
    const run = this.run;
    if (!run) return;
    const s = run.state();
    if (s.phase !== 'sell') {
      if (a !== 'enter') return;
      if (s.phase === 'ended') return this.rewind();
      // Spec night-loop Req 2: the next night starts at Dusk with the same run; after the last, the ending card.
      if (s.phase === 'dawn' && !run.send({ type: 'nextNight' })) this.status = run.lastRefusal() ?? '';
      else if (run.state().phase === 'ended') void finishAuto();
      else if (run.state().phase === 'dusk') {
        this.scene.stop(this.from);
        this.scene.start(DUSK_SCENE, { run });
      }
      return;
    }
    const offers = saleOffers(s, run.ctx.data);
    const buyers = run.ctx.data.economy.buyers.length;
    if (a === 'up') this.row = Math.max(0, this.row - 1);
    else if (a === 'down') this.row = Math.min(Math.max(0, offers.rows.length - 1), this.row + 1);
    else if (a === 'left') this.buyer = (this.buyer + buyers - 1) % buyers;
    else if (a === 'right') this.buyer = (this.buyer + 1) % buyers;
    else if (a === 'buyer1' || a === 'buyer2') this.buyer = Math.min(buyers - 1, a === 'buyer1' ? 0 : 1);
    else if (a === 'highway') {
      this.status = run.send({ type: 'driveToHighway' }) ? fill(L.drove, { bars: saleOffers(run.state(), run.ctx.data).bars }) : (run.lastRefusal() ?? '');
    } else if (a === 'dawn') {
      if (!run.send({ type: 'goToDawn' })) this.status = run.lastRefusal() ?? '';
      else {
        // The drive home at dawn (spec night-loop): free; the dawn card comes after it.
        this.scene.stop(this.from);
        this.scene.start(DRIVE_SCENE, { run, home: true });
      }
    } else if (a === 'enter') this.call(offers);
  }

  private call(offers: SaleOffers): void {
    const run = this.run;
    const row = offers.rows[this.row];
    const buyer = run?.ctx.data.economy.buyers[this.buyer];
    if (!run || !row || !buyer) return;
    const sold = run.state().tonight.sold.length;
    if (!run.send({ type: 'sell', clipId: row.clip.id, buyerId: buyer.id })) {
      this.status = run.lastRefusal() ?? '';
      return;
    }
    const sale = run.state().tonight.sold[sold];
    // Accepted but not sold: the buyer closed during the call (the kit's log line says so).
    this.status = sale ? fill(L.sold, { clip: row.clip.id, buyer: buyer.name, price: dollars(sale.cents) }) : (run.log().at(-1)?.text ?? '');
    this.row = Math.min(this.row, Math.max(0, run.state().clips.length - 1));
  }

  /** After the ending the tape rewinds: a new run from the first scene (spec night-loop Req 2.2). */
  private rewind(): void {
    this.scene.stop(this.from);
    // The VCR menu (spec menus): the title screen.
    this.scene.start(TITLE_SCENE);
  }

  // ---- drawing ----

  private c(key: string): number {
    return this.col[key] ?? 0;
  }

  private draw(): void {
    const run = this.run;
    const g = this.g;
    const t = this.texts;
    if (!run || !g || !t) return;
    g.clear();
    t.begin();
    const phase = run.state().phase;
    this.bg?.setVisible(phase !== 'sell');
    this.party?.setVisible(phase !== 'sell');
    if (phase === 'sell') this.drawIndex(g, t);
    else drawDawn(g, t, run.state(), run.ctx.data, (k) => this.c(k), this.scale.width);
    t.end();
  }

  private drawIndex(g: Phaser.GameObjects.Graphics, t: TextPool): void {
    const run = this.run as LiveRun;
    const s = run.state();
    const data = run.ctx.data;
    const o = saleOffers(s, data);
    this.cells = [];
    this.buttons = [];
    g.fillStyle(this.c('background'), 1).fillRect(0, 0, this.scale.width, this.scale.height);
    t.text('text', 3, this.c('line'), view.title[0] ?? 0, view.title[1] ?? 0, L.title);
    const where = s.location.kind === 'highway' ? L.highway : L.van;
    t.text('text', 2, this.c('dim'), view.clock[0] ?? 0, view.clock[1] ?? 0, `${s.clockSec === null ? '--:--' : formatClock(data.game, s.clockSec)}   ${where}`);
    // Signal bars; NO SVC in red where a phone sale can't be made.
    const B = view.bars;
    t.text('label', 2, this.c('dim'), B.label[0] ?? 0, B.label[1] ?? 0, L.signal);
    for (let i = 0; i < B.cells; i++) {
      const h = B.heights[i] ?? 8;
      g.fillStyle(i < o.bars ? this.c('line') : this.c('refused'), 1).fillRect((B.at[0] ?? 0) + i * (B.w + B.gap), (B.at[1] ?? 0) + 20 - h, B.w, h);
    }
    if (!o.canSell) t.text('text', 2, this.c('danger'), B.noSvc[0] ?? 0, B.noSvc[1] ?? 0, L.noSvc);
    // Headers.
    const C = view.columns;
    const hy = view.buyers.header;
    t.text('label', 2, this.c('dim'), C.clip, hy, L.clip);
    t.text('label', 2, this.c('dim'), C.minutes, hy, L.minutes);
    t.text('label', 2, this.c('dim'), C.category, hy, L.kind);
    t.text('label', 2, this.c('dim'), C.entity, hy, L.entity);
    data.economy.buyers.forEach((b, i) => {
      const x = view.buyers.x[i] ?? 0;
      t.text('label', 2, i === this.buyer ? this.c('line') : this.c('dim'), x, hy - 20, b.name);
      t.text('label', 2, this.c('dim'), x, hy, `${L.until} ${b.deadline}`);
    });
    // Rows.
    const R = view.rows;
    if (o.rows.length === 0) t.text('text', 2, this.c('dim'), C.clip, R.y, L.noClips);
    const first = Math.max(0, Math.min(this.row - R.max + 1, o.rows.length - R.max));
    o.rows.slice(first, first + R.max).forEach((r, k) => {
      const i = first + k;
      const y = R.y + k * R.step;
      const right = (view.buyers.x.at(-1) ?? 0) + view.buyers.w;
      const rowRect: Rect = [C.clip - 10, y - 8, right - C.clip + 20, R.h];
      if (i === this.row) {
        g.fillStyle(this.c('rowOn'), 1).fillRect(...rowRect);
        brackets(g, rowRect, view.arm, this.c('bracket'));
      }
      const cat = (L.categories as Record<string, string>)[r.clip.category] ?? r.clip.category;
      const who = r.clip.entityId ? (entityById(data, r.clip.entityId)?.name ?? r.clip.entityId) : L.nobody;
      t.text('label', 2, this.c('line'), C.clip, y, r.clip.id);
      t.text('label', 2, this.c('line'), C.minutes, y, minutesText(r.clip.minutes));
      t.text('label', 2, this.c('line'), C.category, y, cat);
      t.text('label', 2, this.c('line'), C.entity, y, who);
      r.offers.forEach((of, j) => {
        const x = view.buyers.x[j] ?? 0;
        const cell: Rect = [x - 6, y - 6, view.buyers.w, R.h - 4];
        this.cells.push({ row: i, buyer: j, rect: cell });
        const text = of.ok ? `${dollars(of.cents)}  ${L.static} +${staticText(of.staticAdded)}` : of.text.slice(0, 30);
        t.text('label', 2, of.ok ? this.c('good') : this.c('refused'), x, y, text);
        if (i === this.row && j === this.buyer) brackets(g, cell, view.arm, this.c('cellBracket'));
      });
    });
    // Status, totals, the buttons (keys and clicks).
    t.text('label', 2, this.c('line'), view.status[0] ?? 0, view.status[1] ?? 0, this.status.slice(0, 140));
    t.text('text', 2, this.c('line'), view.totals[0] ?? 0, view.totals[1] ?? 0, `${L.cash} ${dollars(s.meters.cash)}   ${L.static} ${Math.round(s.meters.static)}`);
    let x = view.help[0] ?? 0;
    const y = view.help[1] ?? 0;
    const pad = view.button.pad;
    x += t.text('label', 2, this.c('dim'), x, y, L.pick) + view.button.gap;
    for (const [action, label] of Object.entries(L.buttons) as [Action, string][]) {
      const w = t.text('label', 2, this.c('line'), x, y, label);
      const rect: Rect = [x - pad, y - pad, w + 2 * pad, 10 + 2 * pad];
      g.fillStyle(this.c('rowOn'), 1).fillRect(...rect);
      this.buttons.push({ action, rect });
      x += w + view.button.gap;
    }
  }

  /** The hook's view (Req 4.3). */
  view(): SaleView | null {
    const run = this.run;
    if (!run) return null;
    const s = run.state();
    const o = saleOffers(s, run.ctx.data);
    const r = s.phase === 'sell' ? null : dawnReport(s, run.ctx.data);
    const e = s.phase === 'ended' && s.ending ? endingById(run.ctx.data, s.ending.id) : undefined;
    const shows = r ? dawnExtras(r) : { lowerThird: false, fax: false };
    return {
      phase: s.phase,
      rows: o.rows.map((x) => ({
        clip: x.clip.id,
        minutes: x.clip.minutes,
        category: x.clip.category,
        entity: x.clip.entityId,
        offers: x.offers.map((of) => ({ buyer: of.buyerId, ok: of.ok, cents: of.cents, staticAdded: of.staticAdded, text: of.text })),
      })),
      row: this.row,
      buyer: this.buyer,
      location: s.location.kind,
      bars: o.bars,
      canSell: o.canSell,
      cash: s.meters.cash,
      static: s.meters.static,
      clock: s.clockSec === null ? null : formatClock(run.ctx.data.game, s.clockSec),
      status: this.status,
      report: r ? { ...r, sold: r.sold.map((x) => ({ buyer: x.buyerId, clip: x.clip.id, cents: x.cents, staticAdded: x.staticAdded })) } : null,
      lowerThird: shows.lowerThird && s.phase === 'dawn',
      fax: shows.fax && s.phase === 'dawn',
      ending: e ? { id: e.id, title: e.title ?? e.id } : null,
    };
  }
}
