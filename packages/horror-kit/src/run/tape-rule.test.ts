// Rent or a power, never both: a cursed tape is sold (the cash, and the horror is remembered as sold) or played (the
// tape is used up and its horror's rule is yours on the next fight: it opens nearer, its first intents fail, with the
// camera down nothing finds you, the light is free). And a companion in a fight: her turn comes after yours; LURE
// (far: it comes closer and loses its move), HOLD (close: its move fails, your next swing can't miss), PULL (close or
// in its grip: you back a band, no roll), paid in pips; she sees through the viewfinder's lies.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { RULES, withFight } from '../__fixtures__/fight.ts';
import { mulberry32 } from '../core/rng.ts';
import type { EntityCombat, KitData } from '../data/types.ts';
import { openFight, resolveTurn, turnProblem, type TurnEnv } from '../combat/fight.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

function withRules(d: KitData): void {
  withFight(d);
  const drifter = d.entity.entities.find((e) => e.id === 'drifter')!;
  drifter.combat!.tapeRule = { name: 'NEARER IN THE DARK', text: 'its rule', fights: 1, eyes: 'R2', openBand: 2, skipFirst: 1, unseenDown: true };
}
const ctx = fixtureCtx(withRules);
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'tick', steps: 1, at: { room: 'yard', x: 100, facing: 'right', gait: 'still' } }, { type: 'debugGrantItem', itemId: 'tape-drifter', qty: 1 }];
const send = (run: Run, ...cmds: Command[]): Run => cmds.reduce((r, c) => dispatch(r, c, ctx), run);
const reason = (run: Run): unknown => run.log.at(-1)?.numbers['reason'];

describe('sell or play the tape', () => {
  it('selling pays and remembers the horror as sold', () => {
    const run = play(ctx, [...start, { type: 'sellTape', itemId: 'tape-drifter' }]);
    expect(run.state.inventory['tape-drifter']).toBe(0);
    expect(run.state.tapesSold).toEqual(['drifter']);
    expect(run.state.borrowed ?? null).toBeNull();
  });

  it('playing uses the tape up: nothing left to sell; its rule waits for the next fight', () => {
    const run = play(ctx, [...start, { type: 'playTape', itemId: 'tape-drifter' }]);
    expect(run.state.inventory['tape-drifter']).toBe(0);
    expect(run.state.borrowed).toEqual({ entityId: 'drifter', tape: 'tape-drifter', fights: 1 });
    expect(reason(send(run, { type: 'sellTape', itemId: 'tape-drifter' }))).toBe('no tape-drifter in the van stash');
  });

  it('the next fight opens under the rule: nearer, its first intent fails; then the tape is spent', () => {
    let run = play(ctx, [...start, { type: 'playTape', itemId: 'tape-drifter' }, { type: 'startFight', entityId: 'drifter', where: 'door' }]);
    const f = run.state.fight!;
    expect(f.band).toBe(2);
    expect(f.rule).toBe('NEARER IN THE DARK');
    run = send(run, { type: 'fightTurn', move: 'none', main: 'none' });
    expect(run.state.fight!.lines.some((l) => l.who === 'it' && l.text.endsWith('NEARER IN THE DARK'))).toBe(true);
    run = { ...run, state: { ...run.state, fight: { ...run.state.fight!, outcome: 'fled' } } };
    run = send(run, { type: 'leaveFight' });
    expect(run.state.borrowed).toBeNull();
  });
});

const KID: EntityCombat = { portrait: 'kid', parts: { head: 3, torso: 6, arm_left: 2, arm_right: 2, legs: 3 }, deck: ['STRIKE', 'STRIKE', 'STRIKE'], start: { door: 2 }, backgrounds: {} };
const env = (over: Partial<TurnEnv> = {}): TurnEnv => ({
  rules: RULES,
  entity: KID,
  entityName: 'it',
  weapon: () => undefined,
  itemName: (id) => id,
  hands: { left: null, right: null },
  has: () => 1,
  nerve: 8,
  battery: 100,
  lit: false,
  ...over,
});
const rng = mulberry32;

describe('a companion in the fight: her turn after yours', () => {
  const ally = { name: 'Ally', pips: 3, readsLies: true, acts: { lure: { cost: 1, bands: [0, 1] }, hold: { cost: 2, bands: [2, 3] }, pull: { cost: 1, bands: [2, 3] } } };
  const turn = (companion: 'wait' | 'lure' | 'hold' | 'pull', move: 'none' | 'advance' = 'none') => ({ move, main: 'none' as const, target: null, item: null, companion });
  const at = (band: number) => ({ ...openFight('kid', 'door', 'area', KID, RULES, null, false), band });

  it('needs her, the right distance (after your move) and the pips', () => {
    expect(turnProblem(at(1), turn('lure'), env())).toBe('no one is with you');
    expect(turnProblem(at(1), turn('hold'), env({ companion: ally }))).toBe("Ally can't hold at NEAR");
    expect(turnProblem(at(1), turn('hold', 'advance'), env({ companion: ally }))).toBeNull();
    expect(turnProblem(at(2), turn('lure'), env({ companion: ally }))).toBe("Ally can't lure at CLOSE");
    expect(turnProblem({ ...at(2), companionSpent: 2 }, turn('hold'), env({ companion: ally }))).toBe('Ally has no nerve left for that');
    expect(turnProblem({ ...at(2), companionSpent: 3 }, turn('wait'), env({ companion: ally }))).toBeNull();
  });

  it('LURE: it comes a band closer and spends its move on her', () => {
    const r = resolveTurn(at(1), turn('lure'), env({ companion: ally }), rng, 1);
    expect(r.fight.band).toBe(2);
    expect(r.fight.companionSpent).toBe(1);
    expect(r.fight.lines.some((l) => l.text === 'STRIKE: it turns to Ally')).toBe(true);
    expect(Object.values(r.fight.body).every((p) => p.hp === p.max)).toBe(true);
  });

  it('HOLD: its move fails and the next swing is sure; GRAPPLED, she drags it off you', () => {
    const r = resolveTurn(at(3), turn('hold'), env({ companion: ally }), rng, 1);
    expect(r.fight.band).toBe(2);
    expect(r.fight.lines.some((l) => l.text === 'STRIKE: Ally has hold of it')).toBe(true);
    expect(Object.values(r.fight.body).every((p) => p.hp === p.max)).toBe(true);
    for (let seed = 1; seed < 30; seed++) {
      const hit = resolveTurn(r.fight, { move: 'none', main: 'attack', target: 'head', item: null, companion: 'wait' }, env({ companion: ally }), rng, seed);
      expect(hit.fight.parts['head']!.hp).toBe(2);
    }
  });

  it('PULL out of its grip: its GRAB this round closes on nothing', () => {
    const grab: EntityCombat = { ...KID, deck: ['GRAB'] };
    const r = resolveTurn(at(3), turn('pull'), env({ companion: ally, entity: grab }), rng, 1);
    expect(r.fight.band).toBe(2);
    expect(r.fight.cameraLost).toBe(false);
    expect(r.fight.lines.some((l) => l.text === 'GRAB: you pull away')).toBe(true);
  });

  it('PULL: you back a band; out of its grip with no roll', () => {
    for (let seed = 1; seed < 20; seed++) {
      const r = resolveTurn(at(3), turn('pull'), env({ companion: ally }), rng, seed);
      expect(r.fight.band).toBeLessThan(3);
      expect(r.fight.companionSpent).toBe(1);
    }
  });

  it('with the rule of a played tape, the camera down hides you', () => {
    const f0 = { ...openFight('kid', 'door', 'area', KID, RULES, null, false), stance: 'down' as const };
    const r = resolveTurn(f0, { move: 'none', main: 'none', target: null, item: null }, env({ borrowed: { name: 'R', unseenDown: true, freeLight: false } }), rng, 1);
    expect(Object.values(r.fight.body).every((p) => p.hp === p.max)).toBe(true);
  });

  it('she reads its lies: at low Nerve the shown intent is the true one', () => {
    let lied = 0;
    for (let seed = 1; seed < 40; seed++) {
      const f0 = openFight('kid', 'door', 'area', { ...KID, deck: ['STRIKE', 'ASK', 'STARE', 'GRAB'] }, RULES, null, false);
      const e = env({ nerve: 1, companion: ally, entity: { ...KID, deck: ['STRIKE', 'ASK', 'STARE', 'GRAB'] } });
      const r = resolveTurn(f0, { move: 'none', main: 'none', target: null, item: null }, e, rng, seed);
      if (r.fight.outcome === null) expect(r.fight.lied).toBe(false);
      if (r.fight.warned) lied++;
    }
    expect(lied).toBeGreaterThan(0);
  });
});
