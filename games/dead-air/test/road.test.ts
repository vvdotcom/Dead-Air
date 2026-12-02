import { beforeAll, describe, expect, it } from 'vitest';
import { deltaOf, describeOption, dispatch, newRun, type Command, type Run, type RunContext } from 'horror-kit';
import { realContext, rngStateFor } from './helpers.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

function onRoad(eventIds: string[], before: Command[] = [], next?: { odds: number; success: boolean }): Run {
  let run = newRun(1996, ctx);
  for (const c of [...before, { type: 'pickCall', areaId: 'vance-farmhouse' } as Command]) run = dispatch(run, c, ctx);
  run.state.drive = { eventIds, resolved: {}, driveMinutesCut: 0 };
  if (next) run.state.rngState = rngStateFor(next.odds, next.success);
  return run;
}

const event = (id: string) => {
  const e = ctx.data.events.roadEvents.find((x) => x.id === id);
  if (!e) throw new Error(id);
  return e;
};

describe('road events on the real data', () => {
  it('the data\'s eventsPerDrive events are drawn per drive (one, spec highway)', () => {
    const run = dispatch(newRun(1996, ctx), { type: 'pickCall', areaId: 'vance-farmhouse' }, ctx);
    const road = ctx.data.area.areas.find((a) => a.eventsPerDrive !== undefined);
    expect(road?.eventsPerDrive).toBe(1);
    expect(run.state.drive?.eventIds).toHaveLength(1);
  });

  it('"Cut him off" cuts the 10-minute drive to nothing; the gas is still paid', () => {
    let run = onRoad(['rival'], [], { odds: 55, success: true });
    run = dispatch(run, { type: 'chooseOption', eventId: 'rival', index: 0 }, ctx);
    const before = run.log.length;
    run = dispatch(run, { type: 'arrive' }, ctx);
    expect(deltaOf(run.log.slice(before))).toEqual({ gas: -0.64 });
  });

  it('"Call 911" needs signal: open on the highway, closed at the van', () => {
    const run = onRoad(['overpass']);
    expect(describeOption(event('overpass'), 1, run.state, ctx.data)?.requirement.met).toBe(true);
    run.state.location = { kind: 'van', spot: null };
    expect(describeOption(event('overpass'), 1, run.state, ctx.data)?.requirement).toEqual({ met: false, reason: 'needs 1 bar(s) of signal (0 here)' });
  });

  it('"Del siphons" is closed without Del and open with him', () => {
    expect(describeOption(event('out-of-gas'), 2, onRoad(['out-of-gas']).state, ctx.data)?.requirement.met).toBe(false);
    expect(describeOption(event('out-of-gas'), 2, onRoad(['out-of-gas'], [{ type: 'pickRider', id: 'del' }]).state, ctx.data)?.requirement.met).toBe(true);
  });

  it('"Pick her up" opens the Hitchhiker standoff at the van', () => {
    const run = dispatch(onRoad(['hitchhiker'], [], { odds: 60, success: true }), { type: 'chooseOption', eventId: 'hitchhiker', index: 0 }, ctx);
    expect(run.state.pendingStandoff).toMatchObject({ entityId: 'hitchhiker', where: 'van', source: 'road', round: 1, hold: 4 });
  });

  it('the overpass records the Mothman omen when drawn', () => {
    for (let seed = 1; seed < 80; seed++) {
      const run = dispatch(newRun(seed, ctx), { type: 'pickCall', areaId: 'vance-farmhouse' }, ctx);
      if (run.state.drive?.eventIds.includes('overpass')) {
        expect(run.state.flags.omen).toBe('mothman');
        return;
      }
    }
    throw new Error('no seed drew the overpass');
  });
});

describe('Della knows the road (riders skill.road.foresee)', () => {
  it('in the party, she names at dusk the event the drive then draws', async () => {
    const { foreseeRow } = await import('../src/scenes/dusk-rows.ts');
    for (const seed of [1, 7, 1996, 2026]) {
      const dusk = newRun(seed, ctx);
      dusk.state.recruited = ['della'];
      const row = foreseeRow(dusk.state, ctx.data, ctx.rng);
      const drive = dispatch(dusk, { type: 'pickCall', areaId: 'vance-farmhouse' }, ctx);
      const title = ctx.data.events.roadEvents.find((e) => e.id === drive.state.drive?.eventIds[0])?.title ?? '';
      expect(row?.text).toBe(`DELLA KNOWS THIS ROAD: ${title.toUpperCase()}`);
    }
    expect(foreseeRow(newRun(1, ctx).state, ctx.data, ctx.rng)).toBeNull();
  });

  it('on the card she says what the picked option leads to, one way when it is sure', async () => {
    const { foresight } = await import('../src/scenes/drive-card.ts');
    const run = onRoad(['hitchhiker']);
    expect(foresight(event('hitchhiker'), 0, run.state, ctx.data)).toBeNull();
    run.state.recruited = ['della'];
    expect(foresight(event('hitchhiker'), 2, run.state, ctx.data)).toBe('DELLA: IF IT WORKS, CASH +40 DOLLARS, CONSCIENCE -1, EXPOSURE +1. IF IT GOES WRONG, STATIC +5.');
    const sure = event('overpass').options.findIndex((o) => o.odds === 100);
    expect(foresight(event('overpass'), sure, run.state, ctx.data)).toMatch(/^DELLA: [^.]*\.$/);
  });

  it('once she is freed, the hitchhiker is never on the road again', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = newRun(seed, ctx);
      r.state.exorcised = ['hitchhiker'];
      expect(dispatch(r, { type: 'pickCall', areaId: 'vance-farmhouse' }, ctx).state.drive?.eventIds).not.toContain('hitchhiker');
    }
  });
});
