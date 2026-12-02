// The camera light (spec exploration D6): a hard-edged cone pool from the lens in the facing direction, clipped to the
// current room so it never lights the floor above. Writes into a pool made once; the renderer packs the clip.
import type { Facing } from '../actor/side-walker.ts';
import type { ConeShape } from '../render/light.ts';
import type { LightRampId } from '../render/ramps.ts';
import type { Rect } from '../tape/types.ts';
import type { Point } from './viewfinder.ts';

export interface CameraLightConfig {
  ramp: LightRampId;
  strip: number;
  halfAngleDeg: number;
  length: number;
}

export interface CameraLightPool {
  ramp: LightRampId;
  strip: number;
  cone: ConeShape;
  clip: [x: number, y: number, w: number, h: number];
  circle?: undefined;
  rect?: undefined;
}

export function newCameraLightPool(cfg: CameraLightConfig): CameraLightPool {
  return { ramp: cfg.ramp, strip: cfg.strip, cone: { x: 0, y: 0, angleDeg: 0, halfAngleDeg: cfg.halfAngleDeg, length: cfg.length }, clip: [0, 0, 0, 0] };
}

/** Points the cone from the lens along the facing (0° right, 180° left) and clips it to `room`. */
export function cameraLightPool(lens: Point, facing: Facing, room: Rect, cfg: CameraLightConfig, out: CameraLightPool): CameraLightPool {
  out.ramp = cfg.ramp;
  out.strip = cfg.strip;
  out.cone.x = lens.x;
  out.cone.y = lens.y;
  out.cone.angleDeg = facing === 'right' ? 0 : 180;
  out.cone.halfAngleDeg = cfg.halfAngleDeg;
  out.cone.length = cfg.length;
  out.clip[0] = room[0];
  out.clip[1] = room[1];
  out.clip[2] = room[2];
  out.clip[3] = room[3];
  return out;
}
