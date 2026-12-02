import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fitScale, otherScaleMode, SCALE_MODES, type Fit, type ScaleMode } from './scale.ts';

const W = 1280;
const H = 720;

function fit(cssW: number, cssH: number, dpr: number, mode: ScaleMode = 'integer'): Fit {
  return fitScale(cssW, cssH, dpr, W, H, mode);
}

describe('fitScale, integer mode', () => {
  it('1280x720 at DPR 1 is 1x with no letterbox', () => {
    expect(fit(1280, 720, 1)).toEqual({
      mode: 'integer',
      deviceScale: 1,
      integer: true,
      cssWidth: 1280,
      cssHeight: 720,
      cssLeft: 0,
      cssTop: 0,
    });
  });

  it('1920x1080 at DPR 1 is 1x, centred with 320/180 bars', () => {
    expect(fit(1920, 1080, 1)).toMatchObject({ deviceScale: 1, integer: true, cssWidth: 1280, cssHeight: 720, cssLeft: 320, cssTop: 180 });
  });

  it('2560x1440 at DPR 1 is 2x', () => {
    expect(fit(2560, 1440, 1)).toMatchObject({ deviceScale: 2, integer: true, cssWidth: 2560, cssHeight: 1440, cssLeft: 0, cssTop: 0 });
  });

  it('3840x2160 at DPR 1 is 3x', () => {
    expect(fit(3840, 2160, 1)).toMatchObject({ deviceScale: 3, integer: true, cssWidth: 3840, cssHeight: 2160 });
  });

  it('1280x720 CSS at DPR 2 is device scale 2 at CSS size 1280x720', () => {
    expect(fit(1280, 720, 2)).toMatchObject({ deviceScale: 2, integer: true, cssWidth: 1280, cssHeight: 720, cssLeft: 0, cssTop: 0 });
  });

  it('1536x730 at DPR 1.25 is device 1920x912, scale 1, CSS 1024x576', () => {
    const f = fit(1536, 730, 1.25);
    expect(f).toMatchObject({ deviceScale: 1, integer: true, cssWidth: 1024, cssHeight: 576 });
    // Offsets are whole device pixels: (1920 - 1280) / 2 = 320, floor((912 - 720) / 2) = 96.
    expect(f.cssLeft * 1.25).toBe(320);
    expect(f.cssTop * 1.25).toBe(96);
  });

  it('1366x657 at DPR 1 is a fractional fit (about 0.9125)', () => {
    const f = fit(1366, 657, 1);
    expect(f.integer).toBe(false);
    expect(f.deviceScale).toBeCloseTo(657 / 720, 10);
    expect(f.cssHeight).toBe(657);
    expect(f.cssWidth).toBe(Math.floor(1280 * (657 / 720)));
  });

  it('a zero-size viewport gives scale 0 and no NaN', () => {
    const f = fit(0, 0, 1);
    expect(f.deviceScale).toBe(0);
    expect(f.integer).toBe(false);
    for (const v of [f.cssWidth, f.cssHeight, f.cssLeft, f.cssTop]) expect(Number.isNaN(v)).toBe(false);
  });

  it('treats a bad DPR as 1', () => {
    expect(fit(1280, 720, Number.NaN)).toMatchObject({ deviceScale: 1, cssWidth: 1280 });
    expect(fit(1280, 720, 0)).toMatchObject({ deviceScale: 1, cssWidth: 1280 });
  });
});

describe('fitScale, fill mode', () => {
  it('1920x1080 at DPR 1 is 1.5x with no letterbox', () => {
    expect(fit(1920, 1080, 1, 'fill')).toEqual({
      mode: 'fill',
      deviceScale: 1.5,
      integer: false,
      cssWidth: 1920,
      cssHeight: 1080,
      cssLeft: 0,
      cssTop: 0,
    });
  });

  it('1536x864 at DPR 1.25 is device 1920x1080, scale 1.5', () => {
    const f = fit(1536, 864, 1.25, 'fill');
    expect(f.deviceScale).toBe(1.5);
    expect(f.cssWidth * 1.25).toBe(1920);
    expect(f.cssHeight * 1.25).toBe(1080);
  });

  it('letterboxes only the short side', () => {
    const f = fit(2000, 1080, 1, 'fill');
    expect(f.cssHeight).toBe(1080);
    expect(f.cssTop).toBe(0);
    expect(f.cssLeft).toBe(40);
  });

  it('is the same as integer mode at a whole-number fit', () => {
    expect({ ...fit(2560, 1440, 1, 'fill'), mode: 'integer' }).toEqual(fit(2560, 1440, 1, 'integer'));
  });
});

describe('otherScaleMode', () => {
  it('switches between the two modes', () => {
    expect(otherScaleMode('integer')).toBe('fill');
    expect(otherScaleMode('fill')).toBe('integer');
  });
});

describe('fitScale properties', () => {
  const viewport = fc.record({
    w: fc.integer({ min: 1, max: 7680 }),
    h: fc.integer({ min: 1, max: 4320 }),
    dpr: fc.double({ min: 0.5, max: 4, noNaN: true }),
  });

  for (const mode of SCALE_MODES) {
    it(`${mode}: fits inside the viewport and is centred to within one device pixel`, () => {
      fc.assert(
        fc.property(viewport, ({ w, h, dpr }) => {
          const f = fit(w, h, dpr, mode);
          const devW = Math.floor(w * dpr);
          const devH = Math.floor(h * dpr);
          const outW = f.cssWidth * dpr;
          const outH = f.cssHeight * dpr;
          const left = f.cssLeft * dpr;
          const top = f.cssTop * dpr;
          const eps = 1e-6;
          expect(outW).toBeLessThanOrEqual(devW + eps);
          expect(outH).toBeLessThanOrEqual(devH + eps);
          expect(left).toBeGreaterThanOrEqual(-eps);
          expect(top).toBeGreaterThanOrEqual(-eps);
          expect(left + outW).toBeLessThanOrEqual(devW + eps);
          expect(top + outH).toBeLessThanOrEqual(devH + eps);
          expect(Math.abs(left - (devW - outW - left))).toBeLessThanOrEqual(1 + eps);
          expect(Math.abs(top - (devH - outH - top))).toBeLessThanOrEqual(1 + eps);
          // Never stretched: both axes use the same scale (to within the rounding of one device pixel).
          expect(Math.abs(outW / W - outH / H)).toBeLessThanOrEqual(1 / H + eps);
        }),
        { numRuns: 500 },
      );
    });
  }

  it('integer: the scale is a whole number whenever the device viewport is at least the logical size', () => {
    fc.assert(
      fc.property(viewport, ({ w, h, dpr }) => {
        const f = fit(w, h, dpr, 'integer');
        if (Math.floor(w * dpr) >= W && Math.floor(h * dpr) >= H) {
          expect(f.integer).toBe(true);
          expect(f.cssWidth * dpr).toBeCloseTo(W * f.deviceScale, 6);
        }
      }),
      { numRuns: 500 },
    );
  });

  it('fill: the scale is at least the integer scale and reaches the edge on one axis', () => {
    fc.assert(
      fc.property(viewport, ({ w, h, dpr }) => {
        const f = fit(w, h, dpr, 'fill');
        const i = fit(w, h, dpr, 'integer');
        expect(f.deviceScale).toBeGreaterThanOrEqual(i.deviceScale);
        const devW = Math.floor(w * dpr);
        const devH = Math.floor(h * dpr);
        const gapW = devW - f.cssWidth * dpr;
        const gapH = devH - f.cssHeight * dpr;
        expect(Math.min(gapW, gapH)).toBeLessThanOrEqual(1 + 1e-6);
      }),
      { numRuns: 500 },
    );
  });
});
