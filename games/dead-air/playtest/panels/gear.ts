// Shared bits for the Area and Van panels: the camera gear line and signal bars here.
import { barsAt, meterValue, type KitData, type RunState } from 'horror-kit';
import { h } from '../shell/dom.ts';

export function gearLine(state: RunState, data: KitData): HTMLElement {
  const bars = barsAt(state.location, state, data).bars;
  const packs = state.packs.map((p, i) => `${i === state.activePack ? '*' : ''}${Math.round(p * 10) / 10}%`).join(' ');
  const tapes = state.cassettes.map((c) => `${c.id === state.activeCassette ? '*' : ''}${c.id} ${Math.round(c.minutesLeft * 100) / 100}m`).join(' · ');
  return h(
    'p',
    { class: 'gear', 'data-testid': 'gear' },
    `here: ${state.location.kind}${state.location.spot ? ` (${state.location.spot})` : ''} · signal ${bars} bar(s) · battery ${Math.round(meterValue(state, 'battery') * 10) / 10} · tape ${Math.round(meterValue(state, 'tape') * 100) / 100} min · noise ${Math.round(state.meters.noise * 10) / 10}`,
    h('br'),
    h('span', { class: 'dim' }, `packs ${packs || 'none'} · cassettes ${tapes || 'none'} · coffee ${state.inventory['coffee'] ?? 0}`),
  );
}
