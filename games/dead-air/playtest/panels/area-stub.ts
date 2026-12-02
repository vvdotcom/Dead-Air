// Area stub: buttons with real costs; spec tape-core replaces it with the farmhouse greybox.
import { barsAt, callArea, entityById, type RunState } from 'horror-kit';
import { actionButton, h, kv, section, type Child } from '../shell/dom.ts';
import { gearLine } from './gear.ts';
import type { PanelCtx } from '../shell/panel.ts';
import { numberField, placeholder, selectField, simplePanel, title } from './simple.ts';

// Panel-local input values (game minutes the player types in; not tuning numbers).
const input = { explore: 10, record: 1, entity: '' };

export const areaStubPanel = simplePanel('area', 'area-stub', (ctx, state, refresh) => {
  const area = callArea(state, ctx.data);
  return [title('Area', area?.name), placeholder('area stub (replaced by spec `tape-core`)'), ...areaStubSections(ctx, state, refresh)];
});

/** The stub's sections (here, record, move, lesser horrors, chain); the exploration panel keeps them. */
export function areaStubSections(ctx: PanelCtx, state: RunState, refresh: () => void): Child[] {
  const area = callArea(state, ctx.data);
  const main = area?.main ? entityById(ctx.data, area.main) : undefined;
  const here = [area?.main, ...(area?.lesser ?? [])].filter((x): x is string => typeof x === 'string');
  if (!here.includes(input.entity)) input.entity = here[0] ?? '';
  const entityName = (id: string): string => entityById(ctx.data, id)?.name ?? id;
  const atSpot = state.location.kind === 'spot';
  const spots = (area?.signal ?? []).map((s) =>
    actionButton(ctx, `Walk to ${s.where} (${barsAt({ kind: 'spot', spot: s.where }, state, ctx.data).bars} bar)`, { type: 'walkToSpot', where: s.where }, {
      testId: `spot-${s.where}`,
    }),
  );
  return [
    section(
      'here',
      kv([
        ['main horror', main ? `${main.name} (${main.id})` : null],
        ['lesser', (area?.lesser ?? []).map(entityName).join(', ') || null],
        ['parked', state.parking],
        ['chain complete', state.chainComplete ? 'yes' : 'no'],
      ]),
      gearLine(state, ctx.data),
    ),
    section(
      'explore and record',
      h(
        'div',
        { class: 'row' },
        numberField('explore min', input.explore, (v) => ((input.explore = v), refresh()), 'explore-minutes'),
        actionButton(ctx, `Explore ${input.explore} min`, { type: 'explore', minutes: input.explore }, { testId: 'explore' }),
      ),
      h(
        'div',
        { class: 'row' },
        numberField('record min', input.record, (v) => ((input.record = v), refresh()), 'record-minutes'),
        actionButton(ctx, `Record ${input.record} min ordinary`, { type: 'record', minutes: input.record, category: 'ordinary', entityId: null }, { testId: 'record-ordinary' }),
        selectField('entity', input.entity, here.map((id) => [id, entityName(id)]), (v) => ((input.entity = v), refresh()), 'record-entity-choice'),
        actionButton(ctx, `Record ${input.record} min entity-kept`, { type: 'record', minutes: input.record, category: 'entity-kept', entityId: input.entity || null }, {
          testId: 'record-entity',
        }),
      ),
    ),
    section(
      'move',
      h(
        'div',
        { class: 'row' },
        ...(atSpot ? [actionButton(ctx, `Walk back from ${state.location.spot ?? 'the spot'}`, { type: 'walkFromSpot' }, { testId: 'spot-back' })] : spots),
        actionButton(ctx, 'Walk to the van', { type: 'walkToVan' }, { testId: 'walk-to-van' }),
        actionButton(ctx, `Coffee (${state.inventory['coffee'] ?? 0})`, { type: 'useItem', itemId: 'coffee' }, { testId: 'coffee' }),
      ),
    ),
    section(
      'lesser horrors',
      h(
        'div',
        { class: 'row' },
        ...(area?.lesser ?? []).map((id) =>
          actionButton(ctx, `Trigger ${entityName(id)}`, { type: 'triggerLesser', entityId: id }, { testId: `trigger-${id}` }),
        ),
      ),
    ),
    section(
      'the puzzle chain (stub)',
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, state.chainComplete ? 'Untick chain complete' : 'Tick chain complete', { type: 'setChainComplete', value: !state.chainComplete }, {
          testId: 'chain-complete',
        }),
        actionButton(ctx, 'Confrontation', { type: 'confront' }, { testId: 'confront' }),
      ),
    ),
  ];
}
