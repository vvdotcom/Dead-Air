// The van at the parking spot: idle to charge, swaps, coffee, clips and selling, walk back in, end the night.
import { callArea, parkingSpot } from 'horror-kit';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { clipsSection } from './clips.ts';
import { gearLine } from './gear.ts';
import { numberField, simplePanel, title } from './simple.ts';

// Panel-local input value (game minutes the player types in).
const input = { idle: 10 };

export const vanPanel = simplePanel('van', 'van-stub', (ctx, state, refresh) => {
  const area = callArea(state, ctx.data);
  const status = state.call ? state.areas[state.call] : undefined;
  return [
    title('Van', area ? `parked ${state.parking ?? '?'} at ${area.name}` : undefined),
    section('tonight', kv([
      ['area', status ?? null],
      ['clips', state.clips.length],
    ]), gearLine(state, ctx.data)),
    section(
      'engine and gear',
      h(
        'div',
        { class: 'row' },
        numberField('idle min', input.idle, (v) => ((input.idle = v), refresh()), 'idle-minutes'),
        actionButton(ctx, `Idle ${input.idle} min`, { type: 'idle', minutes: input.idle }, { testId: 'idle' }),
        actionButton(ctx, 'Swap battery', { type: 'swapBattery' }, { testId: 'swap-battery' }),
        actionButton(ctx, 'Swap cassette', { type: 'swapCassette' }, { testId: 'swap-cassette' }),
        actionButton(ctx, `Coffee (${state.inventory['coffee'] ?? 0})`, { type: 'useItem', itemId: 'coffee' }, { testId: 'coffee' }),
      ),
    ),
    clipsSection(ctx, state),
    section(
      'at the van',
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, `Van visit (${parkingSpot(state, ctx.data)?.vanVisits ?? 'none'})`, { type: 'vanVisit' }, { testId: 'van-visit' }),
      ),
    ),
    h(
      'div',
      { class: 'row' },
      actionButton(ctx, 'Walk back to the area', { type: 'walkToArea' }, { testId: 'walk-to-area' }),
      actionButton(ctx, 'End the night', { type: 'endNight' }, { testId: 'end-night' }),
    ),
  ];
});
