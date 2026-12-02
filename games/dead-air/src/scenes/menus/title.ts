// The VCR title screen (spec menus Req 1): the tower's lobby in the dark behind the viewfinder, REC and the date
// stamp, NIGHT STRINGER, the tagline, the dispatcher's call typing itself out (the human, 12 Nov 2026: "a horror menu
// that describes the game while keeping it mysterious": now and then the lights die and one line says something
// else), and the menu: CONTINUE (the newest unfinished tape, spec save-load Req 3.1), NEW RUN (confirmed when a tape
// exists), LOAD TAPE (the shelf), OPTIONS. Keyboard (arrows, Enter) and mouse (click a row).
import Phaser from 'phaser';
import pkg from '../../../package.json';
import { continueSlot, playTape, readShelf, saveStore } from '../../save/tapes.ts';
import { DUSK_SCENE } from '../dusk.ts';
import gameData from '../../../data/game.json';
import { newNightRun } from '../night-run.ts';
import { TOWER } from '../tower.ts';
import { clicked, corners, drawMenu, menus, mountMenu, stopGame, type MenuParts, type Rect } from './menu-draw.ts';
import { fill } from '../sale-draw.ts';

export const TITLE_SCENE = 'title';
const T = menus.title;
type Item = 'continue' | 'new' | 'load' | 'options';

export class TitleScene extends Phaser.Scene {
  private m: MenuParts | null = null;
  private items: Item[] = ['new', 'load', 'options'];
  private selected = 0;
  private status = '';
  private confirm = false;
  private continueNight: number | null = null;
  private rects: Rect[] = [];
  private blink = 0;
  /** Seconds since the title came up (the call types itself out). */
  private age = 0;

  constructor() {
    super(TITLE_SCENE);
  }

  create(): void {
    this.selected = 0;
    this.age = 0;
    this.status = saveStore() ? '' : T.saveOff;
    this.confirm = false;
    this.m = mountMenu(this, () => ({ scene: TITLE_SCENE, items: this.items, selected: this.selected, status: this.status }), T.background.replace(/\.png$/, ''));
    void this.refresh();
    const wake = (): void => void this.refresh();
    this.events.on(Phaser.Scenes.Events.WAKE, wake);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.WAKE, wake));
  }

  /** Reads the shelf: CONTINUE shows when an unfinished tape exists. */
  private async refresh(): Promise<void> {
    const slot = await continueSlot();
    const shelf = slot ? await readShelf() : [];
    this.continueNight = shelf.find((t) => t.slot === slot)?.label?.night ?? null;
    this.items = slot ? ['continue', 'new', 'load', 'options'] : ['new', 'load', 'options'];
    this.selected = 0;
  }

  update(_t: number, delta: number): void {
    const m = this.m;
    if (!m) return;
    this.blink += delta;
    this.age += delta / 1000;
    for (const p of m.presses.splice(0)) this.press(p);
    this.draw(m);
  }

  private press(p: string): void {
    const i = clicked(p, this.rects);
    if (p.startsWith('click:')) {
      if (i < 0) return;
      if (i !== this.selected) {
        this.selected = i;
        this.confirm = false;
        return;
      }
      p = 'enter';
    }
    if (p === 'up' || p === 'down') {
      this.selected = (this.selected + (p === 'up' ? -1 : 1) + this.items.length) % this.items.length;
      this.confirm = false;
    } else if (p === 'enter') void this.pick(this.items[this.selected] ?? 'new');
  }

  private async pick(item: Item): Promise<void> {
    if (item === 'continue') {
      const slot = await continueSlot();
      const got = slot ? await playTape(slot) : { error: 'no tape' };
      if ('run' in got) return this.play({ run: got.run, loaded: true });
      this.status = got.error.toUpperCase();
    } else if (item === 'new') {
      if (this.items.includes('continue') && !this.confirm) {
        this.confirm = true;
        this.status = T.confirmNew;
        return;
      }
      this.play({ run: null });
    } else if (item === 'load') {
      this.scene.launch('shelf', { from: TITLE_SCENE, home: false, run: null });
      this.scene.sleep();
    } else {
      this.scene.launch('options', { from: TITLE_SCENE });
      this.scene.sleep();
    }
  }

  private play(init: { run?: unknown; loaded?: boolean }): void {
    stopGame(this, TITLE_SCENE);
    // Spec tower: a new game answers the call at the tower and starts in its lobby (no dusk, no drive).
    if (!init.run) {
      const s = TOWER.start;
      const run = newNightRun([...(gameData.explore.start.buy ?? []).map((b) => ({ type: 'buy' as const, ...b })), { type: 'pickCall', areaId: s.call }, { type: 'debugJump', phase: 'park' }, { type: 'park', spotId: s.parking }]);
      this.scene.start('area', { run });
      return;
    }
    this.scene.start(DUSK_SCENE, init);
  }

  private draw(m: MenuParts): void {
    m.g.clear();
    m.t.begin();
    const C = T.call;
    // The lobby, darker; and now and then the lights die altogether.
    const phase = this.age % C.darkEvery;
    const dark = this.age > 2 && phase < C.darkSeconds;
    m.g.fillStyle(m.c('screen'), dark ? 1 : T.shade).fillRect(0, 0, 1280, 720);
    corners(m);
    const [rx, ry] = T.rec;
    if (Math.floor(this.blink / 500) % 2 === 0) m.g.fillStyle(m.c('rec'), 1).fillCircle((rx ?? 0) - 10, (ry ?? 0) + 7, 5);
    m.t.text('text', 2, m.c('ink'), rx ?? 0, ry ?? 0, 'REC');
    m.t.text('text', T.nameScale, m.c('ink'), T.nameAt[0] ?? 0, T.nameAt[1] ?? 0, T.name, 'center');
    const [lx, ly, lw, lh] = T.rule as Rect;
    m.g.fillStyle(m.c('rule'), 1).fillRect(lx, ly, lw, lh);
    m.t.text('text', 2, m.c('accent'), T.taglineAt[0] ?? 0, T.taglineAt[1] ?? 0, T.tagline, 'center');
    // The call, typed out a letter at a time; in the dark one line lies.
    let left = Math.floor(this.age * C.charsPerSecond);
    C.lines.forEach((line, i) => {
      if (left <= 0) return;
      const said = dark && i === C.lie[0] ? String(C.lie[1]) : line.slice(0, left);
      left -= line.length + 6;
      m.t.text('label', 2, dark && i === C.lie[0] ? m.c('accent') : i === C.lines.length - 1 ? m.c('accent') : m.c('dim'), C.at[0] ?? 0, (C.at[1] ?? 0) + i * C.step, said, 'center');
    });
    m.t.text('label', 2, m.c('ink'), 1100, 650, C.stamp);
    const labels = this.items.map((i) => fill((T.items as Record<string, string>)[i] ?? i, { night: this.continueNight ?? '' }));
    this.rects = drawMenu(m, labels, this.selected, T.menuY);
    if (this.status) m.t.text('label', 2, m.c('accent'), menus.menu.status[0] ?? 0, menus.menu.status[1] ?? 0, this.status, 'center');
    m.t.text('label', 2, m.c('dim'), T.footerAt[0] ?? 0, T.footerAt[1] ?? 0, T.footer);
    m.t.text('label', 2, m.c('dim'), T.placeAt[0] ?? 0, T.placeAt[1] ?? 0, fill(T.place, { version: pkg.version }));
    m.t.end();
  }
}
