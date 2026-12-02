// Shared drawing helpers of the Standoff scene: theme colours by layout role, and bitmap texts at the layout's sizes.
import type Phaser from 'phaser';
import { themeColour, type Theme } from 'horror-kit';
import type { StandoffLayout } from '../data/standoff-data.ts';
import { camcorderConfig } from './sandbox-data.ts';

export type TextSize = 'small' | 'big' | 'intent';

export interface StandoffUi {
  readonly scene: Phaser.Scene;
  readonly layer: Phaser.GameObjects.Layer;
  readonly layout: StandoffLayout;
  colour(role: keyof StandoffLayout['colours']): number;
  text(size: TextSize, role: keyof StandoffLayout['colours'], x?: number, y?: number): Phaser.GameObjects.BitmapText;
}

export function standoffUi(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, theme: Theme, layout: StandoffLayout): StandoffUi {
  const colours = new Map<string, number>();
  const colour = (role: keyof StandoffLayout['colours']): number => {
    let c = colours.get(role);
    if (c === undefined) {
      c = themeColour(theme, layout.colours[role]);
      colours.set(role, c);
    }
    return c;
  };
  const fonts = camcorderConfig.osd.fonts;
  return {
    scene,
    layer,
    layout,
    colour,
    text: (size, role, x = 0, y = 0) => {
      const key = fonts[size === 'small' ? layout.fonts.small : layout.fonts.big];
      const base = (scene.cache.bitmapFont.get(key) as { data: { size: number } } | undefined)?.data.size ?? 1;
      const scale = size === 'intent' ? layout.fonts.intentScale : layout.fonts.scale;
      const t = scene.add.bitmapText(x, y, key, '', base * scale).setTint(colour(role));
      layer.add(t);
      return t;
    },
  };
}

/** Right-aligns a text at `right` (whole pixels). */
export function alignRight(t: Phaser.GameObjects.BitmapText, right: number): void {
  t.x = Math.round(right - t.width);
}
