// What every menu screen shares (spec menus Req 6): the keys from data, the click and key queue, the VCR menu list
// (the picked row on red with a play mark and viewfinder brackets), the viewfinder corners, and the menu hook reader.
import Phaser from 'phaser';
import { themeColour } from 'horror-kit';
import gameData from '../../../data/game.json';
import { setMenuReader, type MenuView } from '../../dev/test-hook.ts';
import { loadTheme } from '../../stage/theme.ts';
import { brackets, inside, TextPool } from '../sale-draw.ts';
import { camcorderConfig } from '../sandbox-data.ts';

export const menus = gameData.menusView;
export type MenuAction = 'up' | 'down' | 'left' | 'right' | 'enter' | 'back' | 'record' | 'backup';
export type Rect = [number, number, number, number];

/** The parts a menu scene builds in create(); `cleanup` runs on shutdown. */
export interface MenuParts {
  g: Phaser.GameObjects.Graphics;
  t: TextPool;
  c: (key: string) => number;
  /** Presses since the last frame: actions, or `click:<x>,<y>`. */
  presses: string[];
}

export function mountMenu(scene: Phaser.Scene, view: () => MenuView | null, background?: string): MenuParts {
  const theme = loadTheme(gameData.theme);
  const col = Object.fromEntries(Object.entries(menus.colours).map(([k, v]) => [k, themeColour(theme, v)]));
  const c = (k: string): number => col[k] ?? 0;
  scene.cameras.main.roundPixels = true;
  const layer = scene.add.layer();
  if (background) layer.add(scene.add.image(0, 0, background).setOrigin(0, 0));
  const g = scene.add.graphics();
  layer.add(g);
  const t = new TextPool(scene, layer, camcorderConfig.osd.fonts, c('outline'));
  const presses: string[] = [];
  const keys = menus.keys as Record<string, MenuAction>;
  const onKey = (e: KeyboardEvent): void => {
    const a = keys[e.code];
    if (!a || e.repeat) return;
    e.preventDefault();
    presses.push(a);
  };
  const onClick = (p: Phaser.Input.Pointer): void => void presses.push(`click:${Math.round(p.x)},${Math.round(p.y)}`);
  window.addEventListener('keydown', onKey);
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, onClick);
  setMenuReader(view);
  // A scene that sleeps under another menu must not act on what that menu read; awake, it is the menu again.
  const wake = (): void => {
    presses.length = 0;
    setMenuReader(view);
  };
  scene.events.on(Phaser.Scenes.Events.WAKE, wake);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.WAKE, wake);
    window.removeEventListener('keydown', onKey);
    scene.input.off(Phaser.Input.Events.POINTER_DOWN, onClick);
    setMenuReader(null);
    t.destroy();
  });
  return { g, t, c, presses };
}

/** The VCR menu list; returns the row rects (for clicks). */
export function drawMenu(m: MenuParts, labels: readonly string[], selected: number, y0: number = menus.menu.y): Rect[] {
  const M = menus.menu;
  return labels.map((label, i) => {
    const rect: Rect = [M.x, y0 + i * M.step, M.w, M.h];
    const on = i === selected;
    if (on) {
      m.g.fillStyle(m.c('on'), 1).fillRect(...rect);
      m.g.fillStyle(m.c('onText'), 1).fillTriangle(rect[0] + 10, rect[1] + 8, rect[0] + 10, rect[1] + 22, rect[0] + 22, rect[1] + 15);
      brackets(m.g, [rect[0] - 4, rect[1] - 4, rect[2] + 8, rect[3] + 8], 8, m.c('bracket'));
    }
    m.t.text('text', 2, on ? m.c('onText') : m.c('ink'), rect[0] + rect[2] / 2, rect[1] + 8, label, 'center', on ? m.c('on') : m.c('outline'));
    return rect;
  });
}

/** The viewfinder corners around the picture. */
export function corners(m: MenuParts): void {
  const [x, y, w, h] = menus.corners as Rect;
  const a = menus.arm;
  m.g.fillStyle(m.c('ink'), 1);
  for (const [cx, cy, sx, sy] of [
    [x, y, 1, 1],
    [x + w, y, -1, 1],
    [x, y + h, 1, -1],
    [x + w, y + h, -1, -1],
  ] as const) {
    m.g.fillRect(sx > 0 ? cx : cx - a, cy, a, 2).fillRect(cx, sy > 0 ? cy : cy - a, 2, a);
  }
}

/** The row under a click, or -1. */
export function clicked(press: string, rects: readonly Rect[]): number {
  if (!press.startsWith('click:')) return -1;
  const [x, y] = press.slice(6).split(',').map(Number) as [number, number];
  return rects.findIndex((r) => inside(r, x, y));
}

/** Every scene that plays a night: Quit to title stops them all. */
export const GAME_SCENES = ['area', 'sale', 'fight', 'standoff', 'dusk', 'drive', 'shelf', 'options', 'pause'];

/** Stops every game scene but `except`, and the sound. */
export function stopGame(scene: Phaser.Scene, except: string): void {
  for (const key of GAME_SCENES) {
    if (key === except) continue;
    const s = scene.scene.get(key);
    if (s && (s.sys.isActive() || s.sys.isPaused() || s.sys.isSleeping())) scene.scene.stop(key);
  }
  scene.sound.stopAll();
}
