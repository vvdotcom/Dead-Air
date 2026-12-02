import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { parkInHouse, withHouse } from '../__fixtures__/house.ts';
import { areaMapOf } from '../explore/area-map.ts';
import type { Pose } from '../explore/pose.ts';
import { areaPower, newPowerState, roomLightPools, switchableRooms, switchesOf, type RoomPool } from '../explore/power.ts';
import type { Command } from './commands.ts';
import { roomLit } from './house.ts';
import { runAll } from './run.ts';

const ctx = fixtureCtx(withHouse);
const at = (room: string, x: number): Pose => ({ room, x, facing: 'right', gait: 'still' });
const panel = at('cellar', 110);
const fuse = (slot?: number): Command => (slot === undefined ? { type: 'useItem', itemId: 'fuse', on: 'fuse-panel', at: panel } : { type: 'useItem', itemId: 'fuse', on: 'fuse-panel', at: panel, slot });
const reason = (cmds: Command[]): unknown => play(ctx, [...parkInHouse, ...cmds]).log.at(-1)?.numbers['reason'];

describe('explore/power', () => {
  it('reads the power block and the rooms a switch lights', () => {
    const mill = ctx.data.area.areas[0]!;
    expect(areaPower(mill)?.panel).toBe('fuse-panel');
    expect(areaPower(ctx.data.area.areas[1]!)).toBeNull();
    expect(switchableRooms(mill)).toEqual(['yard', 'shed']);
    expect(switchesOf(mill, 'shed')).toEqual(['shed-switch']);
    expect(newPowerState()).toEqual({ fuseFixed: false, breakerOn: false, lit: [] });
  });
});

describe('park', () => {
  it('sets the house power to power.start with a fresh panel, logged with its source', () => {
    const run = play(ctx, parkInHouse);
    expect(run.state.meters.power).toBe(50);
    expect(run.state.explore.power).toEqual(newPowerState());
    expect(run.log.find((e) => e.kind === 'meter' && e.numbers['meter'] === 'power')).toMatchObject({ src: ['area#/areas/0/power/start'], numbers: { applied: 50 } });
  });

  it('walking back from the van changes nothing', () => {
    const run = play(ctx, [...parkInHouse, fuse(2), { type: 'walkToVan' }, { type: 'walkToArea' }]);
    expect(run.state.explore.power.fuseFixed).toBe(true);
    expect(run.state.meters.power).toBe(50);
  });

  it('an area without power keeps the meter at 0', () => {
    const run = play(fixtureCtx(withHouse), [{ type: 'pickCall', areaId: 'quarry' }, { type: 'debugJump', phase: 'park' }, { type: 'park', spotId: 'near' }]);
    expect(run.state.meters.power).toBe(0);
  });
});

describe('the fuse', () => {
  it('refuses without a slot, outside the panel and on a good fuse, and keeps the fuse', () => {
    expect(reason([fuse()])).toBe('choose which fuse to replace (1-3)');
    expect(reason([fuse(4)])).toBe('the panel has fuses 1-3, not 4');
    expect(reason([fuse(1)])).toBe('fuse 1 is not the blown one');
    expect(play(ctx, [...parkInHouse, fuse(1)]).state.inventory['fuse']).toBe(1);
  });

  it('goes into the blown slot: the fuse is used up and logged with its source', () => {
    const run = play(ctx, [...parkInHouse, fuse(2)]);
    expect(run.state.inventory['fuse']).toBe(0);
    expect(run.state.explore.power.fuseFixed).toBe(true);
    expect(run.log.at(-1)).toMatchObject({ text: 'replaced fuse 2 of fuse-panel with the Spare fuse', numbers: { slot: 2, itemUsed: true }, src: ['area#/areas/0/power/fuse/blown'] });
    expect(reason([fuse(2), { type: 'debugGrantItem', itemId: 'fuse', qty: 1 }, fuse(2)])).toBe('the blown fuse is already replaced');
  });

  it('other items on the panel still only log', () => {
    const run = play(ctx, [...parkInHouse, { type: 'debugGrantItem', itemId: 'coffee', qty: 1 }, { type: 'useItem', itemId: 'coffee', on: 'fuse-panel', at: panel }]);
    expect(run.log.at(-1)?.text).toBe('used Coffee on fuse-panel (no rule yet)');
  });
});

describe('throwBreaker', () => {
  it('needs the fuse, the panel in reach, and only goes on once', () => {
    expect(reason([{ type: 'throwBreaker', at: panel }])).toBe('the breaker trips: the blown fuse is still in');
    expect(reason([fuse(2), { type: 'throwBreaker', at: at('cellar', 300) }])).toBe('fuse-panel is out of reach');
    const run = play(ctx, [...parkInHouse, fuse(2), { type: 'throwBreaker', at: panel }]);
    expect(run.state.explore.power.breakerOn).toBe(true);
    expect(run.log.at(-1)).toMatchObject({ text: 'threw the main breaker on fuse-panel', src: ['area#/areas/0/power/panel'] });
    expect(reason([fuse(2), { type: 'throwBreaker', at: panel }, { type: 'throwBreaker', at: panel }])).toBe('the main breaker is already on');
  });

  it('is refused where the area has no panel', () => {
    const plain = fixtureCtx();
    const run = play(plain, [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, { type: 'throwBreaker', at: at('yard', 40) }]);
    expect(run.log.at(-1)?.numbers['reason']).toBe('this area has no fuse panel');
  });
});

const powered: Command[] = [...parkInHouse, fuse(2), { type: 'throwBreaker', at: panel }];
const yardSwitch: Command = { type: 'interact', id: 'lamp-switch', at: at('yard', 55) };
const shedSwitch: Command = { type: 'interact', id: 'shed-switch', at: at('shed', 334) };
const tick = (steps = 1): Command => ({ type: 'tick', steps });

describe('room switches', () => {
  it('need the breaker and the power', () => {
    expect(reason([yardSwitch])).toBe('no power: the main breaker is off');
    expect(reason([fuse(2), { type: 'throwBreaker', at: panel }, { type: 'debugMeter', meter: 'power', amount: -100 }, yardSwitch])).toBe('no power: the house power is gone');
  });

  it('toggle the room light, logged with the switch source; roomLit follows', () => {
    let run = play(ctx, [...powered, yardSwitch, shedSwitch]);
    expect(run.state.explore.power.lit).toEqual(['yard', 'shed']);
    expect(roomLit(run.state, 'yard')).toBe(true);
    expect(run.log.at(-1)).toMatchObject({ text: 'switched the shed light on (2 lit)', numbers: { light: 'shed', lit: true, litRooms: 2 }, src: ['area#/areas/0/interactables/9/light'] });
    run = play(ctx, [...powered, yardSwitch, shedSwitch, yardSwitch]);
    expect(run.state.explore.power.lit).toEqual(['shed']);
    expect(roomLit(run.state, 'yard')).toBe(false);
  });

  it('keep the exploration rule in an area without power', () => {
    const plain = fixtureCtx();
    const run = play(plain, [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }, yardSwitch]);
    expect(run.log.at(-1)?.text).toBe('used lamp-switch (no rule yet)');
    expect(run.state.explore.power.lit).toEqual([]);
  });
});

describe('the drain', () => {
  it('costs drainPerLitRoomPerSecond times the lit rooms per step, in the area and in the van', () => {
    const run = play(ctx, [...powered, yardSwitch, shedSwitch, tick(4)]);
    expect(run.state.meters.power).toBe(50 - 0.5 * 2 * 4);
    expect(run.log.find((e) => e.kind === 'meter' && e.numbers['meter'] === 'power' && e.numbers['applied'] === -4)?.src).toEqual(['area#/areas/0/power/drainPerLitRoomPerSecond']);
    const van = play(ctx, [...powered, yardSwitch, { type: 'walkToVan' }]);
    const before = van.state.meters.power;
    expect(play(ctx, [...powered, yardSwitch, { type: 'walkToVan' }, tick(2)]).state.meters.power).toBe(before - 1);
  });

  it('nothing lit costs nothing', () => {
    expect(play(ctx, [...powered, tick(10)]).state.meters.power).toBe(50);
  });

  it('at 0 every room goes dark, logged once, and the switches refuse', () => {
    const run = play(ctx, [...powered, yardSwitch, shedSwitch, { type: 'debugMeter', meter: 'power', amount: -49 }, tick(3)]);
    expect(run.state.meters.power).toBe(0);
    expect(run.state.explore.power.lit).toEqual([]);
    expect(run.log.filter((e) => e.numbers['lightsOut'] === true)).toHaveLength(1);
    expect(reason([...powered.slice(parkInHouse.length), yardSwitch, { type: 'debugMeter', meter: 'power', amount: -50 }, tick(1), yardSwitch])).toBe('no power: the house power is gone');
  });
});

describe('roomLightPools', () => {
  it('writes one rect pool per lit room on the screen, reusing the out array', () => {
    const mill = ctx.data.area.areas[0]!;
    const map = areaMapOf(mill, ctx.data);
    const out: RoomPool[] = [];
    expect(roomLightPools(map, 'main', ['yard', 'loft', 'shed'], mill.power!.roomLight, out)).toBe(2);
    expect(out.slice(0, 2)).toEqual([
      { ramp: 'LIGHT', strip: 2, rect: [0, 40, 300, 200] },
      { ramp: 'LIGHT', strip: 2, rect: [310, 40, 300, 200] },
    ]);
    const first = out[0];
    expect(roomLightPools(map, 'main', ['shed'], mill.power!.roomLight, out)).toBe(1);
    expect(out[0]).toBe(first);
    expect(out[0]?.rect).toEqual([310, 40, 300, 200]);
    expect(roomLightPools(map, 'loft', ['loft'], mill.power!.roomLight, out)).toBe(1);
  });
});

describe('property: house power', () => {
  it('stays in bounds, and nothing is lit at 0', () => {
    const cmd = fc.oneof(
      fc.constant(yardSwitch),
      fc.constant(shedSwitch),
      fc.integer({ min: 1, max: 30 }).map((n) => tick(n)),
      fc.integer({ min: -60, max: 60 }).map((amount): Command => ({ type: 'debugMeter', meter: 'power', amount })),
    );
    fc.assert(
      fc.property(fc.array(cmd, { maxLength: 25 }), (cmds) => {
        const run = play(ctx, [...powered, ...cmds]);
        const p = run.state.meters.power;
        expect(p).toBeGreaterThanOrEqual(0);
        expect(p).toBeLessThanOrEqual(100);
        if (p === 0) expect(run.state.explore.power.lit).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });
});

describe('replay', () => {
  it('a night with the fuse, the breaker, switches and ticks replays equal', () => {
    const cmds = [...powered, yardSwitch, tick(3), shedSwitch, tick(5), yardSwitch, { type: 'walkToVan' } as Command, tick(2)];
    const run = play(ctx, cmds);
    expect(runAll(1, run.inputs, ctx).state).toEqual(run.state);
  });
});

describe('roomLit', () => {
  it('is false for a dark room', () => {
    expect(roomLit(play(ctx, parkInHouse).state, 'yard')).toBe(false);
  });
});
