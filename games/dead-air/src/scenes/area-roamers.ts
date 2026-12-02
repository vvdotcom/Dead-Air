// The tower's horrors on their feet (the human, 11 Nov 2026: "make the enemies walk around, jump scare you").
// A placed horror with `patrol` (areas.json) walks its span, waits at each end, and comes for you once it notices
// you. When the lights cut out it is nearer when they come back. Stepping into its reach opens the fight at once
// (the human, 12 Nov 2026: no pop-out before the fight), unless the placement says otherwise (`fight.on`): `interact`
// waits for your key under its prompt (a television, a man in a chair), `wake` plays its wake animation first (she
// lifts her head and stands). A few places in the tower have a scare of their own the
// first time you pass (`towerView.scares`): a sound and the lights going. Seeded: no Math.random.
import type Phaser from 'phaser';
import type { Placement } from 'horror-kit';
import { settings } from '../save/settings.ts';
import { playSfx } from '../stage/sfx.ts';
import type { AreaParts } from './area.ts';
import { horrorGone, TOWER } from './tower.ts';

const R = TOWER.roam;

interface Roamer {
  p: Placement;
  x: number;
  dir: 1 | -1;
  wait: number;
  noticed: boolean;
  sprite: Phaser.GameObjects.Sprite | null;
  walk: string | null;
  idle: string | null;
  moving: boolean;
  wake: string | null;
  /** Seconds of its wake animation left; null = asleep; 0 = awake. */
  waking: number | null;
}

export class AreaRoamers {
  private readonly scene: Phaser.Scene;
  private readonly parts: AreaParts;
  private readonly list: Roamer[] = [];
  private seed = 1996;
  private wasDark = false;
  private readonly fired = new Set<number>();
  /** Seconds of forced darkness left (a scripted scare). */
  blackout = 0;
  /** The placement whose fight your interact key would open now (`fight.on` = interact), or null. */
  near: Placement | null = null;
  /** Scares so far (the hook). */
  scares = 0;

  constructor(scene: Phaser.Scene, parts: AreaParts, spriteOf: (entity: string) => Phaser.GameObjects.Sprite | null) {
    this.scene = scene;
    this.parts = parts;
    for (const p of parts.setup.area.placements ?? []) {
      if (!p.fight) continue;
      const def = parts.run.ctx.data.entity.entities.find((e) => e.id === p.entity);
      const anims = (def as { anims?: Record<string, string> } | undefined)?.anims ?? {};
      this.list.push({ p, x: p.x, dir: p.facing === 'left' ? -1 : 1, wait: 0, noticed: false, sprite: spriteOf(p.entity), walk: anims['walk'] ?? null, idle: anims['idle'] ?? null, moving: false, wake: p.look?.wake ?? anims['wake'] ?? null, waking: null });
    }
  }

  /** Your interact key on the horror in `near`: true = open its fight now; false = it plays its wake first. */
  begin(p: Placement): boolean {
    const r = this.list.find((x) => x.p === p);
    const anim = r?.wake ? this.scene.anims.get(r.wake) : null;
    if (!r || !anim) return true;
    r.waking = anim.duration / 1000 + R.wakeHold;
    r.sprite?.play(r.wake!);
    return false;
  }

  private rand(): number {
    let t = (this.seed = (this.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Where a placed horror stands now. */
  xOf(entity: string): number | null {
    return this.list.find((r) => r.p.entity === entity)?.x ?? null;
  }

  /**
   * One frame. `dark`: the lights are out this frame. Returns the placement whose fight should open now (you are
   * inside its reach), or null.
   */
  update(dt: number, dark: boolean, quiet = false): Placement | null {
    const { run, player } = this.parts;
    const st = run.state();
    this.blackout = Math.max(0, this.blackout - dt);
    this.near = null;
    if (st.phase !== 'area' || st.fight) return null;
    const room = player.pose.room;
    const px = player.pose.x;
    const cameOn = this.wasDark && !dark;
    const wentOut = !this.wasDark && dark;
    this.wasDark = dark;
    if (!quiet) this.places(room, px);
    for (const r of this.list) {
      const sp = r.sprite;
      if (r.p.room !== room || horrorGone(st, r.p.entity)) continue;
      const pat = r.p.patrol;
      const d = px - r.x;
      if (pat) {
        const [a, b] = pat.span;
        // The lights went: it is nearer when they come back (never inside its own reach: the fight is yours to walk into).
        if (wentOut && (pat.lunge ?? 0) > 0 && Math.abs(d) > r.p.fight!.reach + 30) {
          const step = Math.min(pat.lunge ?? 0, Math.abs(d) - r.p.fight!.reach - 24);
          r.x = Math.max(a, Math.min(b, r.x + Math.sign(d) * step));
          r.dir = d >= 0 ? 1 : -1;
          r.noticed = true;
        }
        if (cameOn && r.noticed && Math.abs(px - r.x) < 260 && this.scene.cache.audio.exists(R.lungeSfx)) playSfx(this.scene, R.lungeSfx);
        if (!r.noticed && Math.abs(d) < R.notice) r.noticed = true;
        let moving = false;
        if (pat.speed > 0 && !dark) {
          if (r.noticed) {
            r.dir = d >= 0 ? 1 : -1;
            const nx = r.x + r.dir * pat.speed * R.stalk * dt;
            if (nx >= a && nx <= b) {
              r.x = nx;
              moving = true;
            }
          } else if (r.wait > 0) r.wait -= dt;
          else {
            r.x += r.dir * pat.speed * dt;
            moving = true;
            if (r.x <= a || r.x >= b) {
              r.x = Math.max(a, Math.min(b, r.x));
              r.dir = r.dir > 0 ? -1 : 1;
              r.wait = (R.wait[0] ?? 1) + this.rand() * ((R.wait[1] ?? 2) - (R.wait[0] ?? 1));
            }
          }
        }
        if (sp) {
          sp.setX(Math.round(r.x)).setFlipX(r.dir < 0);
          if (moving !== r.moving) {
            r.moving = moving;
            const key = moving ? r.walk : r.idle;
            if (key && this.scene.anims.exists(key)) sp.play(key);
          }
        }
      }
      const inReach = Math.abs(px - r.x) <= r.p.fight!.reach;
      const on = r.p.fight!.on ?? 'reach';
      if (on === 'interact') {
        if (r.waking !== null) {
          r.waking = Math.max(0, r.waking - dt);
          if (r.waking > 0) continue;
          r.waking = null;
          return r.p;
        }
        if (inReach) this.near = r.p;
        continue;
      }
      if (on === 'wake' && r.waking !== 0) {
        if (r.waking === null) {
          if (!inReach) continue;
          const anim = r.wake ? this.scene.anims.get(r.wake) : null;
          r.waking = anim ? anim.duration / 1000 + R.wakeHold : 0;
          if (anim && sp) sp.play(r.wake!);
          if (this.scene.cache.audio.exists(R.lungeSfx)) playSfx(this.scene, R.lungeSfx);
        }
        r.waking = Math.max(0, r.waking - dt);
        if (r.waking > 0) continue;
        return r.p;
      }
      // Into its reach: the fight.
      if (inReach) return r.p;
    }
    return null;
  }

  /** The tower's own scares: the first time you pass a place, its sound and the lights going out for a moment. */
  private places(room: string, px: number): void {
    TOWER.scares.forEach((s, i) => {
      if (this.fired.has(i) || s.room !== room || Math.abs(px - s.x) > 14) return;
      this.fired.add(i);
      this.scares++;
      if (this.scene.cache.audio.exists(s.sfx)) playSfx(this.scene, s.sfx);
      if (!settings().reduceFlashing) {
        this.blackout = s.dark;
        this.scene.cameras.main.shake(160, 0.004);
      }
    });
  }

  /** The sounds the roamers play (the area queues them). */
  static sounds(): string[] {
    return [R.lungeSfx, ...TOWER.scares.map((s) => s.sfx)];
  }
}
