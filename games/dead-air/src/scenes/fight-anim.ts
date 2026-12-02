// The fight's attack animations (the human, 10 Nov 2026: "do attack animation, I don't see it"). View only: the turn
// is already resolved by the kit; this replays it. Your swing: a hard-pixel smear across the aimed part, then on a hit
// the part flashes, black goo spatters off it and the horror recoils; on a miss it slides aside. Its attack (your body
// lost HP): the picture jolts toward you, the edges flash red and a static burst plays. Timings: fightView.anim.
// No partial alpha: everything is drawn with solid palette colours and fades by shrinking.
import type Phaser from 'phaser';

export interface AnimTiming {
  swingMs: number;
  flashMs: number;
  recoilPx: number;
  dodgePx: number;
  settleMs: number;
  lungeAtMs: number;
  lungeMs: number;
  lungeZoom: number;
  hurtEdgePx: number;
  goo: number;
}

export interface TurnAnim {
  /** You swung (attack or throw) at this part rect on screen. */
  swing: { rect: readonly [number, number, number, number]; hit: boolean; part: string } | null;
  /** It hurt you this turn. */
  hurt: boolean;
}

export interface AnimColours {
  smear: number;
  edge: number;
  ink: number;
  rim: number;
  hurt: number;
}

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

/** 0..1 through [start, start + len], or -1 outside it. */
function phase(t: number, start: number, len: number): number {
  if (t < start || t > start + len) return -1;
  return (t - start) / len;
}

export class FightAnim {
  private readonly cfg: AnimTiming;
  private turn: TurnAnim | null = null;
  private t = 0;
  private drops: Drop[] = [];
  /** A small deterministic sequence for the goo (view effect; never the kit's RNG). */
  private seed = 1;

  constructor(cfg: AnimTiming) {
    this.cfg = cfg;
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  start(turn: TurnAnim): void {
    if (!turn.swing && !turn.hurt) return;
    this.turn = turn;
    this.t = 0;
    this.drops = [];
    this.seed = 7 + Math.round((turn.swing?.rect[0] ?? 0) + (turn.swing?.rect[1] ?? 0));
    const s = turn.swing;
    if (s?.hit) {
      const cx = s.rect[0] + s.rect[2] / 2;
      const cy = s.rect[1] + s.rect[3] / 2;
      for (let i = 0; i < this.cfg.goo; i++) {
        const a = -Math.PI * (0.15 + 0.7 * this.rand());
        const v = 0.25 + 0.35 * this.rand();
        this.drops.push({ x: cx, y: cy, vx: Math.cos(a) * v * (this.rand() < 0.5 ? -1 : 1), vy: Math.sin(a) * v, r: 2 + Math.floor(this.rand() * 4) });
      }
    }
  }

  active(): boolean {
    return this.turn !== null;
  }

  /** When the jolt toward you starts (ms after the turn), or -1 without one. */
  lungeAt(): number {
    if (!this.turn?.hurt) return -1;
    return this.turn.swing ? this.cfg.lungeAtMs : 0;
  }

  private total(): number {
    const swing = this.turn?.swing ? this.cfg.swingMs + this.cfg.settleMs : 0;
    const hurt = this.turn?.hurt ? Math.max(0, this.lungeAt()) + this.cfg.lungeMs : 0;
    return Math.max(swing, hurt);
  }

  /** Advances; returns true while something is playing (the scene redraws every frame then). */
  step(dtMs: number): boolean {
    if (!this.turn) return false;
    this.t += dtMs;
    for (const d of this.drops) {
      d.x += d.vx * dtMs;
      d.y += d.vy * dtMs;
      d.vy += 0.0016 * dtMs;
    }
    if (this.t > this.total()) {
      this.turn = null;
      this.drops = [];
      return false;
    }
    return true;
  }

  /** The horror's offset now: a recoil on a hit, a slide aside on a miss (eased back). */
  nudge(): [number, number] {
    const s = this.turn?.swing;
    if (!s) return [0, 0];
    const p = phase(this.t, this.cfg.swingMs * 0.6, this.cfg.settleMs);
    if (p < 0) return [0, 0];
    const k = Math.sin(Math.PI * Math.min(1, p * 1.4)) * (1 - p);
    return s.hit ? [Math.round(this.cfg.recoilPx * k), Math.round(-this.cfg.recoilPx * 0.25 * k)] : [Math.round(-this.cfg.dodgePx * k), 0];
  }

  /** The part that flashes now (a hit, just after the smear lands). */
  flash(): string | null {
    const s = this.turn?.swing;
    if (!s?.hit) return null;
    return phase(this.t, this.cfg.swingMs * 0.55, this.cfg.flashMs) >= 0 ? s.part : null;
  }

  /** The picture's zoom now: the jolt toward you (1 otherwise). */
  zoom(): number {
    const at = this.lungeAt();
    if (at < 0) return 1;
    const p = phase(this.t, at, this.cfg.lungeMs);
    if (p < 0) return 1;
    return 1 + (this.cfg.lungeZoom - 1) * Math.sin(Math.PI * p);
  }

  /** True on the first frame of the jolt (the scene shakes the camera and plays the sound once). */
  private lungeFired = false;
  lungeNow(): boolean {
    const at = this.lungeAt();
    if (at < 0 || this.t < at) {
      this.lungeFired = false;
      return false;
    }
    if (this.lungeFired) return false;
    this.lungeFired = true;
    return true;
  }

  /** Draws the smear, the goo and the red edges on the UI layer (over the picture `pic`). */
  draw(g: Phaser.GameObjects.Graphics, pic: readonly [number, number, number, number], c: AnimColours): void {
    if (!this.turn) return;
    const s = this.turn.swing;
    if (s) {
      // The smear: a staircase arc from lower right to upper left across the part, its tail shrinking behind the head.
      const p = phase(this.t, 0, this.cfg.swingMs);
      if (p >= 0) {
        const [x, y, w, h] = s.rect;
        const x0 = x + w + 60;
        const y0 = y + h + 40;
        const x1 = x - 50;
        const y1 = y - 30;
        const steps = 14;
        const head = Math.min(steps, Math.floor(p * (steps + 6)));
        for (let i = Math.max(0, head - 6); i < head && i < steps; i++) {
          const u = i / (steps - 1);
          // A bow: the arc bulges toward the lens.
          const bx = Math.round(x0 + (x1 - x0) * u);
          const by = Math.round(y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * 56);
          const size = 6 + Math.round(16 * (1 - (head - 1 - i) / 6));
          g.fillStyle(i === head - 1 ? c.edge : c.smear, 1).fillRect(bx - size, by - Math.round(size / 2), size * 2, size);
        }
      }
      // The goo off a hit: hard square drops in ink with a rim, falling.
      if (s.hit && this.t > this.cfg.swingMs * 0.55) {
        for (const d of this.drops) {
          if (d.x < pic[0] || d.y < pic[1] || d.x > pic[0] + pic[2] || d.y > pic[1] + pic[3]) continue;
          g.fillStyle(c.rim, 1).fillRect(Math.round(d.x) - d.r - 1, Math.round(d.y) - d.r - 1, d.r * 2 + 2, d.r * 2 + 2);
          g.fillStyle(c.ink, 1).fillRect(Math.round(d.x) - d.r, Math.round(d.y) - d.r, d.r * 2, d.r * 2);
        }
      }
    }
    // Hurt: the picture's edges flash red while it jolts toward you.
    const at = this.lungeAt();
    if (at >= 0) {
      const p = phase(this.t, at, this.cfg.lungeMs);
      if (p >= 0) {
        const e = Math.max(2, Math.round(this.cfg.hurtEdgePx * (1 - p)));
        const [px, py, pw, ph] = pic;
        g.fillStyle(c.hurt, 1).fillRect(px, py, pw, e).fillRect(px, py + ph - e, pw, e).fillRect(px, py, e, ph).fillRect(px + pw - e, py, e, ph);
      }
    }
  }
}
