// Every meter and the rest of the run state, compactly (Req 10.2).
import { bagConfig, barsAt, carriedWeight, loadOf, meterBounds, meterValue, type MeterId, type RunContext, type RunState } from 'horror-kit';
import { dollars } from '../shell/cost-label.ts';
import { h } from '../shell/dom.ts';

const METERS: MeterId[] = ['nerve', 'battery', 'tape', 'gas', 'static', 'conscience', 'noise', 'cash'];

function round(n: number): string {
  return String(Math.round(n * 100) / 100);
}

function line(label: string, text: string): HTMLElement {
  return h('div', { class: 'state-line' }, h('span', { class: 'k' }, label), ' ', text);
}

export function metersView(state: RunState, ctx: RunContext, clock: string | null): HTMLElement {
  const bounds = meterBounds(ctx.data);
  const bars = barsAt(state.location, state, ctx.data).bars;
  const cells = METERS.map((m) => {
    const b = bounds[m];
    const value = m === 'cash' ? dollars(state.meters.cash) : round(meterValue(state, m));
    const range = m === 'cash' ? '' : `${b.min}..${b.max ?? '∞'}`;
    return h('div', { class: 'meter', 'data-meter': m }, h('span', { class: 'k' }, m), h('span', { class: 'v' }, value), h('span', { class: 'dim' }, range));
  });
  const packs = state.packs.map((p, i) => `${i === state.activePack ? '*' : ''}${round(p)}`).join(' ') || 'none';
  const tapes = state.cassettes.map((c) => `${c.id === state.activeCassette ? '*' : ''}${round(c.minutesLeft)}`).join(' ') || 'none';
  const inventory = Object.entries(state.inventory)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${k} ${n}`)
    .join(', ');
  const f = state.flags;
  const scaling = ctx.data.game.nightScaling?.[String(state.night)];
  const bag = bagConfig(ctx.data);
  const kg = carriedWeight(state, ctx.data);
  return h(
    'div',
    { id: 'debug-state' },
    h('p', { class: 'debug-head' }, `seed ${state.seed} · night ${state.night} · ${state.phase} · ${clock ?? '--:--'} · ${state.location.kind}${state.location.spot ? ` (${state.location.spot})` : ''} · ${bars} bar(s)`),
    h('div', { class: 'meter-grid' }, ...cells),
    line('packs', `${packs} · cassettes ${tapes}`),
    line('inventory', inventory || 'none'),
    // The carried weight and its load (spec inventory-loot task 19).
    ...(bag ? [line('weight', `${kg} kg · ${loadOf(kg, bag)}`)] : []),
    line('upgrades', state.upgrades.join(', ') || 'none'),
    line('rider', state.rider ? `${state.rider.id} (patience ${state.rider.patience})` : `none${state.ridersLeft.length ? ` · left: ${state.ridersLeft.join(', ')}` : ''}`),
    line('run', `banishes ${state.banishes} · rent ${state.rentPaid === null ? 'not due' : state.rentPaid ? 'paid' : 'unpaid'} · price ×${state.priceMultiplierTonight} · night scaling ${scaling ?? '-'} (shown only)`),
    line(
      'flags',
      `chain ${state.chainComplete ? 'yes' : 'no'} · omen ${f.omen ?? '-'} · stronger ${f.stronger.join(',') || '-'} · following ${f.following.join(',') || '-'} · inside ${f.inside.join(',') || '-'}`,
    ),
  );
}
