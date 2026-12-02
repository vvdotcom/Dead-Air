// Dusk at the motel: shop, one upgrade, ride-along, tonight's call (Req 9.1).
import { openCalls } from 'horror-kit';
import { dollars } from '../shell/cost-label.ts';
import { actionButton, h, kv, section } from '../shell/dom.ts';
import { numberField, simplePanel, title } from './simple.ts';

// Panel-local quantities per shop key (what the player types in).
const qty: Record<string, number> = {};

function effectText(effect: Record<string, boolean | number | string>): string {
  return Object.entries(effect)
    .map(([k, v]) => (v === true ? k : `${k} ${String(v)}`))
    .join(', ');
}

export const duskPanel = simplePanel('dusk', 'dusk', (ctx, state, refresh) => {
  const data = ctx.data;
  const shop = Object.entries(data.economy.shop).map(([key, price]) => {
    const n = qty[key] ?? 1;
    return h(
      'div',
      { class: 'row' },
      h('span', { class: 'shop-item' }, `${key} $${price}`),
      numberField('qty', n, (v) => ((qty[key] = v), refresh()), `qty-${key}`),
      actionButton(ctx, `Buy ${n}`, { type: 'buy', key, qty: n }, { testId: `buy-${key}` }),
    );
  });
  const upgrades = data.upgrades.upgrades.map((u) =>
    h(
      'div',
      { class: 'row' },
      actionButton(ctx, `${state.upgrades.includes(u.id) ? '● ' : ''}${u.name} ($${u.price})`, { type: 'buyUpgrade', id: u.id }, { testId: `upgrade-${u.id}` }),
      h('span', { class: 'dim' }, `${u.slot} · ${effectText(u.effect)}`),
    ),
  );
  const riders = data.riders.riders.map((r) => {
    const left = state.ridersLeft.includes(r.id);
    const riding = state.rider?.id === r.id;
    return h(
      'div',
      { class: 'row' },
      actionButton(ctx, `${riding ? '● ' : ''}${r.name}`, { type: 'pickRider', id: r.id }, { testId: `rider-${r.id}` }),
      h('span', { class: 'dim' }, `${r.role} · patience ${data.riders.patience} · leaves if: ${r.leavesIf}${left ? ' · LEFT' : ''}`),
    );
  });
  const calls = openCalls(state, data).map((area) => {
    const code = area.call?.code ?? '';
    return h(
      'div',
      { class: 'row' },
      actionButton(ctx, `${code} ${area.name}`, { type: 'pickCall', areaId: area.id }, {
        testId: `call-${area.id}`,
        costText: `starts the clock at ${data.game.clock.start} · draws the road events`,
      }),
      h('span', { class: 'dim' }, `${area.call?.text ?? ''} · scanner: ${data.scanner.codes[code] ?? 'unknown code'}`),
    );
  });
  const gear = `packs ${state.packs.length} · cassettes ${state.cassettes.length} · gas ${Math.round(state.meters.gas * 100) / 100} gal · ${Object.entries(state.inventory)
    .map(([k, v]) => `${k} ${v}`)
    .join(' · ')}`;
  return [
    title(`Dusk · night ${state.night}`, 'the van, parked at the motel'),
    h(
      'div',
      { class: 'columns' },
      h(
        'div',
        {},
        section('kit', kv([
          ['cash', dollars(state.meters.cash)],
          ['gear', gear],
          ['autosave', `dusk-start logged for night ${state.night} (nothing is written)`],
        ])),
        section('shop', ...shop),
        section(`upgrade (${data.upgrades.perDusk} per dusk; ${state.upgradesBoughtTonight} bought tonight)`, ...upgrades),
      ),
      h(
        'div',
        {},
        section('ride-along (one per night)', ...riders, actionButton(ctx, 'nobody tonight', { type: 'pickRider', id: null })),
        section(
          "tonight's call",
          ...(calls.length > 0 ? calls : [h('p', {}, 'no calls left'), actionButton(ctx, 'skip the night', { type: 'skipNight' })]),
        ),
      ),
    ),
  ];
});
