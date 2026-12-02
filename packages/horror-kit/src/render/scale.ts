// Fit a fixed logical canvas into a viewport, in device pixels.
// `integer`: the largest whole-number scale (1 art px = n×n device px); below 1× it falls back to a fractional fit.
// `fill`: the largest fractional scale. Both keep the aspect ratio, never crop, never stretch, and centre on whole device pixels.

export type ScaleMode = 'integer' | 'fill';

export interface Fit {
  mode: ScaleMode;
  /** Device pixels per logical pixel. */
  deviceScale: number;
  /** `deviceScale` is a whole number of 1 or more. */
  integer: boolean;
  /** Canvas size in CSS pixels. */
  cssWidth: number;
  cssHeight: number;
  /** Canvas offset inside the viewport, in CSS pixels. */
  cssLeft: number;
  cssTop: number;
}

export const SCALE_MODES: readonly ScaleMode[] = ['integer', 'fill'];

export function otherScaleMode(mode: ScaleMode): ScaleMode {
  return mode === 'integer' ? 'fill' : 'integer';
}

function devicePixels(css: number, dpr: number): number {
  const value = Math.floor(css * dpr);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function fitScale(viewCssW: number, viewCssH: number, dpr: number, baseW: number, baseH: number, mode: ScaleMode): Fit {
  const ratio = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  const devW = devicePixels(viewCssW, ratio);
  const devH = devicePixels(viewCssH, ratio);
  const s = baseW > 0 && baseH > 0 ? Math.min(devW / baseW, devH / baseH) : 0;
  const n = Math.floor(s);

  let deviceScale: number;
  let outW: number;
  let outH: number;
  if (mode === 'integer' && n >= 1) {
    deviceScale = n;
    outW = baseW * n;
    outH = baseH * n;
  } else {
    deviceScale = s;
    outW = Math.min(devW, Math.floor(baseW * s));
    outH = Math.min(devH, Math.floor(baseH * s));
  }

  const leftDev = Math.floor((devW - outW) / 2);
  const topDev = Math.floor((devH - outH) / 2);
  return {
    mode,
    deviceScale,
    integer: Number.isInteger(deviceScale) && deviceScale >= 1,
    cssWidth: outW / ratio,
    cssHeight: outH / ratio,
    cssLeft: leftDev / ratio,
    cssTop: topDev / ratio,
  };
}
