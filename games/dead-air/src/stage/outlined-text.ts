// A bitmap text with a hard 1-px outline (four offset copies under it), as the OSD date stamp draws it. Colours are
// palette keys turned into theme colours by the caller. Hidden when empty.
import type Phaser from 'phaser';

const DIRS: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export type Align = 'left' | 'center';

export class OutlinedText {
  private readonly copies: Phaser.GameObjects.BitmapText[];
  private readonly main: Phaser.GameObjects.BitmapText;
  private text = '';

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, font: string, scale: number, colour: number, outline: number) {
    const base = (scene.cache.bitmapFont.get(font) as { data: { size: number } } | undefined)?.data.size ?? 1;
    const make = (tint: number): Phaser.GameObjects.BitmapText => scene.add.bitmapText(0, 0, font, '', base * scale).setTint(tint);
    this.copies = DIRS.map(() => make(outline));
    this.main = make(colour);
    layer.add([...this.copies, this.main]);
    this.setVisible(false);
  }

  /** Sets the text and places it: `x` is the left edge or the centre, `y` the top. Rounds to whole pixels. */
  show(text: string, x: number, y: number, align: Align = 'left'): void {
    if (text !== this.text) {
      this.text = text;
      this.main.setText(text);
      for (const c of this.copies) c.setText(text);
    }
    const left = Math.round(align === 'center' ? x - this.main.width / 2 : x);
    const top = Math.round(y);
    this.main.setPosition(left, top);
    this.copies.forEach((c, i) => {
      const [dx, dy] = DIRS[i] ?? [0, 0];
      c.setPosition(left + dx, top + dy);
    });
    this.setVisible(text.length > 0);
  }

  hide(): void {
    this.setVisible(false);
  }

  visible(): boolean {
    return this.main.visible;
  }

  value(): string {
    return this.main.visible ? this.text : '';
  }

  height(): number {
    return this.main.height;
  }

  width(): number {
    return this.main.width;
  }

  destroy(): void {
    for (const c of this.copies) c.destroy();
    this.main.destroy();
  }

  private setVisible(v: boolean): void {
    this.main.setVisible(v);
    for (const c of this.copies) c.setVisible(v);
  }
}
