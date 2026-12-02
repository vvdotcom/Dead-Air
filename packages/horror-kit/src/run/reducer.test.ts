import { describe, expect, it } from 'vitest';
import { fixtureCtx } from '../__fixtures__/ctx.ts';
import { fixtureEnv, fixtureOpen } from '../__fixtures__/standoff.ts';
import { cloneState, implementedCommands, reduce } from './reducer.ts';
import { initialState } from './run.ts';
import { COMMAND_FIELDS, commandProblem } from './commands.ts';

const ctx = fixtureCtx();

describe('reduce', () => {
  it('leaves the state unchanged and logs one error for a Command in the wrong phase', () => {
    const state = initialState(1, ctx);
    const before = cloneState(state);
    const result = reduce(state, { type: 'arrive' }, ctx);
    expect(result.accepted).toBe(false);
    expect(result.state).toBe(state);
    expect(state).toEqual(before);
    expect(result.entries).toHaveLength(1);
    expect(result.entries[0]).toMatchObject({ kind: 'error', numbers: { command: 'arrive', phase: 'dusk' } });
  });

  it('refuses malformed Commands', () => {
    for (const bad of [null, 3, {}, { type: 'fly' }, { type: 'pickCall' }, { type: 'explore', minutes: Number.NaN }, { type: 'buy', key: 'x', qty: 1.5 }]) {
      const result = reduce(initialState(1, ctx), bad, ctx);
      expect(result.accepted).toBe(false);
      expect(result.entries).toHaveLength(1);
      expect(result.entries[0]?.kind).toBe('error');
    }
  });

  it('has a handler for every Command type', () => {
    for (const type of Object.keys(COMMAND_FIELDS)) {
      expect(implementedCommands(), type).toContain(type);
    }
  });

  it('refuses everything but standoff outcomes, notes and debug while a standoff is open', () => {
    const state = initialState(1, ctx);
    state.pendingStandoff = fixtureOpen(fixtureEnv(), { where: 'van', source: 'road' });
    expect(reduce(state, { type: 'pickRider', id: 'pal' }, ctx).reason).toBe('a standoff is open');
    expect(reduce(state, { type: 'note', text: 'hi' }, ctx).accepted).toBe(true);
  });

  it('refuses a standoff outcome when none is open', () => {
    expect(reduce(initialState(1, ctx), { type: 'standoffOutcome', outcome: 'gone' }, ctx).reason).toBe('no standoff is open');
  });

  it('logs the input first, with its payload', () => {
    const result = reduce(initialState(1, ctx), { type: 'pickRider', id: 'pal' }, ctx);
    expect(result.entries[0]).toMatchObject({ kind: 'input', text: 'pickRider', numbers: { id: 'pal' } });
  });

  it('a note logs an info entry', () => {
    const result = reduce(initialState(1, ctx), { type: 'note', text: 'panel replaced' }, ctx);
    expect(result.entries.map((e) => e.kind)).toEqual(['input', 'info']);
  });

  it('refuses gameplay after the run has ended', () => {
    const state = initialState(1, ctx);
    state.phase = 'ended';
    expect(reduce(state, { type: 'pickRider', id: 'pal' }, ctx).reason).toBe('the run has ended');
  });

  it('a Static halt ends the run with the atMax ending', () => {
    const state = initialState(1, ctx);
    state.halt = 'static-max';
    const result = reduce(state, { type: 'note', text: 'x' }, ctx);
    expect(result.state.phase).toBe('ended');
    expect(result.state.ending).toEqual({ id: 'static', modifier: null });
  });
});

describe('commandProblem', () => {
  it('accepts well-formed Commands', () => {
    expect(commandProblem({ type: 'record', minutes: 2, category: 'entity-kept', entityId: 'shade' })).toBeNull();
    expect(commandProblem({ type: 'pickRider', id: null })).toBeNull();
    expect(commandProblem({ type: 'debugJump', phase: 'van' })).toBeNull();
  });

  it('names the bad field', () => {
    expect(commandProblem({ type: 'debugJump', phase: 'moon' })).toBe('field "phase" must be phase');
    expect(commandProblem({ type: 'resolveConfrontation', choice: 'cry' })).toBe('field "choice" must be choice');
  });
});
