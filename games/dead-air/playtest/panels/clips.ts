// The clip list and sell table, shared by the Van and Sell panels (Req 9.8, 9.9, 9.15).
import { barsAt, canDo, clipById, editsOf, offer, type Clip, type RunState, type TapeEdit } from 'horror-kit';
import { dollars } from '../shell/cost-label.ts';
import { actionButton, h, section } from '../shell/dom.ts';
import type { PanelCtx } from '../shell/panel.ts';

function highwayLine(ctx: PanelCtx, state: RunState, bars: number, canSell: boolean): HTMLElement | null {
  if (state.location.kind === 'highway') return h('p', { class: 'dim' }, `at the highway (${bars} bars) until you leave the van`);
  if (canSell) return null;
  return actionButton(ctx, 'Drive to the highway (round trip)', { type: 'driveToHighway' }, { testId: 'drive-to-highway' });
}

function editText(e: TapeEdit): string {
  return 'hide' in e ? `hide ${e.hide.join(', ')}` : `cut samples ${e.cut[0]}–${e.cut[1]}`;
}

/** The tape-core clip behind a listing: samples, what it saw, glitched stamp seconds and the trims (tape-core task 9). */
function tapeCell(state: RunState, clip: Clip): HTMLElement {
  const tape = clip.tapeId === undefined ? undefined : clipById(state.tape, clip.tapeId);
  if (!tape) return h('td', { class: 'dim', 'data-tape': '' }, 'not on tape');
  const edits = editsOf(state.tape, tape.id);
  const parts = [
    `${tape.id}: ${tape.samples} samples`,
    `seen: ${tape.seen.length > 0 ? tape.seen.join(', ') : 'nothing'}`,
    ...(tape.glitchSeconds > 0 ? [`${tape.glitchSeconds} s with the year glitched`] : []),
    `edits: ${edits.length > 0 ? edits.map(editText).join('; ') : 'none'}`,
  ];
  return h('td', { 'data-tape': tape.id }, parts.join(' · '));
}

export function clipsSection(ctx: PanelCtx, state: RunState): HTMLElement {
  const data = ctx.data;
  const buyers = data.economy.buyers;
  const { bars } = barsAt(state.location, state, data);
  const canSell = canDo('sellByPhone', bars, data.game);
  const head = h(
    'tr',
    {},
    h('th', {}, 'clip'),
    h('th', {}, 'footage'),
    h('th', {}, 'exposure'),
    h('th', {}, 'tape'),
    ...buyers.map((b) => h('th', {}, b.name)),
    h('th', {}, 'edit'),
  );
  const rows = state.clips.map((clip) =>
    h(
      'tr',
      { 'data-clip': clip.id },
      h('td', {}, clip.id),
      h('td', {}, `${Math.round(clip.minutes * 100) / 100} min ${clip.category}${clip.entityId ? ` (${clip.entityId})` : ''}`),
      h('td', {}, String(clip.exposure)),
      tapeCell(state, clip),
      ...buyers.map((b) => {
        const o = offer(clip, b, { clockSec: state.clockSec ?? 0, priceMultiplierTonight: state.priceMultiplierTonight, live: false }, data);
        return h(
          'td',
          {},
          h('div', { class: o.ok ? '' : 'dim' }, o.ok ? `${dollars(o.cents)} · Static +${o.staticAdded}` : o.text),
          o.ok ? actionButton(ctx, `Sell to ${b.id}`, { type: 'sell', clipId: clip.id, buyerId: b.id }, { testId: `sell-${clip.id}-${b.id}` }) : null,
        );
      }),
      h(
        'td',
        {},
        actionButton(ctx, 'Trim', { type: 'trim', clipId: clip.id }, { testId: `trim-${clip.id}` }),
        actionButton(ctx, 'Burn', { type: 'burn', clipId: clip.id }, { testId: `burn-${clip.id}` }),
      ),
    ),
  );
  return section(
    'clips and buyers',
    h(
      'p',
      {},
      `signal here: ${bars} bar(s) · ${canSell ? 'you can sell by phone' : 'no signal to sell'} · tonight's price multiplier ${state.priceMultiplierTonight}`,
    ),
    highwayLine(ctx, state, bars, canSell),
    state.clips.length === 0 ? h('p', { class: 'dim' }, 'no clips') : h('table', { class: 'clips' }, h('thead', {}, head), h('tbody', {}, ...rows)),
  );
}
