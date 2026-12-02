import { describe, expect, it } from 'vitest';
import { newTapeFx, staticLevel, tapeFx, type TapeFxConfig } from './vhs.ts';

const cfg: TapeFxConfig = { trackingPxPerSecond: 100, trackingAlpha: 0.5, staticAlphaByLevel: [0.1, 0.2, 0.3], burstAlpha: 0.9, burstSeconds: 0.5 };
const thresholds = [{ at: 30 }, { at: 60 }, { at: 100 }];

describe('staticLevel', () => {
  it('counts thresholds at or below the value', () => {
    expect(staticLevel(0, thresholds)).toBe(0);
    expect(staticLevel(29, thresholds)).toBe(0);
    expect(staticLevel(30, thresholds)).toBe(1);
    expect(staticLevel(100, thresholds)).toBe(3);
  });
});

describe('tapeFx', () => {
  const fx = newTapeFx();

  it('shows the steady static by level and the band in tape view only', () => {
    tapeFx(0, 'tape', 1, 0, false, 24, 720, cfg, fx);
    expect(fx).toMatchObject({ staticAlpha: 0.2, trackingVisible: true, burst: false });
    tapeFx(0, 'live', 1, 0, false, 24, 720, cfg, fx);
    expect(fx).toMatchObject({ staticAlpha: 0, trackingVisible: false });
    tapeFx(0, 'tape', 9, 0, false, 24, 720, cfg, fx);
    expect(fx.staticAlpha).toBe(0.3);
  });

  it('a burst wins in either view', () => {
    tapeFx(0, 'live', 0, 0.2, false, 24, 720, cfg, fx);
    expect(fx).toMatchObject({ burst: true, staticAlpha: 0.9 });
    tapeFx(0, 'tape', 2, 0.2, false, 24, 720, cfg, fx);
    expect(fx).toMatchObject({ burst: true, staticAlpha: 0.9 });
  });

  it('reduce flashing hides bursts and the band, the steady static stays', () => {
    tapeFx(0, 'tape', 1, 0.2, true, 24, 720, cfg, fx);
    expect(fx).toMatchObject({ burst: false, trackingVisible: false, staticAlpha: 0.2 });
  });

  it('rolls the band down and wraps it above the screen', () => {
    expect(tapeFx(0, 'tape', 0, 0, false, 24, 720, cfg, fx).trackingY).toBe(-24);
    expect(tapeFx(1, 'tape', 0, 0, false, 24, 720, cfg, fx).trackingY).toBe(76);
    expect(tapeFx(7.44, 'tape', 0, 0, false, 24, 720, cfg, fx).trackingY).toBe(-24);
    expect(tapeFx(Number.NaN, 'tape', 0, 0, false, 24, 720, cfg, fx).trackingY).toBe(-24);
  });
});
