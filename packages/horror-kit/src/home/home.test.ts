// Spec home-base Req 9.1: rooms and upgrades bought, refused, their dusk effects, moving the kept house in, the knock.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { withFight } from '../__fixtures__/fight.ts';
import type { KitData } from '../data/types.ts';
import { replay } from '../run/replay.ts';
import type { Command } from '../run/commands.ts';
import { dispatch } from '../run/run.ts';
import type { Run, RunContext } from '../run/state.ts';

function withHome(d: KitData): void {
  withFight(d);
  d.home = {
    rooms: [
      { id: 'front', name: 'Front room', price: 0, upgrades: [{ id: 'candles', name: 'Candles', price: 10, effect: { staticAtDusk: 3 } }] },
      { id: 'den', name: 'Den', price: 0, upgrades: [{ id: 'curtains', name: 'Curtains', price: 5, effect: { staticAtDusk: 2 } }] },
      {
        id: 'cellar',
        name: 'Cellar',
        price: 40,
        upgrades: [
          { id: 'charger', name: 'Charger', price: 20, effect: { chargePacks: true } },
          { id: 'bench', name: 'Bench', price: 30, effect: { upgradeDiscount: 50 } },
          { id: 'pantry', name: 'Pantry', price: 5, effect: { giveAtDusk: { coffee: 2 }, cassetteAtDusk: 1 } },
        ],
      },
      { id: 'yard', name: 'Yard', price: 25, upgrades: [{ id: 'lamp', name: 'Lamp', price: 5, effect: { ward: true } }] },
    ],
    knock: { staticAtLeast: 30, entity: 'drifter', ignoreNerve: 2 },
  };
  const drifter = d.entity.entities.find((e) => e.id === 'drifter');
  if (drifter?.combat) drifter.combat.start['home'] = 1;
}

const ctx = fixtureCtx(withHome);
const cash = (run: Run): number => run.state.meters.cash;
const rejected = (run: Run): string | undefined => {
  const last = run.log[run.log.length - 1];
  return last?.kind === 'error' ? last.text : undefined;
};
/** Static set for the next dusk, then one quiet night to reach it. */
function toNextDusk(run: Run, c: RunContext, staticAt: number): Run {
  let r = dispatch(run, { type: 'debugMeter', meter: 'static', amount: staticAt - run.state.meters.static }, c);
  for (const cmd of [
    { type: 'pickCall', areaId: 'old-mill' },
    { type: 'arrive' },
    { type: 'park', spotId: 'far' },
    { type: 'walkToVan' },
    { type: 'endNight' },
    { type: 'goToDawn' },
    { type: 'nextNight' },
  ] as Command[])
    r = dispatch(r, cmd, c);
  return r;
}

describe('the house (spec home-base)', () => {
  it('starts with the free rooms and nothing else', () => {
    const run = play(ctx, []);
    expect(run.state.home).toEqual({ rooms: ['front', 'den'], upgrades: [], knock: null });
  });

  it('a game without home data has no house, and its Commands are refused', () => {
    const plain = fixtureCtx();
    const run = play(plain, [{ type: 'buyRoom', id: 'cellar' }]);
    expect(run.state.home).toBeUndefined();
    expect(rejected(run)).toContain('no house');
  });

  it('buys a room and an upgrade for it; the cash goes down by the prices', () => {
    const run = play(ctx, [
      { type: 'buyRoom', id: 'cellar' },
      { type: 'buyHomeUpgrade', id: 'charger' },
    ]);
    expect(run.state.home?.rooms).toContain('cellar');
    expect(run.state.home?.upgrades).toEqual(['charger']);
    expect(cash(run)).toBe((100 - 40 - 20) * 100);
  });

  it('refuses an upgrade for a room not owned, a room twice, and what the cash does not cover', () => {
    expect(rejected(play(ctx, [{ type: 'buyHomeUpgrade', id: 'charger' }]))).toContain('needs the cellar');
    expect(rejected(play(ctx, [{ type: 'buyRoom', id: 'front' }]))).toContain('already yours');
    const poor = play(ctx, [
      { type: 'buyRoom', id: 'cellar' },
      { type: 'buyRoom', id: 'yard' },
      { type: 'buyHomeUpgrade', id: 'bench' },
      { type: 'buyHomeUpgrade', id: 'charger' },
    ]);
    expect(rejected(poor)).toContain('not enough cash');
    expect(poor.state.home?.upgrades).toEqual(['bench']);
  });

  it('applies the dusk effects at the next dusk: Static down by the sum, items, cassettes, packs full', () => {
    let run = play(ctx, [
      { type: 'buyHomeUpgrade', id: 'candles' },
      { type: 'buyHomeUpgrade', id: 'curtains' },
      { type: 'buyRoom', id: 'cellar' },
      { type: 'buyHomeUpgrade', id: 'pantry' },
    ]);
    const cassettes = run.state.cassettes.length;
    run = toNextDusk(run, ctx, 20);
    expect(run.state.phase).toBe('dusk');
    expect(run.state.meters.static).toBe(20 - 5);
    expect(run.state.inventory['coffee']).toBe(2);
    expect(run.state.cassettes.length).toBe(cassettes + 1);
  });

  it('the charger fills every pack at dusk', () => {
    let run = play(ctx, [
      { type: 'buyRoom', id: 'cellar' },
      { type: 'buyHomeUpgrade', id: 'charger' },
    ]);
    run = dispatch(run, { type: 'debugMeter', meter: 'battery', amount: -60 }, ctx);
    expect(run.state.packs[0]).toBe(40);
    run = toNextDusk(run, ctx, 0);
    expect(run.state.packs.every((p) => p === 100)).toBe(true);
  });

  it('the workbench takes its percent off a van upgrade', () => {
    const run = play(ctx, [
      { type: 'buyRoom', id: 'cellar' },
      { type: 'buyHomeUpgrade', id: 'bench' },
      { type: 'buyUpgrade', id: 'belt' },
    ]);
    expect(run.state.upgrades).toEqual(['belt']);
    expect(cash(run)).toBe((100 - 40 - 30 - 10) * 100);
  });

  it('moveIn adds the kept rooms and upgrades, applies the new upgrades now, and never takes any away', () => {
    let run = play(ctx, [{ type: 'debugMeter', meter: 'static', amount: 10 }]);
    run = dispatch(run, { type: 'moveIn', rooms: ['cellar'], upgrades: ['candles', 'pantry'] }, ctx);
    expect(run.state.home?.rooms).toEqual(['front', 'den', 'cellar']);
    expect(run.state.home?.upgrades).toEqual(['candles', 'pantry']);
    expect(run.state.meters.static).toBe(7);
    expect(run.state.inventory['coffee']).toBe(2);
    expect(cash(run)).toBe(100 * 100);
    run = dispatch(run, { type: 'moveIn', rooms: [], upgrades: [] }, ctx);
    expect(run.state.home?.upgrades).toEqual(['candles', 'pantry']);
    expect(rejected(dispatch(run, { type: 'moveIn', rooms: ['attic'], upgrades: [] }, ctx))).toContain('"attic"');
  });

  it('moveIn skips an upgrade whose room the house does not have', () => {
    const run = play(ctx, [{ type: 'moveIn', rooms: [], upgrades: ['lamp'] }]);
    expect(run.state.home?.upgrades).toEqual([]);
  });

  it('knocks at dusk once Static reaches the threshold; answering opens a fight at home with no game time', () => {
    let run = toNextDusk(play(ctx, []), ctx, 30);
    expect(run.state.home?.knock).toBe('drifter');
    run = dispatch(run, { type: 'answerDoor' }, ctx);
    expect(run.state.fight?.entityId).toBe('drifter');
    expect(run.state.fight?.where).toBe('home');
    // Back off to FAR, then flee.
    for (let i = 0; i < 12 && run.state.fight?.outcome === null; i++) {
      const move = run.state.fight.band === 0 ? 'flee' : 'back';
      run = dispatch(run, { type: 'fightTurn', move, main: 'none' }, ctx);
    }
    expect(run.state.fight?.outcome).not.toBeNull();
    run = dispatch(run, { type: 'leaveFight' }, ctx);
    expect(run.state.fight).toBeNull();
    expect(run.state.clockSec).toBeNull();
    expect(run.state.home?.knock).toBeNull();
  });

  it('no knock under the threshold, nor with a ward', () => {
    expect(toNextDusk(play(ctx, []), ctx, 29).state.home?.knock).toBeNull();
    const warded = toNextDusk(play(ctx, [{ type: 'buyRoom', id: 'yard' }, { type: 'buyHomeUpgrade', id: 'lamp' }]), ctx, 40);
    expect(warded.state.home?.knock).toBeNull();
  });

  it('leaving with the knock unanswered costs Nerve', () => {
    let run = toNextDusk(play(ctx, []), ctx, 30);
    const nerve = run.state.meters.nerve;
    run = dispatch(run, { type: 'pickCall', areaId: 'quarry' }, ctx);
    expect(run.state.phase).toBe('drive');
    expect(run.state.meters.nerve).toBe(nerve - 2);
    expect(run.state.home?.knock).toBeNull();
  });

  it('replays to the same house', () => {
    const run = toNextDusk(play(ctx, [{ type: 'moveIn', rooms: ['cellar'], upgrades: ['pantry'] }, { type: 'buyHomeUpgrade', id: 'charger' }]), ctx, 30);
    const again = replay(ctx, run.seed, run.inputs);
    expect(again.state.home).toEqual(run.state.home);
    expect(again.state.meters).toEqual(run.state.meters);
  });
});
