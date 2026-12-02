// Spec tower (docs/TOWER_DESIGN.md): the floors the elevator serves on the real data: every cleared floor and the
// first one not cleared, never past it; a placed horror opens a fight in its room; a beaten one clears it.
import { beforeAll, describe, expect, it } from 'vitest';
import { dispatch, newRun, type Command, type Run, type RunContext } from 'horror-kit';
import { buttonState, floorCleared, FLOORS, roomHorrors, TOWER, topFloor } from '../src/scenes/tower.ts';
import { realContext } from './helpers.ts';

let ctx: RunContext;
beforeAll(async () => {
  ctx = await realContext();
});

const TOWER_ID = TOWER.start.call;

function inTower(): Run {
  let run = newRun(1996, ctx);
  for (const c of [
    { type: 'pickCall', areaId: TOWER_ID },
    { type: 'debugJump', phase: 'park' },
    { type: 'park', spotId: TOWER.start.parking },
  ] as Command[])
    run = dispatch(run, c, ctx);
  return run;
}

/** Marks a horror beaten tonight (the outcome a won fight leaves). */
function beat(run: Run, entity: string): void {
  run.state.lesser.tonight[entity] = { ...(run.state.lesser.tonight[entity] ?? {}), outcome: 'gone' } as never;
}

describe('the tower (spec tower)', () => {
  it('is the run a new game starts: in the lobby', () => {
    const run = inTower();
    expect(run.state.phase).toBe('area');
    expect(run.state.call).toBe(TOWER_ID);
  });

  it('every floor of the panel is a room of the tower with at least one horror', () => {
    const area = ctx.data.area.areas.find((a) => a.id === TOWER_ID);
    for (const f of FLOORS) {
      expect(area?.rooms?.some((r) => r.id === f.room), f.room).toBe(true);
      expect(roomHorrors(ctx.data, TOWER_ID, f.room).length, f.room).toBeGreaterThan(0);
    }
  });

  it('the panel serves the cleared floors and the first one not cleared, never past it', () => {
    const run = inTower();
    expect(topFloor(run.state, ctx.data, TOWER_ID)).toBe(1);
    beat(run, 'dark-gnome');
    expect(floorCleared(run.state, ctx.data, TOWER_ID, 'lobby')).toBe(true);
    expect(topFloor(run.state, ctx.data, TOWER_ID)).toBe(2);
    expect(buttonState(3, 'lobby', run.state, ctx.data, TOWER_ID)).toBe('dark');
    beat(run, 'night-guard');
    beat(run, 'the-temp');
    // 4F still has its horror: not cleared, so 4 is the top and 5 stays dark
    expect(topFloor(run.state, ctx.data, TOWER_ID)).toBe(4);
    expect(buttonState(4, 'lobby', run.state, ctx.data, TOWER_ID)).toBe('next');
    expect(buttonState(2, '2f', run.state, ctx.data, TOWER_ID)).toBe('here');
    expect(buttonState(5, 'lobby', run.state, ctx.data, TOWER_ID)).toBe('dark');
    beat(run, 'dial-tone');
    expect(topFloor(run.state, ctx.data, TOWER_ID)).toBe(5);
    beat(run, 'hat-man');
    expect(topFloor(run.state, ctx.data, TOWER_ID)).toBe(5);
    // the floors above five are future content: dark whatever you cleared
    expect(buttonState(6, 'lobby', run.state, ctx.data, TOWER_ID)).toBe('dark');
  });

  it('a placed horror fights in its own room; beaten, it is gone', () => {
    let run = inTower();
    run = dispatch(run, { type: 'startFight', entityId: 'night-guard', where: '2f' }, ctx);
    expect(run.state.fight?.entityId).toBe('night-guard');
    expect(run.state.fight?.where).toBe('2f');
    if (run.state.fight) run.state.fight.outcome = 'won';
    run = dispatch(run, { type: 'leaveFight' }, ctx);
    expect(run.state.lesser.tonight['night-guard']?.outcome).toBe('gone');
    expect(floorCleared(run.state, ctx.data, TOWER_ID, '2f')).toBe(true);
  });

  it('every placed horror can be fought where its placement says (its room, or fight.where)', () => {
    const area = ctx.data.area.areas.find((a) => a.id === TOWER_ID);
    for (const p of area?.placements ?? []) {
      if (!p.fight) continue;
      const run = dispatch(inTower(), { type: 'startFight', entityId: p.entity, where: p.fight.where ?? p.room }, ctx);
      expect(run.state.fight?.entityId, p.entity).toBe(p.entity);
      const e = ctx.data.entity.entities.find((x) => x.id === p.entity);
      expect(e?.combat?.backgrounds[p.fight.where ?? p.room], `${p.entity} background`).toBeTruthy();
      if (p.patrol) expect(p.x >= p.patrol.span[0] && p.x <= p.patrol.span[1], `${p.entity} starts on its patrol`).toBe(true);
    }
  });
});
