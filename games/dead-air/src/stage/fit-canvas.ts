// Places the 1280x720 canvas in the window with the kit fitScale (design §4.4).
// Phaser runs in Scale.NONE: it keeps the canvas at the logical size and sets its CSS size to base × zoom when the zoom
// changes (ScaleManager.updateScale, 4.2.1); refresh() also updates the canvas bounds used for pointer input.
import type Phaser from 'phaser';
import { fitScale, otherScaleMode, type Fit, type ScaleMode } from 'horror-kit';

export interface Stage {
  fit(): Fit;
  mode(): ScaleMode;
  setMode(mode: ScaleMode): Fit;
  toggleMode(): Fit;
  dispose(): void;
}

export function currentFit(baseW: number, baseH: number, mode: ScaleMode): Fit {
  return fitScale(window.innerWidth, window.innerHeight, window.devicePixelRatio, baseW, baseH, mode);
}

export function createStage(game: Phaser.Game, host: HTMLElement, baseW: number, baseH: number, initialMode: ScaleMode): Stage {
  let mode = initialMode;
  let last = currentFit(baseW, baseH, mode);
  let media: MediaQueryList | null = null;

  const apply = (): Fit => {
    last = currentFit(baseW, baseH, mode);
    const s = host.style;
    s.left = `${last.cssLeft}px`;
    s.top = `${last.cssTop}px`;
    s.width = `${last.cssWidth}px`;
    s.height = `${last.cssHeight}px`;
    const pixelated = last.deviceScale >= 1;
    host.classList.toggle('pixelated', pixelated);
    host.classList.toggle('smooth', !pixelated);
    game.scale.setZoom(baseW > 0 ? last.cssWidth / baseW : 1);
    return last;
  };

  // A DPR change (moving the window to another screen, browser zoom) doesn't always fire `resize`.
  const watchDpr = (): void => {
    media?.removeEventListener('change', onDpr);
    media = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    media.addEventListener('change', onDpr);
  };
  function onDpr(): void {
    apply();
    watchDpr();
  }
  const onResize = (): void => {
    apply();
  };

  window.addEventListener('resize', onResize);
  watchDpr();
  apply();

  return {
    fit: () => last,
    mode: () => mode,
    setMode(next) {
      mode = next;
      return apply();
    },
    toggleMode() {
      mode = otherScaleMode(mode);
      return apply();
    },
    dispose() {
      window.removeEventListener('resize', onResize);
      media?.removeEventListener('change', onDpr);
      media = null;
    },
  };
}
