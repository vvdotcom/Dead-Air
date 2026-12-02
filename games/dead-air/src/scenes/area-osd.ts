// The camcorder OSD of the Area scene (exploration Req 11.3): rebuilt when the run changed or the signal spot under the
// player changed (moved out of area.ts, spec farmhouse-v2 D15). Allocation-free when nothing changed.
import { spotInRoom, type Location } from 'horror-kit';
import type { AreaParts } from './area.ts';

export class AreaOsd {
  private readonly parts: AreaParts;
  private readonly location: Location = { kind: 'area', spot: null };
  private lastSpot: string | null = null;
  /** Set by the scene when the run or the view changed. */
  dirty = true;

  constructor(parts: AreaParts) {
    this.parts = parts;
  }

  refresh(): void {
    const { run, player, setup, camcorder } = this.parts;
    const state = run.state();
    const spot = state.phase === 'area' ? spotInRoom(setup.area, player.pose.room, player.pose.x) : null;
    if (!this.dirty && spot === this.lastSpot) return;
    this.dirty = false;
    this.lastSpot = spot;
    const loc = this.location;
    if (state.phase === 'area') {
      loc.kind = spot === null ? 'area' : 'spot';
      loc.spot = spot;
    } else {
      loc.kind = 'van';
      loc.spot = null;
    }
    camcorder.setStaticLevel(run.staticLevel());
    camcorder.setOsd(run.osd(loc, camcorder.view()));
  }
}
