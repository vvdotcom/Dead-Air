// The Phaser config: 1280x720 logical canvas, pixel art, the canvas size and zoom set by fit-canvas.ts.
import Phaser from 'phaser';

export interface GameConfigOptions {
  width: number;
  height: number;
  /** 0xRRGGBB, the canvas clear colour (game.json boot.background in the theme). */
  background: number;
  parent: HTMLElement;
  /** CSS pixels per logical pixel. */
  zoom: number;
  scenes: Phaser.Types.Scenes.SceneType[];
}

export function buildGameConfig(o: GameConfigOptions): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.WEBGL,
    backgroundColor: o.background,
    // pixelArt already implies the next three (Phaser 4 Pixel Art Guide); set anyway so the config reads as the rule.
    pixelArt: true,
    antialias: false,
    antialiasGL: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.NONE,
      width: o.width,
      height: o.height,
      zoom: o.zoom,
      parent: o.parent,
      autoCenter: Phaser.Scale.NO_CENTER,
      expandParent: false,
    },
    scene: o.scenes,
  };
}
