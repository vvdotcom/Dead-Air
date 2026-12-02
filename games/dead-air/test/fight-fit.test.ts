// The fight portraits always fit the picture (the human, 10 Nov 2026: a boss cut off by the frame looks like a bug):
// every shipped portrait, at every band, from `top` to its feet line, inside fightView.picture; and it grows with
// nearness. Also the attack animation's timeline (fight-anim.ts).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import gameData from '../data/game.json';
import { FightAnim } from '../src/scenes/fight-anim.ts';
import { portraitScale } from '../src/scenes/fight-fit.ts';

const combatDir = join(import.meta.dirname, '..', 'assets', 'combat');
const portraits = readdirSync(combatDir, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(join(combatDir, d.name, 'parts.json')))
  .map((d) => ({ id: d.name, canvas: (JSON.parse(readFileSync(join(combatDir, d.name, 'parts.json'), 'utf8')) as { canvas: [number, number] }).canvas }));
const view = gameData.fightView;
const [px, py, pw, ph] = view.picture as [number, number, number, number];

describe('fight portraits fit the picture', () => {
  it('there are portraits to check', () => {
    expect(portraits.length).toBeGreaterThan(0);
  });

  for (const p of portraits) {
    it(`${p.id}: the whole body is inside the picture at every band, and nearer is bigger`, () => {
      let last = 0;
      for (let band = 0; band < view.portrait.y.length; band++) {
        const s = portraitScale(p.canvas[1], band, view.portrait);
        const x = view.portrait.x[band] ?? 0;
        const feet = view.portrait.y[band] ?? 0;
        const w = p.canvas[0] * s;
        const h = p.canvas[1] * s;
        expect(feet - h, `${p.id} band ${band} top`).toBeGreaterThanOrEqual(py + view.portrait.top - 0.5);
        expect(feet, `${p.id} band ${band} feet`).toBeLessThanOrEqual(py + ph);
        expect(x - w / 2, `${p.id} band ${band} left`).toBeGreaterThanOrEqual(px);
        expect(x + w / 2, `${p.id} band ${band} right`).toBeLessThanOrEqual(px + pw);
        expect(s).toBeGreaterThan(last);
        last = s;
      }
    });
  }
});

describe('FightAnim', () => {
  const cfg = view.anim;
  const rect = [300, 200, 80, 120] as const;

  it('a hit: the part flashes after the smear, the horror recoils, then it all settles', () => {
    const a = new FightAnim(cfg);
    a.start({ swing: { rect, hit: true, part: 'head' }, hurt: false });
    expect(a.active()).toBe(true);
    a.step(cfg.swingMs * 0.6);
    expect(a.flash()).toBe('head');
    a.step(cfg.settleMs * 0.3);
    expect(a.nudge()[0]).toBeGreaterThan(0);
    a.step(cfg.swingMs + cfg.settleMs);
    expect(a.active()).toBe(false);
    expect(a.nudge()).toEqual([0, 0]);
  });

  it('a miss slides it aside and never flashes', () => {
    const a = new FightAnim(cfg);
    a.start({ swing: { rect, hit: false, part: 'torso' }, hurt: false });
    a.step(cfg.swingMs * 0.6 + cfg.settleMs * 0.3);
    expect(a.flash()).toBe(null);
    expect(a.nudge()[0]).toBeLessThan(0);
  });

  it('hurt: the jolt toward you after your swing, once, then the zoom is back to 1', () => {
    const a = new FightAnim(cfg);
    a.start({ swing: { rect, hit: true, part: 'head' }, hurt: true });
    a.step(cfg.lungeAtMs - 10);
    expect(a.lungeNow()).toBe(false);
    a.step(cfg.lungeMs / 2);
    expect(a.lungeNow()).toBe(true);
    expect(a.lungeNow()).toBe(false);
    expect(a.zoom()).toBeGreaterThan(1);
    a.step(cfg.lungeMs * 2 + cfg.settleMs);
    expect(a.active()).toBe(false);
    expect(a.zoom()).toBe(1);
  });

  it('nothing to show starts nothing', () => {
    const a = new FightAnim(cfg);
    a.start({ swing: null, hurt: false });
    expect(a.active()).toBe(false);
  });
});
