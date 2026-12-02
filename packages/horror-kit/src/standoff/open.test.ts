import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { fixtureEnv } from '../__fixtures__/standoff.ts';
import { followStart, openStandoff, reachLabel, startSteps } from './open.ts';

describe('openStandoff', () => {
  const env = fixtureEnv();

  it('starts at the entity hold, the start label as steps left, round 1, the first intent', () => {
    const s = openStandoff('drifter', env.block, env.rules, { where: 'door', source: 'van', following: false, wantKnown: false });
    expect(s).toMatchObject({ entityId: 'drifter', where: 'door', source: 'van', round: 1, hold: 4, holdMax: 4, reach: 2, reachMax: 2, deckAt: 0, played: [], wantKnown: false, lines: [] });
    expect(reachLabel(env.block, s.reach)).toBe('ROAD');
    expect(reachLabel(env.block, 0)).toBe('SEAT');
  });

  it('reads startReach as a label index from the farthest (design D1)', () => {
    const block = { ...env.block, reach: ['A', 'B', 'C', 'D'], startReach: 1 };
    expect(startSteps(block, env.rules, false)).toBe(2);
    expect(reachLabel(block, 2)).toBe('B');
  });

  it('starts one step closer when following, never at the want (Req 2.2)', () => {
    expect(followStart(env.rules)).toBe(-1);
    expect(startSteps(env.block, env.rules, true)).toBe(1);
    const near = { ...env.block, startReach: 1 };
    expect(startSteps(near, env.rules, true)).toBe(1);
    expect(startSteps({ ...env.block, startReach: 2 }, env.rules, false)).toBe(1);
  });

  it('a game without a back-off action starts followers where they always start', () => {
    const rules = { ...fixtureData().standoff, actions: fixtureData().standoff.actions.filter((a) => a.id !== 'back-off') };
    expect(followStart(rules)).toBe(0);
    expect(startSteps(env.block, rules, true)).toBe(2);
  });

  it('keeps the want known when the run knows it', () => {
    expect(openStandoff('drifter', env.block, env.rules, { where: 'x', source: 'road', following: false, wantKnown: true }).wantKnown).toBe(true);
  });
});
