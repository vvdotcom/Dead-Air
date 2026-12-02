// Options (spec menus Req 4, save-load Req 7): volumes (steps of `volumeStep`), subtitles, reduce flashing, screen
// shake, pause when unfocused; every change is saved at once (SettingsStore). Over the title or the pause frame.
import Phaser from 'phaser';
import { changeSettings, settings, type GameSettings } from '../../save/settings.ts';
import { fill } from '../sale-draw.ts';
import { clicked, drawMenu, menus, mountMenu, type MenuParts, type Rect } from './menu-draw.ts';

export const OPTIONS_SCENE = 'options';
const O = menus.options;
type Row = keyof typeof O.rows;
const ROWS: Row[] = ['master', 'music', 'ambience', 'sfx', 'subtitles', 'reduceFlashing', 'screenShake', 'pauseWhenUnfocused', 'back'];
const VOLUMES = new Set<Row>(['master', 'music', 'ambience', 'sfx']);

export class OptionsScene extends Phaser.Scene {
  private m: MenuParts | null = null;
  private from = '';
  private selected = 0;
  private rects: Rect[] = [];

  constructor() {
    super(OPTIONS_SCENE);
  }

  init(data: { from: string }): void {
    this.from = data.from;
    this.selected = 0;
  }

  create(): void {
    this.m = mountMenu(this, () => ({ scene: OPTIONS_SCENE, items: ROWS.map((r) => this.label(r)), selected: this.selected, status: '', settings: settings() }));
  }

  update(): void {
    const m = this.m;
    if (!m) return;
    for (const p of m.presses.splice(0)) this.press(p);
    this.draw(m);
  }

  private label(r: Row): string {
    const s = settings();
    const v = VOLUMES.has(r) ? String(Math.round((s.volume[r as keyof GameSettings['volume']] ?? 0) * 100)) : r === 'back' ? '' : (s[r as 'subtitles'] ? O.on : O.off);
    return fill(O.rows[r], { v });
  }

  private press(p: string): void {
    const i = clicked(p, this.rects);
    if (p.startsWith('click:')) {
      if (i < 0) return;
      this.selected = i;
      p = 'right';
    }
    if (p === 'back') return this.back();
    if (p === 'up' || p === 'down') {
      this.selected = (this.selected + (p === 'up' ? -1 : 1) + ROWS.length) % ROWS.length;
      return;
    }
    const row = ROWS[this.selected] ?? 'back';
    if (row === 'back') {
      if (p === 'enter' || p === 'right') this.back();
      return;
    }
    if (p !== 'left' && p !== 'right' && p !== 'enter') return;
    const s: GameSettings = JSON.parse(JSON.stringify(settings())) as GameSettings;
    if (VOLUMES.has(row)) {
      const k = row as keyof GameSettings['volume'];
      const step = (O.volumeStep / 100) * (p === 'left' ? -1 : 1);
      s.volume[k] = Math.round(Math.max(0, Math.min(1, s.volume[k] + step)) * 100) / 100;
    } else {
      const k = row as 'subtitles' | 'reduceFlashing' | 'screenShake' | 'pauseWhenUnfocused';
      s[k] = !s[k];
    }
    void changeSettings(s);
  }

  private back(): void {
    this.scene.stop();
    this.scene.wake(this.from);
  }

  private draw(m: MenuParts): void {
    m.g.clear();
    m.g.fillStyle(m.c('screen'), 1).fillRect(0, 0, this.scale.width, this.scale.height);
    m.t.begin();
    m.t.text('text', 4, m.c('ink'), O.at[0] ?? 0, O.at[1] ?? 0, O.title, 'center');
    this.rects = drawMenu(m, ROWS.map((r) => this.label(r)), this.selected, 200);
    m.t.text('label', 2, m.c('dim'), O.keysAt[0] ?? 0, O.keysAt[1] ?? 0, O.keys, 'center');
    m.t.end();
  }
}
