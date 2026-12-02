// The VHS pause frame (spec menus Req 3; UI_HAUNTING "Pause"): the paused scene's last picture stays (frozen), with
// pause jitter bars, PAUSE and the two bars, and RESUME / OPTIONS / QUIT TO TITLE (confirmed: progress since the last
// tape is lost). No saving or loading here (spec save-load: home only): the frame says TAPES: HOME ONLY, or at the
// motel where the shelf is. Esc resumes.
import Phaser from 'phaser';
import { settings } from '../../save/settings.ts';
import { TITLE_SCENE } from './title.ts';
import { clicked, drawMenu, menus, mountMenu, stopGame, type MenuParts, type Rect } from './menu-draw.ts';
import { PAUSE_SCENE, type PauseInit } from './pause-open.ts';

const P = menus.pause;
type Item = 'resume' | 'options' | 'quit';
const ITEMS: Item[] = ['resume', 'options', 'quit'];

export class PauseScene extends Phaser.Scene {
  private m: MenuParts | null = null;
  private from = '';
  private home = false;
  private selected = 0;
  private status = '';
  private confirm = false;
  private rects: Rect[] = [];
  private jitter = 0;

  constructor() {
    super(PAUSE_SCENE);
  }

  init(data: PauseInit): void {
    this.from = data.from;
    this.home = data.home;
    this.selected = 0;
    this.status = '';
    this.confirm = false;
  }

  create(): void {
    this.m = mountMenu(this, () => ({ scene: PAUSE_SCENE, items: ITEMS, selected: this.selected, status: this.status || (this.home ? P.atHome : P.homeOnly) }));
  }

  update(_t: number, delta: number): void {
    const m = this.m;
    if (!m) return;
    this.jitter += delta;
    for (const p of m.presses.splice(0)) this.press(p);
    this.draw(m);
  }

  private press(p: string): void {
    const i = clicked(p, this.rects);
    if (p.startsWith('click:')) {
      if (i < 0) return;
      if (i !== this.selected) return void (this.selected = i);
      p = 'enter';
    }
    if (p === 'back') return this.resume();
    if (p === 'up' || p === 'down') {
      this.selected = (this.selected + (p === 'up' ? -1 : 1) + ITEMS.length) % ITEMS.length;
      this.confirm = false;
      this.status = '';
      return;
    }
    if (p !== 'enter') return;
    const item = ITEMS[this.selected];
    if (item === 'resume') this.resume();
    else if (item === 'options') {
      this.scene.launch('options', { from: PAUSE_SCENE });
      this.scene.sleep();
    } else if (!this.confirm) {
      this.confirm = true;
      this.status = P.confirmQuit;
    } else {
      stopGame(this, PAUSE_SCENE);
      this.scene.start(TITLE_SCENE);
    }
  }

  private resume(): void {
    this.sound.resumeAll();
    this.scene.resume(this.from);
    this.scene.stop();
  }

  private draw(m: MenuParts): void {
    m.g.clear();
    m.t.begin();
    // Pause jitter: the bars hop a pixel or two (a steady frame with reduce flashing).
    const hop = settings().reduceFlashing ? 0 : Math.floor(this.jitter / 90) % 3;
    m.g.fillStyle(m.c('pauseBar'), 1);
    for (const [x, y, w, h] of P.jitter as Rect[]) m.g.fillRect(x, y + hop, w, h);
    m.t.text('text', 4, m.c('ink'), P.at[0] ?? 0, P.at[1] ?? 0, P.title, 'center');
    for (const [x, y, w, h] of P.bars as Rect[]) m.g.fillRect(x + 40, y, w, h);
    this.rects = drawMenu(m, ITEMS.map((i) => P.items[i]), this.selected);
    m.t.text('label', 2, this.confirm ? m.c('accent') : m.c('ink'), P.homeAt[0] ?? 0, P.homeAt[1] ?? 0, this.status || (this.home ? P.atHome : P.homeOnly), 'center');
    m.t.end();
  }
}
