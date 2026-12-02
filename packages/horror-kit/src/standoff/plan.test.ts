import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { fixtureEnv, fixtureOpen, fixtureWallet } from '../__fixtures__/standoff.ts';
import { namesAction, planAction } from './plan.ts';

const env = fixtureEnv();
const w = fixtureWallet();

describe('planAction: costs', () => {
  it('FILM pays tape minutes and films them; refused without a cassette, tape or a camera that records', () => {
    const p = planAction(fixtureOpen(), env, w, 'film');
    expect(p).toMatchObject({ refused: null, footage: 1, cost: { tapeMinutes: -1 } });
    expect(p.src.tapeMinutes).toEqual(['standoff#/actions/0/cost/tapeMinutes']);
    expect(planAction(fixtureOpen(), env, fixtureWallet({ cassette: false }), 'film').refused).toBe('no cassette in the camera');
    expect(planAction(fixtureOpen(), env, fixtureWallet({ tapeMinutes: 0.5 }), 'film').refused).toBe('less than 1 tape min left');
    expect(planAction(fixtureOpen(), env, fixtureWallet({ cantRecord: 'the battery is empty' }), 'film').refused).toBe('the battery is empty');
  });

  it('LIGHT needs its battery; TALK pays nerve; LIE, WAIT and BACK OFF are free', () => {
    expect(planAction(fixtureOpen(), env, fixtureWallet({ battery: 9 }), 'light').refused).toBe('needs 10% battery');
    expect(planAction(fixtureOpen(), env, w, 'light').cost.battery).toBe(-10);
    expect(planAction(fixtureOpen(), env, w, 'talk').cost.nerve).toBe(-1);
    for (const id of ['lie', 'wait', 'back-off']) expect(planAction(fixtureOpen(), env, w, id).cost).toEqual(planAction(fixtureOpen(), env, w, 'wait').cost);
    expect(Object.values(planAction(fixtureOpen(), env, w, 'wait').cost).every((v) => v === 0)).toBe(true);
  });

  it('refuses an unknown action, a card played this round, and a full round (the plan still says what it does)', () => {
    expect(planAction(fixtureOpen(), env, w, 'dance').refused).toBe('unknown action "dance"');
    const played = planAction(fixtureOpen(env, { played: ['film'] }), env, w, 'film');
    expect(played.refused).toBe('FILM was played this round');
    expect(played.effect.hold).toBe(-1);
    expect(planAction(fixtureOpen(env, { played: ['film', 'talk'] }), env, w, 'lie').refused).toBe('no actions left this round');
  });
});

describe('planAction: effects', () => {
  it('FILM on a film-shy horror: Hold -1, exposure on the clip, no Static now (design D5)', () => {
    const p = planAction(fixtureOpen(), env, w, 'film');
    expect(p.effect).toMatchObject({ hold: -1, exposure: 1, static: 0 });
    expect(p.flags.filming).toBe(true);
    const bold = fixtureEnv();
    bold.block = { ...bold.block, shy: { film: false } };
    expect(planAction(fixtureOpen(bold), bold, w, 'film').effect).toMatchObject({ hold: 0, exposure: 1 });
  });

  it('exposure without footage is Static at once, at exposureToStatic', () => {
    const data = fixtureData();
    data.standoff.actions[1]!.effect = { exposure: 1 };
    const e = fixtureEnv(data);
    const p = planAction(fixtureOpen(e), e, w, 'light');
    expect(p.effect).toMatchObject({ exposure: 1, static: 2 });
    expect(p.src.static).toEqual(['game#/meters/static/exposureToStatic']);
  });

  it('LIGHT does nothing to a horror that is not light-shy, and pushes a light-shy one back', () => {
    const p = planAction(fixtureOpen(), env, w, 'light');
    expect(p.note).toBe('no-effect');
    expect(p.effect.reach).toBe(0);
    const shy = fixtureEnv();
    shy.block = { ...shy.block, shy: { light: true } };
    const q = planAction(fixtureOpen(shy, { reach: 1 }), shy, w, 'light');
    expect(q.effect.reach).toBe(1);
    expect(q.src.reach).toEqual(['standoff#/actions/1/effect/reachIfShy']);
  });

  it('TALK reveals the want first, then answers it when the want names TALK (Req 4.7)', () => {
    const first = planAction(fixtureOpen(), env, w, 'talk');
    expect(first).toMatchObject({ note: 'reveal', flags: { revealWant: true, answersAsk: true, rightAnswer: false }, effect: { hold: 0 } });
    expect(planAction(fixtureOpen(env, { wantKnown: true }), env, w, 'talk').effect.hold).toBe(0);
    const talker = fixtureEnv();
    talker.block = { ...talker.block, want: { ...talker.block.want, rightAnswer: 'talk:no-ride' } };
    expect(namesAction(talker, 'talk')).toBe(true);
    expect(namesAction(talker, 'tal')).toBe(false);
    expect(planAction(fixtureOpen(talker), talker, w, 'talk').effect.hold).toBe(0);
    const right = planAction(fixtureOpen(talker, { wantKnown: true }), talker, w, 'talk');
    expect(right).toMatchObject({ note: 'right-answer', flags: { rightAnswer: true, revealWant: false }, effect: { hold: -2 } });
  });

  it('LIE: Hold -2 the first time tonight, then it backfires with ifKnown (Req 4.5)', () => {
    const p = planAction(fixtureOpen(), env, w, 'lie');
    expect(p).toMatchObject({ effect: { hold: -2, reach: 0 }, flags: { limitUsed: true }, note: null });
    const again = planAction(fixtureOpen(), env, fixtureWallet({ usedTonight: ['lie'] }), 'lie');
    expect(again).toMatchObject({ effect: { hold: 0, reach: -1 }, note: 'backfire' });
    expect(again.src.reach).toEqual(['standoff#/actions/3/effect/ifKnown/reach']);
  });

  it('ITEM: each item block; the want named by an item; lure has no rule yet; refusals', () => {
    expect(planAction(fixtureOpen(), env, w, 'item', 'chalk').effect.reach).toBe(2);
    expect(planAction(fixtureOpen(), env, w, 'item', 'flare').effect.hold).toBe(-1);
    const map = planAction(fixtureOpen(), env, w, 'item', 'map');
    expect(map).toMatchObject({ effect: { hold: -2 }, flags: { rightAnswer: true }, note: 'right-answer', cost: { items: -1 } });
    expect(map.src.hold).toEqual(['items#/items/5/standoff/holdIfRightAnswer']);
    expect(planAction(fixtureOpen(), env, w, 'item', 'bell')).toMatchObject({ refused: 'no rule yet', note: 'no-rule' });
    expect(planAction(fixtureOpen(), env, w, 'item').refused).toBe('no item chosen');
    expect(planAction(fixtureOpen(), env, w, 'item', 'coffee').refused).toBe('coffee has no standoff use');
    expect(planAction(fixtureOpen(), env, fixtureWallet({ inventory: {} }), 'item', 'chalk').refused).toBe('no Chalk line left');
  });

  it('RIDE-ALONG: each rider skill; refused without a rider or patience', () => {
    const rider = (id: string, patience = 3) => fixtureWallet({ rider: { id, patience, max: 3 } });
    expect(planAction(fixtureOpen(), env, rider('doc'), 'rider')).toMatchObject({ effect: { nerve: 2 }, cost: { patience: -1 } });
    expect(planAction(fixtureOpen(), env, rider('ace'), 'rider').effect.reach).toBe(1);
    expect(planAction(fixtureOpen(), env, rider('ham'), 'rider').flags.skipIntent).toBe(true);
    expect(planAction(fixtureOpen(), env, rider('doc', 0), 'rider').refused).toBe('no patience left');
    expect(planAction(fixtureOpen(), env, w, 'rider').refused).toBe('no patience left');
    expect(planAction(fixtureOpen(), env, rider('pal'), 'rider').refused).toBe('no ride-along to help');
  });

  it('WAIT: Nerve +1 and the horror acts twice; BACK OFF ends as following', () => {
    expect(planAction(fixtureOpen(), env, w, 'wait')).toMatchObject({ effect: { nerve: 1 }, flags: { actsTwice: true } });
    expect(planAction(fixtureOpen(), env, w, 'back-off')).toMatchObject({ ends: 'following', note: null });
  });

  it('predicts the ending: Hold to 0 is gone, Reach to 0 gives the want (onGet inside)', () => {
    expect(planAction(fixtureOpen(env, { hold: 1 }), env, w, 'film').ends).toBe('gone');
    expect(planAction(fixtureOpen(env, { reach: 1 }), env, fixtureWallet({ usedTonight: ['lie'] }), 'lie').ends).toBe('inside');
    expect(planAction(fixtureOpen(), env, w, 'film').ends).toBeNull();
  });
});
