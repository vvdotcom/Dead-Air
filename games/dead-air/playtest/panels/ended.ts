// The ending: title and text from endings.json, the modifier, the final meters.
import { endingById } from 'horror-kit';
import { dollars } from '../shell/cost-label.ts';
import { h, kv, section } from '../shell/dom.ts';
import { simplePanel, title } from './simple.ts';

export const endedPanel = simplePanel('ended', 'ended', (ctx, state) => {
  const ending = state.ending ? endingById(ctx.data, state.ending.id) : undefined;
  const modifier = state.ending?.modifier ? endingById(ctx.data, state.ending.modifier) : undefined;
  return [
    title('Ended', `night ${state.night}`),
    h(
      'section',
      { class: 'card', id: 'ending' },
      h('h2', {}, ending?.title ?? state.ending?.id ?? 'no ending'),
      h('p', {}, ending?.text ?? ''),
      modifier ? h('p', { class: 'dim' }, `${modifier.id}: ${modifier.text}`) : null,
    ),
    section('final', kv([
      ['cash', dollars(state.meters.cash)],
      ['static', state.meters.static],
      ['conscience', state.meters.conscience],
      ['banishes', state.banishes],
      ['rent paid', state.rentPaid === null ? 'not due' : state.rentPaid ? 'yes' : 'no'],
    ])),
  ];
});
