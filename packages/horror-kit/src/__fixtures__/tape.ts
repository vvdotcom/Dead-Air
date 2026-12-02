// Test helpers for tape-core: film clips on the fixture game.
import { mulberry32 } from '../core/rng.ts';
import { tapeConfig } from '../tape/config.ts';
import { objectsFromArea } from '../tape/objects.ts';
import { recordTick, type RecordInput } from '../tape/recorder.ts';
import type { AudioCue, Rect, SceneObject, TapeClip, TapeDeck } from '../tape/types.ts';
import { fixtureData } from './kit-data.ts';

export const tapeData = fixtureData();
export const tapeCfg = tapeConfig(tapeData.game);
export const millObjects: SceneObject[] = objectsFromArea(tapeData.area.areas[0]!);

/** An entity on screen: invisible live, facing the lens on tape unless told otherwise. */
export function entity(id: string, of: string, bounds: Rect, facingLens = true): SceneObject {
  return { id, of, entity: true, bounds, live: null, tape: { facingLens } };
}

export interface Shot {
  seconds: number;
  viewfinder?: Rect;
  objects?: readonly SceneObject[];
  audio?: readonly AudioCue[];
}

/** Films the shots back to back as one clip and returns it. */
export function film(deck: TapeDeck, shots: readonly Shot[], over: Partial<RecordInput> = {}): TapeClip {
  let clock = over.clockSec ?? 0;
  let rngState = over.rngState ?? 1;
  const base: RecordInput = {
    dt: 0,
    clockSec: clock,
    night: 1,
    areaId: 'old-mill',
    held: true,
    battery: 100,
    cassette: { id: 'cassette-1', minutesLeft: 30 },
    viewfinder: [0, 0, 640, 360],
    objects: millObjects,
    audio: [],
    static: 0,
    rng: mulberry32,
    rngState,
    ...over,
  };
  for (const shot of shots) {
    const out = recordTick(
      deck,
      { ...base, dt: shot.seconds, clockSec: clock, rngState, viewfinder: shot.viewfinder ?? base.viewfinder, objects: shot.objects ?? base.objects, audio: shot.audio ?? base.audio },
      tapeCfg,
    );
    rngState = out.rngState;
    clock += shot.seconds;
  }
  const out = recordTick(deck, { ...base, held: false, clockSec: clock, rngState }, tapeCfg);
  if (!out.closed) throw new Error('film: no clip closed');
  return out.closed;
}
