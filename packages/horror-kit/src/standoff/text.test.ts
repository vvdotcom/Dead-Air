import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { FIXTURE_WORDS as words, fixtureEnv, fixtureOpen, fixtureWallet } from '../__fixtures__/standoff.ts';
import { handOf } from './hand.ts';
import { planAction } from './plan.ts';
import { applyPlan, planIntent } from './round.ts';
import { cardText, fill, intentText, roundLineText, signed } from './text.ts';
import type { StandoffEnv } from './types.ts';

// A horror shaped like the one on the concept frame (four steps, starts on the second, film-shy, ASK first).
function twinsEnv(rightAnswer = 'talk:no-phone'): StandoffEnv {
  const env = fixtureEnv();
  env.block = {
    hold: 5,
    reach: ['YARD', 'STEPS', 'PORCH', 'DOOR'],
    startReach: 1,
    short: 'TWINS',
    want: { text: 'To be let in.', rightAnswer, onGet: 'inside' },
    shy: { film: true, light: false },
    lines: { ASK: 'CAN WE COME IN NOW?', light: 'THEY STAND IN IT' },
    intents: ['ASK', 'APPROACH', 'STARE'],
  };
  return env;
}
const itemName = (id: string) => fixtureData().items.items.find((i) => i.id === id)?.name ?? id;

describe('fill and signed', () => {
  it('fills {keys} and leaves unknown ones', () => {
    expect(fill('HOLD {n} {x}', { n: '-1' })).toBe('HOLD -1 {x}');
    expect([signed(2), signed(-1), signed(0)]).toEqual(['+2', '-1', '0']);
  });
});

describe('round lines (concept 07)', () => {
  it('writes the log as the concept frame does', () => {
    const env = twinsEnv();
    const w = fixtureWallet({ rider: { id: 'doc', patience: 3, max: 3 } });
    const s = fixtureOpen(env);
    applyPlan(s, env, planAction(s, env, w, 'light'), { actor: 'you', what: 'light', item: null, rider: null });
    s.deckAt = 1;
    applyPlan(s, env, planIntent(s, env, w), { actor: 'entity', what: 'APPROACH', item: null, rider: null });
    s.round = 2;
    s.played = [];
    applyPlan(s, env, planAction(s, env, w, 'film'), { actor: 'you', what: 'film', item: null, rider: null });
    applyPlan(s, env, planAction(s, env, w, 'rider'), { actor: 'rider', what: 'rider', item: null, rider: 'doc' });
    expect(s.lines.map((l) => roundLineText(l, env, words, itemName))).toEqual([
      'R1 YOU: LIGHT - THEY STAND IN IT',
      'R1 TWINS: APPROACH - STEPS > PORCH',
      'R2 YOU: FILM - HOLD -1, EXPOSURE +1',
      'R2 DOC: BREATHE. - NERVE +2',
    ]);
  });

  it('names an item, a reveal, a right answer, a skip and a back-off', () => {
    const env = twinsEnv();
    const w = fixtureWallet();
    const s = fixtureOpen(env);
    applyPlan(s, env, planAction(s, env, w, 'item', 'chalk'), { actor: 'you', what: 'item', item: 'chalk', rider: null });
    applyPlan(s, env, planAction(s, env, w, 'talk'), { actor: 'you', what: 'talk', item: null, rider: null });
    s.played = [];
    applyPlan(s, env, planAction(s, env, w, 'talk'), { actor: 'you', what: 'talk', item: null, rider: null });
    s.skipIntent = true;
    applyPlan(s, env, planIntent(s, env, w), { actor: 'entity', what: 'ASK', item: null, rider: null });
    applyPlan(s, env, planAction(s, env, w, 'back-off'), { actor: 'you', what: 'back-off', item: null, rider: null });
    expect(s.lines.map((l) => roundLineText(l, env, words, itemName))).toEqual([
      'R1 YOU: CHALK LINE - STEPS > YARD',
      'R1 YOU: TALK - LEARN THE WANT',
      'R1 YOU: TALK - RIGHT: HOLD -2',
      'R1 TWINS: ASK - SKIP THEIR MOVE',
      'R1 YOU: BACK OFF - THEY FOLLOW YOU',
    ]);
  });
});

describe('the intent box', () => {
  it("shows the move, its effect, the horror's line and the next move", () => {
    const env = twinsEnv();
    expect(intentText(fixtureOpen(env), env, words)).toEqual({ name: 'ASK', line: 'CAN WE COME IN NOW?', effect: "IF YOU DON'T ANSWER: NERVE -1", then: 'THEN: APPROACH' });
    expect(intentText(fixtureOpen(env, { deckAt: 2 }), env, words)).toMatchObject({ name: 'STARE', line: null, effect: 'IF YOU FILM: STATIC +2', then: 'THEN: ASK' });
  });
});

describe('cards (concept 07)', () => {
  it('cost and effect lines for every card', () => {
    const env = twinsEnv();
    const w = fixtureWallet({ rider: { id: 'doc', patience: 2, max: 3 }, inventory: { chalk: 1 } });
    const s = fixtureOpen(env, { wantKnown: true });
    const text = Object.fromEntries(handOf(s, env, w).map((c) => [c.action.id, cardText(c, s, env, w, words, itemName)]));
    expect(text['film']).toMatchObject({ key: '1', label: 'FILM', cost: '1 TAPE MIN', effect: ['HOLD -1', 'EXPOSURE +1'], state: null, dim: false });
    expect(text['light']).toMatchObject({ cost: '10% BATT', effect: ['REACH +1 IF SHY'], state: 'NO EFFECT', dim: true });
    expect(text['talk']).toMatchObject({ cost: '1 NERVE', effect: ['ANSWER IT', 'RIGHT: HOLD -2'] });
    expect(text['lie']).toMatchObject({ cost: 'ONCE / NIGHT', effect: ['HOLD -2'] });
    expect(text['item']).toMatchObject({ label: 'CHALK LINE', cost: 'ITEM X1', effect: ['REACH +2'] });
    expect(text['rider']).toMatchObject({ label: 'RIDE-ALONG', cost: 'PATIENCE 2/3', effect: ['NERVE +2'] });
    expect(text['wait']).toMatchObject({ cost: 'FREE', effect: ['NERVE +1', 'THEY ACT TWICE'] });
    expect(text['back-off']).toMatchObject({ cost: 'ENDS IT', effect: ['THEY FOLLOW YOU', 'NEXT: REACH -1'] });
  });

  it('a played card, a caught lie, a reveal and a refusal', () => {
    const env = twinsEnv();
    const w = fixtureWallet({ usedTonight: ['lie'], battery: 5 });
    const s = fixtureOpen(env, { played: ['film'] });
    const text = Object.fromEntries(handOf(s, env, w).map((c) => [c.action.id, cardText(c, s, env, w, words, itemName)]));
    expect(text['film']?.state).toBe('PLAYED');
    expect(text['lie']?.effect).toEqual(['CAUGHT: REACH -1']);
    expect(text['talk']?.effect).toEqual(['LEARN THE WANT', 'ANSWER IT']);
    expect(text['light']?.state).toBe('needs 10% battery');
    expect(text['item']?.label).toBe('FLARE');
  });
});
