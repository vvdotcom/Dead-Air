// Drawing helpers for the Sale scene (spec slice-check D4): a pool of outlined OSD texts reused every redraw, the
// viewfinder corner brackets, money and minutes as the tape index writes them.
import type Phaser from 'phaser';
import { OutlinedText, type Align } from '../stage/outlined-text.ts';

export type Font = 'label' | 'text';

/** Outlined texts by font, scale and colour; `begin` before a redraw, `end` hides what wasn't used. */
export class TextPool {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly fonts: Record<Font, string>;
  private readonly outline: number;
  private readonly pools = new Map<string, { items: OutlinedText[]; at: number }>();

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, fonts: Record<Font, string>, outline: number) {
    this.scene = scene;
    this.layer = layer;
    this.fonts = fonts;
    this.outline = outline;
  }

  begin(): void {
    for (const p of this.pools.values()) p.at = 0;
  }

  /** Shows one text; returns its width in px. `outline` defaults to the pool's (text on tape uses the tape's colour). */
  text(font: Font, scale: number, colour: number, x: number, y: number, s: string, align: Align = 'left', outline = this.outline): number {
    const key = `${font}|${scale}|${colour}|${outline}`;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = { items: [], at: 0 };
      this.pools.set(key, pool);
    }
    let t = pool.items[pool.at];
    if (!t) {
      t = new OutlinedText(this.scene, this.layer, this.fonts[font], scale, colour, outline);
      pool.items.push(t);
    }
    pool.at++;
    t.show(s.toUpperCase(), x, y, align);
    return t.width();
  }

  end(): void {
    for (const p of this.pools.values()) for (let i = p.at; i < p.items.length; i++) p.items[i]?.hide();
  }

  destroy(): void {
    for (const p of this.pools.values()) for (const t of p.items) t.destroy();
    this.pools.clear();
  }
}

/** Viewfinder corner brackets around a rect: the focus (docs/UI_HAUNTING.md). */
export function brackets(g: Phaser.GameObjects.Graphics, r: readonly [number, number, number, number], arm: number, colour: number): void {
  const [x, y, w, h] = r;
  g.fillStyle(colour, 1);
  g.fillRect(x, y, arm, 2).fillRect(x, y, 2, arm);
  g.fillRect(x + w - arm, y, arm, 2).fillRect(x + w - 2, y, 2, arm);
  g.fillRect(x, y + h - 2, arm, 2).fillRect(x, y + h - arm, 2, arm);
  g.fillRect(x + w - arm, y + h - 2, arm, 2).fillRect(x + w - 2, y + h - arm, 2, arm);
}

/** `$375` or `$62.50` from whole cents. */
export function dollars(cents: number): string {
  const d = cents / 100;
  return `$${Number.isInteger(d) ? d : d.toFixed(2)}`;
}

/** Static to at most one decimal (the kit adds per-minute rates, so the sums are not whole). */
export function staticText(n: number): string {
  return String(Math.round(n * 10) / 10);
}

/** Minutes to at most two decimals. */
export function minutesText(m: number): string {
  return String(Math.round(m * 100) / 100);
}

/** Fills `{name}` slots. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));
}

/** Splits text into lines of at most `width` characters, at spaces. */
export function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export const inside = (r: readonly number[], x: number, y: number): boolean => x >= (r[0] ?? 0) && y >= (r[1] ?? 0) && x < (r[0] ?? 0) + (r[2] ?? 0) && y < (r[1] ?? 0) + (r[3] ?? 0);
