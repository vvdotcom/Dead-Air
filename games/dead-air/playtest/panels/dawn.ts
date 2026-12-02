// Dawn at the motel: what the night earned and cost, rent, the rider.
import { dollars } from '../shell/cost-label.ts';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { simplePanel, title } from './simple.ts';

export const dawnPanel = simplePanel('dawn', 'dawn-stub', (ctx, state) => {
  const rent = ctx.data.game.rent;
  const last = state.night >= ctx.data.game.nights;
  const rentText = state.night === rent.dueAtDawnOfNight ? (state.rentPaid ? 'paid' : 'NOT paid') : `due at dawn of night ${rent.dueAtDawnOfNight}`;
  const sold = state.tonight.sold.map((s) => h('li', {}, `${s.clip.category} ${s.clip.minutes} min to ${s.buyerId}: ${dollars(s.cents)}, Static +${s.staticAdded}`));
  const lost = state.tonight.lost.map((c) => h('li', {}, `${c.category} ${c.minutes} min`));
  return [
    title(`Dawn · night ${state.night}`, 'the motel'),
    section('the night', kv([
      ['cash', dollars(state.meters.cash)],
      ['static', state.meters.static],
      ['conscience', state.meters.conscience],
      ['rent', `$${rent.amount} · ${rentText}`],
      ['ride-along', state.riderHistory[state.night - 1] ?? 'nobody'],
    ])),
    section('sold', sold.length > 0 ? h('ul', {}, ...sold) : h('p', { class: 'dim' }, 'nothing')),
    section('lost', lost.length > 0 ? h('ul', {}, ...lost) : h('p', { class: 'dim' }, 'nothing')),
    actionButton(ctx, last ? 'See the ending' : 'Next night', { type: 'nextNight' }, { testId: 'next-night' }),
  ];
});
