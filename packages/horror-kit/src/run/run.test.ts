import { describe, expect, it } from 'vitest';
import { fixtureCtx, play, quietNight } from '../__fixtures__/ctx.ts';
import type { Command } from './commands.ts';
import { dispatch, initialState, newRun } from './run.ts';

const ctx = fixtureCtx();

describe('newRun', () => {
  it('starts night 1 at Dusk with the starting kit from data', () => {
    const run = newRun(7, ctx);
    const s = run.state;
    expect(s.phase).toBe('dusk');
    expect(s.night).toBe(1);
    expect(s.clockSec).toBeNull();
    expect(s.meters).toEqual({ nerve: 10, gas: 5, static: 0, conscience: 3, cash: 10000, noise: 0, power: 0 });
    expect(s.packs).toEqual([100]);
    expect(s.cassettes).toEqual([
      { id: 'cassette-1', minutesLeft: 30 },
      { id: 'cassette-2', minutesLeft: 30 },
    ]);
    expect(s.areas).toEqual({ 'old-mill': 'open', quarry: 'open', pier: 'open' });
    expect(run.snapshots).toHaveLength(1);
  });

  it('logs the autosave point at the first Dusk', () => {
    const run = newRun(7, ctx);
    expect(run.log.some((e) => e.kind === 'info' && e.text.startsWith('autosave point dusk-start'))).toBe(true);
    expect(run.log.map((e) => e.seq)).toEqual(run.log.map((_, i) => i + 1));
  });
});

describe('one night', () => {
  it('goes Dusk -> Drive -> Park -> Area -> Van -> Sell -> Dawn -> Dusk', () => {
    const run = play(ctx, [...quietNight('old-mill', 'near'), { type: 'nextNight' }]);
    const phases = run.log.filter((e) => e.kind === 'transition').map((e) => e.numbers['to']);
    expect(phases).toEqual(['drive', 'park', 'area', 'van', 'sell', 'dawn', 'dusk']);
    expect(run.state.night).toBe(2);
    expect(run.state.call).toBeNull();
    expect(run.state.clockSec).toBeNull();
  });

  it('starts the clock when the call is chosen', () => {
    const run = play(ctx, [{ type: 'pickCall', areaId: 'quarry' }]);
    expect(run.state.clockSec).toBe(0);
    expect(run.log.at(-1)?.clock).toBe('23:00');
  });

  it('takes a snapshot at every phase entry', () => {
    const run = play(ctx, quietNight('old-mill', 'near'));
    expect(run.snapshots.map((s) => s.phase)).toEqual(['dusk', 'drive', 'park', 'area', 'van', 'sell', 'dawn']);
  });

  it('records every Command, rejected ones too', () => {
    const cmds: Command[] = [{ type: 'arrive' }, { type: 'pickCall', areaId: 'quarry' }];
    expect(play(ctx, cmds).inputs).toEqual(cmds);
  });
});

describe('the area', () => {
  const toArea: Command[] = [{ type: 'pickCall', areaId: 'old-mill' }, { type: 'arrive' }, { type: 'park', spotId: 'near' }];

  it('needs chain complete for the confrontation', () => {
    const refused = play(ctx, [...toArea, { type: 'confront' }]);
    expect(refused.state.phase).toBe('area');
    expect(refused.log.at(-1)?.kind).toBe('error');
    const ok = play(ctx, [...toArea, { type: 'setChainComplete', value: true }, { type: 'confront' }]);
    expect(ok.state.phase).toBe('confrontation');
  });

  it('Film it and Banish mark the area done, Escape marks it lost; each returns to the van', () => {
    const base: Command[] = [...toArea, { type: 'setChainComplete', value: true }, { type: 'confront' }];
    const film = play(ctx, [...base, { type: 'resolveConfrontation', choice: 'film' }]);
    expect(film.state.areas['old-mill']).toBe('done');
    expect(film.state.phase).toBe('van');
    const banish = play(ctx, [...base, { type: 'resolveConfrontation', choice: 'banish' }]);
    expect(banish.state.banishes).toBe(1);
    const escape = play(ctx, [...base, { type: 'resolveConfrontation', choice: 'escape' }]);
    expect(escape.state.areas['old-mill']).toBe('lost');
  });

  it('a done area cannot be walked back into', () => {
    const run = play(ctx, [
      ...toArea,
      { type: 'setChainComplete', value: true },
      { type: 'confront' },
      { type: 'resolveConfrontation', choice: 'film' },
      { type: 'walkToArea' },
    ]);
    expect(run.state.phase).toBe('van');
    expect(run.log.at(-1)?.text).toContain('finished');
  });

  it('a done area is not offered again', () => {
    const run = play(ctx, [
      ...toArea,
      { type: 'setChainComplete', value: true },
      { type: 'confront' },
      { type: 'resolveConfrontation', choice: 'film' },
      { type: 'endNight' },
      { type: 'goToDawn' },
      { type: 'nextNight' },
      { type: 'pickCall', areaId: 'old-mill' },
    ]);
    expect(run.state.phase).toBe('dusk');
    expect(run.log.at(-1)?.kind).toBe('error');
  });
});

describe('three nights', () => {
  it('reach Ended with an ending', () => {
    const run = play(ctx, [
      ...quietNight('old-mill', 'near'),
      { type: 'nextNight' },
      ...quietNight('quarry', 'near'),
      { type: 'nextNight' },
      ...quietNight('pier', 'mid'),
      { type: 'nextNight' },
    ]);
    expect(run.state.phase).toBe('ended');
    expect(run.state.ending?.id).toBe('broke');
    expect(run.state.history.map((h) => h.night)).toEqual([1, 2, 3]);
  });

  it('skip a night when no call is left', () => {
    const state = initialState(1, ctx);
    for (const id of Object.keys(state.areas)) state.areas[id] = 'done';
    const run = dispatch({ ...newRun(1, ctx), state }, { type: 'skipNight' }, ctx);
    expect(run.state.phase).toBe('dawn');
    const refused = dispatch(newRun(1, ctx), { type: 'skipNight' }, ctx);
    expect(refused.state.phase).toBe('dusk');
  });
});

describe('rent', () => {
  const twoNights: Command[] = [...quietNight('old-mill', 'near'), { type: 'nextNight' }, ...quietNight('quarry', 'near'), { type: 'nextNight' }];

  it('is paid at dawn of the due night when cash covers it', () => {
    let run = play(ctx, [...twoNights, ...quietNight('pier', 'mid').slice(0, -1)]);
    run = { ...run, state: { ...run.state, meters: { ...run.state.meters, cash: 60000 } } };
    run = dispatch(run, { type: 'goToDawn' }, ctx);
    expect(run.state.rentPaid).toBe(true);
    expect(run.state.meters.cash).toBe(10000);
    const rentEntry = run.log.find((e) => e.kind === 'meter' && e.text.startsWith('rent paid'));
    expect(rentEntry?.numbers).toMatchObject({ meter: 'cash', applied: -50000 });
    expect(rentEntry?.src).toEqual(['game#/rent/amount']);
    run = dispatch(run, { type: 'nextNight' }, ctx);
    expect(run.state.ending?.id).toBe('made-it');
  });

  it('is not paid when cash is short, and not checked on other nights', () => {
    const run = play(ctx, [...twoNights, ...quietNight('pier', 'mid')]);
    expect(run.state.rentPaid).toBe(false);
    expect(run.state.history.map((h) => h.rentPaid)).toEqual([null, null, false]);
    expect(run.state.meters.cash).toBe(10000);
  });
});

describe('ride-alongs', () => {
  it('a rider can be picked at dusk, and a rider who left cannot', () => {
    const run = play(ctx, [{ type: 'pickRider', id: 'pal' }]);
    expect(run.state.rider).toEqual({ id: 'pal', patience: 3 });
    const left = newRun(1, ctx);
    left.state.ridersLeft.push('pal');
    expect(dispatch(left, { type: 'pickRider', id: 'pal' }, ctx).log.at(-1)?.kind).toBe('error');
  });

  it('the rider seat resets every night and the history is kept', () => {
    const run = play(ctx, [{ type: 'pickRider', id: 'ace' }, ...quietNight('old-mill', 'near'), { type: 'nextNight' }]);
    expect(run.state.rider).toBeNull();
    expect(run.state.riderHistory).toEqual(['ace']);
  });

  it('the same rider on all three nights adds the modifier ending', () => {
    const night = (area: string, spot: string): Command[] => [{ type: 'pickRider', id: 'pal' }, ...quietNight(area, spot), { type: 'nextNight' }];
    const run = play(ctx, [...night('old-mill', 'near'), ...night('quarry', 'near'), ...night('pier', 'mid')]);
    expect(run.state.ending).toEqual({ id: 'broke', modifier: 'buddy' });
  });
});
