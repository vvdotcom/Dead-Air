import { describe, expect, it } from 'vitest';
import type { SceneObject } from '../tape/types.ts';
import { cameraLightPool, newCameraLightPool } from './camera-light.ts';
import { framedEntities, lensPoint, newPoint, newRect, viewfinderFrame, viewfinderRect } from './viewfinder.ts';

const ROOM = [100, 50, 300, 150] as const;
const SIZE = { width: 160, height: 90 };

describe('lensPoint', () => {
  it('mirrors the lens offset for the facing away from the sheet', () => {
    expect(lensPoint(200, 200, 'right', [12, -50], 'right', newPoint())).toEqual({ x: 212, y: 150 });
    expect(lensPoint(200, 200, 'left', [12, -50], 'right', newPoint())).toEqual({ x: 188, y: 150 });
    expect(lensPoint(200.4, 200, 'left', [12, -50], 'left', newPoint())).toEqual({ x: 212, y: 150 });
  });
});

describe('viewfinderRect', () => {
  it('extends from the lens in the facing direction, centred on the lens height', () => {
    expect(viewfinderRect({ x: 150, y: 120 }, 'right', [0, 0, 1000, 1000], SIZE, newRect())).toEqual([150, 75, 160, 90]);
    expect(viewfinderRect({ x: 350, y: 120 }, 'left', [0, 0, 1000, 1000], SIZE, newRect())).toEqual([190, 75, 160, 90]);
  });

  it('is clipped to the room', () => {
    expect(viewfinderRect({ x: 300, y: 80 }, 'right', ROOM, SIZE, newRect())).toEqual([300, 50, 100, 75]);
    expect(viewfinderRect({ x: 150, y: 120 }, 'left', ROOM, SIZE, newRect())).toEqual([100, 75, 50, 90]);
  });

  it('is empty when the lens points at the wall it stands against', () => {
    expect(viewfinderRect({ x: 100, y: 120 }, 'left', ROOM, SIZE, newRect())[2]).toBe(0);
  });

  it('writes into the rect it is given', () => {
    const out = newRect();
    expect(viewfinderRect({ x: 150, y: 120 }, 'right', ROOM, SIZE, out)).toBe(out);
  });
});

describe('viewfinderFrame', () => {
  const SCREEN = [0, 0, 1280, 720] as const;
  const FRAME = { width: 200, height: 120 };

  it('keeps its size everywhere: in front of the lens, inside the room vertically', () => {
    expect(viewfinderFrame({ x: 150, y: 120 }, 'right', ROOM, FRAME, SCREEN, newRect())).toEqual([150, 60, 200, 120]);
    expect(viewfinderFrame({ x: 390, y: 80 }, 'right', ROOM, FRAME, SCREEN, newRect())).toEqual([390, 50, 200, 120]);
    expect(viewfinderFrame({ x: 120, y: 190 }, 'left', ROOM, FRAME, SCREEN, newRect())).toEqual([0, 80, 200, 120]);
  });

  it('is centred on a room shorter than it, and shifted (never cut) at the screen edges', () => {
    expect(viewfinderFrame({ x: 1250, y: 100 }, 'right', [1000, 60, 280, 80], FRAME, SCREEN, newRect())).toEqual([1080, 40, 200, 120]);
  });
});

describe('framedEntities', () => {
  const ghost: SceneObject = { id: 'g1', of: 'ghost', entity: true, bounds: [200, 80, 20, 60], live: null, tape: { facingLens: true } };
  const twin: SceneObject = { ...ghost, id: 'g2', bounds: [230, 80, 20, 60] };
  const crate: SceneObject = { id: 'crate', of: 'crate', entity: false, bounds: [200, 80, 20, 20], live: {}, tape: null };
  const later: SceneObject = { ...ghost, id: 'g3', of: 'late', window: [100, 200] };

  it('lists entities in frame once each, including ones invisible live; not props', () => {
    expect(framedEntities([crate, ghost, twin, later], [150, 50, 200, 100], 0, [])).toEqual(['ghost']);
    expect(framedEntities([crate, ghost, later], [150, 50, 200, 100], 150, [])).toEqual(['ghost', 'late']);
    expect(framedEntities([ghost], [300, 50, 100, 100], 0, [])).toEqual([]);
    expect(framedEntities([ghost], [150, 50, 0, 100], 0, [])).toEqual([]);
  });

  it('clears and reuses the output array', () => {
    const out = ['stale'];
    expect(framedEntities([ghost], [150, 50, 200, 100], 0, out)).toBe(out);
    expect(out).toEqual(['ghost']);
  });
});

describe('cameraLightPool', () => {
  const cfg = { ramp: 'LIGHT' as const, strip: 2, halfAngleDeg: 10, length: 160 };

  it('points the cone along the facing and clips it to the room', () => {
    const pool = newCameraLightPool(cfg);
    expect(cameraLightPool({ x: 150, y: 120 }, 'right', ROOM, cfg, pool)).toBe(pool);
    expect(pool).toEqual({ ramp: 'LIGHT', strip: 2, cone: { x: 150, y: 120, angleDeg: 0, halfAngleDeg: 10, length: 160 }, clip: [100, 50, 300, 150] });
    cameraLightPool({ x: 150, y: 120 }, 'left', ROOM, cfg, pool);
    expect(pool.cone.angleDeg).toBe(180);
  });
});
