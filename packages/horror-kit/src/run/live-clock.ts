// Real time to live clock steps (spec camcorder-view, design 6.1). One step is one real second; a long frame or a wake
// from sleep gives at most one step. A step records if Record was held for at least `heldFraction` of it.

export interface LiveClock {
  /** Real seconds into the current step (0..1). */
  acc: number;
  /** Real seconds of the current step with Record held. */
  held: number;
}

export interface LiveStep {
  step: boolean;
  record: boolean;
}

export function newLiveClock(): LiveClock {
  return { acc: 0, held: 0 };
}

export function newLiveStep(): LiveStep {
  return { step: false, record: false };
}

/** Advances the clock by `dtReal` real seconds; `out.step` is true when a step is due. Allocates nothing. */
export function stepLiveClock(c: LiveClock, dtReal: number, recordHeld: boolean, heldFraction: number, out: LiveStep): LiveStep {
  const dt = Number.isFinite(dtReal) && dtReal > 0 ? dtReal : 0;
  const room = 1 - c.acc;
  const used = Math.min(dt, room);
  c.acc += used;
  if (recordHeld) c.held += used;
  out.step = false;
  out.record = false;
  if (c.acc >= 1 - 1e-9) {
    out.step = true;
    out.record = c.held >= heldFraction - 1e-9;
    c.acc = 0;
    c.held = 0;
  }
  return out;
}

/** Whether Record has been held long enough in the current step for it to record (review answer 2: REC shows at once). */
export function heldEnough(c: LiveClock, heldFraction: number): boolean {
  return c.held >= heldFraction - 1e-9;
}
