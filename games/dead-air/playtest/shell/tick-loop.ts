// Live clock (Req 10.4, D26): while not paused, in Area or Van with no standoff open, dispatch `tick` Commands
// so game time passes at speed × gameSecondsPerRealSecond (speed steps per real second), batched every 250 ms.
// Wall time only decides when a tick is sent; what it does depends only on its `steps`, which are recorded.
import type { Pose, RunState } from 'horror-kit';

export const SPEEDS = [0, 1, 4, 16] as const;
export type Speed = (typeof SPEEDS)[number];

const INTERVAL_MS = 250;

export interface TickHost {
  state(): RunState | null;
  /** `record`: the debug panel's "REC held" toggle (camcorder-view Req 6.8); `light` its "light on" toggle and `at` the area panel's pose (exploration Req 13.1). */
  tick(steps: number, record: boolean, light: boolean, at: Pose | null): void;
}

export class TickLoop {
  speed: Speed = 0;
  /** Ticks carry `record: true` while set (held recording). */
  recordHeld = false;
  /** Ticks carry `light: true` while set (the camera light, exploration Req 13.1). */
  lightOn = false;
  /** Ticks in the Area carry this pose (set by the area panel for an area with rooms). */
  pose: Pose | null = null;
  private readonly host: TickHost;
  private acc = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private lastPhase: string | null = null;

  constructor(host: TickHost) {
    this.host = host;
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    this.acc = 0;
    if (speed === 0 && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    } else if (speed > 0 && this.timer === null) {
      this.timer = setInterval(() => this.step(), INTERVAL_MS);
    }
  }

  /** Called on every render: a phase change pauses the clock. */
  observe(state: RunState | null): void {
    const phase = state?.phase ?? null;
    if (this.lastPhase !== null && phase !== this.lastPhase && this.speed !== 0) this.setSpeed(0);
    this.lastPhase = phase;
  }

  private step(): void {
    const state = this.host.state();
    if (!state || this.speed === 0) return;
    if ((state.phase !== 'area' && state.phase !== 'van') || state.pendingStandoff) return;
    this.acc += (this.speed * INTERVAL_MS) / 1000;
    const steps = Math.floor(this.acc);
    if (steps < 1) return;
    this.acc -= steps;
    this.host.tick(steps, this.recordHeld, this.lightOn && state.phase === 'area', state.phase === 'area' ? this.pose : null);
  }
}
