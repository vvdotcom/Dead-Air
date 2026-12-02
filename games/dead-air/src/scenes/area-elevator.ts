// The elevator panel (spec tower; the human, 11 Nov 2026: "you can take the elevator to floors you cleared, up to the
// uncleared floor"). E at the panel in the car opens fifty buttons: the cleared floors and the first one not cleared
// are lit, everything above is dark (more floors: future content). Arrows pick, Enter goes (the area takes the exit),
// Esc closes. Drawn on the camcorder's overlay layer.
import type Phaser from 'phaser';
import { themeColour, type Theme } from 'horror-kit';
import { camcorderConfig } from './sandbox-data.ts';
import { TextPool } from './sale-draw.ts';
import type { PressAction } from './area-keys.ts';
import { buttonState, FLOORS, TOWER, type ButtonState } from './tower.ts';
import type { AreaParts } from './area.ts';

const P = TOWER.elevator.panel;
const L = TOWER.labels;

export class AreaElevator {
  private readonly parts: AreaParts;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly texts: TextPool;
  private readonly col: Record<string, number>;
  private openNow = false;
  private pick = 1;
  /** The floor the car came from (YOU ARE HERE). */
  from: string | null = FLOORS[0]?.room ?? null;
  /** Called with the floor's room when Enter picks a lit floor. */
  onGo: (room: string) => void = () => undefined;

  constructor(scene: Phaser.Scene, parts: AreaParts, theme: Theme) {
    this.parts = parts;
    this.col = Object.fromEntries(Object.entries(TOWER.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    this.g = scene.add.graphics();
    parts.camcorder.overlay.add(this.g);
    this.texts = new TextPool(scene, parts.camcorder.overlay, camcorderConfig.osd.fonts, this.c('outline'));
    this.draw();
  }

  private c(k: string): number {
    return this.col[k] ?? 0;
  }

  isOpen(): boolean {
    return this.openNow;
  }

  open(): void {
    this.openNow = true;
    const here = FLOORS.find((f) => f.room === this.from)?.n ?? 1;
    // Start on the next floor up if it is lit, else where you are.
    this.pick = this.lit(here + 1) ? here + 1 : here;
    this.draw();
  }

  close(): void {
    this.openNow = false;
    this.draw();
  }

  private state(n: number): ButtonState {
    const { run, setup } = this.parts;
    return buttonState(n, this.from, run.state(), run.ctx.data, setup.area.id);
  }

  private lit(n: number): boolean {
    return n >= 1 && n <= TOWER.elevator.buttons && this.state(n) !== 'dark';
  }

  /** A press while the panel is open; true when it was the panel's. */
  press(p: PressAction): boolean {
    if (!this.openNow) return false;
    const move = (d: number): void => {
      const n = this.pick + d;
      if (n >= 1 && n <= TOWER.elevator.buttons) this.pick = n;
    };
    const go = (): boolean => {
      const f = FLOORS.find((x) => x.n === this.pick);
      if (!f || !this.lit(this.pick) || f.room === this.from) return false;
      this.close();
      this.onGo(f.room);
      return true;
    };
    if (p === 'close') this.close();
    else if (p === 'up') move(1);
    else if (p === 'down') move(-1);
    else if (p.startsWith('item')) {
      this.pick = Number(p.slice(4));
      if (go()) return true;
    } else if ((p === 'interact' || p === 'endNight') && go()) return true;
    this.draw();
    return true;
  }

  /** Redraws the panel (or clears it when closed). */
  draw(): void {
    const g = this.g;
    const t = this.texts;
    g.clear();
    t.begin();
    if (this.openNow) {
      const [x, y, w, h] = P.rect as [number, number, number, number];
      g.fillStyle(this.c('shade'), 0.6).fillRect(0, 0, 1280, 720);
      g.fillStyle(this.c('edge'), 1).fillRect(x - 4, y - 4, w + 8, h + 8);
      g.fillStyle(this.c('panel'), 1).fillRect(x, y, w, h);
      t.text('label', 2, this.c('text'), x + w / 2, y + 16, L.title, 'center');
      const [bw, bh] = P.button as [number, number];
      const [gx, gy] = P.gap as [number, number];
      const cols = P.cols;
      const rows = Math.ceil(TOWER.elevator.buttons / cols);
      const left = x + (w - cols * bw - (cols - 1) * gx) / 2;
      const bottom = y + P.top + (rows - 1) * (bh + gy);
      for (let n = 1; n <= TOWER.elevator.buttons; n++) {
        const i = n - 1;
        const bx = left + (i % cols) * (bw + gx);
        const by = bottom - Math.floor(i / cols) * (bh + gy);
        const s = this.state(n);
        const fill = s === 'dark' ? this.c('dark') : s === 'here' ? this.c('cleared') : s === 'cleared' ? this.c('cleared') : this.c('lit');
        if (n === this.pick) g.fillStyle(this.c('pick'), 1).fillRect(bx - 3, by - 3, bw + 6, bh + 6);
        g.fillStyle(fill, 1).fillRect(bx, by, bw, bh);
        t.text('label', 2, s === 'dark' ? this.c('dim') : this.c('ink'), bx + bw / 2, by + bh / 2 - 7, String(n), 'center', s === 'dark' ? this.c('outline') : fill);
      }
      const s = this.state(this.pick);
      const word = s === 'dark' ? L.dark : s === 'here' ? L.here : s === 'cleared' ? L.cleared : L.next;
      t.text('label', 2, s === 'dark' ? this.c('dim') : this.c('text'), x + w / 2, y + h - 52, `${this.pick}  ${word}`, 'center');
      t.text('label', 1, this.c('dim'), x + w / 2, y + h - 22, L.hint, 'center');
    }
    t.end();
  }

  destroy(): void {
    this.g.destroy();
    this.texts.destroy();
  }
}
