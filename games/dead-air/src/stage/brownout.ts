// The battery brownout (docs/UI_HAUNTING.md: "the picture dims as it dies"): below `brownout.below` battery the whole
// picture drops one step darker for a blink every few seconds, so the player sees the battery dying without looking at
// the OSD. "Reduce flashing" turns it off (the blinking battery icon still says it). A view effect only.
import gameData from '../../data/game.json';

const cfg = gameData.brownout;

export class Brownout {
  private wait = 0;
  private left = 0;

  /** One frame: 1 while browned out, else 0. */
  step(dtSec: number, battery: number, reduceFlashing: boolean): number {
    if (reduceFlashing || battery > cfg.below || battery <= 0) {
      this.left = 0;
      return 0;
    }
    if (this.left > 0) {
      this.left -= dtSec;
      return this.left > 0 ? 1 : 0;
    }
    this.wait -= dtSec;
    if (this.wait <= 0) {
      const [lo = 1.5, hi = 3.5] = cfg.everySeconds;
      // The lower the battery, the more often it browns out.
      this.wait = (lo + Math.random() * (hi - lo)) * Math.max(0.3, battery / cfg.below);
      this.left = cfg.seconds;
      return 1;
    }
    return 0;
  }
}
