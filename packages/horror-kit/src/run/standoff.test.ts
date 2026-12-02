import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { dispatch } from './run.ts';
import { vanVisitDue } from './standoff-visits.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx();
const inArea = (spotId = 'near'): Command[] => [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId }];
const open = (run: Run, where?: string) => dispatch(run, where === undefined ? { type: 'triggerLesser', entityId: 'drifter' } : { type: 'triggerLesser', entityId: 'drifter', where }, ctx);
const end = (run: Run, outcome: string) => dispatch(run, { type: 'standoffOutcome', outcome }, ctx);
const last = (run: Run) => run.log.at(-1);

describe('opening a standoff (Req 2)', () => {
  it('triggerLesser opens it from data with its where, logged with its sources', () => {
    const run = open(play(ctx, inArea()), 'front-step');
    expect(run.state.pendingStandoff).toMatchObject({ entityId: 'drifter', where: 'front-step', source: 'area', round: 1, hold: 4, holdMax: 4, reach: 2, reachMax: 2, wantKnown: false });
    const entry = run.log.find((e) => e.numbers['standoffOpened'] === true);
    expect(entry?.text).toBe('standoff with The Drifter (front-step): hold 4, reach ROAD');
    expect(entry?.src).toEqual(['entity#/entities/2/standoff/hold', 'entity#/entities/2/standoff/startReach']);
    expect(open(play(ctx, inArea())).state.pendingStandoff?.where).toBe('area');
  });

  it('blocks every other Command while open, and the live clock (tick)', () => {
    const run = open(play(ctx, inArea()));
    expect(dispatch(run, { type: 'tick', steps: 1 }, ctx).log.at(-1)?.numbers['reason']).toBe('a standoff is open');
    expect(dispatch(run, { type: 'note', text: 'hi' }, ctx).log.at(-1)?.kind).toBe('info');
  });

  it('a follower starts one step closer, once (Req 2.2)', () => {
    const backed = end(open(play(ctx, inArea())), 'following');
    expect(backed.state.flags.following).toEqual(['drifter']);
    const again = open(backed);
    expect(again.state.pendingStandoff?.reach).toBe(1);
    expect(again.state.flags.following).toEqual([]);
    expect(again.log.find((e, i) => i > backed.log.length && e.numbers['standoffOpened'] === true)?.src).toContain('standoff#/actions/7/effect/nextStartReach');
    expect(open(end(again, 'gone')).log.at(-1)?.kind).toBe('error');
  });

  it('refuses a horror that left or got inside tonight (Req 2.3); the next night it may come back', () => {
    const gone = end(open(play(ctx, inArea())), 'gone');
    expect(last(open(gone))?.numbers['reason']).toBe('The Drifter left for tonight');
    const inside = end(open(play(ctx, inArea())), 'inside');
    expect(last(open(inside))?.numbers['reason']).toBe('The Drifter is already inside for tonight');
    expect(inside.state.lesser.tonight['drifter']?.outcome).toBe('inside');
  });

});

describe('closing a standoff (Req 5)', () => {
  it('records tonight\'s outcome and the last standoff, with the outcome source', () => {
    const run = end(open(play(ctx, inArea())), 'gone');
    expect(run.state.pendingStandoff).toBeNull();
    expect(run.state.lesser.tonight['drifter']).toEqual({ outcome: 'gone', used: [], vanVisited: false });
    expect(run.state.lesser.last).toMatchObject({ entityId: 'drifter', where: 'area', outcome: 'gone', rounds: 1, lines: [] });
    expect(last(run)).toMatchObject({ text: 'standoff with The Drifter: gone', src: ['standoff#/outcomes/gone'] });
  });

  it('got-want applies onGet: inside sets the flag; battery-zero empties the battery; others are logged', () => {
    const got = end(open(play(ctx, inArea())), 'got-want');
    expect(got.state.flags.inside).toEqual(['drifter']);
    expect(last(got)?.text).toBe('standoff with The Drifter: got-want (onGet: inside)');
    const drain = fixtureCtx((d) => (d.entity.entities[2]!.standoff!.want.onGet = 'battery-zero'));
    const drained = dispatch(dispatch(play(drain, inArea()), { type: 'triggerLesser', entityId: 'drifter' }, drain), { type: 'standoffOutcome', outcome: 'got-want' }, drain);
    expect(drained.state.packs[0]).toBe(0);
    expect(drained.log.some((e) => e.kind === 'meter' && e.src.includes('entity#/entities/2/standoff/want/onGet'))).toBe(true);
    const call = fixtureCtx((d) => (d.entity.entities[2]!.standoff!.want.onGet = 'names-a-call'));
    const named = dispatch(dispatch(play(call, inArea()), { type: 'triggerLesser', entityId: 'drifter' }, call), { type: 'standoffOutcome', outcome: 'got-want' }, call);
    expect(named.log.some((e) => e.text === 'names-a-call: no rule yet')).toBe(true);
  });

  it('refuses an unknown outcome or none open; a debug jump closes without an outcome', () => {
    expect(last(end(open(play(ctx, inArea())), 'cry'))?.kind).toBe('error');
    const jumped = dispatch(open(play(ctx, inArea())), { type: 'debugJump', phase: 'van' }, ctx);
    expect(jumped.state.lesser.last?.outcome).toBeNull();
    expect(jumped.state.lesser.tonight['drifter']?.outcome).toBeNull();
  });

  it('dusk clears tonight and the last standoff (the wants learned are kept: standoff-play.test.ts)', () => {
    const next = play(ctx, [...inArea(), { type: 'triggerLesser', entityId: 'drifter' }, { type: 'standoffOutcome', outcome: 'gone' }, { type: 'walkToVan' }, { type: 'endNight' }, { type: 'goToDawn' }, { type: 'nextNight' }]);
    expect(next.state.phase).toBe('dusk');
    expect(next.state.lesser).toEqual({ tonight: {}, last: null, wantsKnown: [] });
  });
});

describe('van visits (Req 6.3)', () => {
  it('are due once per night at a spot whose vanVisits names a lesser horror with a standoff', () => {
    const atVan = play(ctx, [...inArea('near'), { type: 'walkToVan' }]);
    expect(vanVisitDue(atVan.state, ctx.data)).toBe('drifter');
    const visited = dispatch(atVan, { type: 'vanVisit' }, ctx);
    expect(visited.state.pendingStandoff).toMatchObject({ where: 'van', source: 'van' });
    expect(vanVisitDue(visited.state, ctx.data)).toBeNull();
    const after = end(visited, 'following');
    expect(after.state.lesser.tonight['drifter']?.vanVisited).toBe(true);
    expect(vanVisitDue(after.state, ctx.data)).toBeNull();
    expect(last(dispatch(after, { type: 'vanVisit' }, ctx))?.numbers['reason']).toBe('The Drifter already came to the van tonight');
  });

  it('are not due away from the van, at a spot without visitors, or after it left', () => {
    expect(vanVisitDue(play(ctx, inArea('near')).state, ctx.data)).toBeNull();
    expect(vanVisitDue(play(ctx, [...inArea('far'), { type: 'walkToVan' }]).state, ctx.data)).toBeNull();
    const gone = play(ctx, [...inArea('near'), { type: 'triggerLesser', entityId: 'drifter' }, { type: 'standoffOutcome', outcome: 'gone' }, { type: 'walkToVan' }]);
    expect(vanVisitDue(gone.state, ctx.data)).toBeNull();
  });
});
