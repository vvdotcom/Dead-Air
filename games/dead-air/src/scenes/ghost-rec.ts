// The recorder starts itself (docs/UI_HAUNTING.md): at Static `ghostRec.at` or more, now and then REC lights with no
// input and the camera records for a few seconds, spending tape and battery. It tells the player the Static is
// dangerously high. The kit only sees ticks with `record` (replays stay exact); the timing is a view effect.
import gameData from '../../data/game.json';

const cfg = gameData.ghostRec;

export class GhostRec {
  private wait = cfg.everySeconds[0] ?? 8;
  private left = 0;

  /** One frame: true while the recorder runs by itself. */
  step(dtSec: number, staticLevel: number): boolean {
    if (staticLevel < cfg.at) {
      this.left = 0;
      return false;
    }
    if (this.left > 0) {
      this.left -= dtSec;
      return this.left > 0;
    }
    this.wait -= dtSec;
    if (this.wait > 0) return false;
    const [lo = 8, hi = 16] = cfg.everySeconds;
    const [slo = 2, shi = 4] = cfg.seconds;
    this.wait = lo + Math.random() * (hi - lo);
    this.left = slo + Math.random() * (shi - slo);
    return true;
  }
}
