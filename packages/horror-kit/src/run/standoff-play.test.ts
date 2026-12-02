import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { fixtureCtx, play } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { replay } from './replay.ts';
import { dispatch } from './run.ts';
import type { Run } from './state.ts';

const ctx = fixtureCtx();
const g = ctx.data.game;
const inArea = (extra: Command[] = []): Command[] => [
  { type: 'debugGrantItem', itemId: 'map', qty: 1 },
  { type: 'debugGrantItem', itemId: 'chalk', qty: 1 },
  { type: 'pickRider', id: 'ace' },
  { type: 'pickCall', areaId: 'old-mill' },
  { type: 'arrive' },
  { type: 'park', spotId: 'near' },
  ...extra,
];
const opened = (extra: Command[] = []): Command[] => [...inArea(extra), { type: 'triggerLesser', entityId: 'drifter', where: 'door' }];
const act = (action: string, item?: string): Command => (item === undefined ? { type: 'standoffAct', action } : { type: 'standoffAct', action, item });
const after = (run: Run, cmd: Command) => {
  const next = dispatch(run, cmd, ctx);
  return { next, entries: next.log.slice(run.log.length) };
};
const meter = (entries: Run['log'], m: string) => entries.filter((e) => e.kind === 'meter' && e.numbers['meter'] === m);

describe('cards in the run (Req 4.2, 4.6, 7.2)', () => {
  it('FILM pays its tape minute and films the horror facing the lens: an entity-kept clip with its exposure, no Static now', () => {
    const run = play(ctx, opened());
    const { next, entries } = after(run, act('film'));
    expect(meter(entries, 'tape')[0]).toMatchObject({ numbers: { applied: -1 }, src: ['standoff#/actions/0/cost/tapeMinutes'] });
    expect(next.state.clips).toEqual([expect.objectContaining({ category: 'entity-kept', entityId: 'drifter', minutes: 1, exposure: 1 })]);
    expect(meter(entries, 'static')).toEqual([]);
    expect(next.state.pendingStandoff).toMatchObject({ hold: 3, filming: true, played: ['film'] });
  });

  it('LIGHT pays its battery; an item is used up; the rider loses patience', () => {
    const { entries } = after(play(ctx, opened()), act('light'));
    expect(meter(entries, 'battery')[0]).toMatchObject({ numbers: { applied: -10 }, src: ['standoff#/actions/1/cost/battery'] });
    const item = after(play(ctx, opened()), act('item', 'chalk')).next;
    expect(item.state.inventory['chalk']).toBe(0);
    const rider = after(play(ctx, opened()), act('rider')).next;
    expect(rider.state.rider?.patience).toBe(ctx.data.riders.patience - 1);
    expect(rider.state.pendingStandoff?.lines[0]).toMatchObject({ actor: 'rider', rider: 'ace' });
  });

  it('a refused card is refused with the plan\'s reason', () => {
    const run = play(ctx, opened());
    expect(after(run, act('item', 'bell')).entries.at(-1)?.numbers['reason']).toBe('no Bell left');
    expect(after(run, act('item', 'coffee')).entries.at(-1)?.numbers['reason']).toBe('coffee has no standoff use');
    const twice = after(after(run, act('film')).next, act('film')).entries.at(-1);
    expect(twice?.numbers['reason']).toBe('FILM was played this round');
    expect(after(play(ctx, inArea()), act('film')).entries.at(-1)?.numbers['reason']).toBe('no standoff is open');
  });

  it('TALK reveals the want, kept for the run (the next night too)', () => {
    const run = after(play(ctx, opened()), act('talk')).next;
    expect(run.state.lesser.wantsKnown).toEqual(['drifter']);
    const nextNight = play(ctx, [
      ...opened(),
      act('talk'),
      { type: 'standoffOutcome', outcome: 'gone' },
      { type: 'walkToVan' },
      { type: 'endNight' },
      { type: 'goToDawn' },
      { type: 'nextNight' },
    ]);
    expect(nextNight.state.lesser.wantsKnown).toEqual(['drifter']);
  });

  it('LIE works once a night; the second backfires', () => {
    const run = play(ctx, [...opened(), act('lie'), { type: 'standoffEndRound' }]);
    expect(run.state.lesser.tonight['drifter']?.used).toEqual(['lie']);
    const { next } = after(run, act('lie'));
    expect(next.state.pendingStandoff?.lines.at(-1)).toMatchObject({ what: 'lie', note: 'backfire', from: 2, to: 1, delta: { hold: 0 } });
  });
});

describe('rounds (Req 4.3, 4.4, 4.9)', () => {
  it('the second card resolves the intent and costs the round\'s minutes; the next round has the next intent', () => {
    const run = play(ctx, opened());
    const clock0 = run.state.clockSec ?? 0;
    const { next, entries } = after(after(run, act('talk')).next, act('lie'));
    const s = next.state.pendingStandoff;
    expect(s).toMatchObject({ round: 2, deckAt: 1, played: [] });
    expect(next.state.clockSec).toBe(clock0 + ctx.data.standoff.roundMinutes * 60);
    expect(entries.find((e) => e.kind === 'time')?.src).toContain('standoff#/roundMinutes');
    expect(meter(entries, 'nerve')).toEqual([]);
  });

  it('Enter ends a round early: an unanswered ASK costs Nerve', () => {
    const { entries } = after(play(ctx, opened()), { type: 'standoffEndRound' });
    expect(meter(entries, 'nerve')[0]).toMatchObject({ numbers: { applied: -1 }, src: ['standoff#/intents/ASK/ifUnanswered/nerve'] });
  });

  it('STARE while filming: Static at exposureToStatic', () => {
    const run = play(ctx, [...opened(), { type: 'standoffEndRound' }, { type: 'standoffEndRound' }]);
    expect(run.state.pendingStandoff?.round).toBe(3);
    const { entries } = after(after(run, act('film')).next, { type: 'standoffEndRound' });
    expect(meter(entries, 'static')[0]).toMatchObject({ numbers: { applied: 1 * g.meters.static.exposureToStatic }, src: ['game#/meters/static/exposureToStatic'] });
  });

  it('plays to gone: talk, lie; film, the map (the want); the last round is charged too', () => {
    const run = play(ctx, opened());
    const clock0 = run.state.clockSec ?? 0;
    const done = play(ctx, [...opened(), act('talk'), act('lie'), act('film'), act('item', 'map')]);
    expect(done.state.pendingStandoff).toBeNull();
    expect(done.state.lesser.last).toMatchObject({ outcome: 'gone', rounds: 2, where: 'door' });
    expect(done.state.lesser.last?.lines.map((l) => [l.actor, l.what])).toEqual([
      ['you', 'talk'],
      ['you', 'lie'],
      ['entity', 'ASK'],
      ['you', 'film'],
      ['you', 'item'],
    ]);
    expect(done.state.clockSec).toBe(clock0 + 2 * ctx.data.standoff.roundMinutes * 60);
    expect(done.state.inventory['map']).toBe(0);
  });

  it('plays to the want: back off at the door; at the van it starts one step away and its first APPROACH gets in', () => {
    const run = play(ctx, [...opened(), act('back-off'), { type: 'walkToVan' }, { type: 'vanVisit' }, { type: 'standoffEndRound' }, { type: 'standoffEndRound' }]);
    expect(run.state.lesser.last).toMatchObject({ outcome: 'inside', where: 'van', rounds: 2 });
    expect(run.state.flags.inside).toEqual(['drifter']);
  });
});

describe('Nerve 0 and the end of the night (Req 5.4, 5.5)', () => {
  it('Nerve 0 in the area: the standoff ends as backing off, then you drop the camera and run to the van', () => {
    const run = play(ctx, [...opened(), { type: 'debugMeter', meter: 'nerve', amount: -(g.start.nerve - 1) }, act('talk')]);
    expect(run.state.lesser.last?.outcome).toBe('following');
    expect(run.state.flags.following).toEqual(['drifter']);
    expect(run.state.phase).toBe('van');
    expect(run.state.activeCassette).toBeNull();
  });

  it('Nerve 0 at the van: it ends as backing off and you stay in the van', () => {
    const run = play(ctx, [...inArea([{ type: 'walkToVan' }]), { type: 'vanVisit' }, { type: 'debugMeter', meter: 'nerve', amount: -(g.start.nerve - 1) }, { type: 'standoffEndRound' }]);
    expect(run.state.lesser.last?.outcome).toBe('following');
    expect(run.state.phase).toBe('van');
  });

  it('the end of the night closes it with no outcome', () => {
    // From the arrival (after the drive) to two minutes before the end of the night.
    const minutes = 7 * 60 - (ctx.data.area.areas[0]?.drive?.minutes ?? 0) - 2;
    const run = play(ctx, [...opened([{ type: 'explore', minutes }]), { type: 'standoffEndRound' }, { type: 'standoffEndRound' }, { type: 'standoffEndRound' }]);
    expect(run.state.phase).toBe('sell');
    expect(run.state.pendingStandoff).toBeNull();
    expect(run.state.lesser.last?.outcome).toBeNull();
  });
});

describe('replay and costs (Req 7.4)', () => {
  const cards = ['film', 'light', 'talk', 'lie', 'item', 'rider', 'wait', 'back-off', 'end'] as const;
  const toCmd = (c: (typeof cards)[number], item: string): Command => (c === 'end' ? { type: 'standoffEndRound' } : c === 'item' ? act('item', item) : act(c));

  it('the same seed and Commands give the same log', () => {
    const cmds = [...opened(), act('talk'), act('film'), act('light'), { type: 'standoffEndRound' } as Command, act('item', 'map')];
    expect(replay(ctx, 1, cmds).log).toEqual(play(ctx, cmds).log);
  });

  it('each accepted card pays its cost exactly once', () => {
    fc.assert(
      fc.property(fc.array(fc.record({ c: fc.constantFrom(...cards), item: fc.constantFrom('map', 'chalk', 'bell') }), { maxLength: 25 }), (steps) => {
        let run = play(ctx, opened());
        let lights = 0;
        let films = 0;
        let talks = 0;
        let battery = 0;
        let tape = 0;
        let nerve = 0;
        for (const st of steps) {
          const { next, entries } = after(run, toCmd(st.c, st.item));
          run = next;
          if (entries.some((e) => e.kind === 'error')) continue;
          if (st.c === 'light') lights++;
          if (st.c === 'film') films++;
          if (st.c === 'talk') talks++;
          for (const e of entries.filter((x) => x.kind === 'meter')) {
            const a = Number(e.numbers['applied']);
            if (e.src.includes('standoff#/actions/1/cost/battery')) battery += a;
            if (e.src.includes('standoff#/actions/0/cost/tapeMinutes')) tape += a;
            if (e.src.includes('standoff#/actions/2/cost/nerve')) nerve += a;
          }
        }
        expect(battery).toBeCloseTo(-10 * lights, 9);
        expect(tape).toBeCloseTo(-films, 9);
        // Nerve is clamped at 0, so a talk can pay less than its cost only at the bottom.
        expect(nerve).toBeLessThanOrEqual(0);
        expect(nerve).toBeGreaterThanOrEqual(-talks);
      }),
      { numRuns: 120 },
    );
  });
});
