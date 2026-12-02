import { describe, expect, it } from 'vitest';
import { fixtureEnv, fixtureOpen, fixtureWallet } from '../__fixtures__/standoff.ts';
import { handOf, riderCanHelp, standoffItems } from './hand.ts';

const env = fixtureEnv();

describe('handOf', () => {
  it('lists the actions in data order with their keys; ITEM shows the first carried standoff item', () => {
    const hand = handOf(fixtureOpen(), env, fixtureWallet());
    expect(hand.map((c) => c.action.key)).toEqual(['1', '2', '3', '4', '5', '7', '8']);
    const item = hand.find((c) => c.action.id === 'item');
    expect(item).toMatchObject({ items: ['flare', 'chalk', 'map', 'bell'], item: 'flare', index: 4 });
    expect(item?.plan.effect.hold).toBe(-1);
  });

  it('the item choice picks the shown item; a choice not carried falls back to the first', () => {
    expect(handOf(fixtureOpen(), env, fixtureWallet(), 'chalk').find((c) => c.action.id === 'item')?.item).toBe('chalk');
    expect(handOf(fixtureOpen(), env, fixtureWallet({ inventory: { map: 1 } }), 'chalk').find((c) => c.action.id === 'item')?.item).toBe('map');
  });

  it('hides ITEM without standoff items, and RIDE-ALONG without a rider who can help (Req 3.1)', () => {
    const none = handOf(fixtureOpen(), env, fixtureWallet({ inventory: { coffee: 2 } }));
    expect(none.some((c) => c.action.id === 'item')).toBe(false);
    expect(standoffItems(env, fixtureWallet({ inventory: { coffee: 2, chalk: 0 } }))).toEqual([]);
    const withRider = handOf(fixtureOpen(), env, fixtureWallet({ rider: { id: 'doc', patience: 1, max: 3 } }));
    expect(withRider.map((c) => c.action.id)).toContain('rider');
    expect(riderCanHelp(env, fixtureWallet({ rider: { id: 'doc', patience: 0, max: 3 } }))).toBe(false);
    expect(riderCanHelp(env, fixtureWallet({ rider: { id: 'pal', patience: 3, max: 3 } }))).toBe(false);
  });

  it('each card carries its plan, refusals included', () => {
    const hand = handOf(fixtureOpen(env, { played: ['film'] }), env, fixtureWallet());
    expect(hand.find((c) => c.action.id === 'film')?.plan.refused).toBe('FILM was played this round');
    expect(hand.find((c) => c.action.id === 'talk')?.plan.refused).toBeNull();
  });
});
