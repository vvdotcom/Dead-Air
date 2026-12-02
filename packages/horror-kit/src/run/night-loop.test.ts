// The night loop's rules (spec night-loop): an answered call leaves the scanner at dawn, later nights are harder
// (game.nightScaling), and the gas station on the road sells gas at the shop price.
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, quietNight } from '../__fixtures__/ctx.ts';
import { withFight } from '../__fixtures__/fight.ts';
import type { Command } from './commands.ts';
import { fightEnv } from './fight.ts';
import { nightScale, openCalls, scaled } from './lookup.ts';
import { dispatch } from './run.ts';

const ctx = fixtureCtx();
const withStation = fixtureCtx((d) => {
  d.game.van.gasStation = { shop: 'fuelPerGallon', minutes: 5 };
});

describe('an answered call leaves the scanner', () => {
  it('a quiet night marks its area done at dawn; the next dusk offers the others', () => {
    const run = play(ctx, [...quietNight('old-mill', 'near'), { type: 'nextNight' }]);
    expect(run.state.areas['old-mill']).toBe('done');
    expect(openCalls(run.state, ctx.data).map((a) => a.id)).toEqual(['quarry', 'pier']);
    expect(run.log.some((e) => e.numbers['areaDone'] === true)).toBe(true);
    const again = dispatch(run, { type: 'pickCall', areaId: 'old-mill' }, ctx);
    expect(again.log.at(-1)?.kind).toBe('error');
  });

  it('three nights answer three calls; then the run ends', () => {
    const run = play(ctx, [...quietNight('old-mill', 'near'), { type: 'nextNight' }, ...quietNight('quarry', 'near'), { type: 'nextNight' }, ...quietNight('pier', 'mid'), { type: 'nextNight' }]);
    expect(run.state.phase).toBe('ended');
    expect(Object.values(run.state.areas)).toEqual(['done', 'done', 'done']);
  });
});

describe('night scaling', () => {
  it('reads the factor of the night (1 when missing) and scales whole numbers, at least 1', () => {
    const night2 = play(ctx, [...quietNight('old-mill', 'near'), { type: 'nextNight' }]);
    expect(nightScale(play(ctx, []).state, ctx.data)).toBe(1);
    expect(nightScale(night2.state, ctx.data)).toBe(1.25);
    expect(scaled(4, 1.25)).toBe(5);
    expect(scaled(1, 0.1)).toBe(1);
    const none = fixtureCtx((d) => {
      delete d.game.nightScaling;
    });
    expect(nightScale(night2.state, none.data)).toBe(1);
  });
});

describe('night scaling in a fight', () => {
  it('on night 2 every part has x1.25 HP (rounded) and its STRIKE hits for x1.25', () => {
    const fctx = fixtureCtx(withFight);
    const open: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'startFight', entityId: 'drifter', where: 'door' }];
    const one = play(fctx, open);
    const two = play(fctx, [{ type: 'debugJump', phase: 'dawn' }, { type: 'nextNight' }, ...open]);
    expect(two.state.night).toBe(2);
    const hp = (r: typeof one) => Object.fromEntries(Object.entries(r.state.fight?.parts ?? {}).map(([k, v]) => [k, v.max]));
    for (const [k, v] of Object.entries(hp(one))) expect(hp(two)[k]).toBe(scaled(v, 1.25));
    const f = two.state.fight;
    if (!f) throw new Error('no fight');
    expect(fightEnv(two.state, f, fctx)?.rules.strike).toBe(scaled(fctx.data.game.combat?.strike ?? 0, 1.25));
  });
});

describe('the gas station', () => {
  const road: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }];

  it('sells gallons at the shop price on the road and takes its minutes', () => {
    const run = play(withStation, road);
    const next = dispatch(run, { type: 'refuel', gallons: 2 }, withStation);
    expect(next.state.meters.gas).toBe(run.state.meters.gas + 2);
    expect(next.state.meters.cash).toBe(run.state.meters.cash - 300);
    expect(next.state.clockSec).toBe((run.state.clockSec ?? 0) + 300);
  });

  it('is refused without a station, over the tank, and off the road', () => {
    const run = play(ctx, road);
    expect(dispatch(run, { type: 'refuel', gallons: 1 }, ctx).log.at(-1)?.numbers['reason']).toBe('there is no gas station on this road');
    expect(dispatch(play(withStation, road), { type: 'refuel', gallons: 20 }, withStation).log.at(-1)?.kind).toBe('error');
    expect(dispatch(play(withStation, []), { type: 'refuel', gallons: 1 }, withStation).log.at(-1)?.kind).toBe('error');
  });
});
