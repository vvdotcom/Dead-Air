import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Pose } from '../explore/pose.ts';
import { meterValue } from '../meters/meters.ts';
import type { Command } from './commands.ts';
import { dispatch, runAll } from './run.ts';

const ctx = fixtureCtx();
const g = ctx.data.game;
const start: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'debugJump', phase: 'area' }];
const pose = (over: Partial<Pose> = {}): Pose => ({ room: 'shed', x: 400, facing: 'right', gait: 'still', ...over });
const tick = (at?: Pose, extra: { record?: boolean; light?: boolean } = {}): Command => ({ type: 'tick', steps: 1, ...extra, ...(at ? { at } : {}) });

describe('a tick with a pose', () => {
  it('stores the pose and logs a room change once', () => {
    const run = play(ctx, [...start, tick(pose()), tick(pose({ x: 420 })), tick(pose({ room: 'yard', x: 100 }))]);
    expect(run.state.explore.at).toEqual(pose({ room: 'yard', x: 100 }));
    expect(run.log.filter((e) => e.numbers['entered'] === true).map((e) => [e.numbers['room'], e.numbers['from']])).toEqual([
      ['shed', null],
      ['yard', 'shed'],
    ]);
    expect(run.state.location).toEqual({ kind: 'area', spot: null });
  });

  it('refuses a pose outside the walk span, in another room, or outside the area', () => {
    const bad = play(ctx, [...start, tick(pose({ x: 5 }))]);
    expect(bad.log.at(-1)).toMatchObject({ kind: 'error' });
    expect(bad.log.at(-1)?.text).toContain('outside the walk span');
    expect(bad.state.clockSec).toBe(0);
    const van = play(ctx, [...start, { type: 'debugJump', phase: 'van' }, tick(pose())]);
    expect(van.log.at(-1)?.text).toContain('a pose belongs to the area, not to van');
  });

  it('moves the location to the signal spot under the feet', () => {
    const spotted = fixtureCtx((d) => {
      const s = d.area.areas[0]!.signal![0]!;
      s.rect = [300, 0, 80, 10];
      s.room = 'shed';
    });
    expect(play(spotted, [...start, tick(pose({ x: 350 }))]).state.location).toEqual({ kind: 'spot', spot: 'roof' });
    expect(play(spotted, [...start, tick(pose({ x: 400 }))]).state.location).toEqual({ kind: 'area', spot: null });
  });

  it('adds the gait noise on top of the recording noise (D7)', () => {
    const decay = g.noise.decayPerSecond;
    expect(play(ctx, [...start, tick(pose({ gait: 'run' }))]).state.meters.noise).toBeCloseTo(g.noise.run - decay, 9);
    expect(play(ctx, [...start, tick(pose({ gait: 'walk' }))]).state.meters.noise).toBe(0);
    const recWalk = play(ctx, [...start, tick(pose({ gait: 'walk' }), { record: true })]).state.meters.noise;
    const recStill = play(ctx, [...start, tick(pose(), { record: true })]).state.meters.noise;
    expect(recWalk - recStill).toBeCloseTo(g.noise.walk, 9);
  });
});

describe('the camera light', () => {
  const drain = g.meters.battery.drainPerSecond;

  it('drains its rate per step, added to the recording drain', () => {
    const lit = play(ctx, [...start, tick(pose(), { light: true }), tick(pose(), { light: true })]).state;
    expect(meterValue(lit, 'battery')).toBeCloseTo(g.meters.battery.max - 2 * drain.light, 9);
    expect(lit.explore.light).toBe(true);
    const both = play(ctx, [...start, tick(pose(), { light: true, record: true })]).state;
    expect(meterValue(both, 'battery')).toBeCloseTo(g.meters.battery.max - drain.light - drain.recording, 9);
    expect(play(ctx, [...start, tick(pose(), { light: true }), tick(pose())]).state.explore.light).toBe(false);
  });

  it('works without a pose, and is refused (logged once) on a dead battery or outside the area', () => {
    const dead = play(ctx, [...start, { type: 'debugMeter', meter: 'battery', amount: -g.meters.battery.max }, tick(undefined, { light: true }), tick(undefined, { light: true })]);
    expect(dead.state.explore.light).toBe(false);
    expect(dead.log.filter((e) => e.text === 'light refused: the battery is dead')).toHaveLength(1);
    const van = play(ctx, [...start, { type: 'debugJump', phase: 'van' }, tick(undefined, { light: true })]);
    expect(van.log.some((e) => e.text.startsWith('light refused: the camera light works in the area'))).toBe(true);
  });

  it('goes out and the pose is forgotten when the run leaves the area', () => {
    const run = play(ctx, [...start, tick(pose(), { light: true }), { type: 'debugJump', phase: 'van' }]);
    expect(run.state.explore).toMatchObject({ at: null, light: false });
  });
});

describe('recording with a pose', () => {
  it('films what the viewfinder points at: the placed entity, invisible live, makes an entity-kept clip', () => {
    const run = play(ctx, [...start, tick(pose(), { record: true }), tick(pose(), { record: true }), tick(pose())]);
    const clip = run.state.clips[0];
    expect(clip).toMatchObject({ category: 'entity-kept', entityId: 'shade' });
    expect(clip?.exposure).toBeGreaterThan(0);
    expect(run.state.tape.clips[0]?.seen).toContain('shade');
    expect(run.log.filter((e) => e.numbers['firstSeen'] === true).map((e) => e.numbers['entity'])).toEqual(['shade']);
  });

  it('facing away from it films ordinary footage of the room only', () => {
    const run = play(ctx, [...start, tick(pose({ facing: 'left' }), { record: true }), tick(pose())]);
    expect(run.state.clips[0]).toMatchObject({ category: 'ordinary', entityId: null });
    expect(run.state.tape.clips[0]?.seen).not.toContain('shade');
  });

  it('a taken interactable is no longer filmed', () => {
    const atBox = pose({ x: 540, facing: 'right' });
    const seen = play(ctx, [...start, tick(atBox, { record: true }), tick(atBox)]).state.tape.clips[0]?.seen;
    expect(seen).toContain('flare-box');
    let run = play(ctx, start);
    run.state.explore.taken.push('flare-box');
    for (const c of [tick(atBox, { record: true }), tick(atBox)]) run = dispatch(run, c, ctx);
    expect(run.state.tape.clips[0]?.seen).not.toContain('flare-box');
  });

  it('replays to the same state', () => {
    const cmds: Command[] = [...start, tick(pose({ gait: 'walk' }), { record: true, light: true }), tick(pose({ x: 410 }), { record: true }), tick(pose({ room: 'yard', x: 100 }))];
    expect(runAll(1, cmds, ctx).state).toEqual(runAll(1, cmds, ctx).state);
  });
});

describe('parking and walking back are area time (Req 3.5)', () => {
  it('enters the area before the walk, with the same cost', () => {
    const run = play(ctx, [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }]);
    const walk = run.log.find((e) => e.kind === 'time' && e.text.startsWith('walk in from the van'));
    expect(walk?.phase).toBe('area');
    expect(walk?.numbers['steps']).toBe(10);
    const back = play(ctx, [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }, { type: 'walkToVan' }, { type: 'walkToArea' }]);
    expect(back.log.find((e) => e.kind === 'time' && e.text.startsWith('walk back to the area'))?.phase).toBe('area');
    expect(back.state.phase).toBe('area');
  });
});
