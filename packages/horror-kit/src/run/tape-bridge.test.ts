import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import { editsOf } from '../tape/edit.ts';
import type { Command } from './commands.ts';
import { deltaOf } from './preview.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';
import { pruneDeck } from './tape-bridge.ts';

const ctx = fixtureCtx();
const toArea: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }];
const kept: Command = { type: 'record', minutes: 3, category: 'entity-kept', entityId: 'shade' };
const plain: Command = { type: 'record', minutes: 2, category: 'ordinary', entityId: null };

function at(cmds: Command[], seed = 1): Run {
  return play(ctx, [...toArea, ...cmds], seed);
}

describe('record through the tape deck', () => {
  it('films one tape clip per record, with the same listing values as before', () => {
    const run = at([plain, kept]);
    const [a, b] = run.state.tape.clips;
    expect(a).toMatchObject({ id: 'tape-1', samples: 1200, seconds: 120, cassetteId: 'cassette-1', areaId: 'old-mill', seen: [], closedBy: 'released' });
    expect(b).toMatchObject({ id: 'tape-2', samples: 1800, seen: ['shade'] });
    expect(b?.spans).toHaveLength(1);
    expect(b?.spans[0]?.seen[0]).toMatchObject({ of: 'shade', entity: true, state: { facingLens: true } });
    expect(run.state.clips.map((c) => [c.id, c.tapeId, c.category, c.minutes, c.exposure, c.entityId])).toEqual([
      ['clip-1', 'tape-1', 'ordinary', 2, 0, null],
      ['clip-2', 'tape-2', 'entity-kept', 3, 3, 'shade'],
    ]);
    expect(run.state.tape.recording).toBeNull();
  });

  it('adds no Static at capture: exposure turns into Static only when sold (Req 3.2)', () => {
    const before = at([]);
    const after = dispatch(before, kept, ctx);
    expect(after.state.clips[0]?.exposure).toBe(3);
    expect(after.state.meters.static).toBe(before.state.meters.static);
    expect(deltaOf(after.log.slice(before.log.length)).static).toBeUndefined();
  });

  it('logs the samples with their data source', () => {
    const run = at([plain]);
    const entry = run.log.find((e) => e.text.startsWith('clip-1 on tape tape-1'));
    expect(entry).toMatchObject({ numbers: { clip: 'clip-1', tape: 'tape-1', samples: 1200, glitchSeconds: 0 }, src: ['game#/meters/tape/samplesPerSecond'] });
  });

  it('rolls the date stamp glitch from the run RNG at Static 30, the same way every time (Req 5.2, 6.1)', () => {
    const before = at([]);
    expect(at([plain]).state.rngState).toBe(before.state.rngState);
    const hot = (): Run => {
      let run = at([]);
      run = { ...run, state: { ...run.state, meters: { ...run.state.meters, static: 30 } } };
      return dispatch(run, plain, ctx);
    };
    const a = hot();
    const b = hot();
    expect(a.state.rngState).not.toBe(before.state.rngState);
    expect(a.state.rngState).toBe(b.state.rngState);
    expect(JSON.stringify(a.state.tape)).toBe(JSON.stringify(b.state.tape));
    expect(a.state.tape.clips[0]?.glitchSeconds).toBeGreaterThan(0);
  });
});

describe('trim, burn and sell through the deck', () => {
  it('trim hides the entity in a tape edit: entity-trimmed, exposure 0, the trim time', () => {
    const run = at([kept, { type: 'walkToVan' }]);
    const samples = JSON.stringify(run.state.tape.clips[0]);
    const next = dispatch(run, { type: 'trim', clipId: 'clip-1' }, ctx);
    expect(next.state.clips[0]).toMatchObject({ category: 'entity-trimmed', exposure: 0, minutes: 3, entityId: 'shade' });
    expect(editsOf(next.state.tape, 'tape-1')).toEqual([{ hide: ['shade'] }]);
    expect(JSON.stringify(next.state.tape.clips[0])).toBe(samples);
    expect(deltaOf(next.log.slice(run.log.length)).clock).toBe(ctx.data.economy.actionMinutes.trim * 60);
    // Trimmed already: nothing left to trim.
    expect(dispatch(next, { type: 'trim', clipId: 'clip-1' }, ctx).log.at(-1)?.kind).toBe('error');
  });

  it('burn removes the tape clip and its edits', () => {
    let run = at([kept, plain, { type: 'walkToVan' }]);
    run = dispatch(run, { type: 'trim', clipId: 'clip-1' }, ctx);
    run = dispatch(run, { type: 'burn', clipId: 'clip-1' }, ctx);
    expect(run.state.tape.clips.map((c) => c.id)).toEqual(['tape-2']);
    expect(run.state.tape.edits).toEqual({});
  });

  it('a sale locks the tape clip and keeps it in the deck', () => {
    let run = at([plain, { type: 'walkToVan' }, { type: 'driveToHighway' }]);
    run = dispatch(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' }, ctx);
    expect(run.state.tonight.sold).toHaveLength(1);
    expect(run.state.tonight.sold[0]?.clip.tapeId).toBe('tape-1');
    expect(run.state.tape.sold).toEqual(['tape-1']);
    expect(run.state.tape.clips.map((c) => c.id)).toEqual(['tape-1']);
  });

  it('unsold footage leaves the deck at dawn; sold footage stays', () => {
    let run = at([plain, plain, { type: 'walkToVan' }, { type: 'driveToHighway' }]);
    run = dispatch(run, { type: 'sell', clipId: 'clip-1', buyerId: 'paper' }, ctx);
    run = dispatch(run, { type: 'endNight' }, ctx);
    run = dispatch(run, { type: 'goToDawn' }, ctx);
    expect(run.state.phase).toBe('dawn');
    expect(run.state.clips).toEqual([]);
    expect(run.state.tape.clips.map((c) => c.id)).toEqual(['tape-1']);
  });

  it('pruneDeck drops clips the run no longer lists, with their edits and marks', () => {
    const run = at([kept, plain]);
    const state = structuredClone(run.state);
    state.tape.edits['tape-1'] = [{ cut: [0, 10] }];
    state.tape.marks.push({ clipId: 'tape-1', stepId: 'mill-1', sample: 3 });
    state.clips = state.clips.filter((c) => c.tapeId !== 'tape-1');
    pruneDeck(state);
    expect(state.tape.clips.map((c) => c.id)).toEqual(['tape-2']);
    expect(state.tape.edits).toEqual({});
    expect(state.tape.marks).toEqual([]);
  });
});
