// The Dusk scene (spec van-hq): the van's dashboard, parked at the motel. Masking-tape tabs on the dash top (CALLS,
// PARKING, SHOP, VAN WORKS, GEAR, DRIVE); the picked tab's rows taped to the windshield; the night, cash, gas and rent on
// strips above the gauges; the picked call's code on the scanner LCD. Every action is a kit Command (`buy`,
// `buyUpgrade`, `moveItem` in the bag, `pickCall`); the call and the spot are kept until the drive (D2). GEAR opens the
// Area's bag screen with the van stash. D (or DRIVE) sends `pickCall` and starts the Drive scene with the run. A freed
// host in the party who knows the road (Della) names tonight's road on the DRIVE tab.
import Phaser from 'phaser';
import { themeColour } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { playableArea } from '../data/area-data.ts';
import { setDuskReader, type DuskView } from '../dev/test-hook.ts';
import { loadTheme } from '../stage/theme.ts';
import { AreaBag, preloadItemImages, unloadItemImages } from './area-bag.ts';
import { DRIVE_SCENE } from './drive.ts';
import { areaName, duskReadout, duskRows, firstPlayableCall, type DuskPicks, type DuskRow, type DuskTab } from './dusk-rows.ts';
import type { LiveRun } from './live-run.ts';
import { newNightRun, type NightInit } from './night-run.ts';
import { brackets, fill, inside, TextPool } from './sale-draw.ts';
import { recordTape } from '../save/tapes.ts';
import { settings } from '../save/settings.ts';
import { openPause } from './menus/pause-open.ts';
import { SHELF_SCENE } from './menus/shelf.ts';
import { camcorderConfig } from './sandbox-data.ts';

export const DUSK_SCENE = 'dusk';
const view = gameData.duskView;
const L = view.labels;
const BG = 'dusk-bg';
const TABS = view.tabs.order as DuskTab[];
type Action = 'left' | 'right' | 'up' | 'down' | 'enter' | 'gear' | 'drive' | 'tapes' | 'pause';
type Rect = [number, number, number, number];

export class DuskScene extends Phaser.Scene {
  private run: LiveRun | null = null;
  private tab = 0;
  private row = 0;
  private picks: DuskPicks = { call: null, spot: gameData.explore.start.parking };
  private status = '';
  private dirty = true;
  private g: Phaser.GameObjects.Graphics | null = null;
  private texts: TextPool | null = null;
  private bag: AreaBag | null = null;
  private col: Record<string, number> = {};
  private readonly presses: string[] = [];
  private cleanup: (() => void)[] = [];
  private tabRects: Rect[] = [];
  private rowRects: Rect[] = [];

  constructor() {
    super(DUSK_SCENE);
  }

  /** The run was just played back from a tape (no AUTO over it). */
  private loaded = false;
  /** The AUTO tape icon blinks REC until then (spec save-load Req 2.1). */
  private autoUntil = 0;

  init(data: NightInit): void {
    this.run = data?.run ?? null;
    this.loaded = data?.loaded === true;
    this.autoUntil = 0;
    this.tab = 0;
    this.row = 0;
    this.status = '';
    this.dirty = true;
  }

  preload(): void {
    if (!this.textures.exists(BG)) this.load.image(BG, assetUrls.url(`backgrounds/${gameData.van.stations.dash.background}`));
    const run = this.run ?? newNightRun();
    this.run = run;
    preloadItemImages(this, run.ctx.data.items.items);
  }

  create(): void {
    const run = this.run as LiveRun;
    this.picks = { call: firstPlayableCall(run.state(), run.ctx.data), spot: gameData.explore.start.parking };
    const theme = loadTheme(gameData.theme);
    this.col = Object.fromEntries(Object.entries(view.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    this.cameras.main.roundPixels = true;
    const layer = this.add.layer();
    layer.add(this.add.image(0, 0, BG).setOrigin(0, 0));
    this.g = this.add.graphics();
    layer.add(this.g);
    this.texts = new TextPool(this, layer, camcorderConfig.osd.fonts, this.col['outline'] ?? 0);
    // The gear screen: the Area's bag over everything, with the van stash (D3).
    const bagLayer = this.add.layer();
    this.bag = new AreaBag(this, { ctx: run.ctx, run, camcorder: { world: bagLayer, hideOsd: () => undefined }, hud: { showCaption: () => undefined }, setup: null }, theme);
    this.cleanup.push(run.onChange(() => (this.dirty = true)));
    const keys = view.keys as Record<string, Action>;
    // Keys pressed while the bag is open are the bag's (Esc closes it; it must not pause the game too).
    const listener = (e: KeyboardEvent): void => {
      if (e.repeat || !keys[e.code] || this.bag?.isOpen()) return;
      e.preventDefault();
      this.presses.push(e.code);
    };
    // Back from the pause frame or the shelf: keys pressed meanwhile were theirs.
    const forget = (): void => {
      this.presses.length = 0;
      this.dirty = true;
    };
    this.events.on(Phaser.Scenes.Events.RESUME, forget);
    this.events.on(Phaser.Scenes.Events.WAKE, forget);
    this.cleanup.push(() => this.events.off(Phaser.Scenes.Events.RESUME, forget), () => this.events.off(Phaser.Scenes.Events.WAKE, forget));
    // Spec save-load Req 2.1: every Dusk records the AUTO tape first (not right after playing a tape back).
    if (!this.loaded && run.state().phase === 'dusk') {
      void recordTape('auto', run).then((why) => {
        this.autoUntil = this.time.now + 1000;
        if (why !== null) this.status = fill(L.autoFailed, { reason: why.toUpperCase() });
        this.dirty = true;
      });
    }
    window.addEventListener('keydown', listener);
    this.cleanup.push(() => window.removeEventListener('keydown', listener));
    const click = (p: Phaser.Input.Pointer): void => void this.presses.push(`click:${Math.round(p.x)},${Math.round(p.y)}`);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, click);
    this.cleanup.push(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, click));
    setDuskReader(() => this.view());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const c of this.cleanup) c();
      this.cleanup = [];
      this.presses.length = 0;
      setDuskReader(null);
      this.bag?.destroy();
      this.bag = null;
      this.texts?.destroy();
      this.texts = null;
      this.g = null;
      if (this.textures.exists(BG)) this.textures.remove(BG);
      unloadItemImages(this, run.ctx.data.items.items);
    });
  }

  update(_t: number, delta: number): void {
    if (this.run) this.run.playSeconds += delta / 1000;
    if (this.time.now < this.autoUntil + 100) this.dirty = true;
    const bag = this.bag;
    // While the bag is open its own keys and clicks act. (The keys that close it, I and Esc, are not dashboard keys, so
    // nothing needs swallowing after it closes: a quick D right after Esc still drives.)
    if (bag?.isOpen()) this.presses.length = 0;
    for (const p of this.presses) this.press(p);
    this.presses.length = 0;
    bag?.frame();
    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }
  }

  // ---- input ----

  private rows(): DuskRow[] {
    const run = this.run as LiveRun;
    return duskRows(TABS[this.tab] ?? 'calls', run.state(), run.ctx.data, this.picks, run.ctx.rng);
  }

  private press(code: string): void {
    this.dirty = true;
    if (code.startsWith('click:')) {
      const [x, y] = code.slice(6).split(',').map(Number) as [number, number];
      const t = this.tabRects.findIndex((r) => inside(r, x, y));
      if (t >= 0) return this.pickTab(t);
      const r = this.rowRects.findIndex((rr) => inside(rr, x, y));
      if (r >= 0) {
        if (r === this.row) this.act('enter');
        else this.row = r;
      }
      return;
    }
    const a = (view.keys as Record<string, Action>)[code];
    if (a) this.act(a);
  }

  private pickTab(t: number): void {
    this.tab = (t + TABS.length) % TABS.length;
    this.row = 0;
    this.status = '';
  }

  private act(a: Action): void {
    const run = this.run as LiveRun;
    const rows = this.rows();
    if (a === 'left' || a === 'right') return this.pickTab(this.tab + (a === 'left' ? -1 : 1));
    if (a === 'up') this.row = Math.max(0, this.row - 1);
    else if (a === 'down') this.row = Math.min(Math.max(0, rows.length - 1), this.row + 1);
    else if (a === 'gear') this.openGear();
    else if (a === 'drive') this.drive();
    else if (a === 'tapes') this.openShelf();
    else if (a === 'pause') openPause(this, true);
    else if (a === 'enter') {
      const row = rows[this.row];
      if (!row) return;
      const tab = TABS[this.tab];
      // An area this build can't play is still a call: a quiet night (spec night-loop); the strip says so.
      if (tab === 'calls') {
        this.picks.call = row.id;
        this.status = playableArea(run.ctx.data, row.id) ? '' : L.notYet;
      } else if (tab === 'parking') this.picks.spot = row.id;
      else if (tab === 'shop') this.status = run.send({ type: 'buy', key: row.id, qty: 1 }) ? fill(L.bought, { what: row.text.split('   ')[0] ?? row.id }) : (run.lastRefusal() ?? '');
      else if (tab === 'upgrades') this.status = run.send({ type: 'buyUpgrade', id: row.id }) ? fill(L.bought, { what: row.text.split('   ')[0] ?? row.id }) : (run.lastRefusal() ?? '');
      else if (tab === 'gear') this.openGear();
      else if (tab === 'tapes') this.openShelf();
      else if (tab === 'drive') this.drive();
    }
  }

  private openGear(): void {
    this.bag?.openWith('van');
  }

  /** The tape shelf at home (spec save-load Req 2.2): record this Dusk on a tape, or play one back. */
  private openShelf(): void {
    this.scene.launch(SHELF_SCENE, { from: DUSK_SCENE, home: true, run: this.run });
    this.scene.sleep();
  }

  private drive(): void {
    const run = this.run as LiveRun;
    const call = this.picks.call;
    if (!call) {
      this.status = L.noCall;
      return;
    }
    if (!run.send({ type: 'pickCall', areaId: call })) {
      this.status = run.lastRefusal() ?? '';
      return;
    }
    this.status = fill(L.took, { area: areaName(run.ctx.data, call) });
    this.scene.start(DRIVE_SCENE, { run, spot: this.picks.spot });
  }

  // ---- drawing ----

  private c(k: string): number {
    return this.col[k] ?? 0;
  }

  /** A masking-tape strip with marker text; returns its rect. */
  private strip(t: TextPool, g: Phaser.GameObjects.Graphics, x: number, y: number, text: string, tape: string, ink: string, minW = 0): Rect {
    const pad = view.pad;
    const w = t.text('label', 2, this.c(ink), x + pad, y + pad, text, 'left', this.c(tape));
    const rect: Rect = [x, y, Math.max(minW, w + 2 * pad), 10 + 2 * pad];
    g.fillStyle(this.c(tape), 1).fillRect(...rect);
    return rect;
  }

  private draw(): void {
    const run = this.run;
    const g = this.g;
    const t = this.texts;
    if (!run || !g || !t) return;
    g.clear();
    t.begin();
    const s = run.state();
    const data = run.ctx.data;
    // Tabs on the dash top.
    this.tabRects = [];
    let x = view.tabs.at[0] ?? 0;
    TABS.forEach((id, i) => {
      const r = this.strip(t, g, x, view.tabs.at[1] ?? 0, (L.tabs as Record<string, string>)[id] ?? id, i === this.tab ? 'tapeOn' : 'tapeDim', 'ink');
      if (i === this.tab) brackets(g, [r[0] - 3, r[1] - 3, r[2] + 6, r[3] + 6], view.arm, this.c('bracket'));
      this.tabRects.push(r);
      x += r[2] + view.tabs.gap;
    });
    // The windshield: the header and the rows.
    const B = view.board;
    const tab = TABS[this.tab] ?? 'calls';
    this.strip(t, g, B.x, B.header, fill((L.headers as Record<string, string>)[tab] ?? '', { area: areaName(data, this.picks.call) }), 'header', 'ink');
    const rows = this.rows();
    const first = Math.max(0, Math.min(this.row - B.max + 1, rows.length - B.max));
    this.rowRects = [];
    rows.slice(first, first + B.max).forEach((r, k) => {
      const i = first + k;
      const rect = this.strip(t, g, B.x, B.y + k * B.step, r.text, r.dim ? 'tapeDim' : i === this.row ? 'tapeOn' : 'tape', r.dim ? 'inkDim' : 'ink');
      if (i === this.row) brackets(g, [rect[0] - 3, rect[1] - 3, rect[2] + 6, rect[3] + 6], view.arm, this.c('bracket'));
      this.rowRects[k] = rect;
    });
    // Rows off the window can't be clicked: shift the rects to their real index.
    if (first > 0) this.rowRects = [...(Array(first).fill([0, 0, 0, 0]) as Rect[]), ...this.rowRects];
    if (this.status) this.strip(t, g, view.status[0] ?? 0, view.status[1] ?? 0, this.status.slice(0, 120), 'header', 'ink');
    // The readout strips and the scanner LCD.
    duskReadout(s, data).forEach((line, i) => this.strip(t, g, view.readout[i]?.[0] ?? 0, view.readout[i]?.[1] ?? 0, line, 'tape', 'ink'));
    const [lx, ly, lw, lh] = view.lcd as Rect;
    g.fillStyle(this.c('lcd'), 1).fillRect(lx, ly, lw, lh);
    const code = data.area.areas.find((a) => a.id === this.picks.call)?.call?.code ?? '--';
    t.text('text', 2, this.c('lcdText'), lx + 8, ly + 7, code, 'left', this.c('lcd'));
    // The AUTO tape icon, REC blinking for a second after the Dusk autosave (steady with reduce flashing).
    if (this.time.now < this.autoUntil) {
      const [ax, ay, aw, ah] = view.autoIcon as Rect;
      g.fillStyle(this.c('header'), 1).fillRect(ax, ay, aw, ah);
      g.fillStyle(this.c('ink'), 1).fillRect(ax + 2, ay + 2, aw - 4, ah - 4);
      t.text('text', 2, this.c('header'), ax + 30, ay + 12, L.auto, 'left', this.c('ink'));
      if (settings().reduceFlashing || Math.floor(this.time.now / 200) % 2 === 0) g.fillStyle(this.c('bracket'), 1).fillCircle(ax + 16, ay + ah / 2, 6);
    }
    t.end();
  }

  /** The hook's view. */
  view(): DuskView | null {
    const run = this.run;
    if (!run) return null;
    const s = run.state();
    return {
      phase: s.phase,
      night: s.night,
      tab: TABS[this.tab] ?? 'calls',
      row: this.row,
      rows: this.rows().map((r) => ({ id: r.id, text: r.text, dim: r.dim })),
      call: this.picks.call,
      spot: this.picks.spot,
      cash: s.meters.cash,
      gas: s.meters.gas,
      upgrades: [...s.upgrades],
      inventory: { ...s.inventory },
      stash: s.stash.map((p) => p.item),
      status: this.status,
      bag: this.bag?.view() ?? null,
    };
  }
}
