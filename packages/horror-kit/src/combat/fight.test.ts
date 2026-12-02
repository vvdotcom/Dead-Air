// The fight resolver (spec combat B): bands, stances, aiming, hits by the printed odds, part effects, intents, the
// reel, bleeding, collapse; and a property: HP and bands stay in bounds, the same inputs give the same fight.
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { RULES } from '../__fixtures__/fight.ts';
import { mulberry32 } from '../core/rng.ts';
import type { EntityCombat, WeaponData } from '../data/types.ts';
import { hitChance, MAINS, MOVES, openFight, resolveTurn, swingWeapon, turnProblem, type Main, type Move, type OpenFight, type TurnEnv, type TurnInput } from './fight.ts';

const KID: EntityCombat = { portrait: 'kid', parts: { head: 3, torso: 6, arm_left: 2, arm_right: 2, legs: 3 }, deck: ['ASK', 'APPROACH', 'STARE', 'GRAB', 'STRIKE'], lightShy: true, saltWeak: true, start: { door: 1, van: 2 }, backgrounds: {} };
const HAT: EntityCombat = { portrait: 'hat', parts: { head: 4, torso: 10, arm_left: 3, arm_right: 3, legs: 4 }, deck: ['STARE', 'APPROACH', 'VANISH', 'GRAB', 'STRIKE'], aimOnlyFilmed: true, advancesUnfilmed: true, lightHurts: true, saltWeak: true, litRoomMinus: 1, start: { end: 0 }, backgrounds: {} };
const W: Record<string, WeaponData> = {
  knife: { hit: 75, damage: 2, bleed: 1, reach: [2, 3] },
  crowbar: { hit: 65, damage: 3, damageTwoHanded: 4, reach: [1, 2], twoHanded: true },
  salt: { hit: 80, damage: 1, reach: [0, 1], thrown: true, salt: 3 },
};
const env = (over: Partial<TurnEnv> = {}, entity = KID): TurnEnv => ({
  rules: RULES,
  entity,
  entityName: 'it',
  weapon: (id) => W[id],
  itemName: (id) => id,
  hands: { left: null, right: null },
  has: () => 1,
  nerve: 8,
  battery: 100,
  lit: false,
  ...over,
});
const t = (move: Move, main: Main, target: string | null = null, item: string | null = null): TurnInput => ({ move, main, target, item });
const fight = (e = KID, where = 'door'): OpenFight => openFight('kid', where, 'area', e, RULES, null, false);

describe('openFight', () => {
  it('starts at the band of where it opens, filming, whole, with the first intent shown', () => {
    const f = fight();
    expect(f).toMatchObject({ band: 1, stance: 'rec', turn: 1, shownNext: 'ASK', outcome: null });
    expect(f.parts['torso']).toEqual({ hp: 6, max: 6 });
    expect(f.body['torso']).toEqual({ hp: 8, max: 8 });
    expect(openFight('kid', 'van', 'van', KID, RULES, { torso: 5 }, false).body['torso']).toEqual({ hp: 5, max: 8 });
    expect(openFight('hat', 'end', 'area', HAT, RULES, null, true).parts['torso']).toEqual({ hp: 9, max: 9 });
  });
});

describe('weapons and odds', () => {
  it('REC keeps a hand on the camera: no crowbar; DOWN swings it two-handed', () => {
    const e = env({ hands: { left: null, right: 'crowbar' } });
    expect(swingWeapon(fight(), e).id).toBeNull();
    expect(swingWeapon({ ...fight(), stance: 'down' }, e)).toMatchObject({ id: 'crowbar', twoHanded: true });
  });

  it('hit chance: small parts, low Nerve, hold and a lit room, clamped', () => {
    const f = fight();
    expect(hitChance(f, W['knife']!, 'torso', false, env())).toBe(75);
    expect(hitChance(f, W['knife']!, 'head', false, env())).toBe(65);
    expect(hitChance(f, W['knife']!, 'head', true, env({ nerve: 2, lit: true }))).toBe(80);
  });

  it('refuses what the band or the stance does not allow', () => {
    expect(turnProblem(fight(), t('none', 'attack'), env())).toBe("your fists can't reach at NEAR");
    expect(turnProblem(fight(), t('advance', 'attack'), env())).toBeNull();
    expect(turnProblem(fight(), t('flee', 'none'), env())).toBe('you can only flee from FAR');
    expect(turnProblem(fight(), t('none', 'shove'), env())).toBe('shove needs the camera down, at CLOSE or GRAPPLED');
    expect(turnProblem(fight(), t('none', 'pause'), env())).toBe('the reel needs 3 for pause');
    expect(turnProblem(fight(), t('none', 'finish'), env())).toBe('it is not broken yet');
  });
});

describe('a turn', () => {
  it('aims in REC: a hit takes HP off the aimed part, logs the roll, fills the reel; the horror then acts', () => {
    // Find an RNG state whose first roll hits (r < 65 at the head with the knife).
    let s = 0;
    for (; s < 1000; s++) if (resolveTurn(fight(), t('advance', 'attack', 'head'), env({ hands: { left: null, right: 'knife' } }), mulberry32, s).fight.parts['head']!.hp < 3) break;
    const r = resolveTurn(fight(), t('advance', 'attack', 'head'), env({ hands: { left: null, right: 'knife' } }), mulberry32, s);
    expect(r.fight.parts['head']!.hp).toBe(1);
    expect(r.fight.horrorBleed).toBe(1);
    expect(r.fight.reel).toBe(1);
    expect(r.fight.lines[1]).toMatchObject({ who: 'you', text: 'knife at the head: hit' });
    expect(r.fight.lines[1]!.roll!.r).toBeLessThan(65);
    // ASK, not answered: Nerve -1.
    expect(r.nerve).toBe(-1);
    expect(r.fight.filmedTurns).toBe(1);
    expect(r.fight.footage).toBe(0.7);
    expect(r.fight.shownNext).toBe('APPROACH');
  });

  it('TALK answers the ASK', () => {
    expect(resolveTurn(fight(), t('none', 'talk'), env(), mulberry32, 1).nerve).toBe(0);
  });

  it('aimOnlyFilmed: only hurt while filmed, he moves only when not filmed, VANISH closes in unfilmed', () => {
    const f = openFight('hat', 'end', 'area', HAT, RULES, null, false);
    // Turn 1 STARE through the lens: -2.
    const r1 = resolveTurn(f, t('none', 'none'), env({}, HAT), mulberry32, 3);
    expect(r1.nerve).toBe(-2);
    // Turn 2 APPROACH while filmed: he can't.
    const r2 = resolveTurn(r1.fight, t('none', 'none'), env({}, HAT), mulberry32, 3);
    expect(r2.fight.band).toBe(0);
    // Turn 3 VANISH with the camera down: closer.
    const r3 = resolveTurn(r2.fight, t('stance', 'none'), env({}, HAT), mulberry32, 3);
    expect(r3.fight.band).toBe(1);
    expect(r3.fight.filmedTurns).toBe(2);
    // With the camera down a swing finds nothing.
    const r4 = resolveTurn({ ...r3.fight, band: 2 }, t('none', 'attack'), env({}, HAT), mulberry32, 3);
    expect(r4.fight.lines.some((l) => l.text === "fists: it isn't there when you don't look")).toBe(true);
  });

  it('GRAB at CLOSE grapples; at GRAPPLED it takes the camera unless you pull away', () => {
    const f = { ...fight(), deckAt: 3, band: 2 };
    const r = resolveTurn(f, t('none', 'none'), env(), mulberry32, 5);
    expect(r.fight.band).toBe(3);
    const g = resolveTurn({ ...f, band: 3 }, t('none', 'none'), env(), mulberry32, 5);
    expect(g.cameraGrabbed).toBe(true);
    expect(g.fight).toMatchObject({ cameraLost: true, stance: 'down' });
    const s = resolveTurn({ ...f, band: 3, stance: 'down' }, t('none', 'shove'), env(), mulberry32, 5);
    expect(s.cameraGrabbed).toBe(false);
  });

  it('a strike wounds and bleeds until bandaged; collapse at torso 0', () => {
    const f = { ...fight(), deckAt: 4, band: 2 };
    const r = resolveTurn(f, t('none', 'none'), env(), mulberry32, 9);
    const hurt = Object.entries(r.fight.body).find(([, p]) => p.hp < p.max);
    expect(hurt).toBeDefined();
    expect(r.fight.bleeding).toEqual([hurt![0]]);
    const b = resolveTurn(r.fight, t('none', 'bandage'), env(), mulberry32, 9);
    expect(b.fight.bleeding.length).toBeLessThanOrEqual(1);
    expect(b.used).toEqual({ bandage: 1 });
    const dying = { ...fight(), body: { ...fight().body, torso: { hp: 1, max: 8 } }, bleeding: ['torso'] };
    expect(resolveTurn(dying, t('none', 'none'), env(), mulberry32, 1).fight.outcome).toBe('lost');
  });

  it('a STRIKE splatters goo on the lens: -10% to hit, half footage, until WIPE', () => {
    const f = { ...fight(), deckAt: 4, band: 2 };
    const r = resolveTurn(f, t('none', 'none'), env(), mulberry32, 9);
    expect(r.fight.goo).toBe(true);
    expect(hitChance(r.fight, W['knife']!, 'torso', false, env())).toBe(65);
    expect(turnProblem(fight(), t('none', 'wipe'), env())).toBe('the lens is clean');
    const w = resolveTurn(r.fight, t('none', 'wipe'), env(), mulberry32, 9);
    expect(w.fight.goo).toBe(false);
  });

  it('broken at torso 2: FINISH ends it', () => {
    const f = { ...fight(), parts: { ...fight().parts, torso: { hp: 2, max: 6 } } };
    const r = resolveTurn(f, t('none', 'none'), env(), mulberry32, 1);
    expect(r.fight.broken).toBe(true);
    expect(resolveTurn(r.fight, t('none', 'finish'), env(), mulberry32, 1).fight.outcome).toBe('won');
  });

  it('PAUSE skips its next intent; REWIND undoes the last one, once', () => {
    const p = resolveTurn({ ...fight(), reel: 3 }, t('none', 'pause'), env(), mulberry32, 1);
    expect(p.fight.reel).toBe(0);
    expect(p.nerve).toBe(0);
    const asked = resolveTurn(fight(), t('none', 'none'), env(), mulberry32, 1);
    expect(asked.nerve).toBe(-1);
    const rw = resolveTurn({ ...asked.fight, reel: 4 }, t('none', 'rewind'), env({ nerve: 7 }), mulberry32, 1);
    expect(rw.fight.rewindUsed).toBe(true);
    expect(rw.nerve).toBe(1);
  });

  it('flee from FAR ends the fight', () => {
    expect(resolveTurn({ ...fight(), band: 0 }, t('flee', 'none'), env(), mulberry32, 1).fight.outcome).toBe('fled');
  });
});

describe('property', () => {
  it('HP and bands stay in bounds; the same inputs and RNG give the same fight', () => {
    const turn = fc.record({ move: fc.constantFrom(...MOVES), main: fc.constantFrom(...MAINS), target: fc.constantFrom(null, 'head', 'torso', 'legs') });
    fc.assert(
      fc.property(fc.array(turn, { maxLength: 25 }), fc.nat(1000), (turns, seed) => {
        const run = (): OpenFight => {
          let f = fight();
          let s = seed;
          let nerve = 8;
          for (const tt of turns) {
            const e = env({ hands: { left: null, right: 'knife' }, nerve });
            const input = { ...tt, item: 'salt' };
            if (turnProblem(f, input, e) !== null) continue;
            const r = resolveTurn(f, input, e, mulberry32, s);
            f = r.fight;
            s = r.rngState;
            nerve += r.nerve;
          }
          return f;
        };
        const a = run();
        expect(run()).toEqual(a);
        expect(a.band).toBeGreaterThanOrEqual(0);
        expect(a.band).toBeLessThanOrEqual(3);
        for (const p of [...Object.values(a.parts), ...Object.values(a.body)]) {
          expect(p.hp).toBeGreaterThanOrEqual(0);
          expect(p.hp).toBeLessThanOrEqual(p.max);
        }
        expect(a.reel).toBeLessThanOrEqual(RULES.reel.max);
      }),
      { numRuns: 150 },
    );
  });
});
