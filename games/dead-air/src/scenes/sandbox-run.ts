// The Sandbox's kit run (camcorder-view design 9.3): a LiveRun jumped into the area, the dev meter keys, and the OSD
// signal from the Sandbox background under the player. Every rule is the kit's.
import { spotAt, type Area, type Location, type OsdInput, type RunContext, type View } from 'horror-kit';
import { LiveRun } from './live-run.ts';
import type { SandboxBackground } from './sandbox-data.ts';

export interface SandboxRunConfig {
  seed: number;
  call: string;
  heldFraction: number;
  staticStep: number;
  nerveStep: number;
}

export class SandboxRun extends LiveRun {
  private readonly steps: { staticStep: number; nerveStep: number };
  private readonly location: Location = { kind: 'highway', spot: null };

  constructor(ctx: RunContext, cfg: SandboxRunConfig) {
    super(ctx, {
      seed: cfg.seed,
      heldFraction: cfg.heldFraction,
      setup: [
        { type: 'pickCall', areaId: cfg.call },
        { type: 'debugJump', phase: 'area' },
      ],
    });
    this.steps = { staticStep: cfg.staticStep, nerveStep: cfg.nerveStep };
  }

  debug(meter: 'static' | 'nerve'): void {
    this.send({ type: 'debugMeter', meter, amount: meter === 'static' ? this.steps.staticStep : this.steps.nerveStep });
  }

  /** The signal spot under the player's feet (`areas.json` signal rects), or null. Allocation-free. */
  spotUnder(entry: SandboxBackground, playerX: number): string | null {
    if (entry.signal === 'highway') return null;
    const area = this.ctx.data.area.areas.find((a: Area) => a.id === entry.area);
    return area ? spotAt(area, playerX, entry.groundY - 1) : null;
  }

  /** The OSD input at the player's position on a Sandbox background (the run's own location is not moved). */
  osdAt(entry: SandboxBackground, playerX: number, view: View): OsdInput {
    const loc = this.location;
    if (entry.signal === 'highway') {
      loc.kind = 'highway';
      loc.spot = null;
    } else {
      const where = this.spotUnder(entry, playerX);
      loc.kind = where === null ? 'area' : 'spot';
      loc.spot = where;
    }
    return this.osd(loc, view);
  }
}
