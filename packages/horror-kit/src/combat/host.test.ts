// A horror with a host (a person possessed by it): destroy any part and she is lost
// (ENRAGED: no capture, strikes x enrage.strike); broken with every part left, CAPTURE is still open.
import { describe, expect, it } from 'vitest';
import { RULES } from '../__fixtures__/fight.ts';
import { mulberry32 } from '../core/rng.ts';
import type { EntityCombat } from '../data/types.ts';
import { openFight, resolveTurn, turnProblem, type OpenFight, type TurnEnv, type TurnInput } from './fight.ts';

const HOST: EntityCombat = {
  portrait: 'host',
  parts: { head: 3, torso: 6, arm_left: 2, arm_right: 2, legs: 3 },
  deck: ['STRIKE'],
  saltWeak: true,
  start: { van: 2 },
  backgrounds: {},
  cursedTape: 'tape-host',
  host: { name: 'Wren', rider: 'wren', enrage: { strike: 1.5 } },
};
const env = (over: Partial<TurnEnv> = {}): TurnEnv => ({
  rules: RULES,
  entity: HOST,
  entityName: 'the Stranger',
  weapon: () => ({ hit: 95, damage: 2, reach: [0, 3] }),
  itemName: (id) => id,
  hands: { left: null, right: 'knife' },
  has: () => 1,
  nerve: 8,
  battery: 100,
  lit: false,
  blankCassette: true,
  ...over,
});
const t = (main: TurnInput['main'], target: string | null = null): TurnInput => ({ move: 'none', main, target, item: null });
const fresh = (): OpenFight => openFight('stranger', 'van', 'van', HOST, RULES, null, false);
/** The first RNG state whose turn hits (95% odds). */
function hitting(f: OpenFight, input: TurnInput): ReturnType<typeof resolveTurn> {
  for (let s = 0; s < 200; s++) {
    const r = resolveTurn(f, input, env(), mulberry32, s);
    if (r.fight.lines.some((l) => l.text.endsWith(': hit'))) return r;
  }
  throw new Error('no hit');
}

describe('a host inside the horror', () => {
  it('destroying a part enrages it: she is lost, capture is refused, its strikes hit 1.5x', () => {
    const f = fresh();
    f.parts['arm_left'] = { hp: 1, max: 2 };
    const r = hitting(f, t('attack', 'arm_left'));
    expect(r.fight.parts['arm_left']!.hp).toBe(0);
    expect(r.fight.enraged).toBe(true);
    expect(r.fight.lines.some((l) => l.text === 'ENRAGED: Wren is lost; the Stranger has all of her now')).toBe(true);
    const broken = { ...r.fight, broken: true };
    expect(turnProblem(broken, t('capture'), env())).toBe("Wren is lost: it can't be put on tape now");
    expect(turnProblem(broken, t('finish'), env())).toBeNull();
    // Its STRIKE (rules.strike 2) now takes 3.
    const strike = r.fight.lines.find((l) => l.who === 'it' && l.text.startsWith('STRIKE:'));
    if (strike) expect(strike.text).toMatch(/-3 \(/);
  });

  it('worn down to BROKEN with every part left, CAPTURE is open and its strikes stay normal', () => {
    const f = fresh();
    f.parts['torso'] = { hp: 3, max: 6 };
    const r = hitting(f, t('attack', 'torso'));
    expect(r.fight.parts['torso']!.hp).toBe(1);
    expect(r.fight.broken).toBe(true);
    expect(r.fight.enraged).toBe(false);
    expect(turnProblem(r.fight, t('capture'), env())).toBeNull();
    const strike = r.fight.lines.find((l) => l.who === 'it' && l.text.startsWith('STRIKE:'));
    if (strike) expect(strike.text).toMatch(/-2 \(/);
  });

  it('a horror without a host is never enraged', () => {
    const plain: EntityCombat = { ...HOST, host: undefined };
    const f = openFight('x', 'van', 'van', plain, RULES, null, false);
    f.parts['arm_left'] = { hp: 1, max: 2 };
    for (let s = 0; s < 200; s++) {
      const r = resolveTurn(f, t('attack', 'arm_left'), env({ entity: plain }), mulberry32, s);
      if (r.fight.parts['arm_left']!.hp === 0) {
        expect(r.fight.enraged).toBe(false);
        expect(turnProblem({ ...r.fight, broken: true }, t('capture'), env({ entity: plain }))).toBeNull();
        return;
      }
    }
    throw new Error('no hit');
  });
});
